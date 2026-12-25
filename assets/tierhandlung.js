/*
 * Sonnenbucht – Tierhandlung und eigene Tiere (nur Leben-Modus)
 * Erweiterung für life-mode.js: Laden mit Tiergarten zum Hineingehen, Gehege als Möbel, Tiere zum Kümmern.
 * Wird vor life-mode.js geladen und trägt sich in window.__SB_LIFE_PLUS ein. Tiermodelle kommen aus tiere.js.
 *
 *  - Hund und Katze laufen im eigenen Garten herum oder kommen als Begleitung mit.
 *  - Kleine Tiere wohnen in einem Gehege, das man wie ein Möbelstück im Haus aufstellt.
 *  - Wer noch kein Haus oder keinen Platz hat: Das Tier bleibt so lange gut versorgt im Tiergarten.
 *  - Tieren kann nichts zustoßen. Sie werden höchstens hungrig oder verschmust.
 */
(function () {
  "use strict";

  var T = window.__SB_TIERE;
  // preis = Gebühr samt Ausstattung, n = so viele ziehen zusammen ein, raum = Fläche im Gehege (halbe Breite, halbe Tiefe)
  var ARTEN = [
    { id: "hund", name: "Hund", preis: 40, icon: "🐶", n: 1, frei: true, tipp: "Hunde wollen jeden Tag raus und mögen Gesellschaft.", spiel: "Ball holen" },
    { id: "katze", name: "Katze", preis: 35, icon: "🐱", n: 1, frei: true, tipp: "Katzen entscheiden selbst, wann gekuschelt wird.", spiel: "Mit der Federangel spielen" },
    { id: "kaninchen", name: "Kaninchen", preis: 25, icon: "🐰", n: 2, gross: true, tipp: "Kaninchen leben zu zweit und brauchen viel Platz zum Hoppeln.", spiel: "Tunnel bauen" },
    { id: "meerschweinchen", name: "Meerschweinchen", preis: 22, icon: "🐾", n: 2, tipp: "Meerschweinchen pfeifen, wenn sie sich freuen, und sind nie gern allein.", spiel: "Heu verstecken" },
    { id: "hamster", name: "Hamster", preis: 15, icon: "🐹", n: 1, tipp: "Hamster schlafen am Tag und buddeln gern in tiefer Streu.", spiel: "Buddelkiste füllen" },
    { id: "maus", name: "Mäuse", preis: 12, icon: "🐭", n: 3, tipp: "Mäuse leben in Gruppen und klettern gern.", spiel: "Kletterseil spannen" },
    { id: "wellensittich", name: "Wellensittiche", preis: 20, icon: "🐦", n: 2, voliere: true, tipp: "Wellensittiche leben zu zweit und müssen jeden Tag fliegen.", spiel: "Etwas vorpfeifen" },
    { id: "schildkroete", name: "Schildkröte", preis: 28, icon: "🐢", n: 1, tipp: "Schildkröten mögen Wärme, Wildkräuter und werden sehr alt.", spiel: "Kräuter verstecken" },
    { id: "schlange", name: "Kornnatter", preis: 26, icon: "🐍", n: 1, terra: true, tipp: "Kornnattern sind ungiftig, ruhig und brauchen ein warmes Versteck.", spiel: "Äste neu legen" },
    { id: "spinne", name: "Vogelspinne", preis: 18, icon: "🕷️", n: 1, terra: true, tipp: "Vogelspinnen schaut man am besten nur an. Sie lieben ihre Ruhe.", spiel: "Höhle bauen", still: true },
    { id: "gecko", name: "Leopardgecko", preis: 20, icon: "🦎", n: 1, terra: true, tipp: "Leopardgeckos werden abends munter und mögen warme Steine.", spiel: "Steine umbauen" }
  ];
  var NAMEN = ["Flocke", "Keks", "Krümel", "Wolke", "Zimt", "Kiwi", "Muffin", "Pünktchen", "Socke", "Nougat", "Pepper", "Schnuffel", "Mango", "Knopf", "Sternchen", "Brezel", "Kakao", "Pixel", "Biskuit", "Karamell", "Fussel", "Olive", "Tupfen", "Rakete"];
  var MAX = 12, FUTTER_PREIS = 3, FUTTER_MENGE = 5;
  var LADEN = { name: "Tierhandlung", x: -238.5, w: 15, d: 11, h: 6.5, farbe: 0xe4f1da, akzent: 0x2f8f6b, icon: "🐾" };
  // Tiergarten rechts neben dem Laden; das Tor liegt am Ende der Straße x = -220
  var G = { x0: -229.5, x1: -214.3, z0: 221, z1: 244, tor: -221.9 }, WIESE = 236.2;

  function art(id) { for (var i = 0; i < ARTEN.length; i++) if (ARTEN[i].id === id) return ARTEN[i]; return null; }
  function zahl(v, def, lo, hi) { return typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; }

  // ---------- Gehege: Vorderseite zeigt nach −z, Teile wie bei den Möbeln ----------
  function gehege(a) {
    var gr = a.gross, b = gr ? 2 : 1.5, t = gr ? 1.1 : 0.75, y = gr ? 0.12 : 0.55, holz = 0xb98552, dunkel = 0x7d5330, hoch = a.voliere ? 1.35 : gr ? 0.5 : 0.6, p = [];
    var boden = a.terra ? (a.id === "spinne" ? 0x7a5a40 : 0xdcb67c) : a.id === "schildkroete" ? 0x86ad55 : a.voliere ? 0xe8d9b8 : 0xe9cf98;
    if (!gr) p.push([b, 0.08, t, 0, y - 0.08, 0, holz], [0.08, y, 0.08, -b / 2 + 0.08, 0, -t / 2 + 0.08, dunkel], [0.08, y, 0.08, b / 2 - 0.08, 0, -t / 2 + 0.08, dunkel], [0.08, y, 0.08, -b / 2 + 0.08, 0, t / 2 - 0.08, dunkel], [0.08, y, 0.08, b / 2 - 0.08, 0, t / 2 - 0.08, dunkel], [b - 0.2, 0.05, t - 0.2, 0, 0.16, 0, holz]);
    else p.push([b, 0.12, t, 0, 0, 0, dunkel]);
    p.push([b - 0.06, 0.05, t - 0.06, 0, y, 0, boden]);
    // Rand, Ecken, Rückwand
    [[b, 0.1, 0.04, 0, y, -t / 2 + 0.02], [0.04, 0.1, t, -b / 2 + 0.02, y, 0], [0.04, 0.1, t, b / 2 - 0.02, y, 0]].forEach(function (r) { p.push(r.concat(holz)); });
    p.push([b, a.voliere ? 0.3 : a.terra ? 0.4 : 0.22, 0.04, 0, y, t / 2 - 0.02, a.terra ? 0x6f8f63 : a.voliere ? holz : 0xcfe6ee]);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (e) { p.push([0.05, hoch, 0.05, e[0] * (b / 2 - 0.025), y, e[1] * (t / 2 - 0.025), a.voliere ? 0xe8ecef : dunkel]); });
    [-1, 1].forEach(function (s) { p.push([b, 0.04, 0.05, 0, y + hoch, s * (t / 2 - 0.025), a.voliere ? 0xe8ecef : dunkel], [0.05, 0.04, t, s * (b / 2 - 0.025), y + hoch, 0, a.voliere ? 0xe8ecef : dunkel]); });
    if (a.voliere) {
      for (var i = 1; i < 10; i++) p.push([0.012, hoch, 0.012, -b / 2 + i * b / 10, y, -t / 2 + 0.025, 0xe8ecef], [0.012, hoch, 0.012, -b / 2 + i * b / 10, y, t / 2 - 0.025, 0xe8ecef]);
      p.push([b - 0.1, 0.03, 0.03, 0, y + 0.62, 0.05, dunkel], [0.6, 0.03, 0.03, 0.35, y + 0.95, -0.1, dunkel], [0.16, 0.12, 0.12, -0.55, y + 0.05, 0.15, 0x39a7c9]);
    } else if (a.terra) {
      p.push([0.42, 0.16, 0.26, -0.45, y + 0.05, 0.16, 0x8b8378], [0.26, 0.1, 0.2, -0.38, y + 0.21, 0.18, 0xa39a8c], [0.3, 0.03, 0.18, 0.5, y + 0.05, -0.2, 0x5fb4d0], [0.05, 0.36, 0.05, 0.56, y + 0.05, 0.2, 0x5c7a3a], [0.22, 0.14, 0.2, 0.56, y + 0.34, 0.2, 0x4f9a45], [0.16, 0.1, 0.14, 0.4, y + 0.05, 0.22, 0x5cab50],
        [0.5, 0.05, 0.12, 0, y + hoch, 0, 0x26303a], [0.4, 0.02, 0.1, 0, y + hoch - 0.02, 0, 0xffe6a0]);
    } else if (a.id === "schildkroete") p.push([0.4, 0.2, 0.3, -0.48, y + 0.05, 0.16, 0xa9744a], [0.44, 0.04, 0.34, -0.48, y + 0.25, 0.16, 0xc04a35], [0.24, 0.03, 0.2, 0.5, y + 0.05, -0.18, 0x5fb4d0], [0.14, 0.1, 0.12, 0.5, y + 0.05, 0.2, 0x4f9a45]);
    else {
      // Häuschen, Napf, Heu und je nach Art ein Laufrad oder Tunnel
      var x = -b / 2 + 0.3, z = t / 2 - 0.24;
      p.push([0.36, 0.2, 0.3, x, y + 0.05, z, 0xd9a066], [0.42, 0.05, 0.36, x, y + 0.25, z, 0xd5402b], [0.12, 0.12, 0.02, x, y + 0.05, z - 0.155, 0x4a3324], [0.16, 0.06, 0.16, b / 2 - 0.22, y + 0.05, -t / 2 + 0.2, 0x39a7c9], [0.3, 0.12, 0.18, b / 2 - 0.26, y + 0.05, t / 2 - 0.18, 0xd8c45a]);
      if (a.id === "hamster" || a.id === "maus") for (var k = 0; k < 8; k++) { var w = k * Math.PI / 4; p.push([0.15, 0.03, 0.12, 0.12 + Math.sin(w) * 0.16, y + 0.23 - Math.cos(w) * 0.16, t / 2 - 0.14, k % 2 ? 0xffb02e : 0xff7f50, 0, w]); }
      if (gr) p.push([0.5, 0.05, 0.3, 0.2, y + 0.26, 0.2, 0x9a6a42], [0.05, 0.22, 0.3, -0.03, y + 0.05, 0.2, 0x9a6a42], [0.05, 0.22, 0.3, 0.43, y + 0.05, 0.2, 0x9a6a42]);
    }
    return { r: [b / 2, t / 2], teile: p, y: y + 0.05, b: b, t: t };
  }
  var MOEBEL = [];
  ARTEN.forEach(function (a) {
    if (a.frei) return;
    a.gehege = gehege(a);
    MOEBEL.push({ id: "gehege-" + a.id, name: "Gehege: " + a.name, preis: 0, icon: a.icon, r: a.gehege.r, teile: a.gehege.teile });
  });

  // ---------- Spielstand: { futter, tiere: [{ id, art, farbe, name, satt, froh }], mit: id } ----------
  function stand(roh) {
    var s = { futter: 0, tiere: [], mit: 0 };
    if (!roh || typeof roh !== "object") return s;
    s.futter = Math.floor(zahl(roh.futter, 0, 0, 99));
    if (Array.isArray(roh.tiere)) roh.tiere.slice(0, MAX).forEach(function (t, i) {
      var a = t && art(t.art); if (!a) return;
      s.tiere.push({ id: i + 1, art: a.id, farbe: Math.floor(zahl(t.farbe, 0, 0, T.arten[a.id].farben.length - 1)), name: NAMEN.indexOf(t.name) >= 0 ? t.name : NAMEN[i], satt: zahl(t.satt, 80, 0, 100), froh: zahl(t.froh, 80, 0, 100) });
      if (roh.mit === t.id && a.frei) s.mit = i + 1;
    });
    return s;
  }

  // ====================================================================
  // Welt
  // ====================================================================
  var A = null, S = { garten: [], garten2: [], scharen: {}, spur: [], begleiter: null, heim: [], heimKey: "", uhr: 0, herz: null };
  function ts() { return A.st().tiere; }
  function schar(id) { return S.scharen[id] || (S.scharen[id] = T.schar(A.g.world.scene, id, 16)); }
  function farbe(t) { return T.arten[t.art].farben[t.farbe]; }
  // Teile um r Vierteldrehungen drehen und verschieben (wie beim Einrichten)
  function dreh(b, x, y, z, r) {
    var px = b[3], pz = b[5], kx = b[7] || 0, kz = b[8] || 0;
    for (var k = 0; k < r; k++) { var t = px; px = pz; pz = -t; t = kx; kx = kz; kz = -t; }
    return [r % 2 ? b[2] : b[0], b[1], r % 2 ? b[0] : b[2], x + px, y + b[4], z + pz, b[6], kx, kz];
  }

  function gartenBauen() {
    var B = A.boden, p = [], solids = [], b = G.x1 - G.x0, t = G.z1 - G.z0, cx = (G.x0 + G.x1) / 2, weiss = 0xffffff, holz = 0x9a6a42;
    // Gehweg vor Laden und Garten, Rasen, Weg
    p.push([33, 0.05, 5, -230.5, B, 218.4, 0xd8cdb8], [b, 0.05, t, cx, B, (G.z0 + G.z1) / 2, 0x7cb35f], [2.6, 0.03, WIESE - G.z0 + 0.4, G.tor, B + 0.05, (WIESE + G.z0) / 2, 0xe2d6c2]);
    function zaun(x1, z1, x2, z2, h) {
      var lx = Math.abs(x2 - x1), lz = Math.abs(z2 - z1), n = Math.max(1, Math.round((lx + lz) / 1.1));
      for (var i = 0; i <= n; i++) p.push([0.12, h, 0.12, x1 + (x2 - x1) * i / n, B, z1 + (z2 - z1) * i / n, holz]);
      [0.4, 0.8].forEach(function (k) { p.push([Math.max(0.05, lx), 0.09, Math.max(0.05, lz), (x1 + x2) / 2, B + h * k, (z1 + z2) / 2, 0xd9b27c]); });
      solids.push({ minX: Math.min(x1, x2) - 0.1, maxX: Math.max(x1, x2) + 0.1, minZ: Math.min(z1, z2) - 0.1, maxZ: Math.max(z1, z2) + 0.1, h: h });
    }
    zaun(G.x0, G.z0, G.tor - 1.4, G.z0, 0.9); zaun(G.tor + 1.4, G.z0, G.x1, G.z0, 0.9);
    zaun(G.x0, G.z0, G.x0, G.z1, 0.9); zaun(G.x1, G.z0, G.x1, G.z1, 0.9); zaun(G.x0, G.z1, G.x1, G.z1, 0.9);
    // Torbogen
    [-1.55, 1.55].forEach(function (d) { p.push([0.24, 3, 0.24, G.tor + d, B, G.z0, holz], [0.7, 0.5, 0.7, G.tor + d * 1.5, B, G.z0 - 0.7, 0xc9683f], [0.6, 0.35, 0.6, G.tor + d * 1.5, B + 0.45, G.z0 - 0.7, 0x3c8a3a], [0.3, 0.2, 0.3, G.tor + d * 1.5, B + 0.75, G.z0 - 0.7, 0xff7fb0]); });
    p.push([3.6, 0.2, 0.3, G.tor, B + 3, G.z0, LADEN.akzent]);
    A.g.world.scene.add(A.schild("TIERGARTEN", 3.1, 0.62, G.tor, B + 2.62, G.z0 - 0.18, Math.PI, "#2f8f6b"));
    // Kleine Tiere: je Seite eine Reihe Gehege, offen zum Weg
    var klein = ARTEN.filter(function (a) { return !a.frei; });
    klein.forEach(function (a, i) {
      var li = i % 2 === 0, x = li ? G.tor - 3.6 : G.tor + 3.6, z = G.z0 + 2.4 + Math.floor(i / 2) * 2.75, g = a.gehege, r = li ? 3 : 1;
      g.teile.forEach(function (q) { p.push(dreh(q, x, B + 0.05, z, r)); });
      solids.push({ minX: x - g.t / 2, maxX: x + g.t / 2, minZ: z - g.b / 2, maxZ: z + g.b / 2, h: 1.1 });
      S.garten.push({ art: a, x: x + (li ? 0.9 : -0.9), z: z, tiere: bewohner(a, x, B + 0.05, z, r, a.n, null) });
    });
    // Wiese für Hunde und Katzen
    zaun(G.x0, WIESE, G.x1, WIESE, 0.65);
    p.push([1.5, 0.9, 1.3, G.x0 + 1.4, B, G.z1 - 1.2, 0xd9a066], [1.8, 0.14, 1.6, G.x0 + 1.4, B + 0.9, G.z1 - 1.2, 0xd5402b], [0.6, 0.6, 0.04, G.x0 + 1.4, B, G.z1 - 1.87, 0x4a3324],
      [0.22, 1.9, 0.22, G.x1 - 1.5, B, G.z1 - 1.2, 0xc9a878], [1, 0.1, 1, G.x1 - 1.5, B, G.z1 - 1.2, 0x7a4fa8], [0.9, 0.1, 0.7, G.x1 - 1.3, B + 1, G.z1 - 1.2, 0x7a4fa8], [0.8, 0.1, 0.8, G.x1 - 1.5, B + 1.9, G.z1 - 1.2, 0x7a4fa8],
      [0.5, 0.12, 0.5, G.tor - 1, B, WIESE + 0.8, 0x39a7c9], [0.5, 0.12, 0.5, G.tor + 1, B, WIESE + 0.8, 0xffb02e], [0.24, 0.24, 0.24, G.tor + 2.6, B + 0.05, WIESE + 3, 0xff5a7a]);
    var raum = { minX: G.x0 + 0.7, maxX: G.x1 - 0.7, minZ: WIESE + 0.6, maxZ: G.z1 - 0.7 };
    var frei = function (x, z) { return !(z > G.z1 - 2.4 && (x < G.x0 + 2.8 || x > G.x1 - 2.6)); };
    ["hund", "katze"].forEach(function (id, i) {
      var l = []; for (var k = 0; k < 3; k++) l.push(T.streuner(id, raum, B + 0.05, T.arten[id].farben[k], frei));
      S.garten.push({ art: art(id), x: G.tor + (i ? 1.6 : -1.6), z: WIESE - 0.9, tiere: l });
    });
    // Laden: große Pfote auf dem Dach, Futtersäcke vor der Tür
    p.push([4.4, 0.3, 0.5, LADEN.x, B + LADEN.h + 0.4, 221.6, weiss], [1.5, 1.1, 0.3, LADEN.x, B + LADEN.h + 0.8, 221.6, LADEN.akzent]);
    [-1.05, -0.38, 0.38, 1.05].forEach(function (q, i) { p.push([0.5, 0.62, 0.3, LADEN.x + q, B + LADEN.h + (i % 3 ? 2.1 : 1.65), 221.6, LADEN.akzent]); });
    [[-3, 0xe0a65a], [-3.8, 0x57b864], [3, 0x39a7c9], [3.8, 0xe0654a]].forEach(function (f) { p.push([0.62, 0.8, 0.4, LADEN.x + f[0], B + 0.05, 220.3, f[1]], [0.4, 0.3, 0.03, LADEN.x + f[0], B + 0.3, 220.09, weiss]); });
    A.g.world.scene.add(A.boxes(p));
    A.setSolids(A.g, [], solids);
  }
  // Tiere in einem Gehege; r = Vierteldrehungen, farbe null = bunt gemischt
  function bewohner(a, x, y, z, r, n, fest) {
    var g = a.gehege, q = r % 2, hx = (q ? g.t : g.b) / 2 - 0.28, hz = (q ? g.b : g.t) / 2 - 0.28, l = [], fs = T.arten[a.id].farben;
    // Das Häuschen steht hinten; die Tiere bleiben vorn, wo man sie sieht
    var vorn = dreh([0, 0, 0, 0, 0, -g.t * 0.14, 0], 0, 0, 0, r), hin = a.voliere || a.terra ? 0 : 1;
    var raum = { minX: x + vorn[3] * hin - hx * 0.8, maxX: x + vorn[3] * hin + hx * 0.8, minZ: z + vorn[5] * hin - hz * 0.8, maxZ: z + vorn[5] * hin + hz * 0.8 };
    for (var i = 0; i < n; i++) {
      var t = T.streuner(a.id, raum, y + g.y, fs[fest === null ? i % fs.length : i && a.n > 1 ? (fest + i) % fs.length : fest]);
      if (a.voliere) { var o = dreh([0, 0, 0, -0.3 + i * 0.5, 0, 0.05, 0], x, 0, z, r); t.x = o[3]; t.z = o[5]; t.grund = t.y = y + g.y + 0.6; t.yaw = Math.PI + r * Math.PI / 2; t.sitzt = true; }
      if (a.id === "schlange") { t.x = x; t.z = z; t.yaw = Math.PI + r * Math.PI / 2; t.sitzt = true; }
      l.push(t);
    }
    return l;
  }
  function bewege(t, dt) {
    if (!t.sitzt) { t.schritt(dt); return; }
    t.ruhe += dt;
    if (t.art === "wellensittich") { t.gang += dt * 22; t.staerke = Math.sin(t.ruhe * 0.7) > 0.93 ? 1 : 0; t.y = t.grund + (t.staerke ? Math.abs(Math.sin(t.ruhe * 0.7) - 0.93) * 1.6 : 0); }
  }

  // ---------- Eigene Tiere ----------
  function meinGehege(t) {
    // Das n-te Tier einer Art wohnt im n-ten aufgestellten Gehege dieser Art
    var n = ts().tiere.filter(function (o) { return o.art === t.art && o.id < t.id; }).length;
    return A.st().moebel.filter(function (m) { return m.id === "gehege-" + t.art && m.x !== undefined; })[n] || null;
  }
  function wo(t) {
    var a = art(t.art), i = A.zuhause();
    if (ts().mit === t.id) return "mit";
    if (!i) return "laden";
    return a.frei || meinGehege(t) ? "heim" : "laden";
  }
  function woText(t) {
    var w = wo(t), a = art(t.art);
    if (w === "mit") return "Begleitet dich";
    if (w === "heim") return a.frei ? "Spielt in deinem Garten" : "Wohnt bei dir im Gehege";
    return A.zuhause() ? "Wartet im Tiergarten auf sein Gehege in deinem Haus" : "Wartet im Tiergarten, bis du ein Haus hast";
  }
  // Orte der eigenen Tiere neu bestimmen, sobald sich Haus, Möbel oder Begleitung ändern
  function heimPruefen() {
    var i = A.zuhause(), st = A.st(), key = (i ? i.typ.id + i.plot.id : "-") + "|" + ts().mit + "|" + ts().tiere.map(function (t) { return t.id + t.art + t.farbe; }).join() + "|" + st.moebel.map(function (m) { return m.id.indexOf("gehege") ? "" : [m.id, m.x, m.z, m.r, m.e].join(); }).join("/");
    if (key === S.heimKey) return;
    S.heimKey = key; S.heim = []; S.gaeste = [];
    ts().tiere.forEach(function (t) {
      var a = art(t.art), w = wo(t), l;
      if (w === "mit") return;
      if (w === "heim" && a.frei) {
        var f = i.plot.f, hd = i.typ.d / 2, z1 = i.plot.z + f * (hd + 1), z2 = i.plot.z + f * 8.1;
        var raum = { minX: i.plot.x - 8, maxX: i.plot.x + 8, minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2) };
        l = [T.streuner(t.art, raum, A.haus.boden, farbe(t), function (x, z) {
          return !A.g.grid.query(x, z, 0.6).some(function (b) { return x > b.minX - 0.4 && x < b.maxX + 0.4 && z > b.minZ - 0.4 && z < b.maxZ + 0.4; }) && !(i.typ.pool && x < i.plot.x - 2 && Math.abs(z - i.plot.z) < hd + 4.2);
        })];
        S.heim.push({ t: t, tiere: l, draussen: true });
      } else if (w === "heim") {
        var m = meinGehege(t);
        l = bewohner(a, i.plot.x + m.x, A.haus.boden + 0.05 + (m.e || 0) * A.haus.etage, i.plot.z + m.z, m.r || 0, a.n, t.farbe);
        S.heim.push({ t: t, tiere: l, e: m.e || 0, x: i.plot.x + m.x, z: i.plot.z + m.z });
      } else {
        // Wartet im Tiergarten bei den anderen seiner Art
        var platz = S.garten.filter(function (q) { return q.art === a; })[0], vor = platz.tiere[0];
        l = [T.streuner(t.art, vor.raum, vor.grund, farbe(t))];
        if (vor.sitzt) { l[0].sitzt = true; l[0].x = vor.x; l[0].z = vor.z - 0.3; l[0].yaw = vor.yaw; if (t.art === "schlange") return; }
        S.gaeste.push({ t: t, tiere: l });
      }
    });
  }

  // Begleitung läuft in den Fußspuren nach und kommt so überall durch, auch über Treppen
  function begleite(g, dt) {
    var t = ts().tiere.filter(function (o) { return o.id === ts().mit; })[0], p = g.player;
    if (!t) { S.begleiter = null; S.spur = []; return; }
    var y = (A.L.drinnen ? A.haus.boden + Math.max(0, A.L.y - 0.05) : A.boden) + 0.02;
    if (p.car || A.schwimmt()) { S.weg = !!p.car; S.spur = []; if (p.car) return; }
    var b = S.begleiter;
    if (!b || b.art !== t.art || b.von !== t.id) {
      b = S.begleiter = T.streuner(t.art, { minX: p.x, maxX: p.x, minZ: p.z, maxZ: p.z }, y, farbe(t)); b.von = t.id; b.x = p.x - Math.sin(p.yaw) * 1.4 + Math.cos(p.yaw) * 0.5; b.z = p.z - Math.cos(p.yaw) * 1.4 - Math.sin(p.yaw) * 0.5;
    }
    b.farbe = farbe(t); b.ruhe += dt;
    if (S.weg || Math.hypot(p.x - b.x, p.z - b.z) > 22 && !A.schwimmt()) { S.weg = false; S.spur = []; b.x = p.x - Math.sin(p.yaw) * 1.2; b.z = p.z - Math.cos(p.yaw) * 1.2; b.grund = b.y = y; }
    var l = S.spur[S.spur.length - 1];
    if (!A.schwimmt() && (!l || Math.hypot(p.x - l[0], p.z - l[1]) > 0.35)) { S.spur.push([p.x, p.z, y]); if (S.spur.length > 90) S.spur.shift(); }
    var ab = Math.hypot(p.x - b.x, p.z - b.z), rest = S.spur.length * 0.35;
    if (S.spur.length && (ab > 1.7 || rest > 3.2 && ab > 1.1)) {
      var q = S.spur[0], v = Math.min(11, 1.6 + Math.max(0, rest - 1.4) * 3.2), n = S.spur[Math.min(3, S.spur.length - 1)], w0 = Math.atan2(n[0] - q[0], n[1] - q[1]);
      // Draußen läuft das Tier seitlich versetzt, damit es nicht vor der Kamera steht
      var seite = A.L.drinnen || S.spur.length < 3 ? 0 : 0.95, r = T.gehe(b, q[0] - Math.cos(w0) * seite, q[1] + Math.sin(w0) * seite, v, dt);
      b.grund += (q[2] - b.grund) * Math.min(1, dt * 10);
      if (r < 0.25) S.spur.shift();
    } else {
      // Steht: zur Spielfigur schauen, bei wenig Platz einen Schritt ausweichen
      b.staerke = Math.max(0, b.staerke - dt * 6); b.y = b.grund;
      var w = Math.atan2(p.x - b.x, p.z - b.z); b.yaw += Math.atan2(Math.sin(w - b.yaw), Math.cos(w - b.yaw)) * Math.min(1, dt * 3);
      if (ab < 1.7) S.spur = S.spur.slice(-1);
    }
  }

  function zeichne(g, dt) {
    var p = g.camera.position, n = {}, i = A.zuhause();
    function alle(liste) { liste.forEach(function (t) { bewege(t, dt); var s = schar(t.art), k = n[t.art] || 0; if (k < 16) { s.setze(k, t); n[t.art] = k + 1; } }); }
    if (Math.hypot(p.x + 222, p.z - 232) < 75) { S.garten.forEach(function (q) { alle(q.tiere); }); S.gaeste.forEach(function (q) { alle(q.tiere); }); }
    if (i && Math.hypot(p.x - i.plot.x, p.z - i.plot.z) < 60) S.heim.forEach(function (q) {
      if (q.draussen ? !A.L.sicht : A.L.sicht !== null && q.e <= A.L.sicht) alle(q.tiere);
    });
    if (S.begleiter && !g.player.car) { var b = S.begleiter, s = schar(b.art), k = n[b.art] || 0; if (k < 16) { s.setze(k, b); n[b.art] = k + 1; } }
    Object.keys(S.scharen).forEach(function (id) { S.scharen[id].fertig(n[id] || 0); });
  }

  function takt(g, dt) {
    heimPruefen(); begleite(g, dt); zeichne(g, dt);
    S.herz.takt(dt, Math.atan2(g.camera.position.x - g.player.x, g.camera.position.z - g.player.z));
    S.uhr += dt;
    if (S.uhr > 20) { S.uhr = 0; ts().tiere.forEach(function (t) { t.satt = Math.max(5, t.satt - 2); t.froh = Math.max(20, t.froh - 1); }); if (ts().tiere.length) A.sichern(); }
  }

  // ====================================================================
  // Aktionen und Fenster
  // ====================================================================
  function ort(t) { var b = S.begleiter; if (ts().mit === t.id && b) return b; var h = S.heim.concat(S.gaeste || []).filter(function (q) { return q.t === t; })[0]; return h ? h.tiere[0] : null; }
  function herz(t) { var o = ort(t); if (o) S.herz.an(o.x, o.y + 0.5, o.z); }
  function laune(t) { return t.satt < 30 ? "hat Hunger" : t.froh < 45 ? "möchte Zeit mit dir" : t.froh > 85 ? "ist überglücklich" : "fühlt sich wohl"; }
  function balken(name, v, f) {
    return A.h("div", { cls: "sb-tb" }, A.h("span", { text: name }), A.h("div", { cls: "lf-bar", attr: { role: "img", "aria-label": name + " " + Math.round(v) + " von 100" } }, A.h("i", { attr: { style: "width:" + v + "%;background:" + f } })));
  }
  function mitBild(a, f, titel, text, btn, cls) { var r = A.row("", titel, text, btn, cls); r.replaceChild(T.bild(A.g, a.id, T.arten[a.id].farben[f]), r.firstChild); return r; }

  function streicheln(t) {
    var a = art(t.art); t.froh = Math.min(100, t.froh + 12); herz(t); A.sound("pickup"); A.sichern();
    A.toast(a.still ? t.name + " schaut dich aus acht Augen an." : a.n > 1 ? t.name + " und die anderen freuen sich." : t.name + " freut sich über dich.");
  }
  function tierFenster(t) {
    var a = art(t.art);
    A.fenster(t.name, function (b) {
      var s = ts(), w = wo(t);
      b.append(A.h("div", { cls: "sb-tk" }, T.bild(A.g, a.id, farbe(t)), A.h("div", {}, A.h("b", { text: a.name + " · " + laune(t) }), A.h("p", { text: woText(t) }), balken("Satt", t.satt, "#ffd35a"), balken("Froh", t.froh, "#ff7f9a"))));
      b.append(A.row("🥣", "Füttern", "Futter im Vorrat: " + s.futter, s.futter ? A.h("button", { cls: "lf-btn", text: t.satt > 95 ? "Schon satt" : "Füttern", disabled: t.satt > 95, on: function () {
        if (!s.futter || t.satt > 95) return; s.futter--; t.satt = Math.min(100, t.satt + 35); t.froh = Math.min(100, t.froh + 5); herz(t); A.sound("pickup"); A.sichern(); A.neu(); } }) : A.buy(FUTTER_PREIS, function () { s.futter += FUTTER_MENGE; }, FUTTER_MENGE + "× kaufen")));
      b.append(A.row(a.still ? "👀" : "🤚", a.still ? "Beobachten" : "Streicheln", a.tipp, A.h("button", { cls: "lf-btn", text: a.still ? "Zuschauen" : "Streicheln", on: function () { streicheln(t); A.neu(); } })));
      b.append(A.row("🎾", a.spiel, "Macht froh und ein bisschen hungrig", A.h("button", { cls: "lf-btn", text: "Los", disabled: t.satt < 20, on: function () { t.froh = Math.min(100, t.froh + 25); t.satt = Math.max(5, t.satt - 6); herz(t); A.sound("pickup"); A.sichern(); A.neu(); } })));
      if (a.frei) b.append(A.row("🐾", w === "mit" ? "Begleitet dich gerade" : "Zusammen losgehen", "Es kann immer ein Tier mitkommen", A.h("button", { cls: "lf-btn", text: w === "mit" ? (A.zuhause() ? "Nach Hause" : "In den Tiergarten") : "Mitnehmen", on: function () {
        s.mit = w === "mit" ? 0 : t.id; S.begleiter = null; A.sichern(); A.zu(); A.toast(w === "mit" ? t.name + " ruht sich aus." : t.name + " kommt mit!"); } })));
      else if (w === "laden" && A.zuhause()) b.append(A.h("button", { cls: "lf-btn wide", text: "Gehege aufstellen", on: function () { gehegeAufstellen(t); } }));
      b.append(A.h("button", { cls: "lf-btn ghost wide", text: "Anderer Name", on: function () { t.name = neuerName(t.name); A.sichern(); tierFenster(t); } }));
    });
  }
  function gehegeAufstellen(t) {
    var m = A.st().moebel.filter(function (q) { return q.id === "gehege-" + t.art && q.x === undefined; })[0];
    if (!m) return;
    if (!A.L.drinnen) { A.zu(); A.ziel("zuhause"); A.toast("Geh in dein Haus, dort kannst du das Gehege aufstellen."); return; }
    A.einrichten(m);
  }
  function neuerName(alt) {
    var weg = ts().tiere.map(function (t) { return t.name; }), l = NAMEN.filter(function (n) { return n !== alt && weg.indexOf(n) < 0; });
    return l[Math.floor(Math.random() * l.length)];
  }

  // Kennenlernen: Farbe und Name aussuchen, dann einziehen lassen
  function kennenlernen(a) {
    var f = 0, name = neuerName(""), fs = T.arten[a.id].farben;
    A.fenster(a.name, function (b) {
      var voll = ts().tiere.length >= MAX;
      b.append(A.h("div", { cls: "sb-tk" }, T.bild(A.g, a.id, fs[f]), A.h("div", {}, A.h("b", { text: name + (a.n > 1 ? (a.n === 2 ? " und Freund" : " und Freunde") : "") }), A.h("p", { text: a.tipp }))));
      var wahl = A.h("div", { cls: "sb-tf" });
      fs.forEach(function (q, i) { var k = A.h("button", { cls: "sb-tw", attr: { "aria-pressed": String(i === f), "aria-label": "Farbe " + (i + 1) }, on: function () { f = i; A.neu(); } }, T.bild(A.g, a.id, q)); wahl.append(k); });
      b.append(A.head("Welche Farbe?"), wahl, A.h("button", { cls: "lf-btn ghost wide", text: "Anderer Name", on: function () { name = neuerName(name); A.neu(); } }));
      b.append(A.h("p", { cls: "lf-note", text: voll ? "Du kümmerst dich schon um " + MAX + " Tiere. Mehr geht gerade nicht." : a.frei ? "Napf, Körbchen und Futter sind dabei. Kommt gleich mit dir mit." : (a.n > 1 ? "Sie ziehen zu " + (a.n === 2 ? "zweit" : "dritt") + " ein. " : "") + "Gehege und Futter sind dabei. Das Gehege stellst du in deinem Haus auf." }));
      var kauf = A.buy(a.preis, function () { einziehen(a, f, name); }, "Ein Zuhause geben"); kauf.className += " wide"; if (voll) kauf.disabled = true;
      b.append(kauf, A.h("button", { cls: "lf-btn ghost wide", text: "Alle Tiere ansehen", on: function () { window.__SB_LIFE.oeffne("tierhandlung"); } }));
    });
  }
  function einziehen(a, f, name) {
    var s = ts(), id = s.tiere.reduce(function (m, t) { return Math.max(m, t.id); }, 0) + 1, t = { id: id, art: a.id, farbe: f, name: name, satt: 80, froh: 90 };
    s.tiere.push(t); s.futter = Math.min(99, s.futter + 3);
    if (a.frei) { s.mit = id; S.begleiter = null; } else A.st().moebel.push({ id: "gehege-" + a.id });
    heimPruefen(); A.sound("pickup"); A.sichern();
    // Nach dem Kauf zeichnet der Laden neu; das Willkommen kommt gleich danach
    setTimeout(function () { tierFenster(t); A.toast("Willkommen, " + name + "!"); }, 0);
  }

  function laden(b) {
    b.append(A.h("p", { cls: "lf-note", text: "Nebenan im Tiergarten kannst du alle Tiere besuchen." }), A.row("🥣", "Futter, " + FUTTER_MENGE + " Portionen", "Im Vorrat: " + ts().futter, A.buy(FUTTER_PREIS, function () { ts().futter = Math.min(99, ts().futter + FUTTER_MENGE); })), A.head("Wer sucht ein Zuhause?"));
    ARTEN.forEach(function (a) { b.append(mitBild(a, 0, a.name, a.tipp, A.h("button", { cls: "lf-btn", text: "Kennenlernen", on: function () { kennenlernen(a); } }))); });
  }
  function handy(b) {
    var s = ts();
    if (!s.tiere.length) { b.append(A.h("p", { cls: "lf-note", text: "Du hast noch kein Tier. In der Tierhandlung warten viele auf ein Zuhause." }), A.h("button", { cls: "lf-btn wide", text: "Zur Tierhandlung", on: function () { A.ziel("tierhandlung"); A.zu(); } })); return; }
    b.append(A.h("p", { cls: "lf-note", text: "Futter im Vorrat: " + s.futter }));
    s.tiere.forEach(function (t) { b.append(mitBild(art(t.art), t.farbe, t.name, laune(t).charAt(0).toUpperCase() + laune(t).slice(1) + ". " + woText(t) + ".", A.h("button", { cls: "lf-btn", text: "Kümmern", on: function () { tierFenster(t); } }), t.satt < 30 ? "" : "hi")); });
  }

  function aktion(g) {
    var p = g.player, best = null, bd;
    if (A.L.drinnen) {
      bd = 1.9;
      S.heim.forEach(function (q) { if (q.draussen || q.e !== A.L.etage) return; var d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; best = q.t; } });
      return best && { label: "Kümmern · " + best.name, fn: function () { tierFenster(best); } };
    }
    if (p.x > G.x0 && p.x < G.x1 && p.z > G.z0 - 0.5 && p.z < WIESE) {
      bd = 1.7;
      S.garten.forEach(function (q) { var d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; best = q.art; } });
      if (best) return { label: "Kennenlernen · " + best.name, fn: function () { kennenlernen(best); } };
    }
    return null;
  }
  function nah(g) {
    var p = g.player, best = null, bd = 2.1;
    S.heim.forEach(function (q) { if (!q.draussen) return; var d = Math.hypot(p.x - q.tiere[0].x, p.z - q.tiere[0].z); if (d < bd) { bd = d; best = q.t; } });
    if (!best && S.begleiter && Math.hypot(p.x - S.begleiter.x, p.z - S.begleiter.z) < bd) best = ts().tiere.filter(function (t) { return t.id === ts().mit; })[0];
    return best ? { label: "Streicheln · " + best.name, fn: function () { streicheln(best); } } : null;
  }

  function start(api) {
    A = api;
    var s = document.createElement("style");
    s.textContent = ".sb-tierbild{flex:none;width:64px;height:64px;border-radius:14px}.sb-tk{display:flex;gap:14px;align-items:center;padding:10px 6px}.sb-tk>.sb-tierbild{width:132px;height:132px;border-radius:20px}.sb-tk>div{flex:1;min-width:0}.sb-tk b{font-size:19px}.sb-tk p{margin:4px 0 10px;font-size:15px;line-height:1.35;color:#d9d2cc}" +
      ".sb-tb{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700}.sb-tb span{width:38px}.sb-tb .lf-bar{flex:1;margin:4px 0}.sb-tf{display:flex;gap:8px;flex-wrap:wrap}.sb-tw{padding:4px;border-radius:18px;background:#ffffff14;line-height:0}.sb-tw[aria-pressed=true]{background:#b9ec6a}" +
      "@media (max-width:520px){.sb-tk>.sb-tierbild{width:104px;height:104px}.sb-tierbild{width:52px;height:52px}}";
    document.head.appendChild(s);
    S.herz = T.herzen(A.g.world.scene);
    gartenBauen(); heimPruefen();
  }

  (window.__SB_LIFE_PLUS = window.__SB_LIFE_PLUS || []).push({
    id: "tiere", orte: { tierhandlung: LADEN }, laeden: { tierhandlung: laden }, moebel: MOEBEL, stand: stand,
    start: start, takt: takt, aktion: aktion, aktionZuletzt: nah, handy: { id: "tiere", name: "Tiere", zeige: handy }
  });
})();
