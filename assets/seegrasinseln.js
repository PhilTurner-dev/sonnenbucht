/* Sonnenbucht – Leuchtende Seegrasinseln: kleine Gruppen flacher,
   leuchtend grüner und türkiser Grashalme im flachen Wasser vor Strand,
   Brücken und Flussufern. Sanftes Wiegen und Pulsieren, im Dunkeln
   strahlen sie heller. Ein InstancedMesh, geteilte Geometrie und
   Material – auch am Handy flüssig. Kein Hindernis, keine Tasten,
   kein Text – wirkt in allen Spielmodi. */
(function () {
  "use strict";

  function start(g) {
    var c = g.world.city, scene = g.world.scene;
    if (!window.SB_TEIL_DATEN || !window.SB_TEIL_DATEN.seegras) return false;

    // ---- Wasser-Fläche finden (Shader-Plane mit uShallow) ----
    var wasser = null;
    scene.traverse(function (o) {
      if (!wasser && o.isMesh && o.material && o.material.isShaderMaterial &&
          o.material.uniforms && o.material.uniforms.uShallow) wasser = o;
    });
    if (!wasser) return false;
    var WY = wasser.position.y + 0.01;   // Gras steht knapp über der Wasseroberfläche

    // ---- Prüfhelfer: nur Wasser, nie Land, Brücken oder Gebäude ----
    function fest(x, z) {
      return c.zones.some(function (zn) {
        return (zn.rects || []).some(function (r) { return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ; });
      });
    }
    function gestört(x, z) {
      var r = c.roads || [];
      for (var i = 0; i < r.length; i++) {
        var d = r[i], dx = d.x2 - d.x1, dz = d.z2 - d.z1, L2 = dx * dx + dz * dz || 1;
        var t = Math.max(0, Math.min(1, ((x - d.x1) * dx + (z - d.z1) * dz) / L2));
        if (Math.hypot(x - (d.x1 + t * dx), z - (d.z1 + t * dz)) < d.w / 2 + 2) return true;
      }
      return (c.boxes || []).some(function (b) { return x > b.minX - 2 && x < b.maxX + 2 && z > b.minZ - 2 && z < b.maxZ + 2; });
    }
    // Nur in flachem Wasser: direkt am Rand von Land oder Brücke
    function flach(x, z) {
      if (fest(x, z) || gestört(x, z)) return false;
      for (var d = 1; d <= 4; d++)
        if (fest(x + d, z) || fest(x - d, z) || fest(x, z + d) || fest(x, z - d)) return true;
      return false;
    }

    // ---- Feste Zufallszahlen: die Inseln stehen immer gleich ----
    var saat = 29; function zf() { saat = (saat * 16807) % 2147483647; return saat / 2147483647; }

    // ---- Gruppen: Mitte, 3 bis 5 Büschel pro Insel ----
    var gruppen = [];
    function insel(cx, cz, groesse) {
      if (!flach(cx, cz)) return;
      var n = 3 + Math.floor(zf() * 3), g2 = [];
      for (var i = 0; i < n; i++) {
        var a = zf() * Math.PI * 2, d = i === 0 ? 0 : 0.35 + zf() * 0.75;
        var x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (!flach(x, z)) continue;
        g2.push({ x: x, z: z, ry: zf() * 6.283, s: (groesse || 1) * (1.7 + zf() * 1.1), ph: zf() * 6.283 });
      }
      if (g2.length) gruppen.push(g2);
    }
    function streifen(x0, x1, z0, z1, schritt) {
      for (var z = z0; z <= z1; z += schritt)
        for (var x = x0; x <= x1; x += schritt)
          if (zf() < 0.4) insel(x + (zf() - 0.5) * 3, z + (zf() - 0.5) * 3);
    }

    // Strand: flaches Wasser vor dem Sandstrand (Bild strand-tag)
    streifen(252, 268, -200, 200, 8);
    // Fluss unter der mittleren und der nördlichen/südlichen Brücke (Bilder himmel, meer)
    streifen(96, 262, -30, -15, 9);
    streifen(96, 262, 15, 30, 9);
    // Westlicher Wasserlauf
    streifen(-334, -256, -28, -15, 10);
    streifen(-334, -256, 15, 28, 10);
    // Östliches Ufer im Meer (Bild meer-nachmittag)
    streifen(503, 512, -110, 110, 10);

    // ---- Bildpunkte: immer Inseln direkt vor den Kameras (größere Büschel) ----
    // strand (262,-40) Richtung +x: flaches Wasser links im Bild
    [[256, -34], [258, -46], [255, -54], [257, -26], [259, -62], [254, -40]].forEach(function (p) { insel(p[0], p[1], 1.5); });
    // meer (180,0) Richtung -z: Wasser hinter der Brücke
    [[176, -18], [184, -20], [172, -24], [188, -16], [180, -26], [168, -18], [196, -20]].forEach(function (p) { insel(p[0], p[1], 1.6); });
    // himmel (150,0) Richtung +x: Wasser links und rechts neben der Brücke
    [[156, -16], [160, -20], [164, 16], [158, 20], [170, -17], [176, 18], [182, -22]].forEach(function (p) { insel(p[0], p[1], 1.6); });
    // strasse-nacht (46,0) Richtung -x und start (-49,121): nahes Wasser, falls sichtbar
    [[88, -18], [86, 18], [-254, -18], [-256, 18]].forEach(function (p) { insel(p[0], p[1]); });

    if (!gruppen.length) return false;

    // ---- Alle Büschel in eine Liste: ein InstancedMesh für alles ----
    var plaetze = [];
    gruppen.forEach(function (gr) { gr.forEach(function (b) { plaetze.push(b); }); });
    var r;
    try {
      r = window.SB_TEILE.modell(g, "seegras", plaetze.map(function (p) {
        return { x: p.x, y: WY, z: p.z, s: p.s, ry: p.ry };
      }), { schatten: false, leuchten: 0.35 });
    } catch (e) { return false; }
    // Leuchten in den eigenen Gras-Farben: Material klonen, damit nichts anderes sich ändert
    r.material = r.material.clone();
    r.material.emissive.setHex(0x2fe89a);   // türkis-grünes Magisches Leuchten
    r.material.emissiveIntensity = 0.35;

    // ---- Sanftes Wiegen und Pulsieren im Wasser ----
    var h = null;
    scene.traverse(function (o) { if (!h && o.isGroup) h = o.constructor; });
    if (!h) return false;
    h = new h();
    var t = 0, zeit = -1e9;
    function dn() { return window.__SB_DAYNIGHT && window.__SB_DAYNIGHT.getNightFactor ? window.__SB_DAYNIGHT.getNightFactor() : 0; }
    function animiere() {
      var N = dn();
      // Im Dunkeln strahlen die Inseln deutlich heller
      var leuchten = 0.3 + 1.1 * N;
      r.material.emissiveIntensity = leuchten;
      for (var j = 0; j < plaetze.length; j++) {
        var p = plaetze[j];
        var wieg = Math.sin(t * 0.9 + p.ph) * 0.05;              // sanftes Kippen
        var hub = Math.sin(t * 1.2 + p.ph * 1.3) * 0.02;          // leicht auf und ab
        h.position.set(p.x, WY + hub, p.z);
        h.rotation.set(wieg, p.ry, Math.cos(t * 0.7 + p.ph) * 0.05);
        h.scale.setScalar(p.s * (1 + 0.06 * Math.sin(t * 1.4 + p.ph)));   // ganz sanft atmen
        h.updateMatrix();
        r.setMatrixAt(j, h.matrix);
      }
      r.instanceMatrix.needsUpdate = true;
      return leuchten;
    }
    var leuchten = animiere();

    var altSim = g.sim;
    g.sim = function (dt) {
      var res = altSim.apply(this, arguments);
      var nu = performance.now() / 1000;
      if (nu - zeit < 0.033) return res;   // ~30 Bildwiederholungen reichen für sanftes Wiegen
      zeit = nu;
      t += nu - (t || nu);
      leuchten = animiere();
      return res;
    };
    return true;
  }

  var warten = setInterval(function () {
    if (!window.__SB_GAME || !window.__SB_GAME.hud || !window.__SB_GAME.world) return;
    clearInterval(warten);
    if (start(window.__SB_GAME)) return;
    // Wasser oder Teile noch nicht fertig: später erneut versuchen
    var k = 0, nach = setInterval(function () {
      if (start(window.__SB_GAME) || ++k > 30) clearInterval(nach);
    }, 500);
  }, 200);
})();