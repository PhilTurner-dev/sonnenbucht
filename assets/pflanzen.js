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
      [-88, 10.8, 0], [-88, -10.8, 1], [-76, 10.8, 1], [-76, -10.8, 0], [-100, 20, 0], [-100, -20, 1],
      [-112, 10.8, 1], [-112, -10.8, 0], [-124, 10.8, 0], [-124, -10.8, 1], [-124, -132.2, 0], [-124, -147.8, 1],
      [-160, 10.8, 1], [-160, -10.8, 0], [-167.8, 20, 0], [-152.2, 20, 1], [-167.8, -20, 1], [-152.2, -20, 0],
      // Startgegend und Süden (Bild start-nachmittag)
      [-58, 106, 0], [-58, 130, 1], [-34, 106, 1], [-34, 130, 0], [-12, 106, 0], [-12, 130, 1], [12.2, 118, 1], [27.8, 118, 0],
      // Mitte und Osten (Bilder himmel-mittag, meer-nachmittag, strand-tag)
      [12.2, 10, 0], [12.2, -14, 1], [27.8, 10, 1], [27.8, -14, 0], [12.2, 34, 1], [27.8, 34, 0], [12.2, -38, 0], [27.8, -38, 1],
      [44, 10.8, 1], [44, -10.8, 0], [56, 10.8, 0], [56, -10.8, 1],
      [292.2, -14, 0], [292.2, -26, 1], [292.2, -38, 0], [292.2, -50, 1], [292.2, 10, 1], [292.2, -62, 0]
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
    var eichenPl = [], birkenPl = [], buschPl = [], grasPl = [], grasPl2 = [];
    var i = 0;
    function satz(liste, istBaum) {
      liste.forEach(function (p) {
        var x = p[0], z = p[1];
        if (!frei(x, z)) return;
        var s = 0.85 + ((i * 37) % 30) / 100;            // 0.85 bis 1.14, verschiedene Größen
        var ry = ((i * 53) % 628) / 100;
        if (istBaum) {
          // Art 0 = Eiche, Art 1 = Birke (dritter Eintrag im Platz)
          var platz = { x: x, y: 0.2, z: z, s: s, ry: ry };
          if (p[2] === 1) birkenPl.push(platz); else eichenPl.push(platz);
          // Ziergras-Büschel neben dem Baum, seitlich versetzt, auf dem Boden (y = 0.2);
          // bis zu zwei pro Baum, insgesamt höchstens 40 Stück (zwei InstancedMeshes à 20)
          var gl = grasPl.length + grasPl2.length >= 40 ? null : (grasPl.length < 20 ? grasPl : grasPl2);
          for (var k2 = 0; k2 < 2 && gl; k2++) {
            var ga = ry * 2.3 + k2 * Math.PI, gx = x + Math.cos(ga) * 1.15, gz = z + Math.sin(ga) * 1.15;
            if (frei(gx, gz)) { gl.push({ x: gx, y: 0.2, z: gz, s: 1.15 + ((i * 29 + k2 * 13) % 40) / 100, ry: ry + 1.7 + k2 }); if (gl.length >= 20) gl = null; }
          }
        } else {
          // Blühender Busch aus Blender: eine Figur pro Platz, Höhe 0.86, Unterkante leicht darunter
          buschPl.push({ x: x, y: 0.27, z: z, s: 0.95 * s, ry: ry });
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

    // Laubbäume aus Blender: Eiche (kräftig, dunkelgrün) und Birke (schlank, hellgrün)
    // – je ein InstancedMesh, alle Bäume einer Art teilen sich Geometrie und Material.
    function blaum(name, liste) {
      if (liste.length && window.SB_TEILE) SB_TEILE.modell(g, name, liste);
    }
    blaum("eiche", eichenPl);
    blaum("birke", birkenPl);
    // Blühende Büsche und Ziergras: je ein InstancedMesh, alle Stück teilen Geometrie und Material
    blaum("bluehbusch", buschPl);
    blaum("ziergras", grasPl, { schatten: false });
    if (grasPl2.length) blaum("ziergras", grasPl2, { schatten: false });
  }

  var warten = setInterval(function () { if (window.__SB_GAME && window.__SB_GAME.hud && window.__SB_GAME.world) { clearInterval(warten); start(window.__SB_GAME); } }, 200);
})();
