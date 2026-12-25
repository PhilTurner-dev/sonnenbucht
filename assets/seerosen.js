/* Sonnenbucht – Seerosen am Ufer: Blätter mit rosa und weißen Blüten,
   die auf dem Wasser leicht schaukeln. Höchstens 40 Stück, geteilte
   Geometrie und Materialien, kein Hindernis – Schwimmen bleibt frei. */
(function () {
  "use strict";

  function start(g) {
    var c = g.world.city, scene = g.world.scene;

    // ---- Wasser-Fläche finden (Shader-Plane mit uShallow) ----
    var wasser = null;
    scene.traverse(function (o) {
      if (!wasser && o.isMesh && o.material && o.material.isShaderMaterial &&
          o.material.uniforms && o.material.uniforms.uShallow) wasser = o;
    });
    if (!wasser) return false;
    var WY = wasser.position.y + 0.07;   // Wasser steht bei y = 0.02

    // ---- Konstruktoren aus der Szene abgreifen ----
    var k = {}, netz = null, gruppe = null;
    scene.traverse(function (o) {
      if (o.isGroup && !gruppe) gruppe = o.constructor;
      if (!o.isMesh || o.isInstancedMesh) return;
      var t = o.geometry.type; if (!k[t]) k[t] = o.geometry.constructor;
      if (!netz && o.material.type === "MeshStandardMaterial") netz = o;
    });
    if (!gruppe || !netz || !k.CylinderGeometry || !k.SphereGeometry) return false;
    var Mat = netz.material.constructor, Inst = null, M4 = netz.matrix.constructor;
    scene.traverse(function (o) { if (!Inst && o.isInstancedMesh) Inst = o.constructor; });
    if (!Inst) return false;

    // ---- Prüfhelfer: nur echtes, flaches Wasser, nie Land, Brücken oder Gebäude ----
    function imZn(x, z, ids) {
      return c.zones.some(function (zn) {
        if (ids.indexOf(zn.id) < 0) return false;
        return (zn.rects || []).some(function (r) { return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ; });
      });
    }
    var FEST = ["mainland", "beach", "port", "pier-main", "pier-beach", "airport",
                "bridge-west", "bridge-m", "bridge-n", "bridge-s", "bridge-port"];
    function fest(x, z) { return imZn(x, z, FEST); }
    function gestört(x, z) {
      var r = c.roads || [];
      for (var i = 0; i < r.length; i++) {
        var d = r[i], dx = d.x2 - d.x1, dz = d.z2 - d.z1, L2 = dx * dx + dz * dz || 1;
        var t = Math.max(0, Math.min(1, ((x - d.x1) * dx + (z - d.z1) * dz) / L2));
        if (Math.hypot(x - (d.x1 + t * dx), z - (d.z1 + t * dz)) < d.w / 2 + 3) return true;
      }
      return (c.boxes || []).some(function (b) { return x > b.minX - 2 && x < b.maxX + 2 && z > b.minZ - 2 && z < b.maxZ + 2; });
    }

    // ---- Kandidaten: Uferstreifen in Seen, Flüssen und am Strand ----
    var streifen = [
      // Strand: flaches Wasser vor dem Sandstrand (Bild strand-tag)
      { x0: 258, x1: 269, z0: -230, z1: 230, step: 7 },
      // Fluss unter der mittleren Brücke (Bilder himmel-mittag, meer-nachmittag)
      { x0: 92, x1: 268, z0: -26, z1: -17, step: 7 },
      { x0: 92, x1: 268, z0: 17, z1: 26, step: 7 },
      // Westlicher Wasserlauf
      { x0: -338, x1: -252, z0: -28, z1: -17, step: 8 },
      { x0: -338, x1: -252, z0: 17, z1: 28, step: 8 }
    ];
    var seen = [];
    streifen.forEach(function (s) {
      for (var z = s.z0; z <= s.z1; z += s.step)
        for (var x = s.x0; x <= s.x1; x += s.step)
          seen.push([x + (Math.random() - 0.5) * 4, z + (Math.random() - 0.5) * 4]);
    });
    // Mischen, damit nicht immer zuerst nur das eine Ufer bepflanzt wird
    for (var s2 = seen.length - 1; s2 > 0; s2--) {
      var t2 = Math.floor(Math.random() * (s2 + 1)), tmp = seen[s2]; seen[s2] = seen[t2]; seen[t2] = tmp;
    }

    // ---- Plätze wählen: nahe am Ufer, Abstand zueinander, max. 40 ----
    var plaetze = [];
    for (var i = 0; i < seen.length && plaetze.length < 40; i++) {
      var p = seen[i], x = p[0], z = p[1];
      if (fest(x, z) || gestört(x, z)) continue;
      var nah = false;
      for (var d = 1; d <= 5 && !nah; d++)
        nah = fest(x + d, z) || fest(x - d, z) || fest(x, z + d) || fest(x, z - d);
      if (!nah) continue;
      var ok = true;
      for (var j = 0; j < plaetze.length; j++)
        if (Math.hypot(plaetze[j].x - x, plaetze[j].z - z) < 3.2) { ok = false; break; }
      if (ok) plaetze.push({ x: x, z: z, ry: ((i * 53) % 628) / 100, s: 0.85 + ((i * 37) % 30) / 100, ph: (i * 1.7) % 6.28 });
    }
    // ---- Rest: überall am Ufer auffüllen, bis Höchstzahl 40 ----
    for (var u = 0; u < seen.length && plaetze.length < 40; u++) {
      var q = seen[u], qx = q[0], qz = q[1];
      if (fest(qx, qz) || gestört(qx, qz)) continue;
      var nahq = false;
      for (var dq = 1; dq <= 5 && !nahq; dq++)
        nahq = fest(qx + dq, qz) || fest(qx - dq, qz) || fest(qx, qz + dq) || fest(qx, qz - dq);
      if (!nahq) continue;
      var okq = true;
      for (var jq = 0; jq < plaetze.length; jq++)
        if (Math.hypot(plaetze[jq].x - qx, plaetze[jq].z - qz) < 3.2) { okq = false; break; }
      if (okq) plaetze.push({ x: qx, z: qz, ry: ((u * 53) % 628) / 100, s: 0.85 + ((u * 37) % 30) / 100, ph: (u * 1.7) % 6.28 });
    }
    // ---- Bildpunkte: immer Seerosen vor den Kameras (strand, meer, himmel) ----
    var bild = [[266, -46], [266, -34], [267, -56], [265, -26], [266, -66],
                // Vor der Kamera "himmel": Wasser hinter der Brücke, nah am Ufer
                [176, -21], [184, -23], [192, -19], [168, -25], [200, -23], [208, -19],
                [176, -33], [188, -35], [200, -33], [214, -27], [168, -35],
                // Ostufer im Meer (Bild meer-nachmittag): direkt am Strandrand
                [501, -60], [501, -75], [501, -90], [501, -105], [501, -45],
                [501, 40], [501, 60], [501, 80], [501, 100]];
    bild.forEach(function (b, idx) {
      var x = b[0], z = b[1];
      if (fest(x, z) || gestört(x, z)) return;
      var nahb = false;
      for (var db = 1; db <= 5 && !nahb; db++)
        nahb = fest(x + db, z) || fest(x - db, z) || fest(x, z + db) || fest(x, z - db);
      if (!nahb) return;
      plaetze.push({ x: x, z: z, ry: ((idx * 53) % 628) / 100, s: 0.95 + ((idx * 37) % 25) / 100, ph: (idx * 1.7) % 6.28 });
    });
    if (!plaetze.length) return false;

    // ---- Teile je Platz: großes Blatt, kleines Blatt, Blütenkranz, Herz ----
    var gruen = [0x2f9e4f, 0x3fb25a, 0x27883f, 0x55bf63];
    var rosa = [0xff7eb6, 0xff5c9e], weiß = [0xfff6fb, 0xffffff];
    var gruppen = plaetze.map(function (p, idx) {
      var s = p.s, bx = p.x + Math.cos(p.ry) * 0.15 * s, bz = p.z + Math.sin(p.ry) * 0.15 * s;
      var f = (idx % 2 ? rosa : weiß)[idx % 2];
      var teile = [
        { dx: 0, dz: 0, y: 0, sx: 1.05 * s, sy: 0.07, sz: 1.05 * s, ry: p.ry, art: "blatt" },
        { dx: Math.cos(p.ry + 2) * 0.95 * s, dz: Math.sin(p.ry + 2) * 0.95 * s, y: 0,
          sx: 0.6 * s, sy: 0.06, sz: 0.6 * s, ry: p.ry + 1, art: "blatt" },
        { dx: 0, dz: 0, y: 0.13 * s, sx: 0.1 * s, sy: 0.08 * s, sz: 0.1 * s, ry: 0, art: "herz", farbe: 0xffd23f }
      ];
      for (var b = 0; b < 6; b++) {
        var a = p.ry + b * 1.047;
        teile.push({ dx: bx + Math.cos(a) * 0.2 * s - p.x, dz: bz + Math.sin(a) * 0.2 * s - p.z,
          y: 0.09 * s, sx: 0.17 * s, sy: 0.11 * s, sz: 0.17 * s, ry: a, art: "blüte", farbe: f });
      }
      return teile;
    });

    // ---- InstancedMeshes je Teilart: geteilte Geometrie, Farbe pro Stück ----
    function baue(art, masse) {
      var liste = [], farben = [];
      plaetze.forEach(function (p, idx) {
        gruppen[idx].forEach(function (t) {
          if (t.art !== art) return;
          liste.push({ pl: idx, t: t });
          farben.push(t.farbe || gruen[idx % gruen.length]);
        });
      });
      if (!liste.length) return null;
      var geo = new (Function.prototype.bind.apply(k[art === "blatt" ? "CylinderGeometry" : "SphereGeometry"], [null].concat(masse)))();
      var mat = new Mat({ color: 0xffffff, roughness: art === "blatt" ? 0.55 : 0.4 });
      var r = new Inst(geo, mat, liste.length);
      var cc = new netz.material.color.constructor();
      var hh = new gruppe();
      liste.forEach(function (e, j) {
        var p = plaetze[e.pl], tt = e.t;
        hh.position.set(p.x + tt.dx, WY + tt.y, p.z + tt.dz);
        hh.rotation.set(0, tt.ry, 0);
        hh.scale.set(tt.sx, tt.sy, tt.sz);
        hh.updateMatrix();
        r.setMatrixAt(j, new M4().copy(hh.matrix));
        r.setColorAt(j, cc.setHex(farben[j]));
      });
      r.instanceColor.needsUpdate = true;
      r.castShadow = false; r.receiveShadow = art === "blatt";
      r.frustumCulled = false; r.userData.sbPerfSkip = true;
      scene.add(r);
      return { mesh: r, liste: liste };
    }
    var blatt = baue("blatt", [1, 1, 1, 12]);
    var blüte = baue("blüte", [1, 8, 6]);
    var herz = baue("herz", [1, 8, 6]);
    if (!blatt) return false;

    // ---- Sanftes Schaukeln: Kippen und Heben, jede Gruppe eigene Phase ----
    var h = new gruppe();
    var t = 0;
    function wippe(b) {
      if (!b) return;
      for (var j = 0; j < b.liste.length; j++) {
        var e = b.liste[j], p = plaetze[e.pl], tt = e.t;
        var a = Math.sin(t * 1.3 + p.ph) * 0.06, bb = Math.cos(t * 1.1 + p.ph * 1.7) * 0.06;
        h.position.set(p.x + tt.dx, WY + tt.y + Math.sin(t * 1.6 + p.ph) * 0.035, p.z + tt.dz);
        h.rotation.set(a, tt.ry, bb);
        h.scale.set(tt.sx, tt.sy, tt.sz);
        h.updateMatrix();
        b.mesh.setMatrixAt(j, h.matrix);
      }
      b.mesh.instanceMatrix.needsUpdate = true;
    }

    var altSim = g.sim;
    g.sim = function (dt) {
      var r = altSim.apply(this, arguments);
      t += Math.min(dt || 0.016, 0.05);
      wippe(blatt); wippe(blüte); wippe(herz);
      return r;
    };
    return true;
  }

  var warten = setInterval(function () {
    if (!window.__SB_GAME || !window.__SB_GAME.hud || !window.__SB_GAME.world) return;
    clearInterval(warten);
    if (start(window.__SB_GAME)) return;
    // Wasser noch nicht fertig: später erneut versuchen
    var k = 0, nach = setInterval(function () {
      if (start(window.__SB_GAME) || ++k > 30) clearInterval(nach);
    }, 500);
  }, 200);
})();
