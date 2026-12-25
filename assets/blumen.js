/*
 * Sonnenbucht – Blumenbeete: bunte Blumen am Wegesrand.
 * Beete stehen an Gehwegen und auf Grünflächen (nie auf der Fahrbahn, nie in Gebäuden).
 * Keine Kollision, höchstens 40 Beete. Wenige InstancedMeshes, geteilte Geometrie
 * und Materialien – auch am Handy flüssig.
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

    // ---- Beete: feste Plätze am Rand von Gehwegen und Grünflächen ----
    var orte = [
      // Innenstadt: Hauptstraße (Bilder innenstadt-mittag/abend, strasse-nacht)
      [-122, 10.6], [-120, 10.6], [-118, 10.6], [-116, 10.6], [-114, 10.6], [-112, 10.6],
      [-122, -10.6], [-120, -10.6], [-118, -10.6], [-116, -10.6], [-114, -10.6], [-112, -10.6],
      [-92, 10.6], [-90, 10.6], [-88, 10.6], [-86, 10.6], [-84, 10.6], [-82, 10.6],
      [-92, -10.6], [-90, -10.6], [-88, -10.6], [-86, -10.6], [-84, -10.6], [-82, -10.6],
      // Startgegend (Bild start-nachmittag)
      [-56, 112], [-54, 112], [-52, 112], [-50, 112], [-48, 112],
      [-56, 128], [-54, 128], [-52, 128], [-50, 128], [-48, 128],
      // Mitte und Osten (Bilder himmel-mittag, meer-nachmittag, strand-tag)
      [10, 10], [12, 10], [28, 10], [30, 10],
      [10, -14], [12, -14], [28, -14], [30, -14],
      [40, 10.6], [42, 10.6], [44, 10.6], [46, 10.6], [48, 10.6], [50, 10.6],
      [40, -10.6], [42, -10.6], [44, -10.6], [46, -10.6], [48, -10.6], [50, -10.6],
      // Strandstraße
      [292.2, -16], [292.2, -24], [292.2, -32], [292.2, -40], [292.2, -48], [292.2, -56]
    ];

    // ---- Blumenbeete aufbauen: Erdbeet, grüne Büschel, bunte Blüten ----
    var beetPl = [], buschPl = [], bluetenPl = [];
    var bueschel = [0x3e9c4a, 0x58b85a, 0x74c964];
    var farben = [0xff3b5c, 0xffd21f, 0xff7a1f, 0xe93bd8];   // Rot, Gelb, Orange, Pink
    var i = 0;
    if (orte.length > 40) orte = orte.slice(0, 40);
    orte.forEach(function (p) {
      var x = p[0], z = p[1];
      if (!frei(x, z)) return;
      var s = 0.9 + ((i * 37) % 25) / 100;                    // 0.9 bis 1.14
      var ry = ((i * 53) % 628) / 100;
      // Erdbeet: flache braune Scheibe
      beetPl.push({ x: x, y: 0.04, z: z, sx: 1.15 * s, sy: 0.12, sz: 1.15 * s, ry: ry, farbe: 0x6b4a2b });
      // Grüne Büschel: drei Kugeln
      var fb = bueschel[i % bueschel.length];
      buschPl.push({ x: x, y: 0.22 * s, z: z, sx: 0.5 * s, sy: 0.34 * s, sz: 0.5 * s, ry: ry, farbe: fb });
      buschPl.push({ x: x + 0.34 * s, y: 0.18 * s, z: z + 0.18 * s, sx: 0.36 * s, sy: 0.26 * s, sz: 0.36 * s, ry: ry + 1, farbe: bueschel[(i + 1) % bueschel.length] });
      buschPl.push({ x: x - 0.28 * s, y: 0.17 * s, z: z - 0.22 * s, sx: 0.34 * s, sy: 0.24 * s, sz: 0.34 * s, ry: ry + 2, farbe: bueschel[(i + 2) % bueschel.length] });
      // Bunte Blüten: sieben kleine Kugeln über den Büscheln, gut sichtbar
      var f = farben[i % farben.length];
      for (var b = 0; b < 7; b++) {
        var a = ry + b * 0.898;
        var rr = b < 4 ? 0.34 : 0.16;
        bluetenPl.push({
          x: x + Math.cos(a) * rr * s, y: (0.5 + (b % 3) * 0.1) * s, z: z + Math.sin(a) * rr * s,
          sx: 0.17 * s, sy: 0.17 * s, sz: 0.17 * s, ry: a, farbe: b % 2 ? f : farben[(i + 1) % farben.length]
        });
      }
      i++;
    });

    // ---- InstancedMeshes bauen: geteilte Geometrie, Farbe pro Stück ----
    function farbig(art, masse, plaetze) {
      if (!plaetze.length) return;
      var r = T.viele(art, masse, 0xffffff, plaetze);
      var C = r.material.color.constructor;
      var cc = new C();
      plaetze.forEach(function (p, j) { r.setColorAt(j, cc.setHex(p.farbe)); });
      r.instanceColor.needsUpdate = true;
    }
    farbig("CylinderGeometry", [1, 1, 1, 10], beetPl);
    farbig("SphereGeometry", [1, 8, 6], buschPl);
    farbig("SphereGeometry", [1, 8, 6], bluetenPl);

    // ---- Blumenbeete auch auf der Rückseite der Innenstadt-Gebäude ----
    // (Kamera blickt dort von +x nach -x, Bild innenstadt-mittag)
    var rücken = [
      [-135, 22.5], [-131, 22.5], [-127, 22.5], [-123, 22.5],
      [-114, 22.5], [-110, 22.5], [-106, 22.5], [-102, 22.5],
      [-94, 22.5], [-90, 22.5], [-86, 22.5], [-82, 22.5],
      [-76, 22.5], [-72, 22.5], [-68, 22.5], [-64, 22.5],
      [-135, -22.5], [-131, -22.5], [-127, -22.5], [-123, -22.5],
      [-114, -22.5], [-110, -22.5], [-106, -22.5], [-102, -22.5],
      [-94, -22.5], [-90, -22.5], [-86, -22.5], [-82, -22.5],
      [-76, -22.5], [-72, -22.5], [-68, -22.5], [-64, -22.5]
    ];
    var beet2 = [], busch2 = [], blüte2 = [];
    rücken.forEach(function (p, j) {
      var x = p[0], z = p[1];
      if (!frei(x, z)) return;
      var s = 0.9 + ((j * 41) % 25) / 100;
      var ry = ((j * 59) % 628) / 100;
      beet2.push({ x: x, y: 0.04, z: z, sx: 1.15 * s, sy: 0.12, sz: 1.15 * s, ry: ry, farbe: 0x6b4a2b });
      var fb = bueschel[j % bueschel.length];
      busch2.push({ x: x, y: 0.22 * s, z: z, sx: 0.5 * s, sy: 0.34 * s, sz: 0.5 * s, ry: ry, farbe: fb });
      busch2.push({ x: x + 0.34 * s, y: 0.18 * s, z: z + 0.18 * s, sx: 0.36 * s, sy: 0.26 * s, sz: 0.36 * s, ry: ry + 1, farbe: bueschel[(j + 1) % bueschel.length] });
      busch2.push({ x: x - 0.28 * s, y: 0.17 * s, z: z - 0.22 * s, sx: 0.34 * s, sy: 0.24 * s, sz: 0.34 * s, ry: ry + 2, farbe: bueschel[(j + 2) % bueschel.length] });
      var f = farben[j % farben.length];
      for (var b = 0; b < 7; b++) {
        var a = ry + b * 0.898;
        var rr = b < 4 ? 0.34 : 0.16;
        blüte2.push({
          x: x + Math.cos(a) * rr * s, y: (0.5 + (b % 3) * 0.1) * s, z: z + Math.sin(a) * rr * s,
          sx: 0.17 * s, sy: 0.17 * s, sz: 0.17 * s, ry: a, farbe: b % 2 ? f : farben[(j + 1) % farben.length]
        });
      }
    });
    farbig("CylinderGeometry", [1, 1, 1, 10], beet2);
    farbig("SphereGeometry", [1, 8, 6], busch2);
    farbig("SphereGeometry", [1, 8, 6], blüte2);
  }

  var warten = setInterval(function () { if (window.__SB_GAME && window.__SB_GAME.hud && window.__SB_GAME.world) { clearInterval(warten); start(window.__SB_GAME); } }, 200);
})();
