/*
 * Sonnenbucht – Wald, Wildtiere, Holz und Baumhäuser (alle Modi)
 * Erweiterung für life-mode.js (window.__SB_LIFE_PLUS). Tiere und Pflanzen kommen aus tiere.js und wildtiere.js,
 * Eiche und Birke aus teile.js.
 *
 *  - Neues Stück Land südlich der Stadt, erreichbar über den Weg zwischen Schule und Jobzentrum.
 *  - Bäume fällen gibt Holz. Für jeden gefällten Baum wächst gleich ein neuer nach.
 *  - Vier alte Eichen tragen je ein Baumhaus in vier Ausbaustufen, oben begehbar, mit Rutsche.
 *  - Kleine Bauten stellt man frei auf. Wildtiere kann man beobachten und im Naturbuch sammeln, nie verletzen.
 */
(function () {
  "use strict";

  var T = window.__SB_TIERE, PI = Math.PI;
  var W = { x0: -244, x1: -58, z0: 259, z1: 352 }, WEG_X = -183, LICHT = { x: -183, z: 300, r: 14 }, TEICH = { x: -112, z: 304, r: 9 };
  var EICHEN = [{ x: -217, z: 287 }, { x: -208, z: 333 }, { x: -152, z: 331 }, { x: -92, z: 332 }];
  var HOLZ_BAUM = 4, NACH = 150, KRAFT = 3, MAX_BAU = 40, HOLZ_MAX = 999;
  var PH = 2.9; // Höhe der Baumhaus-Plattform
  var STUFEN = [
    { name: "Plattform und Leiter", holz: 8, info: "Damit kommst du hinauf in die Krone." },
    { name: "Wände und Dach", holz: 12, info: "Ein gemütliches Häuschen mit Fenstern." },
    { name: "Rutsche", holz: 8, info: "Der schnellste Weg nach unten." },
    { name: "Lichter und Ausguck", holz: 10, info: "Lichterkette, Fahne und Fernrohr." }
  ];
  var DAECHER = [0xd5402b, 0x3a7ec8, 0x3c9a4a, 0xf2a33a, 0x8a4fa8];

  // Eigene Bauten: Teile wie bei den Möbeln, Vorderseite nach −z; r = halbe Grundfläche
  var H1 = 0x9a6a42, H2 = 0xc99a68, H3 = 0x7d5330;
  var BAUTEN = [
    { id: "zaun", name: "Zaun", holz: 1, icon: "🪵", h: 0.9, r: [1, 0.12], teile: [[0.14, 0.95, 0.14, -0.9, 0, 0, H3], [0.14, 0.95, 0.14, 0.9, 0, 0, H3], [1.95, 0.1, 0.07, 0, 0.35, 0, H2], [1.95, 0.1, 0.07, 0, 0.7, 0, H2]] },
    { id: "bank", name: "Baumbank", holz: 2, icon: "🪑", h: 0.5, r: [0.85, 0.3], teile: [[1.7, 0.12, 0.5, 0, 0.4, 0, H2], [0.3, 0.4, 0.4, -0.6, 0, 0, H3], [0.3, 0.4, 0.4, 0.6, 0, 0, H3]] },
    { id: "tisch", name: "Picknicktisch", holz: 4, icon: "🧺", h: 0.8, r: [1, 0.95], teile: [[2, 0.1, 0.9, 0, 0.72, 0, H2], [0.12, 0.72, 0.7, -0.75, 0, 0, H3], [0.12, 0.72, 0.7, 0.75, 0, 0, H3], [2, 0.08, 0.32, 0, 0.42, -0.78, H2], [2, 0.08, 0.32, 0, 0.42, 0.78, H2], [0.1, 0.42, 1.7, -0.75, 0, 0, H1], [0.1, 0.42, 1.7, 0.75, 0, 0, H1], [0.4, 0.2, 0.3, 0.3, 0.82, 0, 0xd8a860], [0.42, 0.04, 0.32, 0.3, 1.02, 0, 0xd5402b]] },
    { id: "feuer", name: "Lagerfeuer", holz: 3, icon: "🔥", h: 0.4, r: [0.7, 0.7], teile: [[1, 0.16, 0.16, 0, 0.06, 0, H3, 0, 0.18], [0.16, 0.16, 1, 0, 0.14, 0, H1, 0.18, 0], [0.3, 0.55, 0.3, 0, 0.2, 0, 0xff8a1f], [0.17, 0.8, 0.17, 0.03, 0.2, 0.03, 0xffe14a], [0.26, 0.18, 0.22, -0.55, 0, 0, 0x9aa09a], [0.26, 0.18, 0.22, 0.55, 0, 0, 0x86908a], [0.22, 0.18, 0.26, 0, 0, -0.55, 0x9aa09a], [0.22, 0.18, 0.26, 0, 0, 0.55, 0x86908a], [0.24, 0.16, 0.24, -0.4, 0, 0.4, 0x86908a], [0.24, 0.16, 0.24, 0.4, 0, -0.4, 0x9aa09a]] },
    { id: "laterne", name: "Waldlaterne", holz: 2, icon: "🏮", h: 1.8, r: [0.22, 0.22], teile: [[0.12, 1.7, 0.12, 0, 0, 0, H3], [0.4, 0.07, 0.1, 0.15, 1.62, 0, H3], [0.22, 0.3, 0.22, 0.28, 1.24, 0, 0xffe07a], [0.28, 0.05, 0.28, 0.28, 1.54, 0, 0x33424a], [0.28, 0.05, 0.28, 0.28, 1.2, 0, 0x33424a]] },
    { id: "vogelhaus", name: "Vogelhäuschen", holz: 2, icon: "🐦", h: 1.6, r: [0.3, 0.3], teile: [[0.1, 1.3, 0.1, 0, 0, 0, H3], [0.6, 0.06, 0.5, 0, 1.3, 0, H1], [0.34, 0.34, 0.3, 0, 1.36, 0.05, H2], [0.12, 0.12, 0.02, 0, 1.48, -0.105, 0x2a1c18], [0.34, 0.05, 0.5, -0.12, 1.76, 0.03, 0xd5402b, 0, 0.6], [0.34, 0.05, 0.5, 0.12, 1.76, 0.03, 0xd5402b, 0, -0.6]] },
    { id: "igelhaus", name: "Igelhaus", holz: 2, icon: "🦔", h: 0.6, r: [0.55, 0.45], teile: [[1, 0.42, 0.8, 0, 0, 0, H2], [0.32, 0.26, 0.04, 0.15, 0, -0.4, 0x2a1c18], [1.15, 0.08, 0.95, 0, 0.42, 0, H3], [0.6, 0.12, 0.5, -0.15, 0.5, 0, 0xc9803a], [0.3, 0.1, 0.35, 0.25, 0.5, 0.1, 0x8a9a3c]] },
    { id: "futter", name: "Futterkrippe", holz: 4, icon: "🦌", h: 1.6, r: [0.9, 0.5], teile: [[0.12, 1.6, 0.12, -0.8, 0, 0, H3], [0.12, 1.6, 0.12, 0.8, 0, 0, H3], [1.5, 0.35, 0.6, 0, 0.6, 0, H2], [1.35, 0.2, 0.5, 0, 0.9, 0, 0xd8c45a], [1.9, 0.07, 0.7, 0, 1.62, -0.24, 0x6a7a4a, -0.5], [1.9, 0.07, 0.7, 0, 1.62, 0.24, 0x5a6a3e, 0.5]] },
    { id: "schaukel", name: "Schaukel", holz: 5, icon: "🎠", h: 2.4, r: [1.3, 0.6], teile: [[0.13, 2.4, 0.13, -1.15, 0, -0.4, H3, 0.17], [0.13, 2.4, 0.13, -1.15, 0, 0.4, H3, -0.17], [0.13, 2.4, 0.13, 1.15, 0, -0.4, H3, 0.17], [0.13, 2.4, 0.13, 1.15, 0, 0.4, H3, -0.17], [2.5, 0.14, 0.14, 0, 2.3, 0, H1], [0.03, 1.8, 0.03, -0.35, 0.55, 0, 0xe8dcc0], [0.03, 1.8, 0.03, 0.35, 0.55, 0, 0xe8dcc0], [0.85, 0.07, 0.32, 0, 0.5, 0, 0xffb02e]] },
    { id: "tipi", name: "Ast-Tipi", holz: 6, icon: "⛺", h: 2.2, r: [1.1, 1.1], teile: [[0.12, 2.7, 0.12, -0.55, 0, -0.55, H3, 0.38, -0.38], [0.12, 2.7, 0.12, 0.55, 0, -0.55, H1, 0.38, 0.38], [0.12, 2.7, 0.12, -0.55, 0, 0.55, H1, -0.38, -0.38], [0.12, 2.7, 0.12, 0.55, 0, 0.55, H3, -0.38, 0.38], [1.5, 1.9, 0.08, 0, 0, 0.62, 0x5fa04e, -0.36], [0.08, 1.9, 1.5, -0.62, 0, 0, 0x4f8f42, 0, -0.36], [0.08, 1.9, 1.5, 0.62, 0, 0, 0x6aae58, 0, 0.36], [1.2, 0.06, 1.1, 0, 0, 0, 0xe0654a]] },
    { id: "huette", name: "Waldhütte", holz: 14, icon: "🛖", h: 2.6, r: [1.7, 1.4], teile: [[3.3, 0.15, 2.7, 0, 0, 0, H3], [3.2, 2, 0.14, 0, 0.15, 1.2, H2], [0.14, 2, 2.5, -1.53, 0.15, 0, H1], [0.14, 2, 2.5, 1.53, 0.15, 0, H1], [1.05, 2, 0.14, -1.05, 0.15, -1.2, H2], [1.05, 2, 0.14, 1.05, 0.15, -1.2, H2], [1.1, 0.35, 0.14, 0, 1.8, -1.2, H2], [0.95, 1.65, 0.06, 0, 0.15, -1.17, 0x2f5d50], [0.6, 0.6, 0.04, -1.05, 0.95, -1.29, 0xbfe6f2], [0.6, 0.6, 0.04, 1.05, 0.95, -1.29, 0xbfe6f2], [3.7, 0.12, 1.8, 0, 2.42, -0.72, 0x8a4a34, -0.5], [3.7, 0.12, 1.8, 0, 2.42, 0.72, 0x7a3f2c, 0.5], [0.4, 0.9, 0.4, 0.9, 2.4, 0.5, 0x9aa09a]] }
  ];
  function bauteil(id) { for (var i = 0; i < BAUTEN.length; i++) if (BAUTEN[i].id === id) return BAUTEN[i]; return null; }
  var BUCH = ["reh", "fuchs", "hase", "eichhoernchen", "igel", "eule", "rotkehlchen", "blaumeise", "amsel", "ente", "frosch", "schmetterling", "moewe"];
  var WO = { moewe: "Am Strand im Osten", ente: "Am Waldteich", frosch: "Am Waldteich", schmetterling: "Auf der Lichtung", eule: "Auf einem alten Baumstamm im Wald", igel: "Im Unterholz", eichhoernchen: "Im Wald und in den Parks" };

  function zahl(v, def, lo, hi) { return typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; }
  function stand(roh) {
    var s = { holz: 0, bauten: [], haus: [], buch: [], fertig: false };
    roh = roh && typeof roh === "object" ? roh : {};
    s.holz = Math.floor(zahl(roh.holz, 0, 0, HOLZ_MAX));
    if (Array.isArray(roh.bauten)) roh.bauten.slice(0, MAX_BAU).forEach(function (b) { if (b && bauteil(b.id) && isFinite(b.x) && isFinite(b.z)) s.bauten.push({ id: b.id, x: zahl(b.x, WEG_X, W.x0 + 2, W.x1 - 2), z: zahl(b.z, 300, W.z0 + 2, W.z1 - 2), r: Math.floor(zahl(b.r, 0, 0, 3)) }); });
    EICHEN.forEach(function (e, i) { var h = Array.isArray(roh.haus) && roh.haus[i] || {}; s.haus.push({ stufe: Math.floor(zahl(h.stufe, 0, 0, STUFEN.length)), dach: Math.floor(zahl(h.dach, 0, 0, DAECHER.length - 1)) }); });
    if (Array.isArray(roh.buch)) s.buch = BUCH.filter(function (b) { return roh.buch.indexOf(b) >= 0; });
    s.fertig = roh.fertig === true;
    return s;
  }

  // ====================================================================
  // Gelände
  // ====================================================================
  var A = null, S = { baeume: [], solids: [], fest: [], gruppen: [], scharen: {}, haus: [], bauten: null, bau: null, oben: null, fall: [], alles: [], tick: 0, hinweis: null };
  function ws() { return A.st().wald; }
  // Feste Zufallszahlen: Der Wald sieht immer gleich aus
  var saat = 7; function zf() { saat = (saat * 16807) % 2147483647; return saat / 2147483647; }
  function imWald(x, z, rand) { rand = rand || 0; return x > W.x0 + rand && x < W.x1 - rand && z > W.z0 + rand && z < W.z1 - rand; }
  function abstandStrecke(x, z, a) { var dx = a[2] - a[0], dz = a[3] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
  var WEGE = [[WEG_X, 218, WEG_X, 290], [WEG_X, 300, -122, 302], [WEG_X, 300, -212, 290], [WEG_X, 300, -203, 326], [WEG_X, 300, -157, 324], [-122, 304, -97, 324]];
  function offen(x, z, rand) {
    return Math.hypot(x - LICHT.x, z - LICHT.z) > LICHT.r + rand && Math.hypot(x - TEICH.x, z - TEICH.z) > TEICH.r + 1.5 + rand &&
      EICHEN.every(function (e) { return Math.hypot(x - e.x, z - e.z + 1.5) > 8 + rand; }) && WEGE.every(function (w) { return abstandStrecke(x, z, w) > 1.7 + rand; });
  }
  function still(art, plaetze) {
    if (!plaetze.length) return;
    var s = T.schar(A.g.world.scene, art, plaetze.length); s.mesh.castShadow = false;
    plaetze.forEach(function (p, i) { var fs = T.arten[art].farben; p.farbe = p.farbe === undefined ? fs[i % fs.length] : p.farbe; s.setze(i, p); }); s.fertig(plaetze.length);
    S.alles.push(s.mesh);
    return s;
  }
  function gelaende() {
    var B = A.boden, p = [], g = A.g, city = g.world.city, cx = (W.x0 + W.x1) / 2, cz = (W.z0 + W.z1) / 2;
    city.zones.push({ id: "wald", wald: true, bridge: false, rects: [{ minX: W.x0, maxX: W.x1, minZ: W.z0, maxZ: W.z1 }] });
    // Färbt den Wald auf den Karten grün
    city.patches.push({ kind: "park", minX: W.x0, maxX: W.x1, minZ: W.z0, maxZ: W.z1 });
    // Boden: Sandkante, Waldboden, hellere Flecken
    p.push([W.x1 - W.x0 + 3, 1.2, W.z1 - 259.6, cx, B - 1.3, (W.z1 + 259.6) / 2 + 0.7, 0xd9c79a], [W.x1 - W.x0, 1.2, W.z1 - 258.5, cx, B - 1.22, (W.z1 + 258.5) / 2, 0x6a9a4c]);
    var hoehe = 0;
    function weg(a, breit) {
      // Ein glattes Band je Strecke, darauf ein paar hellere Trittstellen
      var dx = a[2] - a[0], dz = a[3] - a[1], l = Math.hypot(dx, dz), ry = Math.atan2(dx, dz), n = Math.floor(l / 3.2);
      p.push([breit, 0.05, l + breit * 0.7, a[0] + dx / 2, B + 0.03 + (hoehe++) * 0.004, a[1] + dz / 2, 0xc2a273, 0, 0, ry]);
      for (var i = 0; i < n; i++) { var t = (i + 0.3 + 0.5 * zf()) / n, q = (zf() - 0.5) * breit * 0.45, g = 0.45 + 0.35 * zf(); p.push([g, 0.05, g * 0.8, a[0] + dx * t + Math.cos(ry) * q, B + 0.07, a[1] + dz * t - Math.sin(ry) * q, 0xd2b68a, 0, 0, ry + (zf() - 0.5) * 0.8]); }
    }
    WEGE.forEach(function (w, i) { weg(w, i ? 1.7 : 2.5); });
    // Runde Flächen: gedrehte Rechtecke ergeben zusammen ein 20-Eck
    function scheibe(x, z, r, y, h, f) { for (var i = 0; i < 10; i++) p.push([2 * r * Math.cos(PI / 20), h, 2 * r * Math.sin(PI / 20) + 0.01, x, y, z, f, 0, 0, i * PI / 10]); }
    scheibe(LICHT.x, LICHT.z, LICHT.r, B - 0.02, 0.05, 0x8cc063); scheibe(TEICH.x, TEICH.z, TEICH.r + 0.9, B - 0.02, 0.055, 0xc9b488); scheibe(TEICH.x, TEICH.z, TEICH.r, B - 0.02, 0.08, 0x4aa6c4); scheibe(TEICH.x, TEICH.z, TEICH.r * 0.6, B - 0.02, 0.09, 0x3a93b6);
    // Tor am Waldrand und Werkbank auf der Lichtung
    [-1.9, 1.9].forEach(function (d) { p.push([0.32, 3.4, 0.32, WEG_X + d, B, 261, H3]); }); p.push([4.6, 0.3, 0.36, WEG_X, B + 3.4, 261, H1]);
    [-1, 1].forEach(function (d) { p.push([0.12, 0.5, 0.12, WEG_X + d * 1.1, B + 2.95, 261, H3]); });
    var schild = A.schild("WALD", 3, 0.75, WEG_X, B + 2.72, 260.8, PI, "#3c7a35"); g.world.scene.add(schild);
    var wx = LICHT.x + 5.5, wz = LICHT.z - 7.5; S.werk = { x: wx, z: wz };
    p.push([2, 0.12, 0.8, wx, B + 0.8, wz, H2], [0.14, 0.8, 0.6, wx - 0.85, B, wz, H3], [0.14, 0.8, 0.6, wx + 0.85, B, wz, H3], [0.5, 0.12, 0.2, wx - 0.5, B + 0.92, wz, H1], [0.5, 0.05, 0.07, wx + 0.4, B + 0.92, wz, 0xd5402b], [0.2, 0.06, 0.24, wx + 0.7, B + 0.92, wz, 0xaab4be], [2.6, 0.1, 1.5, wx, B + 2.3, wz + 0.1, 0x4f8f42, -0.12], [0.1, 2.3, 0.1, wx - 1.15, B, wz + 0.6, H3], [0.1, 2.3, 0.1, wx + 1.15, B, wz + 0.6, H3]);
    // Alter Stamm für den Waldkauz
    S.kauz = { x: -170, z: 317 }; p.push([0.7, 2.3, 0.7, S.kauz.x, B, S.kauz.z, 0x6f5a48], [0.5, 0.5, 0.5, S.kauz.x + 0.05, B + 2.2, S.kauz.z, 0x7d6652], [1, 0.16, 0.16, S.kauz.x + 0.6, B + 1.5, S.kauz.z, 0x6f5a48, 0, 0.3]);
    S.boden = A.boxes(p); S.boden.castShadow = false; g.world.scene.add(S.boden);
    S.fest.push({ minX: TEICH.x - TEICH.r * 0.75, maxX: TEICH.x + TEICH.r * 0.75, minZ: TEICH.z - TEICH.r * 0.75, maxZ: TEICH.z + TEICH.r * 0.75, h: 0.3 }, { minX: wx - 1, maxX: wx + 1, minZ: wz - 0.4, maxZ: wz + 0.4, h: 1 }, { minX: S.kauz.x - 0.4, maxX: S.kauz.x + 0.4, minZ: S.kauz.z - 0.4, maxZ: S.kauz.z + 0.4, h: 2.6 });
    [-1.9, 1.9].forEach(function (d) { S.fest.push({ minX: WEG_X + d - 0.2, maxX: WEG_X + d + 0.2, minZ: 260.8, maxZ: 261.2, h: 3.4 }); });

    // Bäume mit Mindestabstand verteilen
    var l = [];
    for (var v = 0; v < 6000 && l.length < 210; v++) {
      var x = W.x0 + 3 + zf() * (W.x1 - W.x0 - 6), z = 264 + zf() * (W.z1 - 267), art = zf();
      if (!offen(x, z, 1) || l.some(function (q) { return (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < 17; })) continue;
      l.push({ x: x, z: z, art: art < 0.4 ? "eiche" : art < 0.68 ? "birke" : "tanne", s: art < 0.68 ? 1.45 + zf() * 0.6 : 1.25 + zf() * 0.55, ry: zf() * 6.28, wuchs: 1, kipp: 0, treffer: 0, wackel: 0 });
    }
    S.baeume = l; S.netz = {};
    ["eiche", "birke", "tanne"].forEach(function (art) {
      var m = l.filter(function (q) { return q.art === art; }), im;
      if (art === "tanne") { var sch = T.schar(g.world.scene, "tanne", m.length); im = sch.mesh; m.forEach(function (q, i) { sch.setze(i, { x: q.x, y: B, z: q.z, farbe: T.arten.tanne.farben[i % 3] }); }); sch.fertig(m.length); }
      else im = window.SB_TEILE.modell(g, art, m.map(function (q) { return { x: q.x, y: B, z: q.z }; }));
      m.forEach(function (q, i) { q.i = i; q.im = im; }); S.netz[art] = im; S.alles.push(im);
    });
    // Alte Eichen
    S.alles.push(window.SB_TEILE.modell(g, "eiche", EICHEN.map(function (e, i) { return { x: e.x, y: B, z: e.z, s: 3.5, ry: i * 1.7 }; })));
    // Unterholz
    function streue(n, rand) { var o = []; for (var i = 0; i < n * 6 && o.length < n; i++) { var x = W.x0 + 2 + zf() * (W.x1 - W.x0 - 4), z = 263 + zf() * (W.z1 - 265); if (offen(x, z, rand)) o.push({ x: x, y: B, z: z, yaw: zf() * 6.28, s: 0.8 + zf() * 0.7 }); } return o; }
    still("farn", streue(110, 0)); still("pilz", streue(40, 0)); still("fels", streue(16, 0.6));
    var blumen = []; for (var b = 0; b < 46; b++) { var w = zf() * 6.28, r = LICHT.r * (0.45 + 0.5 * zf()), bx = LICHT.x + Math.cos(w) * r, bz = LICHT.z + Math.sin(w) * r; if (WEGE.every(function (q) { return abstandStrecke(bx, bz, q) > 1.2; })) blumen.push({ x: bx, y: B, z: bz, yaw: w, s: 1.1 }); } still("waldblume", blumen);
    var schilf = []; for (var c = 0; c < 26; c++) { var u = 0.5 + c * 0.2; schilf.push({ x: TEICH.x + Math.cos(u) * (TEICH.r + 0.1 * (c % 4)), y: B, z: TEICH.z + Math.sin(u) * (TEICH.r + 0.1 * (c % 3)), yaw: c, s: 0.9 + (c % 3) * 0.15 }); } still("schilf", schilf);
    S.stumpf = T.schar(g.world.scene, "stumpf", l.length); S.setz = T.schar(g.world.scene, "setzling", l.length); S.alles.push(S.stumpf.mesh, S.setz.mesh);
  }
  // Matrix eines Baums: Größe, Wackeln beim Schlagen, Umkippen
  function baumSetzen(q) {
    var d = S.dummy || (S.dummy = new A.g.playerVis.group.constructor()), k = q.s * q.wuchs;
    d.rotation.order = "YXZ"; d.position.set(q.x, A.boden - (q.kipp > 1.5 ? (q.kipp - 1.5) * 6 : 0), q.z); d.rotation.set(Math.min(1.5, q.kipp) + Math.sin(q.wackel * 30) * q.wackel * 0.12, q.kippRy !== undefined && q.kipp ? q.kippRy : q.ry, 0); d.scale.setScalar(Math.max(0.0001, k));
    d.updateMatrix(); q.im.setMatrixAt(q.i, d.matrix); q.im.instanceMatrix.needsUpdate = true;
  }
  function steht(q) { return !q.weg && !q.verbaut && q.wuchs > 0.7; }
  // Kollision nur bei Änderungen neu aufbauen
  function kollision() {
    var l = S.fest.slice();
    S.baeume.forEach(function (q) { if (steht(q) && !q.kipp) l.push({ minX: q.x - 0.32, maxX: q.x + 0.32, minZ: q.z - 0.32, maxZ: q.z + 0.32, h: 4 }); });
    EICHEN.forEach(function (e, i) {
      l.push({ minX: e.x - 0.75, maxX: e.x + 0.75, minZ: e.z - 0.75, maxZ: e.z + 0.75, h: 6 });
      if (ws().haus[i].stufe && S.oben === null) [-2.8, 2.8].forEach(function (x) { l.push({ minX: e.x + x - 0.15, maxX: e.x + x + 0.15, minZ: e.z - 4.4, maxZ: e.z - 4.1, h: 2.8 }); });
    });
    ws().bauten.forEach(function (b) { var a = bauteil(b.id), q = b.r % 2, hx = a.r[q ? 1 : 0], hz = a.r[q ? 0 : 1]; l.push({ minX: b.x - hx, maxX: b.x + hx, minZ: b.z - hz, maxZ: b.z + hz, h: a.h }); });
    S.solids = A.setSolids(A.g, S.solids, l);
  }
  function stuempfe() {
    var n = 0, m = 0;
    S.baeume.forEach(function (q) { if (!q.weg || q.verbaut) return; S.stumpf.setze(n++, { x: q.x, y: A.boden, z: q.z, yaw: q.ry, s: q.s * 0.62 }); S.setz.setze(m++, { x: q.x + 0.75, y: A.boden, z: q.z + 0.3, farbe: 0x6cc04a, s: 0.8 + Math.min(1, q.uhr / NACH) }); });
    S.stumpf.fertig(n); S.setz.fertig(m);
  }

  // ====================================================================
  // Holz
  // ====================================================================
  function naechsterBaum(p) { var best = null, bd = 2.1; S.baeume.forEach(function (q) { if (!steht(q) || q.kipp) return; var d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; best = q; } }); return best; }
  function schlagen(q) {
    if (A.st().energie < KRAFT) { A.toast("Du bist zu müde. Iss etwas oder ruh dich aus."); return; }
    q.treffer++; q.wackel = 1; S.fall.indexOf(q) < 0 && S.fall.push(q); A.sound("ui");
    if (q.treffer < 3) return;
    A.energie(-KRAFT);
    var p = A.g.player; q.kipp = 0.01; q.kippRy = Math.atan2(q.x - p.x, q.z - p.z); q.v = 0; kollision();
  }
  function baumFaellt(q, dt) {
    q.wackel = Math.max(0, q.wackel - dt * 2.5);
    if (q.kipp) {
      q.v += dt * 5 * Math.sin(Math.min(1.5, q.kipp) + 0.15); q.kipp += q.kipp < 1.5 ? q.v * dt : dt * 0.35;
      if (q.kipp >= 1.9) {
        q.kipp = 0; q.weg = true; q.uhr = 0; q.wuchs = 0; q.treffer = 0; ws().holz = Math.min(HOLZ_MAX, ws().holz + HOLZ_BAUM); A.sichern(); A.sound("pickup"); stuempfe();
        A.toast("+" + HOLZ_BAUM + " Holz. Ein neuer Setzling ist gepflanzt.");
      }
    }
    baumSetzen(q);
    return q.wackel > 0 || q.kipp > 0;
  }
  // Nachwachsen: erst Setzling, dann junger Baum
  function wachsen(dt) {
    var neu = false, alt = false;
    S.baeume.forEach(function (q) {
      if (q.verbaut) return;
      if (q.weg) { q.uhr += dt; if (q.uhr > NACH) { q.weg = false; q.wuchs = 0.3; alt = true; } }
      else if (q.wuchs < 1 && !q.kipp) { var v = q.wuchs; q.wuchs = Math.min(1, q.wuchs + dt * 0.02); baumSetzen(q); if (v <= 0.7 && q.wuchs > 0.7) neu = true; }
    });
    if (alt) stuempfe();
    // Keinen Stamm in die Spielfigur hineinwachsen lassen
    if (neu || S.spaet) { var p = A.g.player; S.spaet = S.baeume.some(function (q) { return steht(q) && Math.hypot(p.x - q.x, p.z - q.z) < 0.9; }); if (!S.spaet) kollision(); }
  }

  // ====================================================================
  // Baumhäuser
  // ====================================================================
  function hausTeile(e, h) {
    var p = [], n = h.stufe, P = PH, f = DAECHER[h.dach], B = A.boden;
    function t() { var a = [].slice.call(arguments); a[3] += e.x; a[4] += B; a[5] += e.z; p.push(a); }
    if (!n) { t(1.6, 0.9, 0.08, 0, 0.9, -2.6, H2); t(0.12, 1.2, 0.12, -0.6, 0, -2.55, H3); t(0.12, 1.2, 0.12, 0.6, 0, -2.55, H3); return p; }
    // Plattform x ±3, z −4.4 bis 0.8, auf Stützen; Leiter vorn links
    for (var i = 0; i < 13; i++) t(6, 0.14, 0.38, 0, P - 0.14, -4.2 + i * 0.4, i % 2 ? H2 : 0xc08f5c);
    [-2.8, 2.8].forEach(function (x) { t(0.24, P - 0.14, 0.24, x, 0, -4.25, H3); t(0.2, 0.2, 5.2, x, P - 0.34, -1.8, H3); t(0.18, 2.2, 0.18, x * 0.62, P - 2.2, -0.9, H3, 0, x > 0 ? -0.75 : 0.75); });
    [-2.05, -1.35].forEach(function (x) { t(0.1, P + 0.9, 0.1, x, 0, -4.72, H3, 0.09); });
    for (i = 0; i < 9; i++) t(0.7, 0.07, 0.1, -1.7, 0.25 + i * 0.33, -4.86 + i * 0.03, H2);
    // Geländer, vorn Lücke für die Leiter, rechts Lücke für die Rutsche
    function gel(x1, z1, x2, z2) { var l = Math.abs(x2 - x1) + Math.abs(z2 - z1), m = Math.max(1, Math.round(l / 0.55)); for (var k = 0; k <= m; k++) t(0.07, 0.85, 0.07, x1 + (x2 - x1) * k / m, P, z1 + (z2 - z1) * k / m, H1); t(Math.max(0.1, Math.abs(x2 - x1)), 0.09, Math.max(0.1, Math.abs(z2 - z1)), (x1 + x2) / 2, P + 0.85, (z1 + z2) / 2, H3); }
    gel(-2.95, -4.35, -2.2, -4.35); gel(-1.2, -4.35, 2.95, -4.35); gel(-2.95, -4.35, -2.95, 0.75);
    if (n < 3) gel(2.95, -4.35, 2.95, 0.75); else { gel(2.95, -4.35, 2.95, -3.9); gel(2.95, -2.7, 2.95, 0.75); }
    gel(-2.95, 0.75, -0.9, 0.75); gel(0.9, 0.75, 2.95, 0.75);
    if (n > 1) {
      // Häuschen im linken hinteren Teil: x −2.7 bis 0.5, z −2.5 bis −0.8, vorn offen
      [-2.7, 0.5].forEach(function (x) { t(0.12, 2, 1.8, x, P, -1.7, H2); t(0.16, 2.05, 0.16, x, P, -2.6, H3); });
      t(3.2, 2, 0.12, -1.1, P, -0.8, 0xd8ac78); t(0.7, 0.6, 0.16, -1.9, P + 0.95, -0.8, 0xbfe6f2); t(0.7, 0.6, 0.16, -0.3, P + 0.95, -0.8, 0xbfe6f2); t(0.16, 0.6, 0.7, -2.7, P + 0.95, -1.7, 0xbfe6f2);
      t(3.2, 0.3, 0.1, -1.1, P + 1.75, -2.6, H1); t(3.7, 0.12, 1.35, -1.1, P + 2.25, -2.25, f, -0.45); t(3.7, 0.12, 1.35, -1.1, P + 2.25, -1.12, f, 0.45); t(3.7, 0.12, 0.2, -1.1, P + 2.5, -1.68, 0xffffff);
      t(1.1, 0.12, 0.9, -1.9, P, -1.35, 0x4f8fd0); t(0.9, 0.35, 0.3, -0.2, P, -1.05, H1); t(0.3, 0.12, 0.2, -0.2, P + 0.35, -1.05, 0xffd35a);
    }
    if (n > 2) {
      // Rutsche nach rechts unten
      var l = Math.hypot(4.6, P - 0.2), w = -Math.atan2(P - 0.2, 4.6);
      t(l, 0.09, 1, 5.25, P / 2 + 0.02, -3.3, 0xffb02e, 0, w); [-0.52, 0.52].forEach(function (d) { t(l, 0.34, 0.08, 5.25, P / 2 + 0.02, -3.3 + d, 0xe0654a, 0, w); });
      t(0.9, 0.08, 1, 7.9, 0.12, -3.3, 0xffb02e); t(0.12, 1.5, 0.9, 5, 0, -3.3, H3);
    }
    if (n > 3) {
      // Fahne, Fernrohr, Lichterkette
      t(0.08, 2.6, 0.08, 2.85, P, 0.65, H3); t(0.05, 0.55, 0.9, 2.85, P + 2, 0.2, f); t(0.07, 1.1, 0.07, 1.6, P, -4, H3); t(0.16, 0.16, 0.6, 1.6, P + 1.1, -4.05, 0x33424a, 0.15); t(0.2, 0.2, 0.08, 1.6, P + 1.07, -4.36, 0xffd35a, 0.15);
      for (i = 0; i <= 12; i++) { var u = i / 12, y = P + 1.25 - Math.sin(u * PI) * 0.35; t(0.13, 0.16, 0.13, -2.95 + u * 5.9, y, -4.4, [0xffe14a, 0xff7fb0, 0x7fe0ff, 0xb9ec6a][i % 4]); }
      [-2.95, 2.95].forEach(function (x) { t(0.07, 1.6, 0.07, x, P, -4.38, H3); });
    }
    return p;
  }
  function hausBauen(i) {
    var alt = S.haus[i]; A.drop(alt && alt.mesh); if (alt && alt.schild) { alt.schild.parent.remove(alt.schild); }
    var e = EICHEN[i], h = ws().haus[i], o = S.haus[i] = { mesh: A.boxes(hausTeile(e, h)) };
    A.g.world.scene.add(o.mesh);
    if (!h.stufe) { o.schild = A.schild("BAUMHAUS-PLATZ", 1.5, 0.5, e.x, A.boden + 1.35, e.z - 2.66, PI, "#3c7a35"); A.g.world.scene.add(o.schild); }
  }
  function hausFenster(i) {
    A.fenster("Baumhaus", function (b) {
      var h = ws().haus[i], s = STUFEN[h.stufe];
      b.append(A.h("p", { cls: "lf-note", text: "Dein Holz: " + ws().holz + ". Bäume zum Fällen stehen überall im Wald." }));
      STUFEN.forEach(function (q, n) {
        var fertig = n < h.stufe, dran = n === h.stufe, reicht = ws().holz >= q.holz;
        b.append(A.row(fertig ? "✅" : dran ? "🔨" : "🔒", q.name, q.info + (dran && !reicht ? " Dir fehlen noch " + (q.holz - ws().holz) + " Holz." : ""), fertig ? null : A.h("button", { cls: "lf-btn", text: q.holz + " Holz", disabled: !dran || !reicht, on: function () {
          if (ws().holz < s.holz || ws().haus[i].stufe !== n) return;
          ws().holz -= s.holz; h.stufe++; hausBauen(i); kollision(); A.sichern(); A.sound("cash"); A.neu(); A.toast(h.stufe >= STUFEN.length ? "Dein Baumhaus ist fertig!" : s.name + " fertig!");
        } }), fertig ? "hi" : ""));
      });
      if (h.stufe > 1) b.append(A.h("button", { cls: "lf-btn ghost wide", text: "Andere Dachfarbe", on: function () { h.dach = (h.dach + 1) % DAECHER.length; hausBauen(i); A.sichern(); A.toast("Neue Dachfarbe!"); } }));
      b.append(A.h("button", { cls: "lf-btn wide", text: "Fertig", on: A.zu }));
    });
  }
  function hoch(i) { var p = A.g.player, e = EICHEN[i]; S.oben = i; p.x = e.x - 1.7; p.z = e.z - 3.6; A.L.y = PH; A.g.snapCam = true; kollision(); A.toast(ws().haus[i].stufe > 3 ? "Von hier oben siehst du den ganzen Wald." : "Du bist oben!"); }
  function runter() { var p = A.g.player, e = EICHEN[S.oben]; p.x = e.x - 1.7; p.z = e.z - 5.8; S.oben = null; A.L.y = 0; kollision(); }
  function obenBleiben(dt) {
    var p = A.g.player, e = EICHEN[S.oben], r = S.rutsch;
    // Weit weg versetzt, zum Beispiel in die Klinik: wieder am Boden
    if (Math.hypot(p.x - e.x, p.z - e.z) > 14) { S.rutsch = null; S.oben = null; A.L.y = 0; kollision(); return; }
    if (r !== undefined && r !== null) {
      S.rutsch = r = Math.min(1, r + dt / 1.1); p.x = e.x + 2.7 + r * 5.9; p.z = e.z - 3.3; p.yaw = PI / 2; A.L.y = Math.max(0, PH * (1 - r * 1.12));
      if (r >= 1) { S.rutsch = null; S.oben = null; A.L.y = 0; kollision(); }
      return;
    }
    p.x = Math.max(e.x - 2.55, Math.min(e.x + 2.55, p.x)); p.z = Math.max(e.z - 3.95, Math.min(e.z + 0.35, p.z));
    // Wände des Häuschens: links, rechts, hinten
    if (ws().haus[S.oben].stufe > 1) {
      var x = p.x - e.x, z = p.z - e.z;
      if (z > -2.75 && z < -0.4) {
        if (Math.abs(x - 0.5) < 0.42) x = S.lx - e.x > 0.5 ? 0.92 : 0.08;
        if (x < 0.5 && Math.abs(z + 0.8) < 0.42) z = S.lz - e.z > -0.8 ? -0.38 : -1.22;
        p.x = e.x + x; p.z = e.z + z;
      }
    }
    S.lx = p.x; S.lz = p.z; A.L.y = PH;
  }

  // ====================================================================
  // Eigene Bauten
  // ====================================================================
  function dreh(b, x, y, z, r) {
    var px = b[3], pz = b[5], kx = b[7] || 0, kz = b[8] || 0;
    for (var k = 0; k < r; k++) { var t = px; px = pz; pz = -t; t = kx; kx = kz; kz = -t; }
    return [r % 2 ? b[2] : b[0], b[1], r % 2 ? b[0] : b[2], x + px, y + b[4], z + pz, b[6], kx, kz];
  }
  function bautenZeigen() {
    A.drop(S.bauten); S.bauten = null; var p = [], schoen = window.__SB_WALDBAUTEN;
    ws().bauten.forEach(function (b) { if (!schoen || !schoen.hat(b.id)) bauteil(b.id).teile.forEach(function (q) { p.push(dreh(q, b.x, A.boden + 0.02, b.z, b.r)); }); });
    if (p.length) { S.bauten = A.boxes(p); A.g.world.scene.add(S.bauten); }
    if (schoen) { schoen.zeigen(A.g, ws().bauten, A.boden + 0.02); schoen.sichtbar(!S.weit); }
    // Wo etwas steht, wächst kein Baum mehr nach
    S.baeume.forEach(function (q) { var alt = !!q.verbaut; q.verbaut = ws().bauten.some(function (b) { var r = bauteil(b.id).r; return Math.abs(b.x - q.x) < Math.max(r[0], r[1]) + 0.9 && Math.abs(b.z - q.z) < Math.max(r[0], r[1]) + 0.9; }); if (q.verbaut !== alt) { q.wuchs = q.verbaut ? 0 : 0.3; q.weg = false; q.kipp = 0; baumSetzen(q); } });
    stuempfe(); kollision();
  }
  function bauStart(id) {
    A.zu(); bauEnde();
    S.bau = { a: bauteil(id), r: 0, ok: false }; S.leiste.classList.add("on");
  }
  function bauEnde() { if (!S.bau) return; A.drop(S.bau.mesh); if (S.bau.mat) S.bau.mat.dispose(); S.bau = null; S.leiste.classList.remove("on"); }
  function bauTakt(g) {
    var b = S.bau, q = b.r % 2, hx = b.a.r[q ? 1 : 0], hz = b.a.r[q ? 0 : 1], d = Math.max(hx, hz) + 2, p = g.player;
    b.x = Math.round((p.x + Math.sin(g.viewYaw) * d) * 4) / 4; b.z = Math.round((p.z + Math.cos(g.viewYaw) * d) * 4) / 4;
    b.ok = imWald(b.x, b.z, 2.5) && !p.car && WEGE.every(function (w, i) { return i || abstandStrecke(b.x, b.z, w) > 1.2 + Math.min(hx, hz); }) &&
      !(Math.abs(p.x - b.x) < hx + 0.4 && Math.abs(p.z - b.z) < hz + 0.4) && !g.grid.query(b.x, b.z, 3).some(function (s) { return b.x + hx > s.minX && b.x - hx < s.maxX && b.z + hz > s.minZ && b.z - hz < s.maxZ; }) &&
      EICHEN.every(function (e) { return Math.abs(b.x - e.x - 2) > 6.8 + hx || Math.abs(b.z - e.z + 2.4) > 4.2 + hz; });
    if (b.mr !== b.r) { A.drop(b.mesh); b.mr = b.r; if (!b.mat) b.mat = window.__SB_HOUSES.material(0.7); b.mesh = A.boxes(b.a.teile.map(function (t) { return dreh(t, 0, 0, 0, b.r); }), b.mat); b.mesh.castShadow = false; b.mesh.frustumCulled = false; g.world.scene.add(b.mesh); }
    b.mesh.position.set(b.x, A.boden + 0.03, b.z); b.mat.color.setHex(b.ok ? 0xffffff : 0xff5a5a);
  }
  function bauSetzen() {
    var b = S.bau, s = ws();
    if (!b.ok) { A.toast(imWald(b.x, b.z) ? "Hier ist kein Platz." : "Bauen geht nur im Wald."); return; }
    if (s.holz < b.a.holz || s.bauten.length >= MAX_BAU) { bauEnde(); return; }
    s.holz -= b.a.holz; s.bauten.push({ id: b.a.id, x: b.x, z: b.z, r: b.r }); bautenZeigen(); A.sichern(); A.sound("pickup"); A.toast(b.a.name + " steht!");
    if (s.holz < b.a.holz || s.bauten.length >= MAX_BAU) bauEnde();
  }
  function bauAuswahl(b) {
    var s = ws(), p = A.g.player, da = imWald(p.x, p.z), voll = s.bauten.length >= MAX_BAU;
    b.append(A.row("🪵", "Dein Holz: " + s.holz, "Jeder gefällte Baum gibt " + HOLZ_BAUM + " Holz", null, "hi"));
    if (!da) b.append(A.h("p", { cls: "lf-note", text: "Gebaut wird im Wald. Geh dorthin, um etwas aufzustellen." }));
    if (voll) b.append(A.h("p", { cls: "lf-note", text: "Es stehen schon " + MAX_BAU + " Bauten. Bau zuerst etwas ab." }));
    BAUTEN.forEach(function (a) { b.append(A.row(a.icon, a.name, a.holz + " Holz", A.h("button", { cls: "lf-btn", text: s.holz < a.holz ? "Zu wenig Holz" : "Bauen", disabled: !da || voll || s.holz < a.holz, on: function () { bauStart(a.id); } }))); });
  }
  function abbauen(b) {
    var a = bauteil(b.id);
    A.fenster(a.name, function (k) {
      k.append(A.h("p", { cls: "lf-note", text: "Beim Abbauen bekommst du das Holz zurück." }),
        A.h("button", { cls: "lf-btn wide", text: "Abbauen · +" + a.holz + " Holz", on: function () { var i = ws().bauten.indexOf(b); if (i < 0) return; ws().bauten.splice(i, 1); ws().holz = Math.min(HOLZ_MAX, ws().holz + a.holz); bautenZeigen(); A.sichern(); A.zu(); } }), A.h("button", { cls: "lf-btn ghost wide", text: "Stehen lassen", on: A.zu }));
    });
  }
  // Was man mit fertigen Bauten machen kann; e = Energie
  var NUTZEN = { bank: ["Ausruhen", 6, "Du lauschst den Vögeln."], tisch: ["Picknick machen", 10, "Picknick im Wald schmeckt am besten."], feuer: ["Aufwärmen", 6, "Das Feuer knistert gemütlich."], schaukel: ["Schaukeln", 4, "Hui, bis in die Baumkronen!"], tipi: ["Ins Tipi", 8, "Gemütlich hier drin."], huette: ["Ausruhen", 15, "Du hast dich in der Hütte ausgeruht."] };

  // ====================================================================
  // Wildtiere
  // ====================================================================
  function schar(id) { if (S.scharen[id]) return S.scharen[id]; var s = S.scharen[id] = T.schar(A.g.world.scene, id, 14); if (id === "schmetterling") s.mesh.castShadow = false; return s; }
  function gruppe(art, n, raum, frei) {
    var a = T.arten[art], l = [];
    for (var i = 0; i < n; i++) { var t = T.streuner(art, raum, A.boden + 0.02, a.farben[i % a.farben.length], frei); t.s = (a.s || 1) * (0.92 + (i % 3) * 0.08); if (a.flattert) { t.staerke = 1; t.hoch = 0.8 + i * 0.12; } l.push(t); }
    S.gruppen.push({ art: art, a: a, tiere: l, x: (raum.minX + raum.maxX) / 2, z: (raum.minZ + raum.maxZ) / 2, r: Math.max(raum.maxX - raum.minX, raum.maxZ - raum.minZ) / 2, raum: raum });
  }
  function um(x, z, r) { return { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r }; }
  function tiereSetzen() {
    var frei = function (x, z) { return Math.hypot(x - TEICH.x, z - TEICH.z) > TEICH.r + 0.6 && !A.g.grid.query(x, z, 0.8).some(function (b) { return x > b.minX - 0.5 && x < b.maxX + 0.5 && z > b.minZ - 0.5 && z < b.maxZ + 0.5; }); };
    gruppe("reh", 3, um(-135, 280, 13), frei); gruppe("reh", 2, um(-188, 341, 9), frei); gruppe("fuchs", 1, um(-228, 312, 12), frei); gruppe("fuchs", 1, um(-74, 290, 12), frei);
    gruppe("hase", 3, um(LICHT.x, LICHT.z, 10), frei); gruppe("eichhoernchen", 3, um(-200, 275, 10), frei); gruppe("eichhoernchen", 2, um(-130, 325, 11), frei);
    gruppe("igel", 2, um(-165, 290, 8), frei); gruppe("igel", 1, um(-222, 330, 8), frei); gruppe("frosch", 3, { minX: TEICH.x - 10, maxX: TEICH.x + 9, minZ: TEICH.z - 12, maxZ: TEICH.z - 9.8 }, null);
    gruppe("ente", 4, um(TEICH.x, TEICH.z, 5), null); gruppe("schmetterling", 7, um(LICHT.x, LICHT.z, 11), null);
    gruppe("rotkehlchen", 3, um(-190, 285, 14), frei); gruppe("blaumeise", 4, um(-172, 306, 14), frei); gruppe("amsel", 3, um(-205, 310, 14), frei); gruppe("rotkehlchen", 2, um(-120, 325, 14), frei); gruppe("blaumeise", 2, um(-98, 285, 14), frei); gruppe("amsel", 2, um(-150, 312, 12), frei);
    var k = T.streuner("eule", um(S.kauz.x, S.kauz.z, 0.01), A.boden + 2.7, 0x8a6a4a); k.x = S.kauz.x; k.z = S.kauz.z; k.yaw = -2.6; k.s = 1.5; S.gruppen.push({ art: "eule", a: T.arten.eule, tiere: [k], x: k.x, z: k.z, r: 1 });
    // Auch in der Stadt: Parks, Straßenrand im Viertel und Strand
    A.g.world.city.patches.filter(function (q) { return q.kind === "park" && q.minZ < W.z0; }).forEach(function (q, i) {
      var r = { minX: q.minX + 3, maxX: q.maxX - 3, minZ: q.minZ + 3, maxZ: q.maxZ - 3 }; gruppe(i % 2 ? "amsel" : "blaumeise", 2, r, frei); gruppe("eichhoernchen", 1, r, frei); gruppe("schmetterling", 1, r, null);
    });
    gruppe("amsel", 2, um(-130, 243, 9), frei); gruppe("rotkehlchen", 2, um(-85, 244, 9), frei);
    [-170, -40, 40, 175].forEach(function (z) { gruppe("moewe", 4, um(480, z, 11), frei); });
  }
  function auffliegen(t, p) {
    t.flug = 0; var w = Math.atan2(t.x - p.x, t.z - p.z) + (Math.random() - 0.5) * 1.4, r = t.raum, l = 9 + Math.random() * 7;
    t.von = [t.x, t.z]; t.nach = [Math.max(r.minX, Math.min(r.maxX, t.x + Math.sin(w) * l)), Math.max(r.minZ, Math.min(r.maxZ, t.z + Math.cos(w) * l))];
    if (Math.hypot(t.nach[0] - t.x, t.nach[1] - t.z) < 4) t.nach = [r.minX + Math.random() * (r.maxX - r.minX), r.minZ + Math.random() * (r.maxZ - r.minZ)];
    t.dauer = 1.2 + Math.hypot(t.nach[0] - t.x, t.nach[1] - t.z) / 6;
  }
  function wildTakt(g, dt) {
    var p = g.player, c = g.camera.position, n = {}, best = null, bd = 8.5, laut = p.car ? 1.6 : S.tempo > 6.5 ? 1.5 : S.tempo > 1 ? 1 : 0.55;
    S.gruppen.forEach(function (q) {
      if (Math.hypot(c.x - q.x, c.z - q.z) > q.r + 62) return;
      var a = q.a, sch = schar(q.art);
      q.tiere.forEach(function (t) {
        var d = Math.hypot(p.x - t.x, p.z - t.z);
        if (t.flug !== undefined) {
          t.flug += dt / t.dauer; var f = Math.min(1, t.flug), e = f * f * (3 - 2 * f); t.x = t.von[0] + (t.nach[0] - t.von[0]) * e; t.z = t.von[1] + (t.nach[1] - t.von[1]) * e;
          t.y = t.grund + Math.sin(f * PI) * 4.2; t.yaw = Math.atan2(t.nach[0] - t.von[0], t.nach[1] - t.von[1]); t.gang += dt * 26; t.staerke = 1; t.neige = 0;
          if (f >= 1) { t.flug = undefined; t.staerke = 0; t.y = t.grund; t.warte = 2; }
        } else if (a.flattert) {
          t.ruhe += dt; t.gang += dt * 16; var u = t.ruhe * 0.35; t.x += Math.sin(u * 1.9 + t.hoch * 9) * dt * 0.9; t.z += Math.cos(u * 1.3 + t.hoch * 7) * dt * 0.9; t.yaw = Math.atan2(Math.sin(u * 1.9 + t.hoch * 9), Math.cos(u * 1.3 + t.hoch * 7)); t.y = A.boden + t.hoch + Math.sin(t.ruhe * 2.2) * 0.3;
          t.x = Math.max(t.raum.minX, Math.min(t.raum.maxX, t.x)); t.z = Math.max(t.raum.minZ, Math.min(t.raum.maxZ, t.z)); t.staerke = 1;
        } else if (a.fliegt) {
          if (S.oben === null && d < a.scheu * laut || Math.random() < dt * 0.03) auffliegen(t, p); else t.schritt(dt);
          if (t.staerke && t.flug === undefined) { var h = t.staerke; t.staerke = 0; t.schrittStaerke = h; }
        } else if (a.scheu && S.oben === null && d < a.scheu * laut && q.art !== "ente") {
          // Ausweichen: ein Stück weg von der Spielfigur, im eigenen Revier
          if (!t.flucht || t.flucht < 0) { var w = Math.atan2(t.x - p.x, t.z - p.z) + (Math.random() - 0.5); t.ziel = [Math.max(t.raum.minX, Math.min(t.raum.maxX, t.x + Math.sin(w) * 9)), Math.max(t.raum.minZ, Math.min(t.raum.maxZ, t.z + Math.cos(w) * 9))]; t.flucht = 1.6; t.warte = 0; }
        } else if (a.tempo) t.schritt(dt);
        else t.ruhe += dt;
        if (t.flucht > 0) { t.flucht -= dt; t.ruhe += dt; if (t.ziel && T.gehe(t, t.ziel[0], t.ziel[1], a.tempo * 3.4, dt) < 0.2) { t.flucht = 0; t.ziel = null; t.warte = 2; } }
        if (q.art === "ente") t.y = A.boden + 0.02 + (Math.hypot(t.x - TEICH.x, t.z - TEICH.z) < TEICH.r ? -0.03 + Math.sin(t.ruhe * 2) * 0.012 : 0);
        var k = n[q.art] || 0; if (k < 14) { sch.setze(k, t); n[q.art] = k + 1; }
        var gesehen = ws().buch.indexOf(q.art) >= 0, wert = d + (gesehen ? 4 : 0);
        if (wert < bd && Math.cos(Math.atan2(t.x - p.x, t.z - p.z) - g.viewYaw) > 0.55) { bd = wert; best = { t: t, art: q.art, a: a, neu: !gesehen }; }
      });
    });
    S.blick = best;
    Object.keys(S.scharen).forEach(function (id) { S.scharen[id].fertig(n[id] || 0); });
  }
  function beobachten(b) {
    var s = ws(), neu = s.buch.indexOf(b.art) < 0;
    if (neu) { s.buch.push(b.art); A.sichern(); }
    A.sound("pickup"); A.energie(neu ? 3 : 0);
    A.fenster(neu ? "Neu im Naturbuch!" : b.a.name, function (k) {
      k.append(A.h("div", { cls: "sb-tk" }, T.bild(A.g, b.art, b.t.farbe), A.h("div", {}, A.h("b", { text: b.a.name }), A.h("p", { text: b.a.text }), A.h("p", { text: s.buch.length + " von " + BUCH.length + " Wildtieren entdeckt" }))), A.h("button", { cls: "lf-btn wide", text: "Weiter", on: A.zu }));
      if (s.buch.length === BUCH.length && !s.fertig) { s.fertig = true; A.verdiene(50); k.append(A.h("p", { cls: "lf-note lf-gold", text: "Alle Wildtiere entdeckt!" + (A.gast ? "" : " Der Naturverein schenkt dir 50 €.") })); }
    });
  }

  // ====================================================================
  // Handy und Aktionen
  // ====================================================================
  function handy(b) {
    var s = ws(), da = imWald(A.g.player.x, A.g.player.z);
    if (!da && !A.gast) b.append(A.h("button", { cls: "lf-btn wide", text: "Zum Wald führen", on: function () { A.ziel("wald"); A.zu(); } }));
    b.append(A.head("Bauen")); bauAuswahl(b);
    b.append(A.head("Baumhäuser")); EICHEN.forEach(function (e, i) { var h = s.haus[i]; b.append(A.row("🌳", "Alte Eiche " + (i + 1), h.stufe ? h.stufe + " von " + STUFEN.length + " Teilen gebaut" : "Noch frei", A.gast ? null : A.h("button", { cls: "lf-btn", text: "Hinführen", on: function () { A.fuehre({ id: "eiche" + i, name: "Alte Eiche " + (i + 1), x: e.x, z: e.z - 5 }); A.zu(); } }), h.stufe ? "hi" : "")); });
    b.append(A.head("Naturbuch: " + s.buch.length + " von " + BUCH.length));
    BUCH.forEach(function (id) { var a = T.arten[id], ja = s.buch.indexOf(id) >= 0, r = A.row("❔", ja ? a.name : "Noch nicht entdeckt", ja ? a.text : WO[id] || "Im Wald", null, ja ? "hi" : ""); if (ja) r.replaceChild(T.bild(A.g, id, a.farben[0]), r.firstChild); b.append(r); });
  }
  function aktion(g) {
    var p = g.player, i, d;
    if (S.rutsch !== undefined && S.rutsch !== null) return { label: "Hui!", fn: function () {} };
    if (S.oben !== null) {
      var e = EICHEN[S.oben], h = ws().haus[S.oben];
      if (h.stufe > 2 && Math.hypot(p.x - e.x - 2.5, p.z - e.z + 3.3) < 1.3) return { label: "Rutschen", fn: function () { S.rutsch = 0; A.sound("pickup"); } };
      if (Math.hypot(p.x - e.x + 1.7, p.z - e.z + 4) < 1.4) return { label: "Nach unten", fn: runter };
      if (h.stufe > 3 && Math.hypot(p.x - e.x - 1.6, p.z - e.z + 3.9) < 1.1) return { label: "Fernrohr", fn: function () { A.toast("Du siehst das Meer, die Stadt und viele Baumkronen."); } };
      return h.stufe > 1 && Math.hypot(p.x - e.x + 1.9, p.z - e.z + 1.6) < 1.1 ? { label: "Ausruhen", fn: function () { ausruhen(["", 12, "Im Baumhaus schläft es sich herrlich."]); } } : null;
    }
    if (S.bau) return { label: "Hinstellen", fn: bauSetzen };
    if (p.z < W.z0 - 1) return null;
    for (i = 0; i < EICHEN.length; i++) {
      var q = EICHEN[i], st = ws().haus[i].stufe;
      if (st && Math.hypot(p.x - q.x + 1.7, p.z - q.z + 5.4) < 1.3) return { label: "Nach oben", fn: hoch.bind(null, i) };
      if (Math.hypot(p.x - q.x, p.z - q.z + 1.8) < 2.7) return st >= STUFEN.length ? { label: "Baumhaus ändern", fn: hausFenster.bind(null, i) } : { label: st ? "Baumhaus ausbauen" : "Baumhaus bauen", fn: hausFenster.bind(null, i) };
    }
    if (Math.hypot(p.x - S.werk.x, p.z - S.werk.z) < 2.2) return { label: "Werkbank · Bauen", fn: function () { A.fenster("Werkbank", A.gast ? handy : bauAuswahl); } };
    var b = null, bd = 1e9; ws().bauten.forEach(function (o) { var a = bauteil(o.id), k = o.r % 2, dx = Math.max(0, Math.abs(p.x - o.x) - a.r[k ? 1 : 0]), dz = Math.max(0, Math.abs(p.z - o.z) - a.r[k ? 0 : 1]); d = Math.hypot(dx, dz); if (d < 1 && d < bd) { bd = d; b = o; } });
    if (b) { var nz = NUTZEN[b.id]; return nz ? { label: nz[0], fn: function () { if (S.ruhe > 0) abbauen(b); else ausruhen(nz); } } : { label: "Abbauen · " + bauteil(b.id).name, fn: function () { abbauen(b); } }; }
    var baum = naechsterBaum(p); if (baum) return { label: "Baum fällen · " + (3 - baum.treffer), fn: function () { schlagen(baum); } };
    if (S.blick && S.blick.neu) return schau();
    return null;
  }
  // Kurz nach dem Ausruhen führt dieselbe Taste zum Abbauen
  function ausruhen(n) { A.energie(n[1]); A.sichern(); A.toast(n[2] + (A.gast ? "" : " +" + n[1] + " Energie")); S.ruhe = 25; }
  function schau() { var b = S.blick; return { label: "Ansehen · " + b.a.name, fn: function () { beobachten(b); } }; }
  // In Gut und Böse draußen in der Stadt nur neue Tiere anbieten, damit der Hinweis nicht stört
  function zuletzt() { return S.oben === null && S.blick && (!A.gast || S.blick.neu || imWald(A.g.player.x, A.g.player.z)) ? schau() : null; }

  function takt(g, dt) {
    var p = g.player, c = g.camera.position;
    S.tempo = S.px === undefined ? 0 : (S.tempo || 0) * 0.8 + 0.2 * Math.min(12, Math.hypot(p.x - S.px, p.z - S.pz) / Math.max(dt, 0.001)); S.px = p.x; S.pz = p.z; S.ruhe = Math.max(0, (S.ruhe || 0) - dt);
    if (S.oben !== null) obenBleiben(dt);
    // Weit weg wird der Wald gar nicht gezeichnet
    var weit = Math.hypot(Math.max(W.x0 - c.x, 0, c.x - W.x1), Math.max(W.z0 - c.z, 0)) > 130;
    if (weit !== S.weit) { S.weit = weit; S.alles.forEach(function (m) { m.visible = !weit && m.count > 0; }); S.haus.forEach(function (h) { h.mesh.visible = !weit; if (h.schild) h.schild.visible = !weit; }); if (S.bauten) S.bauten.visible = !weit; if (window.__SB_WALDBAUTEN) window.__SB_WALDBAUTEN.sichtbar(!weit); }
    if (S.fall.length) S.fall = S.fall.filter(function (q) { return baumFaellt(q, dt); });
    S.uhr = (S.uhr || 0) + dt; if (S.uhr > 0.5) { wachsen(S.uhr); S.uhr = 0; }
    if (S.bau) { if (p.car || p.z < W.z0 - 20 || g.keys.has("Escape")) bauEnde(); else bauTakt(g); }
    wildTakt(g, dt);
  }
  function start(api) {
    A = api;
    if (S.leiste) {
      // Wechsel von Gut oder Böse in den Leben-Modus: Der Wald steht schon, nur der Spielstand ist ein anderer
      bauEnde(); S.oben = null; S.rutsch = null; A.L.y = 0;
      EICHEN.forEach(function (e, i) { hausBauen(i); }); bautenZeigen(); stuempfe(); kollision();
      return;
    }
    var s = document.createElement("style");
    s.textContent = "#sb-wald-bau{position:absolute;z-index:3;left:50%;bottom:140px;transform:translateX(-50%);display:none;gap:8px;pointer-events:none}#sb-wald-bau.on{display:flex}#sb-wald-bau button{pointer-events:auto}#sb-wald-bau .lf-btn.ghost{background:#101424d1}" +
      "html.sb-touch #sb-wald-bau{bottom:calc(270px + env(safe-area-inset-bottom,0px))}@media (max-height:480px) and (orientation:landscape){html.sb-touch #sb-wald-bau{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}";
    document.head.appendChild(s);
    var ruhig = function (fn) { return function (e) { e.currentTarget.blur(); fn(); }; };
    S.leiste = A.h("div", { attr: { id: "sb-wald-bau" } }, A.h("button", { cls: "lf-btn ghost", text: "Drehen", on: ruhig(function () { if (S.bau) S.bau.r = (S.bau.r + 1) % 4; }) }), A.h("button", { cls: "lf-btn ghost", text: "Fertig", on: ruhig(bauEnde) }));
    document.getElementById("hud").append(S.leiste);
    window.addEventListener("keydown", function (e) { if (!e.repeat && S.bau && A.g.mode === "play") { if (e.code === "KeyR") S.bau.r = (S.bau.r + 1) % 4; if (e.code === "Escape") bauEnde(); } });
    gelaende(); S.baeume.forEach(baumSetzen);
    EICHEN.forEach(function (e, i) { hausBauen(i); });
    bautenZeigen(); tiereSetzen();
  }

  (window.__SB_LIFE_PLUS = window.__SB_LIFE_PLUS || []).push({
    id: "wald", orte: { wald: { name: "Wald", x: WEG_X, z: 264, frei: true, akzent: 0x3c7a35, icon: "🌲" } }, laeden: {}, stand: stand,
    ueberall: true, start: start, takt: takt, aktion: aktion, aktionZuletzt: zuletzt, handy: { id: "wald", name: "Wald", zeige: handy }
  });
})();
