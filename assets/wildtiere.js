/*
 * Sonnenbucht – Wildtiere und Waldpflanzen als Formen für tiere.js
 * Nur Daten: Jede Art besteht aus Ellipsoiden (ei) und Kegeln (stab), siehe tiere.js.
 * tempo = m/s beim Laufen, scheu = Abstand, ab dem ein Tier ausweicht, text = Eintrag im Naturbuch.
 */
(function () {
  "use strict";
  var T = window.__SB_TIERE, A = T.arten, G = T.gelenk, W = 0xffffff, F = { f: 1 }, bein = G.bein, kopf = G.kopf, schwanz = G.schwanz, fluegel = G.fluegel, mit = G.mit;

  A.reh = { tempo: 1.3, schritt: 6, scheu: 7, name: "Reh", text: "Rehe fressen Kräuter und Knospen. Ihre Ohren drehen sich einzeln.", farben: [0xb5713d, 0xa8653a], bau: function (b) {
    var k = kopf(1.0, 0.36, 0.08);
    b.ei(0, 0.82, 0, 0.19, 0.2, 0.42, W, F).ei(0, 0.84, 0.24, 0.18, 0.2, 0.2, W, F).ei(0, 0.73, 0, 0.15, 0.14, 0.36, 0xe9cfae).ei(0, 0.88, -0.4, 0.1, 0.12, 0.05, 0xfff6ea);
    b.stab([0, 0.92, 0.32], [0, 1.24, 0.5], 0.11, 0.075, W, mit(k)).ei(0, 1.3, 0.55, 0.085, 0.09, 0.12, W, mit(k)).ei(0, 1.26, 0.67, 0.05, 0.05, 0.09, 0xe9cfae, { g: k }).ei(0, 1.275, 0.755, 0.028, 0.022, 0.02, 0x2a1c18, { g: k });
    b.augen(0.07, 1.33, 0.6, 0.022, k);
    [-1, 1].forEach(function (i) { b.ei(i * 0.13, 1.4, 0.5, 0.035, 0.1, 0.02, W, mit(k, { rz: -i * 0.9 })); b.stab([i * 0.035, 1.37, 0.5], [i * 0.07, 1.55, 0.47], 0.014, 0.008, 0x8a6a4a, { g: k }).stab([i * 0.055, 1.46, 0.485], [i * 0.075, 1.52, 0.54], 0.009, 0.005, 0x8a6a4a, { g: k }); });
    [[-0.07, 0.15], [0.05, 0.05], [-0.04, -0.12], [0.09, -0.2]].forEach(function (q) { b.ei(q[0], 1.0 - Math.abs(q[0]) * 0.35, q[1], 0.02, 0.012, 0.022, 0xf6e2c4, { fein: 5 }); });
    b.beine(0.1, 0.72, 0.27, -0.29, 0.034, W, 0x3a2c24, { amp: 0.5 });
  } };
  A.fuchs = { tempo: 1.6, schritt: 10, scheu: 5.5, name: "Fuchs", text: "Füchse hören eine Maus unter der Erde rascheln.", farben: [0xd9692b, 0xc65a22], bau: function (b) {
    var k = kopf(0.44, 0.22), s = schwanz(0.4, -0.26, 0.25);
    b.ei(0, 0.36, 0, 0.13, 0.13, 0.3, W, F).ei(0, 0.31, 0.16, 0.1, 0.11, 0.13, 0xfff4e6).ei(0, 0.52, 0.3, 0.125, 0.11, 0.12, W, mit(k)).ei(0, 0.475, 0.37, 0.085, 0.05, 0.07, 0xfff4e6, { g: k });
    b.stab([0, 0.5, 0.36], [0, 0.475, 0.52], 0.06, 0.022, W, mit(k)).ei(0, 0.485, 0.525, 0.022, 0.018, 0.018, 0x1c1412, { g: k }).augen(0.056, 0.55, 0.395, 0.017, k);
    [-1, 1].forEach(function (i) { b.stab([i * 0.075, 0.59, 0.27], [i * 0.1, 0.74, 0.26], 0.05, 0.004, W, mit(k)).stab([i * 0.092, 0.69, 0.262], [i * 0.1, 0.745, 0.26], 0.018, 0.003, 0x2a1c18, { g: k }); });
    b.stab([0, 0.38, -0.26], [0, 0.34, -0.42], 0.045, 0.08, W, mit(s)).ei(0, 0.32, -0.52, 0.085, 0.085, 0.17, W, mit(s)).ei(0, 0.3, -0.68, 0.055, 0.055, 0.08, 0xfff4e6, { g: s });
    b.beine(0.075, 0.32, 0.19, -0.2, 0.03, 0x3a2620, 0x2a1c18, { f: false });
  } };
  A.hase = { tempo: 1.4, schritt: 11, huepft: 0.16, scheu: 5, name: "Feldhase", text: "Feldhasen schlafen in einer flachen Mulde und schlagen beim Rennen Haken.", farben: [0xa98055, 0x94704c], bau: A.kaninchen.bau, s: 1.25 };
  A.eichhoernchen = { tempo: 1.5, schritt: 16, huepft: 0.07, scheu: 3.5, name: "Eichhörnchen", text: "Eichhörnchen vergessen manche Nüsse. Daraus wachsen neue Bäume.", farben: [0xb4532a, 0x7a4128, 0xa8643a], s: 1.15, bau: function (b) {
    var k = kopf(0.24, 0.05, 0.12), s = schwanz(0.1, -0.1, 0.12);
    b.ei(0, 0.14, -0.02, 0.075, 0.1, 0.1, W, mit([0, 0, 0, 0, 0, 0], { rx: -0.3 })).ei(0, 0.14, 0.05, 0.052, 0.08, 0.05, 0xfff4e6).ei(0, 0.27, 0.07, 0.062, 0.058, 0.072, W, mit(k)).ei(0, 0.255, 0.13, 0.03, 0.026, 0.03, 0xfff4e6, { g: k }).ei(0, 0.262, 0.158, 0.01, 0.008, 0.008, 0x2a1c18, { g: k, fein: 5 }).augen(0.045, 0.285, 0.105, 0.013, k);
    [-1, 1].forEach(function (i) { b.stab([i * 0.035, 0.31, 0.055], [i * 0.045, 0.4, 0.045], 0.02, 0.003, W, mit(k)); b.ei(i * 0.03, 0.16, 0.1, 0.014, 0.014, 0.035, W, F).ei(i * 0.06, 0.03, 0.03, 0.026, 0.024, 0.06, W, mit(bein(0.08, 0, 0, 0.4))); });
    b.ei(0, 0.1, -0.14, 0.04, 0.04, 0.06, W, mit(s)).ei(0, 0.2, -0.18, 0.058, 0.12, 0.055, W, mit(s)).ei(0, 0.33, -0.19, 0.062, 0.085, 0.065, W, mit(s)).ei(0, 0.39, -0.225, 0.045, 0.045, 0.045, W, mit(s)).ei(0, 0.15, 0.125, 0.022, 0.026, 0.022, 0x8a5a2c);
  } };
  A.igel = { tempo: 0.4, schritt: 12, scheu: 0, name: "Igel", text: "Ein Igel hat rund 7000 Stacheln und ist nachts unterwegs.", farben: [0x7a5c42, 0x6a5040], s: 1.3, bau: function (b) {
    var k = kopf(0.09, 0.12);
    b.ei(0, 0.11, -0.03, 0.115, 0.1, 0.15, W, F).ei(0, 0.085, 0.1, 0.06, 0.055, 0.07, 0xd9b48a, { g: k }).stab([0, 0.085, 0.13], [0, 0.075, 0.205], 0.036, 0.012, 0xd9b48a, { g: k }).ei(0, 0.078, 0.21, 0.014, 0.013, 0.013, 0x1c1412, { g: k }).augen(0.034, 0.108, 0.145, 0.011, k);
    for (var j = 0; j < 5; j++) for (var i = 0; i < 9; i++) { var u = -1.25 + i * 0.31 + (j % 2) * 0.15, v = -0.8 + j * 0.4, x = Math.sin(u) * Math.cos(v), y = Math.cos(u) * Math.cos(v), z = Math.sin(v); if (y < 0) continue; b.stab([x * 0.105, 0.11 + y * 0.09, -0.03 + z * 0.13], [x * 0.14, 0.11 + y * 0.135, -0.06 + z * 0.17], 0.012, 0.001, j % 2 ? 0xd8c3a0 : 0x4a382a); }
    b.beine(0.06, 0.05, 0.06, -0.1, 0.014, 0x8a6a50, 0x8a6a50, { f: false });
  } };
  A.ente = { tempo: 0.7, schritt: 9, scheu: 2.6, name: "Stockente", text: "Enten fetten ihre Federn ein. Darum werden sie nie nass.", farben: [0xb9b0a4, 0x9a7a58], bau: function (b) {
    var k = kopf(0.24, 0.12, 0.12);
    b.ei(0, 0.15, -0.02, 0.12, 0.1, 0.2, W, F).ei(0, 0.16, 0.1, 0.1, 0.095, 0.1, 0x7a4a34).stab([0, 0.2, -0.18], [0, 0.25, -0.28], 0.05, 0.012, 0x2a2a2e);
    b.stab([0, 0.2, 0.13], [0, 0.33, 0.16], 0.05, 0.045, 0x1f7a4c, { g: k }).stab([0, 0.235, 0.14], [0, 0.255, 0.145], 0.053, 0.052, 0xffffff, { g: k }).ei(0, 0.36, 0.175, 0.062, 0.058, 0.068, 0x1f7a4c, { g: k }).ei(0, 0.345, 0.255, 0.035, 0.012, 0.05, 0xf0b52c, { g: k }).augen(0.046, 0.378, 0.205, 0.011, k);
    [-1, 1].forEach(function (i) { b.ei(i * 0.115, 0.17, -0.04, 0.02, 0.06, 0.14, W, F).ei(i * 0.128, 0.16, -0.08, 0.01, 0.025, 0.05, 0x3a5aa8); b.stab([i * 0.045, 0.07, 0], [i * 0.045, 0.01, 0.01], 0.012, 0.012, 0xf08a2c, { g: bein(0.07, 0, i > 0 ? 0 : 3.1) }).ei(i * 0.045, 0.01, 0.03, 0.03, 0.008, 0.04, 0xf08a2c, { g: bein(0.07, 0, i > 0 ? 0 : 3.1) }); });
  } };
  A.frosch = { tempo: 0.8, schritt: 9, huepft: 0.18, scheu: 2, name: "Frosch", text: "Frösche trinken durch die Haut. Abends geben sie Konzerte.", farben: [0x5caf3c, 0x7a9a3c], bau: function (b) {
    b.ei(0, 0.07, 0, 0.085, 0.06, 0.1, W, F).ei(0, 0.05, 0.02, 0.075, 0.045, 0.09, 0xe6f0b4).ei(0, 0.09, 0.07, 0.07, 0.04, 0.055, W, F);
    [-1, 1].forEach(function (i) { b.ei(i * 0.045, 0.13, 0.07, 0.026, 0.026, 0.026, W, F).ei(i * 0.055, 0.135, 0.085, 0.017, 0.017, 0.014, 0x17120f).ei(i * 0.09, 0.045, -0.05, 0.03, 0.03, 0.065, W, mit(bein(0.05, -0.02, 0, 0.7))).ei(i * 0.1, 0.012, 0, 0.022, 0.01, 0.06, W, F).stab([i * 0.06, 0.05, 0.06], [i * 0.085, 0.01, 0.09], 0.016, 0.012, W, F); });
  } };
  function vogel(name, text, ruecken, brust, kopfF, s) {
    return { tempo: 0.5, schritt: 16, huepft: 0.05, scheu: 3.5, fliegt: true, name: name, text: text, farben: [ruecken], s: s || 1.5, bau: function (b) {
      var k = kopf(0.13, 0.05, 0.2);
      b.ei(0, 0.095, 0, 0.05, 0.052, 0.075, W, F).ei(0, 0.088, 0.03, 0.044, 0.046, 0.055, brust).ei(0, 0.155, 0.055, 0.041, 0.04, 0.042, kopfF, { g: k }).stab([0, 0.153, 0.09], [0, 0.148, 0.125], 0.011, 0.002, 0xe9a23b, { g: k }).augen(0.03, 0.165, 0.075, 0.009, k);
      b.stab([0, 0.1, -0.06], [0, 0.115, -0.16], 0.025, 0.02, W, F);
      [-1, 1].forEach(function (i) { b.ei(i * 0.1, 0.12, -0.005, 0.085, 0.01, 0.045, W, mit(fluegel(i * 0.035, 0.125, i))).stab([i * 0.02, 0.05, 0], [i * 0.022, 0, 0.01], 0.005, 0.005, 0x4a3a2c).stab([i * 0.022, 0.003, 0], [i * 0.022, 0.003, 0.03], 0.005, 0.004, 0x4a3a2c); });
    } };
  }
  A.rotkehlchen = vogel("Rotkehlchen", "Rotkehlchen singen sogar im Winter und oft noch nach Sonnenuntergang.", 0x8a6f54, 0xe8692c, 0xe8692c);
  A.blaumeise = vogel("Blaumeise", "Blaumeisen turnen kopfüber an dünnen Zweigen.", 0x4a86c8, 0xf4d84a, 0x3a78c4);
  A.amsel = vogel("Amsel", "Amseln hüpfen über Wiesen und lauschen nach Regenwürmern.", 0x26242a, 0x2e2c32, 0x26242a, 1.9);
  A.moewe = vogel("Möwe", "Möwen können Salzwasser trinken.", 0xaab4be, 0xffffff, 0xffffff, 2.6);
  A.eule = { tempo: 0, schritt: 0, scheu: 0, name: "Waldkauz", text: "Eulen fliegen lautlos und drehen den Kopf fast ganz nach hinten.", farben: [0x8a6a4a], s: 1.3, bau: function (b) {
    var k = [0, 0.3, 0, 3, 0.12, 0];
    b.ei(0, 0.19, 0, 0.115, 0.17, 0.11, W, F).ei(0, 0.17, 0.045, 0.085, 0.13, 0.08, 0xe6d3b4);
    [[-0.04, 0.22], [0.04, 0.22], [0, 0.17], [-0.045, 0.12], [0.045, 0.12]].forEach(function (q) { b.ei(q[0], q[1], 0.122, 0.012, 0.018, 0.008, 0x7a5a3c, { fein: 5 }); });
    b.ei(0, 0.38, 0.01, 0.115, 0.1, 0.1, W, mit(k));
    [-1, 1].forEach(function (i) { b.ei(i * 0.048, 0.385, 0.085, 0.05, 0.055, 0.025, 0xf0e2c8, { g: k }).ei(i * 0.046, 0.388, 0.108, 0.024, 0.026, 0.012, 0x17120f, { g: k }).ei(i * 0.04, 0.398, 0.12, 0.007, 0.007, 0.005, 0xffffff, { g: k, fein: 5 }).ei(i * 0.105, 0.19, -0.02, 0.03, 0.13, 0.075, W, F).stab([i * 0.05, 0.04, 0.05], [i * 0.05, 0, 0.08], 0.02, 0.014, 0xe9a23b); });
    b.stab([0, 0.375, 0.1], [0, 0.345, 0.128], 0.013, 0.003, 0xe9a23b, { g: k });
  } };
  A.schmetterling = { tempo: 0.8, schritt: 18, flattert: true, scheu: 0, name: "Schmetterling", text: "Schmetterlinge schmecken mit den Füßen.", farben: [0xffb02e, 0x5fb4e8, 0xf2f0a0, 0xe86a8a], s: 1.7, bau: function (b) {
    b.stab([0, 0, -0.05], [0, 0.01, 0.05], 0.007, 0.009, 0x2a2024);
    [-1, 1].forEach(function (i) { var g = fluegel(i * 0.006, 0, i); b.ei(i * 0.05, 0, 0.025, 0.048, 0.004, 0.04, W, mit(g)).ei(i * 0.04, 0, -0.03, 0.036, 0.004, 0.03, W, mit(g)).ei(i * 0.075, 0.003, 0.03, 0.012, 0.003, 0.012, 0xffffff, { g: g, fein: 5 }).stab([i * 0.003, 0.01, 0.05], [i * 0.02, 0.03, 0.08], 0.002, 0.002, 0x2a2024); });
  } };

  // ---------- Pflanzen und Kleinkram (stehen still, gleiche Technik) ----------
  A.tanne = { farben: [0x2f7a44, 0x3a8a4a, 0x276a3e], bau: function (b) {
    b.stab([0, 0, 0], [0, 1.2, 0], 0.2, 0.14, 0x7a5236);
    [[0.9, 1.25, 1.7], [1.9, 1.02, 1.6], [2.85, 0.78, 1.5], [3.7, 0.52, 1.35]].forEach(function (q, i) { b.stab([0, q[0], 0], [0, q[0] + q[2], 0], q[1], 0.02, i % 2 ? 0xe4f2dc : W, F).stab([0, q[0], 0], [0, q[0] - 0.12, 0], q[1], q[1] * 0.35, 0xb9d0b0, F); });
  } };
  A.setzling = { farben: [0x6cc04a], bau: function (b) { b.stab([0, 0, 0], [0, 0.5, 0], 0.03, 0.02, 0x7a5236).ei(0, 0.55, 0, 0.18, 0.2, 0.18, W, F).ei(0.1, 0.42, 0.05, 0.1, 0.08, 0.1, W, F).stab([0.16, 0, 0], [0.16, 0.6, 0], 0.018, 0.016, 0xd9b27c); } };
  A.stumpf = { farben: [W], bau: function (b) { b.stab([0, 0, 0], [0, 0.34, 0], 0.36, 0.27, 0x7a5236).ei(0, 0.34, 0, 0.27, 0.025, 0.27, 0xe0b98a).ei(0, 0.352, 0, 0.17, 0.02, 0.17, 0xc99a68).ei(0, 0.36, 0, 0.08, 0.018, 0.08, 0xe0b98a); } };
  A.farn = { farben: [0x4f9a45, 0x6aae4c], bau: function (b) { for (var i = 0; i < 7; i++) { var a = i * 0.9, x = Math.cos(a), z = Math.sin(a); b.stab([0, 0.02, 0], [x * 0.28, 0.36, z * 0.28], 0.03, 0.055, W, F).stab([x * 0.28, 0.36, z * 0.28], [x * 0.55, 0.26, z * 0.55], 0.055, 0.005, W, F); } } };
  A.pilz = { farben: [0xd5402b, 0xb5784a], bau: function (b) { [[0, 0, 1], [0.17, 0.08, 0.7], [-0.09, 0.16, 0.55]].forEach(function (q) { var s = q[2]; b.stab([q[0], 0, q[1]], [q[0], 0.16 * s, q[1]], 0.04 * s, 0.03 * s, 0xfff4e6).ei(q[0], 0.17 * s, q[1], 0.12 * s, 0.075 * s, 0.12 * s, W, F).ei(q[0] + 0.04 * s, 0.232 * s, q[1] + 0.03 * s, 0.02 * s, 0.01 * s, 0.02 * s, 0xffffff, { fein: 5 }).ei(q[0] - 0.05 * s, 0.226 * s, q[1], 0.018 * s, 0.01 * s, 0.018 * s, 0xffffff, { fein: 5 }); }); } };
  A.fels = { farben: [0x9aa09a, 0x86908a], bau: function (b) { b.ei(0, 0.2, 0, 0.5, 0.32, 0.4, W, { f: 1, fein: 7 }).ei(0.36, 0.1, 0.16, 0.26, 0.2, 0.24, W, { f: 1, fein: 6 }).ei(-0.05, 0.42, -0.02, 0.3, 0.09, 0.24, 0x7cab5a, { fein: 6 }); } };
  A.waldblume = { farben: [0xffffff, 0xf2a6d0, 0xb79af0, 0xffe14a], bau: function (b) { [[0, 0], [0.16, 0.1], [-0.12, 0.13], [0.04, -0.17]].forEach(function (q, i) { var h = 0.2 + i * 0.03; b.stab([q[0], 0, q[1]], [q[0], h, q[1]], 0.01, 0.008, 0x4f9a45); for (var k = 0; k < 5; k++) b.ei(q[0] + Math.cos(k * 1.257) * 0.034, h, q[1] + Math.sin(k * 1.257) * 0.034, 0.024, 0.01, 0.024, W, { f: 1, fein: 5 }); b.ei(q[0], h + 0.008, q[1], 0.018, 0.014, 0.018, 0xffc93a, { fein: 5 }); }); } };
  A.schilf = { farben: [0x7a9a4a], bau: function (b) { for (var i = 0; i < 7; i++) { var x = Math.cos(i * 2.4) * 0.05 * i, z = Math.sin(i * 2.4) * 0.05 * i, h = 0.9 + (i % 3) * 0.25; b.stab([x, 0, z], [x * 1.4, h, z * 1.4], 0.016, 0.008, W, F); if (i % 2) b.ei(x * 1.35, h - 0.1, z * 1.35, 0.03, 0.12, 0.03, 0x7a4a2c, { fein: 5 }); } } };
})();
