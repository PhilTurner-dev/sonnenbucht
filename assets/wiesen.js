/*
 * Sonnenbucht – Wiesen: weiche, runde Rasenflächen mit Gänseblümchen-Textur.
 * Liegen nur auf freien Grünflächen (nie auf Fahrbahnen oder in Gebäuden),
 * ein InstancedMesh mit geteilter Geometrie und Material – auch am Handy flüssig.
 */
(function () {
  "use strict";

  function start(g) {
    var c = g.world.city;

    // ---- Prüfhelfer (wie in pflanzen.js): Fahrbahn, Gebäude, Grünflächen ----
    function aufFahrbahn(x, z, m) {
      return c.roads.some(function (r) {
        var dx = r.x2 - r.x1, dz = r.z2 - r.z1, L2 = dx * dx + dz * dz || 1;
        var t = Math.max(0, Math.min(1, ((x - r.x1) * dx + (z - r.z1) * dz) / L2));
        return Math.hypot(x - (r.x1 + t * dx), z - (r.z1 + t * dz)) < r.w / 2 + m;
      });
    }
    function imGebaeude(x, z, m) {
      return c.boxes.some(function (b) { return x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m; });
    }
    function aufGruen(x, z) {
      return c.zones.some(function (zn) {
        return !zn.bridge && (zn.rects || []).some(function (r) { return x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ; });
      });
    }
    // Frei für die ganze Fläche: Mitte und Rand der Wiese müssen grün sein
    function frei(x, z, r) {
      return !aufFahrbahn(x, z, r + 2.0) && !imGebaeude(x, z, r + 1.6) &&
        aufGruen(x, z) && aufGruen(x + r, z) && aufGruen(x - r, z) && aufGruen(x, z + r) && aufGruen(x, z - r);
    }

    // ---- Wiesenplätze: [x, z, Radius] ----
    // Innenstadt: große Rasenflächen hinter den Gehwegen (Bilder innenstadt-mittag/abend, strasse-nacht)
    var plaetze = [
      [-88, 30, 5], [-88, -30, 5], [-112, 30, 5], [-112, -30, 5],
      [-52, 30, 5], [-4, 30, 5], [-4, -30, 5], [-28, -30, 5],
      // Startgegend: Wiese links vor der Startkamera (Bild start-nachmittag)
      [-62, 126, 5], [-25, 112, 4.5], [-70, 124, 4],
      // Mitte und Osten (Bilder himmel-mittag, meer-nachmittag)
      [46, 30, 5], [46, -30, 5], [56, 30, 5], [56, -30, 5]
    ];

    // ---- Nur echte, freie Flächen behalten ----
    var wiesen = [];
    plaetze.forEach(function (p) {
      if (wiesen.length >= 12) return;
      if (!frei(p[0], p[1], p[2])) return;
      wiesen.push(p);
    });
    if (!wiesen.length) return;

    // ---- Ein flaches Cylinder-InstancedMesh: alle Wiesen teilen Geometrie und Material ----
    var T = teile(g);
    var hoehe = 0.1;                       // dünne Scheibe, Oberseite bei y = 0.31
    var eins = T.figur("CylinderGeometry", [1, 1, hoehe, 28], 0xffffff, 0);
    var I = null, M = eins.matrix.constructor, h = T.gruppe();
    g.world.scene.traverse(function (o) { if (o.isInstancedMesh && !I) I = o.constructor; });
    var r = new I(eins.geometry, eins.material, wiesen.length);
    wiesen.forEach(function (p, i) {
      h.position.set(p[0], 0.33 - hoehe / 2, p[1]);   // Oberseite bei 0.33: knapp über dem Boden, wirkt wie Rasen
      h.rotation.set(0, (i * 53) % 628 / 100, 0);
      h.scale.set(p[2], 1, p[2]);
      h.updateMatrix();
      r.setMatrixAt(i, new M().copy(h.matrix));
    });
    r.instanceMatrix.needsUpdate = true;
    // Sicherstellen, dass die Wiesen immer über dem Boden liegen (kein Verschwinden im Boden)
    var m0 = r.material;
    m0.polygonOffset = true; m0.polygonOffsetFactor = -2; m0.polygonOffsetUnits = -2;
    r.castShadow = false; r.receiveShadow = true; r.frustumCulled = false;
    r.userData.sbPerfSkip = true;
    g.world.scene.add(r);

    // ---- Gras-Textur mit Gänseblümchen aufs Material ----
    if (window.SB_TEILE && SB_TEILE.textur) {
      var mat = r.material;
      mat.map = SB_TEILE.textur(g, "wiese", 5);
      if (mat.map) {
        mat.map.wrapS = mat.map.wrapT = 1000;      // RepeatWrapping: über die ganze Scheibe kacheln
        mat.map.repeat.set(3, 3);
        mat.color.setHex(0xffffff);
        mat.needsUpdate = true;
      }
    }
  }

  // ---- geteiltes teile() wie in pflanzen.js ----
  function teile(g) {
    var k = {}, netz = null, gruppe = null;
    g.world.scene.traverse(function (o) {
      if (o.isGroup && !gruppe) gruppe = o.constructor;
      if (!o.isMesh || o.isInstancedMesh) return;
      var t = o.geometry.type; if (t !== "BufferGeometry" && o.geometry.constructor.name !== "c" && !k[t]) k[t] = o.geometry.constructor;
      if (!netz && o.material.type === "MeshStandardMaterial") netz = o;
    });
    return {
      gruppe: function () { return new gruppe(); },
      figur: function (art, masse, farbe, leuchten) {
        var K = k[art], m = new netz.material.constructor({ color: farbe, emissive: farbe, emissiveIntensity: leuchten || 0, roughness: 0.9 });
        return new netz.constructor(new (Function.prototype.bind.apply(K, [null].concat(masse)))(), m);
      }
    };
  }

  var warten = setInterval(function () { if (window.__SB_GAME && window.__SB_GAME.hud && window.__SB_GAME.world) { clearInterval(warten); start(window.__SB_GAME); } }, 200);
})();