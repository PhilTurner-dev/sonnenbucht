/* Sonnenbucht – Performance & flüssiges Laufen (COS-68)
   Eigenständiges Modul, ändert keine anderen Dateien außer der Einbindung in index.html.
   1) Gleiche statische Meshes (Schwabing-Orte, Art-Deco-Details, Deko) und gleiche Bauteile
      beweglicher Objekte (Autos, Figuren) werden zu InstancedMeshes zusammengefasst.
      Aussehen, Schatten und Animationen bleiben gleich, nur die Zahl der Draw-Calls sinkt.
   2) Zeitsteuerung: Bei Einbrüchen unter 20 FPS wird die fehlende Simulationszeit in
      kleinen Teilschritten (<= 50 ms) nachgeholt (bis 250 ms), statt in Zeitlupe zu laufen.
   3) Mobile Geräte: Pixeldichte max. 1.5 statt 1.75, Schattenkarte 1024 statt 2048.
   4) Touch-Joystick: ignoriert zusätzliche Finger auf dem Stick, bleibt bei schnellem
      Fingerwechsel aktiv. */
(function () {
  "use strict";

  var P = { installed: false, staticBatches: [], dynBatches: [], merged: 0, hidden: 0, dynSources: 0 };
  window.__PERF = P;

  function coarse() {
    try {
      return matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 900px)").matches ||
        ((navigator.maxTouchPoints || 0) > 0 && !matchMedia("(hover: hover) and (pointer: fine)").matches);
    } catch (e) { return false; }
  }

  // ---------- Instancing ----------
  var dynRoots = [];
  function refreshDynRoots(game) {
    dynRoots = [];
    (game.cars || []).forEach(function (c) { if (c.visual && c.visual.group) dynRoots.push(c.visual.group); });
    (game.enemies || []).forEach(function (c) { if (c.visual && c.visual.group) dynRoots.push(c.visual.group); });
    if (game.playerVis && game.playerVis.group) dynRoots.push(game.playerVis.group);
  }
  function dynRootOf(o) {
    for (var t = o; t; t = t.parent) if (dynRoots.indexOf(t) >= 0) return t;
    return null;
  }
  function effectivelyVisible(o) {
    for (var t = o; t; t = t.parent) if (!t.visible) return false;
    return true;
  }
  function hasMorph(g) {
    return g.morphAttributes && Object.keys(g.morphAttributes).length > 0;
  }

  function eligible(o) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh) return false;
    if (o.userData && o.userData.sbPerfSkip) return false;
    if (!o.geometry || !o.material || Array.isArray(o.material)) return false;
    if (hasMorph(o.geometry)) return false;
    if (o.children && o.children.some(function (c) { return c.isMesh || c.isInstancedMesh; })) return false;
    // Der Himmelkuppel-Shader (day-night.js) ändert zur Laufzeit seine Farben: niemals einbacken
    if (o.material.isShaderMaterial && o.material.uniforms && o.material.uniforms.uSun) return false;
    return true;
  }

  function batchKey(o, dyn) {
    var m = o.material;
    return [dyn ? "d" : "s", o.geometry.uuid, m.uuid, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0,
      o.renderOrder, o.customDepthMaterial ? o.customDepthMaterial.uuid : "", o.customDistanceMaterial ? o.customDistanceMaterial.uuid : "",
      o.layers.mask, m.transparent ? 1 : 0].join("|");
  }

  var InstancedProto = null;
  function findInstanced(scene) {
    if (InstancedProto) return InstancedProto;
    scene.traverse(function (o) { if (!InstancedProto && o.isInstancedMesh) InstancedProto = o; });
    return InstancedProto;
  }

  function makeBatch(scene, proto, list, dyn) {
    var first = list[0];
    var im = new proto.constructor(first.geometry, first.material, list.length);
    im.name = "sb-perf-" + (dyn ? "dyn-" : "static-") + (first.material.name || first.material.type);
    im.castShadow = first.castShadow;
    im.receiveShadow = first.receiveShadow;
    im.renderOrder = first.renderOrder;
    im.layers.mask = first.layers.mask;
    if (first.customDepthMaterial) im.customDepthMaterial = first.customDepthMaterial;
    if (first.customDistanceMaterial) im.customDistanceMaterial = first.customDistanceMaterial;
    im.frustumCulled = false; // Instanzen sind über die Stadt verteilt
    im.userData.sbPerfBatch = true;
    var sources = [];
    if (!dyn) {
      scene.updateMatrixWorld(true);
      for (var i = 0; i < list.length; i++) {
        im.setMatrixAt(i, list[i].matrixWorld);
        list[i].userData.sbPerfHidden = true;
        list[i].visible = false;
        sources.push(list[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      im.matrixAutoUpdate = false;
      im.matrix.identity();
      scene.add(im);
      P.staticBatches.push({ mesh: im, sources: sources });
    } else {
      var colors = null;
      for (var j = 0; j < list.length; j++) {
        list[j].userData.sbPerfHidden = true;
        list[j].visible = false;
        sources.push(list[j]);
        if (list[j].instanceColor) colors = true;
      }
      scene.add(im);
      var b = { mesh: im, sources: sources, colors: colors };
      P.dynBatches.push(b);
      P.dynSources += sources.length;
    }
    P.merged += list.length;
  }

  function optimize(game) {
    var scene = game.world.scene;
    var proto = findInstanced(scene);
    if (!proto) return false;
    refreshDynRoots(game);
    var groups = new Map();
    scene.updateMatrixWorld(true);
    scene.traverse(function (o) {
      if (!eligible(o)) return;
      if (o.userData && o.userData.sbPerfBatch) return;
      var dyn = !!dynRootOf(o);
      // statische Meshes, die unsichtbar sind, bleiben unangetastet (werden evtl. später eingeblendet)
      if (!dyn && !effectivelyVisible(o)) return;
      // Meshes mit Eltern-Skalierung 0 o. ä. sind ok; nur Weltmatrix zählt
      var k = batchKey(o, dyn);
      if (!groups.has(k)) groups.set(k, { dyn: dyn, list: [] });
      groups.get(k).list.push(o);
    });
    groups.forEach(function (g) {
      if (g.list.length < 2) return;
      try { makeBatch(scene, proto, g.list, g.dyn); } catch (e) { console.warn("Sonnenbucht Performance: Instancing", e); }
    });
    P.hidden = P.merged;
    updateDyn(game);
    return true;
  }

  var tmpM = null;
  function updateDyn(game) {
    if (!P.dynBatches.length) return;
    var scene = game.world.scene;
    scene.updateMatrixWorld(true);
    for (var b = 0; b < P.dynBatches.length; b++) {
      var batch = P.dynBatches[b], im = batch.mesh, n = 0;
      var arr = im.instanceMatrix.array;
      for (var i = 0; i < batch.sources.length; i++) {
        var s = batch.sources[i];
        if (!effectivelyVisible2(s)) continue;
        var e = s.matrixWorld.elements;
        var off = n * 16;
        for (var k = 0; k < 16; k++) arr[off + k] = e[k];
        n++;
      }
      im.count = n;
      im.visible = n > 0;
      im.instanceMatrix.needsUpdate = true;
    }
  }
  // Quelle ist selbst visible=false (von uns versteckt); Sichtbarkeit der Eltern zählt
  function effectivelyVisible2(o) {
    for (var t = o.parent; t; t = t.parent) if (!t.visible) return false;
    return true;
  }

  // ---------- Zeitsteuerung ----------
  function installTiming(game) {
    var orig = game.frame;
    var lastReal = 0;
    var noop = function () {};
    game.frame = function (now) {
      const self = this && this.composer ? this : game;
      if (!lastReal) lastReal = now;
      var elapsed = (now - lastReal) / 1000;
      lastReal = now;
      if (!(elapsed > 0)) elapsed = 0;
      if (elapsed <= 0.05 || elapsed > 2) { orig.call(self, now); return; }
      var total = Math.min(elapsed, 0.25);
      var steps = Math.ceil(total / 0.05);
      var stepMs = (total / steps) * 1000;
      var comp = self.composer, oc = comp.render;
      var raf = window.requestAnimationFrame;
      try {
        for (var i = 0; i < steps; i++) {
          var last = i === steps - 1;
          comp.render = last ? oc : noop;
          // Das Original plant am Ende jedes Aufrufs das nächste Bild; bei Zwischenschritten unterdrücken,
          // sonst vervielfachen sich die Schleifen.
          window.requestAnimationFrame = last ? raf : function () { return 0; };
          self.last = now - stepMs;
          orig.call(self, now);
        }
      } finally {
        comp.render = oc;
        window.requestAnimationFrame = raf;
      }
    };
  }
  var lateRuns = 0;
  function afterFrame(game) {
    try {
      // nachträglich eingeblendete oder neu erzeugte Objekte? nur Dyn-Matrizen aktualisieren
      updateDyn(game);
    } catch (e) {}
  }

  // ---------- Mobile Qualität ----------
  function mobileQuality(game) {
    if (!coarse()) return;
    var r = game.renderer;
    var pr = r.getPixelRatio();
    var want = Math.min(window.devicePixelRatio || 1, 1.5);
    if (want < pr) {
      r.setPixelRatio(want);
      if (game.composer && game.composer.setPixelRatio) game.composer.setPixelRatio(want);
      game.resize();
      P.pixelRatio = want;
    }
    if (game.sun && game.sun.shadow && game.sun.shadow.mapSize.x > 1024) {
      game.sun.shadow.mapSize.set(1024, 1024);
      if (game.sun.shadow.map) { game.sun.shadow.map.dispose(); game.sun.shadow.map = null; }
      P.shadowMap = 1024;
    }
  }

  // ---------- Touch-Joystick ----------
  function fixJoystick() {
    var j = document.getElementById("tc-joy");
    if (!j || j.__sbPerf) return;
    j.__sbPerf = true;
    var activeId = null;
    j.addEventListener("pointerdown", function (e) {
      if (activeId !== null && activeId !== e.pointerId) {
        // zweiter Finger auf dem Stick: nicht übernehmen, ersten Finger behalten
        e.stopImmediatePropagation();
        return;
      }
      activeId = e.pointerId;
    }, true);
    function end(e) { if (e.pointerId === activeId) activeId = null; }
    j.addEventListener("pointerup", end, true);
    j.addEventListener("pointercancel", end, true);
    // Wenn der Browser die Pointer-Capture verliert, aber der Finger noch liegt, nicht sofort stoppen:
    j.addEventListener("lostpointercapture", function (e) {
      if (e.pointerId === activeId && e.buttons !== 0) e.stopImmediatePropagation();
    }, true);
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
  }

  // ---------- Start ----------
  function ready(game) {
    return game && game.world && game.world.scene && window.__SCHWABING && window.__SWIM && window.__SWIM.installed;
  }
  var tries = 0;
  function wait() {
    var game = window.__SB_GAME;
    tries++;
    if (ready(game) || (game && game.world && tries > 200)) {
      // kurz warten, bis Grafik-Upgrade Materialien getauscht hat
      setTimeout(function () { install(game); }, 1200);
      return;
    }
    setTimeout(wait, 100);
  }
  function install(game) {
    if (P.installed) return;
    P.installed = true;
    try { mobileQuality(game); } catch (e) { console.warn("Sonnenbucht Performance: Mobil", e); }
    try { optimize(game); } catch (e) { console.warn("Sonnenbucht Performance: Instancing", e); }
    try { hookSync(game); } catch (e) { console.warn("Sonnenbucht Performance: Sync", e); }
    try { installTiming(game); } catch (e) { console.warn("Sonnenbucht Performance: Zeit", e); }
    try { fixJoystick(); } catch (e) { console.warn("Sonnenbucht Performance: Joystick", e); }
    // Schwabing-/Swim-Effekte können später Meshes hinzufügen: einmal nachfassen
    
  }
  function hookSync(game) {
    var os = game.syncActors;
    game.syncActors = function (dt) {
      os.call(this, dt);
      try { updateDyn(this); } catch (e) {}
    };
  }

  function lateOptimize(game) {
    var scene = game.world.scene;
    var proto = findInstanced(scene);
    if (!proto) return;
    refreshDynRoots(game);
    var groups = new Map();
    scene.traverse(function (o) {
      if (!eligible(o) || (o.userData && (o.userData.sbPerfBatch || o.userData.sbPerfHidden))) return;
      var dyn = !!dynRootOf(o);
      if (!dyn && !effectivelyVisible(o)) return;
      var k = batchKey(o, dyn);
      if (!groups.has(k)) groups.set(k, { dyn: dyn, list: [] });
      groups.get(k).list.push(o);
    });
    // nur neue statische Gruppen zusammenfassen; bestehende Batches nicht doppelt
    var batchedStatic = new Set();
    P.staticBatches.forEach(function (b) { batchedStatic.add(b.mesh.geometry.uuid + "|" + b.mesh.material.uuid); });
    groups.forEach(function (g) {
      if (g.dyn) return;
      var f = g.list[0];
      var key = f.geometry.uuid + "|" + f.material.uuid;
      if (batchedStatic.has(key)) {
        // an bestehenden Batch anhängen wäre aufwendig; neue Meshes bleiben einzeln
        return;
      }
      if (g.list.length < 2) return;
      try { makeBatch(scene, proto, g.list, false); } catch (e) {}
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wait); else wait();
})();
