/* Sonnenbucht – echte Springbrunnen-Strahlen im Wasser der Stadt: ein
   durchgehender, oben auffächernder Wasserstrahl aus vielen kleinen
   hellen Tropfen, der immer läuft, plus weißer Schaumring unten.
   Alle Fontänen teilen sich Geometrie und Material (InstancedMesh),
   kein Hindernis, keine Tasten, kein Text – wirkt in allen Spielmodi. */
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
    var WY = wasser.position.y + 0.05;   // Wasser steht bei y = 0.02

    // ---- Konstruktoren aus der Szene abgreifen ----
    var k = {}, netz = null, gruppe = null;
    scene.traverse(function (o) {
      if (o.isGroup && !gruppe) gruppe = o.constructor;
      if (!o.isMesh || o.isInstancedMesh) return;
      var t = o.geometry.type; if (!k[t]) k[t] = o.geometry.constructor;
      if (!netz && o.material.type === "MeshStandardMaterial") netz = o;
    });
    var Inst = null;
    scene.traverse(function (o) { if (!Inst && o.isInstancedMesh) Inst = o.constructor; });
    if (!gruppe || !netz || !Inst || !k.SphereGeometry || !k.TorusGeometry) return false;

    // ---- Fontänen-Plätze: vor den Kameras himmel, meer, strand ----
    var plaetze = [
      // Nördlich der Brücke, direkt vor der Kamera "meer" (Blick nach -z)
      { x: 178, z: -30, h: 5.0 },
      // Östlich der Brücke im Fluss, nah am Ufer (Bilder himmel-mittag, meer-nachmittag)
      { x: 165, z: -19, h: 4.6 }, { x: 215, z: 15, h: 4.2 },
      // Flaches Wasser vor dem Strand, mittig vor der Kamera (Bild strand-tag)
      { x: 266, z: -20, h: 3.8 },
      // Östlicher Wasserlauf (Bilder innenstadt, strasse-nacht)
      { x: -290, z: 20, h: 4.2 }
    ];

    // ---- Teile je Fontäne: Strahl aus kleinen Tropfen + weißer Schaumring ----
    // Alle Fontänen zusammen in je einer Liste (geteilte Geometrie + Material).
    var LISTE = { tropfen: [], ring: [] };
    var NT = 52, NR = 8;   // Tropfen im Strahl (max. 60 je Fontäne), Schaumstücke
    plaetze.forEach(function (p, fi) {
      for (var i = 0; i < NT; i++) LISTE.tropfen.push({ f: fi, i: i });
      for (var j = 0; j < NR; j++) LISTE.ring.push({ f: fi, i: j });
    });

    function baue(art, masse, opac, emiss, emisI) {
      var liste = LISTE[art];
      var K = art === "ring" ? k.TorusGeometry : k.SphereGeometry;
      var geo = new (Function.prototype.bind.apply(K, [null].concat(masse)))();
      var mat = new netz.material.constructor({
        color: 0xffffff, roughness: 0.1, metalness: 0,
        transparent: true, opacity: opac, depthWrite: false,
        emissive: emiss, emissiveIntensity: emisI
      });
      var r = new Inst(geo, mat, liste.length);
      r.castShadow = false; r.receiveShadow = false;
      r.frustumCulled = false; r.userData.sbPerfSkip = true;
      scene.add(r);
      return { mesh: r, liste: liste };
    }
    // Kleine helle Wassertropfen und weißer Schaum
    var bTropfen = baue("tropfen", [1, 8, 6], 0.9, 0xbfeaff, 0.75);
    var bRing = baue("ring", [1, 0.22, 6, 20], 0.75, 0xffffff, 0.6);

    // ---- Animation: Strahl läuft immer, oben fächernd, Schaumring pulsiert ----
    var h = new gruppe();
    var t = 0;
    function setze(mesh, j, x, y, z, sx, sy, sz) {
      h.position.set(x, y, z);
      h.rotation.set(0, 0, 0);
      h.scale.set(sx, sy, sz);
      h.updateMatrix();
      mesh.setMatrixAt(j, h.matrix);
    }
    function animiere(b, rechner) {
      for (var j = 0; j < b.liste.length; j++) rechner(b.liste[j], j);
      b.mesh.instanceMatrix.needsUpdate = true;
    }

    // Tropfen: wandert im Kreis nach oben (u von 0 bis 1), wird am Grund
    // gebündelt und fächert oben weit auf; kleine Extraspritzer daneben.
    function bewegeTropfen(e, j) {
      var p = plaetze[e.f];
      var u = (t * 0.55 + e.i / NT + e.f * 0.37) % 1;
      var a = e.i * 2.3999 + e.f * 1.3;                 // verteilter Winkel
      var rad = 0.07 + 0.85 * u * u;                    // unten eng, oben weit
      var y = 4 * p.h * u * (1 - u) + 0.06;             // Parabel: hoch und wieder runter
      var sc = (0.2 + 0.06 * Math.sin(e.i * 1.9)) * (1 - 0.4 * u);
      sc *= Math.min(1, u * 8 + 0.25);                  // am Grund klein auftauchen
      setze(bTropfen.mesh, j, p.x + Math.cos(a) * rad, WY + y, p.z + Math.sin(a) * rad,
            sc, sc * 1.35, sc);
    }
    // Schaumring: weiße Kügelchen am Fuß, leicht nach außen pulsierend.
    function bewegeRing(e, j) {
      var p = plaetze[e.f];
      var a = (e.i / NR) * Math.PI * 2 + e.f * 0.7;
      var puls = 0.5 + 0.5 * Math.sin(t * 3.2 + e.i * 1.7 + e.f);
      var rad = 0.34 + 0.12 * puls;
      var sc = 0.15 + 0.06 * puls;
      setze(bRing.mesh, j, p.x + Math.cos(a) * rad, WY + 0.05, p.z + Math.sin(a) * rad,
            sc, sc * 0.7, sc);
    }
    plaetze.forEach(function (p, i) { p.ph = i * 0.55; });

    var altSim = g.sim;
    g.sim = function (dt) {
      var r = altSim.apply(this, arguments);
      t += Math.min(dt || 0.016, 0.05);
      animiere(bTropfen, bewegeTropfen);
      animiere(bRing, bewegeRing);
      return r;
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
