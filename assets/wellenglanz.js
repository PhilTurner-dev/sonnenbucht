/* Sonnenbucht – Schimmernde Wellen: zehn kleine, flache Dreiecke, die wie
   Glitzer auf der Wasseroberfläche liegen. Tagsüber blitzt es weiß-hell,
   nachts leuchten sie leicht gelblich und pulsieren sanft. Alle zehn teilen
   sich Geometrie und Material (ein InstancedMesh), keine Tasten, kein Text –
   wirkt in allen Spielmodi. */
(function () {
  "use strict";

  function start(g) {
    var scene = g.world.scene;

    // ---- Wasser-Fläche finden (Shader-Plane mit uShallow) ----
    var wasser = null;
    scene.traverse(function (o) {
      if (!wasser && o.isMesh && o.material && o.material.isShaderMaterial &&
          o.material.uniforms && o.material.uniforms.uShallow) wasser = o;
    });
    if (!wasser) return false;
    var WY = wasser.position.y + 0.12;   // Wasser steht bei y = 0.02, mit Puffer darüber

    // ---- Konstruktoren aus der Szene abgreifen ----
    var k = {}, netz = null;
    scene.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh) return;
      var t = o.geometry.type; if (!k[t]) k[t] = o.geometry.constructor;
      if (!netz && o.material.type === "MeshStandardMaterial") netz = o;
    });
    var Inst = null;
    scene.traverse(function (o) { if (!Inst && o.isInstancedMesh) Inst = o.constructor; });
    if (!netz || !Inst || !k.PlaneGeometry) return false;

    // ---- Zehn Glitzer-Dreiecke auf dem Wasser ----
    // Vor der Kamera "meer" (180, 0 nach -z), vor "strand" (262, -40 nach +x),
    // im östlichen Wasserlauf (Bilder himmel, innenstadt, strasse-nacht).
    var plaetze = [
      { x: 176, z: -26, s: 1.5, ry: 0.4 },
      { x: 184, z: -40, s: 1.2, ry: 1.6 },
      { x: 172, z: -52, s: 1.7, ry: 2.7 },
      { x: 188, z: -16, s: 1.1, ry: 3.6 },
      { x: 268, z: -44, s: 1.4, ry: 0.9 },
      { x: 276, z: -34, s: 1.2, ry: 2.1 },
      { x: 264, z: -30, s: 1.6, ry: 4.4 },
      { x: 166, z: -12, s: 1.3, ry: 5.2 },
      { x: -288, z: 14, s: 1.4, ry: 1.1 },
      { x: -294, z: 26, s: 1.2, ry: 3.0 }
    ];

    // Ein echtes, flach liegendes Dreieck aus der PlaneGeometry:
    // zwei Ecken bilden die Basis, die dritte Spitze zeigt nach oben.
    var geo = new k.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    var pos = geo.attributes.position;
    var ecken = [[-0.5, -0.5], [0.5, -0.5], [0, 0.55], [0, 0.55]];
    for (var i = 0; i < pos.count; i++) { pos.setX(i, ecken[i][0]); pos.setZ(i, ecken[i][1]); }
    pos.needsUpdate = true;
    geo.setIndex([0, 1, 2]);
    geo.computeBoundingSphere();

    // Ein Material für alle zehn (Farbe wird pro Frame von Weiß zu Gelb gemischt).
    var mat = new netz.material.constructor({
      color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5,
      roughness: 0.15, metalness: 0,
      transparent: true, opacity: 0.8, depthWrite: false,
      side: 2   // doppelseitig, damit man es von jeder Seite sieht
    });
    var r = new Inst(geo, mat, plaetze.length);
    r.castShadow = false; r.receiveShadow = false;
    r.frustumCulled = false; r.userData.sbPerfSkip = true;
    scene.add(r);

    // ---- Animation: leicht rotieren, auf und ab, pulsierender Glanz ----
    var M = null;
    scene.traverse(function (o) { if (!M && o.isInstancedMesh) M = o.matrix.constructor; });
    var tmp = new M();
    var tmp = new M();
    var TAG = { r: 0.93, g: 0.98, b: 1.0 }, NACHT = { r: 1.0, g: 0.88, b: 0.42 };
    var t = 0;

    function setze(j, p) {
      var puls = 0.5 + 0.5 * Math.sin(t * 1.7 + j * 1.9);
      var sc = p.s * (1.15 + 0.4 * puls);
      var y = WY + 0.03 + 0.05 * Math.sin(t * 1.1 + j * 2.3);
      tmp.makeRotationY(p.ry + t * 0.25 + j);
      tmp.scale({ x: sc, y: 1, z: sc });
      tmp.setPosition(p.x, y, p.z);
      r.setMatrixAt(j, tmp);
    }

    var altSim = g.sim;
    g.sim = function (dt) {
      var res = altSim.apply(this, arguments);
      t += Math.min(dt || 0.016, 0.05);
      // Nachtgrad: erst über Tag-Nacht-Modul (0 Tag … 1 Nacht), sonst aus dem
      // Wasser-Shader (uDNGlint: 1 Tag … klein nachts), sonst 0
      var n = 0;
      if (window.__SB_DAYNIGHT && window.__SB_DAYNIGHT.getNightFactor) {
        n = Math.min(1, Math.max(0, window.__SB_DAYNIGHT.getNightFactor()));
      } else {
        var u = wasser.material.uniforms;
        if (u && u.uDNGlint) n = 1 - Math.min(1, u.uDNGlint.value);
      }
      var cr = TAG.r + (NACHT.r - TAG.r) * n;
      var cg = TAG.g + (NACHT.g - TAG.g) * n;
      var cb = TAG.b + (NACHT.b - TAG.b) * n;
      mat.color.setRGB(cr, cg, cb);
      mat.emissive.setRGB(cr, cg, cb);
      mat.emissiveIntensity = 1.0 + 1.2 * n;   // nachts deutlich gelblicher Schimmer
      mat.opacity = 0.85 + 0.15 * n;
      for (var j = 0; j < plaetze.length; j++) setze(j, plaetze[j]);
      r.instanceMatrix.needsUpdate = true;
      return res;
    };
    return true;
  }

  var warten = setInterval(function () {
    if (!window.__SB_GAME || !window.__SB_GAME.hud || !window.__SB_GAME.world) return;
    clearInterval(warten);
    if (start(window.__SB_GAME)) return;
    var k = 0, nach = setInterval(function () {
      if (start(window.__SB_GAME) || ++k > 30) clearInterval(nach);
    }, 500);
  }, 200);
})();