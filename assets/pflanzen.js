/*
 * Sonnenbucht – Pflanzen: runde Laubbäume und Büsche für alle Spielmodi.
 * Alles steht auf Gehwegen und Grünflächen (nie auf der Fahrbahn, nie in Gebäuden).
 * Wenige InstancedMeshes, geteilte Geometrie und Materialien – auch am Handy flüssig.
 */
(function () {
  "use strict";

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
        var K = k[art], m = new netz.material.constructor({ color: farbe, emissive: farbe, emissiveIntensity: leuchten || 0, roughness: 0.4 });
        return new netz.constructor(new (Function.prototype.bind.apply(K, [null].concat(masse)))(), m);
      },
      viele: function (art, masse, farbe, plaetze) {
        var eins = this.figur(art, masse, farbe, 0), I = null, M = eins.matrix.constructor, h = this.gruppe();
        g.world.scene.traverse(function (o) { if (o.isInstancedMesh && !I) I = o.constructor; });
        var r = new I(eins.geometry, eins.material, plaetze.length);
        plaetze.forEach(function (p, i) {
          h.position.set(p.x, p.y || 0, p.z); h.rotation.set(0, p.ry || 0, 0); h.scale.set(p.sx || 1, p.sy || p.sx || 1, p.sz || p.sx || 1);
          h.updateMatrix(); r.setMatrixAt(i, new M().copy(h.matrix));
        });
        r.castShadow = true; r.receiveShadow = true; r.frustumCulled = false; r.userData.sbPerfSkip = true; g.world.scene.add(r); return r;
      }
    };
  }

  function start(g) {
    var c = g.world.city;
    var T = teile(g);

    // ---- Prüfhelfer: Fahrbahn, Gebäude, Grünflächen ----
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
    function frei(x, z) { return !aufFahrbahn(x, z, 2.0) && !imGebaeude(x, z, 1.6) && aufGruen(x, z); }

    // ---- Plätze: feste Bäume an Gehwegen, Büsche dazwischen ----
    var baume = [
      // Innenstadt: Hauptstraße und Querstraßen (wirken auf den Bildern innenstadt-mittag/abend, strasse-nacht)
      [-88, 10.8], [-88, -10.8], [-76, 10.8], [-76, -10.8], [-100, 20], [-100, -20],
      [-112, 10.8], [-112, -10.8], [-124, 10.8], [-124, -10.8], [-124, -132.2], [-124, -147.8],
      [-160, 10.8], [-160, -10.8], [-167.8, 20], [-152.2, 20], [-167.8, -20], [-152.2, -20],
      // Startgegend und Süden (Bild start-nachmittag)
      [-58, 106], [-58, 130], [-34, 106], [-34, 130], [-12, 106], [-12, 130], [12.2, 118], [27.8, 118],
      // Mitte und Osten (Bilder himmel-mittag, meer-nachmittag, strand-tag)
      [12.2, 10], [12.2, -14], [27.8, 10], [27.8, -14], [12.2, 34], [27.8, 34], [12.2, -38], [27.8, -38],
      [44, 10.8], [44, -10.8], [56, 10.8], [56, -10.8],
      [292.2, -14], [292.2, -26], [292.2, -38], [292.2, -50], [292.2, 10], [292.2, -62]
    ];
    var busche = [
      // Innenstadt
      [-82, 10.8], [-82, -10.8], [-94, 10.8], [-94, -10.8], [-106, 20], [-106, -20], [-118, 10.8], [-118, -10.8],
      [-130, 10.8], [-130, -10.8], [-156, 20], [-164, 20], [-156, -20], [-164, -20],
      // Startgegend und Süden
      [-46, 106], [-46, 130], [-23, 106], [-23, 130], [0, 118], [19.5, 118], [19.5, 10], [19.5, -14],
      [19.5, 34], [19.5, -38], [36, 10.8], [36, -10.8], [50, 10.8], [50, -10.8],
      // Osten
      [292.2, -32], [292.2, -44], [292.2, -56], [292.2, -2]
    ];

    // ---- Pflanzen aufstellen: nur wo wirklich frei ist ----
    var stammPl = [], kronePl = [], buschPl = [];
    var gruen = [0x3f9d42, 0x57b656, 0x2f8f46, 0x6cc45f, 0x49a94e];
    var buschFarben = [0x58b85a, 0x3e9c4a, 0x74c964];
    var i = 0;
    function satz(liste, istBaum) {
      liste.forEach(function (p) {
        var x = p[0], z = p[1];
        if (!frei(x, z)) return;
        var s = 0.85 + ((i * 37) % 30) / 100;            // 0.85 bis 1.14, verschiedene Größen
        var ry = ((i * 53) % 628) / 100;
        if (istBaum) {
          stammPl.push({ x: x, y: 1.1 * s, z: z, sx: s, sy: 2.2 * s, sz: s, ry: ry });
          var f = gruen[i % gruen.length];
          kronePl.push({ x: x, y: 2.7 * s, z: z, sx: 1.15 * s, sy: 1.05 * s, sz: 1.15 * s, ry: ry, farbe: f });
          kronePl.push({ x: x + 0.35 * s, y: 3.3 * s, z: z - 0.25 * s, sx: 0.85 * s, sy: 0.8 * s, sz: 0.85 * s, ry: ry + 1, farbe: gruen[(i + 2) % gruen.length] });
          kronePl.push({ x: x - 0.3 * s, y: 2.4 * s, z: z + 0.3 * s, sx: 0.8 * s, sy: 0.75 * s, sz: 0.8 * s, ry: ry + 2, farbe: gruen[(i + 4) % gruen.length] });
        } else {
          var fb = buschFarben[i % buschFarben.length];
          buschPl.push({ x: x, y: 0.32 * s, z: z, sx: 0.55 * s, sy: 0.5 * s, sz: 0.55 * s, ry: ry, farbe: fb });
          buschPl.push({ x: x + 0.4 * s, y: 0.26 * s, z: z + 0.2 * s, sx: 0.4 * s, sy: 0.38 * s, sz: 0.4 * s, ry: ry + 1, farbe: buschFarben[(i + 1) % buschFarben.length] });
        }
        i++;
      });
    }
    satz(baume, true);
    satz(busche, false);

    // ---- InstancedMeshes bauen: geteilte Geometrie, Farbe pro Stück ----
    function farbig(art, masse, plaetze) {
      if (!plaetze.length) return;
      var r = T.viele(art, masse, 0xffffff, plaetze);
      var C = r.material.color.constructor;   // Farbe-Konstructor aus der Szene
      var cc = new C();
      plaetze.forEach(function (p, j) { r.setColorAt(j, cc.setHex(p.farbe)); });
      r.instanceColor.needsUpdate = true;
    }
    farbig("CylinderGeometry", [0.14, 0.2, 1, 7], stammPl);
    farbig("SphereGeometry", [1, 10, 8], kronePl);
    farbig("SphereGeometry", [1, 10, 8], buschPl);
  }

  var warten = setInterval(function () { if (window.__SB_GAME && window.__SB_GAME.hud && window.__SB_GAME.world) { clearInterval(warten); start(window.__SB_GAME); } }, 200);
})();
