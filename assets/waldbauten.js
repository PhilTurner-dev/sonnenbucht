/*
 * Sonnenbucht – schönere Bauten für den Wald: ersetzt die einfachen Quader aus wald.js durch Teile aus assets/teile/w_*.js
 * wald.js fragt hat(id) und ruft zeigen(g, bauten, boden) nach jeder Änderung auf. Fehlt ein Teil, bleibt es bei den Quadern.
 * Das Lagerfeuer brennt: flackernde Flammen, fliegende Funken und ein Lichtschein am Boden, der nachts kräftiger wird.
 */
(function () {
  "use strict";

  var D = window.SB_TEIL_DATEN || {}, S = { netze: [], feuer: [], flammen: null, funken: null, schein: null, zeit: 0 }, hilfe = null;
  var ZUNGEN = 7, FUNKEN = 9;

  function hat(id) { return !!(D["w_" + id] && window.SB_TEILE); }
  function weg() {
    S.netze.forEach(function (m) { if (m.parent) m.parent.remove(m); m.dispose(); });
    S.netze = []; S.flammen = S.funken = S.schein = null;
  }
  function stellen(m, i, x, y, z, sx, sy, sz, rx, ry, rz) {
    hilfe.position.set(x, y, z); hilfe.scale.set(sx, sy, sz); hilfe.rotation.set(rx, ry, rz); hilfe.updateMatrix(); m.setMatrixAt(i, hilfe.matrix);
  }

  // Weicher runder Lichtschein, liegt flach auf dem Boden
  function schein(g, orte) {
    var probe = null;
    g.world.scene.traverse(function (o) { if (!probe && o.isMesh && !o.isInstancedMesh && o.geometry.type === "PlaneGeometry" && o.material.map && o.material.map.isTexture) probe = o; });
    if (!probe) return null;
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var k = c.getContext("2d"), v = k.createRadialGradient(32, 32, 2, 32, 32, 32);
    v.addColorStop(0, "rgba(255,170,70,1)"); v.addColorStop(0.3, "rgba(255,135,50,0.45)"); v.addColorStop(0.62, "rgba(255,110,35,0.13)"); v.addColorStop(1, "rgba(255,90,20,0)");
    k.fillStyle = v; k.fillRect(0, 0, 64, 64);
    var t = new probe.material.map.constructor(c); t.needsUpdate = true;
    var m = window.SB_TEILE.modell(g, "w_funke", orte.map(function (o) { return { x: o.x, y: o.y, z: o.z }; }), { schatten: false });
    m.geometry = new probe.geometry.constructor(7, 7); m.geometry.rotateX(-Math.PI / 2);
    m.material = m.material.clone(); m.material.vertexColors = false; m.material.map = t; m.material.color.setHex(0x000000);
    m.material.emissive.setHex(0xffffff); m.material.emissiveMap = t; m.material.transparent = true; m.material.depthWrite = false; m.material.blending = 2;
    m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; m.receiveShadow = false; m.renderOrder = 2;
    return m;
  }

  function brennen() {
    var t = performance.now() / 1000, N = window.__SB_DAYNIGHT ? window.__SB_DAYNIGHT.getNightFactor() : 0;
    if (t - S.zeit < 0.025) return; S.zeit = t;
    S.feuer.forEach(function (f, n) {
      for (var i = 0; i < ZUNGEN; i++) {
        var a = i * 2.4 + n, innen = i === 0, r = innen ? 0 : 0.13 + 0.05 * (i % 2), w = 0.5 + 0.5 * Math.sin(t * (6.5 + i * 0.9) + a * 3) * Math.sin(t * (3.1 + i * 0.4) + a);
        var h = (innen ? 0.92 : 0.5 + 0.1 * (i % 3)) * (0.78 + 0.34 * w), b = (innen ? 1.1 : 0.72) * (1.08 - 0.2 * w);
        stellen(S.flammen, n * ZUNGEN + i, f.x + Math.cos(a) * r, f.y + 0.1, f.z + Math.sin(a) * r, b, h, b, 0.13 * Math.sin(t * 3.3 + a) + Math.sin(a) * (innen ? 0 : -0.14), a + t * 0.9, 0.13 * Math.cos(t * 2.7 + a) + Math.cos(a) * (innen ? 0 : 0.14));
      }
      for (i = 0; i < FUNKEN; i++) {
        var p = (t * (0.35 + 0.05 * (i % 4)) + i * 0.37 + n * 0.21) % 1, g = 0.016 * (1 - p) * (p < 0.08 ? 0 : 1);
        stellen(S.funken, n * FUNKEN + i, f.x + Math.sin(i * 5 + t * 1.7) * 0.28 * p + Math.cos(i * 3) * 0.1, f.y + 0.45 + p * 1.5, f.z + Math.cos(i * 4 + t * 1.3) * 0.28 * p, g, g, g, 0, 0, 0);
      }
    });
    S.flammen.instanceMatrix.needsUpdate = S.funken.instanceMatrix.needsUpdate = true;
    S.flammen.material.color.setScalar(1.9 + 5 * N);
    if (S.schein) S.schein.material.emissiveIntensity = (0.2 + 0.9 * N) * (0.88 + 0.12 * Math.sin(t * 9) * Math.sin(t * 5.3));
  }

  function zeigen(g, bauten, boden) {
    weg();
    if (!hilfe) hilfe = new (g.world.scene.children.filter(function (o) { return o.isGroup; })[0] || g.player.visual.group).constructor();
    var nach = {};
    bauten.forEach(function (b) { if (hat(b.id)) (nach[b.id] = nach[b.id] || []).push({ x: b.x, y: boden, z: b.z, ry: b.r * Math.PI / 2 }); });
    Object.keys(nach).forEach(function (id) { S.netze.push(window.SB_TEILE.modell(g, "w_" + id, nach[id])); });
    S.feuer = nach.feuer || [];
    if (!S.feuer.length || !D.w_flamme || !D.w_funke) return;
    var viele = function (n) { var l = []; S.feuer.forEach(function (f) { for (var i = 0; i < n; i++) l.push({ x: f.x, y: f.y, z: f.z }); }); return l; };
    S.flammen = window.SB_TEILE.modell(g, "w_flamme", viele(ZUNGEN), { schatten: false, leuchten: 0.0001 });
    // Flammen leuchten in ihren eigenen Farben und bekommen keine Schatten ab
    S.flammen.material = S.flammen.material.clone(); S.flammen.material.emissiveIntensity = 0; S.flammen.receiveShadow = false;
    S.flammen.material.transparent = true; S.flammen.material.opacity = 0.93;
    S.funken = window.SB_TEILE.modell(g, "w_funke", viele(FUNKEN), { schatten: false, leuchten: 1.2 });
    S.schein = schein(g, S.feuer.map(function (f) { return { x: f.x, y: f.y + 0.09, z: f.z }; }));
    S.netze.push(S.flammen, S.funken); if (S.schein) S.netze.push(S.schein);
    S.flammen.onBeforeRender = brennen; brennen();
  }

  window.__SB_WALDBAUTEN = { hat: hat, zeigen: zeigen, sichtbar: function (an) { S.netze.forEach(function (m) { m.visible = an; }); } };
})();
