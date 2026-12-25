/*
 * Sonnenbucht – Tier-Baukasten
 * Eigenständiges Modul ohne eigenen three.js-Import (Vorlagen kommen über houses.js aus der Szene).
 *
 *  - Jede Tierart ist eine einzige, runde Form aus Ellipsoiden und Kegeln mit Farbe je Ecke.
 *  - Alle Tiere einer Art teilen sich einen Zeichenaufruf (InstancedMesh). Beine, Kopf, Schwanz und Flügel
 *    bewegt die Grafikkarte; pro Tier werden nur Ort und Gangart übergeben.
 *  - Tiere blicken nach +z, der Ursprung liegt am Boden. Kleine Tiere sind etwas größer als in echt, damit man sie sieht.
 *
 * Schnittstelle: window.__SB_TIERE { schar(szene, art, anzahl), herzen(szene), bild(spiel, art, farbe), streuner(...) }
 */
(function () {
  "use strict";

  var H = window.__SB_HOUSES, K = null, MAT = null, FORM = {};
  // Gelenkarten: 1 Bein (im Gang), 2 Kopf (ruhig), 3 Schwanz (seitlich), 4 Flügel, 5 Schlängeln
  var STARR = [0, 0, 0, 0, 0, 0];
  function bein(y, z, phase, amp) { return [0, y, z, 1, amp || 0.6, phase]; }
  function kopf(y, z, amp) { return [0, y, z, 2, amp || 0.1, 0]; }
  function schwanz(y, z, amp) { return [0, y, z, 3, amp || 0.35, 0]; }
  function fluegel(x, y, s) { return [x, y, 0, 4, s, 0]; }

  // ---------- Formen ----------
  function Bau() { this.p = []; this.n = []; this.c = []; this.f = []; this.d = []; this.a = []; this.i = []; }
  Bau.prototype.ecke = function (p, n, farbe, fell, g) {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(farbe.r, farbe.g, farbe.b); this.f.push(fell);
    this.d.push(g[0], g[1], g[2]); this.a.push(g[3], g[4], g[5]);
  };
  function farbeVon(hex) { return new K.Color().setHex(hex); }
  // Ellipsoid: o = { f: Fellfarbe übernehmen, g: Gelenk, rx: Neigung um x, rz: Neigung um z, fein }
  Bau.prototype.ei = function (x, y, z, a, b, c, hex, o) {
    o = o || {};
    var fein = o.fein || (Math.max(a, b, c) > 0.12 ? 10 : 7), hoch = Math.round(fein * 0.7), start = this.p.length / 3;
    var col = farbeVon(hex), cx = Math.cos(o.rx || 0), sx = Math.sin(o.rx || 0), cz = Math.cos(o.rz || 0), sz = Math.sin(o.rz || 0);
    var dreh = function (v) {
      var y1 = v[1] * cx - v[2] * sx, z1 = v[1] * sx + v[2] * cx;
      return [v[0] * cz - y1 * sz, v[0] * sz + y1 * cz, z1];
    };
    for (var j = 0; j <= hoch; j++) for (var i = 0; i <= fein; i++) {
      var t = Math.PI * j / hoch, u = Math.PI * 2 * i / fein, e = [Math.sin(t) * Math.cos(u), Math.cos(t), Math.sin(t) * Math.sin(u)];
      var q = dreh([e[0] * a, e[1] * b, e[2] * c]), n = dreh([e[0] / a, e[1] / b, e[2] / c]), l = Math.hypot(n[0], n[1], n[2]) || 1;
      this.ecke([x + q[0], y + q[1], z + q[2]], [n[0] / l, n[1] / l, n[2] / l], col, o.f ? 1 : 0, o.g || STARR);
    }
    this.netz(start, fein, hoch, true);
    return this;
  };
  // Kegelstumpf von Punkt p nach q mit Radien r und s
  Bau.prototype.stab = function (p, q, r, s, hex, o) {
    o = o || {};
    var n = 6, start = this.p.length / 3, col = farbeVon(hex), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
    d = d.map(function (v) { return v / l; });
    var h = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    var u = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]], ul = Math.hypot(u[0], u[1], u[2]);
    u = u.map(function (v) { return v / ul; });
    var w = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]];
    for (var j = 0; j < 2; j++) for (var i = 0; i <= n; i++) {
      var a = Math.PI * 2 * i / n, e = [0, 1, 2].map(function (k) { return u[k] * Math.cos(a) + w[k] * Math.sin(a); }), m = j ? q : p, rr = j ? s : r;
      this.ecke([m[0] + e[0] * rr, m[1] + e[1] * rr, m[2] + e[2] * rr], e, col, o.f ? 1 : 0, o.g || STARR);
    }
    this.netz(start, n, 1, false);
    return this;
  };
  // Dreiecke immer nach außen richten, egal in welcher Reihenfolge die Ecken liegen
  Bau.prototype.netz = function (start, spalten, zeilen) {
    var P = this.p, N = this.n, I = this.i;
    function tri(a, b, c) {
      var A = a * 3, B = b * 3, C = c * 3;
      var x1 = P[B] - P[A], y1 = P[B + 1] - P[A + 1], z1 = P[B + 2] - P[A + 2], x2 = P[C] - P[A], y2 = P[C + 1] - P[A + 1], z2 = P[C + 2] - P[A + 2];
      var nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
      if (nx * nx + ny * ny + nz * nz < 1e-16) return;
      var s = nx * (N[A] + N[B] + N[C]) + ny * (N[A + 1] + N[B + 1] + N[C + 1]) + nz * (N[A + 2] + N[B + 2] + N[C + 2]);
      if (s >= 0) I.push(a, b, c); else I.push(a, c, b);
    }
    for (var j = 0; j < zeilen; j++) for (var i = 0; i < spalten; i++) {
      var a = start + j * (spalten + 1) + i, b = a + spalten + 1;
      tri(a, b, a + 1); tri(b, b + 1, a + 1);
    }
  };
  Bau.prototype.augen = function (x, y, z, r, g, hex) {
    for (var s = -1; s <= 1; s += 2) {
      this.ei(s * x, y, z, r, r, r, hex || 0x17120f, { g: g, fein: 6 });
      this.ei(s * x * 1.02 + s * r * 0.2, y + r * 0.4, z + r * 0.72, r * 0.34, r * 0.34, r * 0.34, 0xffffff, { g: g, fein: 5 });
    }
    return this;
  };
  // Vier Beine mit Pfoten; diagonal versetzter Gang
  Bau.prototype.beine = function (x, hoehe, vorn, hinten, r, hex, pfote, o) {
    o = o || {};
    var self = this, y = o.y || hoehe;
    [[-1, vorn, 0], [1, vorn, Math.PI], [-1, hinten, Math.PI], [1, hinten, 0]].forEach(function (b) {
      var g = bein(y, b[1], b[2], o.amp);
      self.stab([b[0] * x, y, b[1]], [b[0] * x, r * 0.6, b[1]], r * 1.25, r * 0.85, hex, { f: o.f !== false, g: g });
      self.ei(b[0] * x, r * 0.75, b[1] + r * 0.45, r * 1.05, r * 0.75, r * 1.5, pfote, { f: !!o.pf, g: g, fein: 6 });
    });
    return this;
  };

  // ---------- Arten ----------
  // Weiß mit f:1 nimmt die Fellfarbe des einzelnen Tieres an.
  var W = 0xffffff, NASE = 0x2a1c18, ROSA = 0xe79a94, F = { f: 1 };
  function mit(g, mehr) { var o = { f: 1, g: g }; if (mehr) Object.keys(mehr).forEach(function (k) { o[k] = mehr[k]; }); return o; }
  var ARTEN = {
    hund: { tempo: 1.5, schritt: 9, farben: [0xc98a4b, 0xf0dfc2, 0x5a4336, 0x3a3a40], bau: function (b) {
      var k = kopf(0.6, 0.28), s = schwanz(0.56, -0.34, 0.6);
      b.ei(0, 0.46, 0, 0.17, 0.17, 0.36, W, F).ei(0, 0.48, 0.2, 0.18, 0.19, 0.19, W, F).ei(0, 0.41, 0.24, 0.13, 0.14, 0.15, 0xfff4e4);
      b.stab([0, 0.52, 0.27], [0, 0.72, 0.4], 0.13, 0.11, W, F).ei(0, 0.78, 0.42, 0.155, 0.145, 0.16, W, mit(k));
      b.ei(0, 0.73, 0.57, 0.085, 0.07, 0.12, 0xfff4e4, { g: k }).ei(0, 0.765, 0.68, 0.036, 0.028, 0.028, NASE, { g: k });
      b.ei(0, 0.675, 0.62, 0.035, 0.012, 0.06, 0xe5797a, { g: k, rx: 0.4 }).augen(0.075, 0.82, 0.55, 0.026, k);
      [-1, 1].forEach(function (i) { b.ei(i * 0.155, 0.76, 0.38, 0.035, 0.12, 0.07, 0xb8a79a, mit(k, { rz: i * 0.25 })); });
      b.stab([-0.001, 0.6, 0.31], [0, 0.63, 0.34], 0.145, 0.142, 0xd5402b).ei(0, 0.55, 0.45, 0.03, 0.03, 0.015, 0xffd35a);
      b.stab([0, 0.55, -0.32], [0, 0.78, -0.5], 0.05, 0.025, W, mit(s)).ei(0, 0.79, -0.505, 0.03, 0.04, 0.03, 0xfff4e4, { g: s });
      b.beine(0.1, 0.4, 0.22, -0.24, 0.045, W, 0xfff4e4);
    } },
    katze: { tempo: 1.2, schritt: 10, farben: [0xe39a4e, 0x8a8f98, 0x2e2b30, 0xf4ece0], bau: function (b) {
      var k = kopf(0.42, 0.2), s = schwanz(0.38, -0.24, 0.3);
      b.ei(0, 0.31, 0, 0.115, 0.115, 0.27, W, F).ei(0, 0.31, 0.16, 0.115, 0.125, 0.13, W, F).ei(0, 0.27, 0.19, 0.08, 0.09, 0.1, 0xfffaf2);
      [-0.12, -0.02, 0.08].forEach(function (z) { b.ei(0, 0.335, z, 0.108, 0.1, 0.018, 0xb9aca2, F); });
      b.ei(0, 0.5, 0.27, 0.13, 0.115, 0.115, W, mit(k)).ei(0, 0.465, 0.36, 0.06, 0.04, 0.04, 0xfffaf2, { g: k }).ei(0, 0.485, 0.398, 0.016, 0.012, 0.012, ROSA, { g: k, fein: 5 });
      b.augen(0.055, 0.52, 0.358, 0.026, k, 0x3d6b35);
      [-1, 1].forEach(function (i) {
        b.stab([i * 0.08, 0.57, 0.25], [i * 0.1, 0.7, 0.24], 0.05, 0.004, W, mit(k)).stab([i * 0.08, 0.575, 0.268], [i * 0.097, 0.67, 0.262], 0.03, 0.003, ROSA, { g: k });
        [0.47, 0.455].forEach(function (y, n) { b.stab([i * 0.05, y, 0.38], [i * 0.17, y + 0.015 - n * 0.03, 0.36], 0.003, 0.002, 0xf4efe6, { g: k }); });
      });
      b.stab([0, 0.36, -0.24], [0, 0.5, -0.42], 0.032, 0.028, W, mit(s)).stab([0, 0.5, -0.42], [0, 0.72, -0.44], 0.028, 0.022, W, mit(s)).ei(0, 0.72, -0.44, 0.024, 0.04, 0.024, 0xb9aca2, mit(s));
      b.beine(0.065, 0.28, 0.17, -0.18, 0.03, W, 0xfffaf2);
    } },
    kaninchen: { tempo: 0.7, schritt: 9, huepft: 0.1, farben: [0xb98d63, 0xf4efe8, 0x8c8f96, 0x5b463a], bau: function (b) {
      var k = kopf(0.24, 0.12, 0.08);
      b.ei(0, 0.17, -0.03, 0.13, 0.15, 0.2, W, F).ei(0, 0.15, -0.12, 0.15, 0.14, 0.13, W, F).ei(0, 0.17, -0.25, 0.05, 0.05, 0.045, 0xffffff);
      b.ei(0, 0.29, 0.15, 0.09, 0.09, 0.105, W, mit(k)).ei(0, 0.262, 0.225, 0.05, 0.04, 0.04, 0xfff6ea, { g: k }).ei(0, 0.285, 0.258, 0.014, 0.011, 0.01, ROSA, { g: k, fein: 5 });
      b.augen(0.076, 0.31, 0.185, 0.019, k);
      [-1, 1].forEach(function (i) { b.ei(i * 0.045, 0.46, 0.1, 0.03, 0.12, 0.018, W, mit(k, { rz: -i * 0.15, rx: -0.15 })).ei(i * 0.045, 0.46, 0.112, 0.017, 0.095, 0.014, 0xf0b9ae, { g: k, rz: -i * 0.15, rx: -0.15 });
        b.ei(i * 0.09, 0.03, -0.08, 0.035, 0.03, 0.1, W, mit(bein(0.1, -0.12, 0, 0.4))).ei(i * 0.055, 0.03, 0.12, 0.028, 0.035, 0.05, W, mit(bein(0.12, 0.1, 2, 0.4))); });
    } },
    meerschweinchen: { tempo: 0.45, schritt: 14, farben: [0xa8642f, 0x3b302c, 0xe0b27a, 0xf4efe8], bau: function (b) {
      var k = kopf(0.14, 0.12, 0.08);
      b.ei(0, 0.14, -0.02, 0.125, 0.12, 0.21, W, F).ei(0, 0.145, 0.04, 0.128, 0.122, 0.07, 0xfff8ee).ei(0, 0.16, 0.17, 0.095, 0.092, 0.11, W, mit(k));
      b.ei(0, 0.15, 0.25, 0.045, 0.05, 0.045, 0xfff8ee, { g: k }).ei(0, 0.158, 0.292, 0.014, 0.01, 0.009, ROSA, { g: k, fein: 5 }).augen(0.074, 0.185, 0.215, 0.018, k);
      [-1, 1].forEach(function (i) { b.ei(i * 0.088, 0.215, 0.13, 0.034, 0.02, 0.03, 0x8a5a4a, { g: k, rz: -i * 0.5 }); });
      b.beine(0.07, 0.07, 0.1, -0.12, 0.02, 0xe7b9a8, 0xe7b9a8, { f: false });
    } },
    hamster: { tempo: 0.4, schritt: 16, farben: [0xe0a65a, 0xb9b3ac, 0xf6eee0, 0x8a5b3a], bau: function (b) {
      var k = kopf(0.11, 0.08, 0.12);
      b.ei(0, 0.115, -0.02, 0.1, 0.105, 0.13, W, F).ei(0, 0.09, 0.02, 0.085, 0.08, 0.11, 0xfffaf2).ei(0, 0.15, 0.09, 0.088, 0.082, 0.085, W, mit(k));
      [-1, 1].forEach(function (i) { b.ei(i * 0.048, 0.13, 0.135, 0.042, 0.038, 0.04, 0xfffaf2, { g: k }).ei(i * 0.06, 0.222, 0.075, 0.028, 0.03, 0.012, W, mit(k)).ei(i * 0.06, 0.222, 0.084, 0.018, 0.02, 0.008, ROSA, { g: k }); });
      b.ei(0, 0.152, 0.176, 0.012, 0.01, 0.009, ROSA, { g: k, fein: 5 }).augen(0.046, 0.172, 0.155, 0.017, k).ei(0, 0.09, -0.15, 0.015, 0.015, 0.03, ROSA, { fein: 5 });
      b.beine(0.052, 0.05, 0.07, -0.08, 0.015, 0xf0b9ae, 0xf0b9ae, { f: false });
    } },
    maus: { tempo: 0.55, schritt: 20, farben: [0xa7a4a6, 0xf6f1ec, 0x9a6f4c], bau: function (b) {
      var k = kopf(0.08, 0.07, 0.12), s = schwanz(0.06, -0.12, 0.5);
      b.ei(0, 0.075, -0.03, 0.062, 0.066, 0.105, W, F).ei(0, 0.09, 0.075, 0.048, 0.046, 0.065, W, mit(k)).ei(0, 0.082, 0.138, 0.01, 0.009, 0.01, ROSA, { g: k, fein: 5 }).augen(0.03, 0.108, 0.108, 0.011, k);
      [-1, 1].forEach(function (i) { b.ei(i * 0.046, 0.145, 0.052, 0.036, 0.038, 0.01, W, mit(k)).ei(i * 0.046, 0.145, 0.06, 0.026, 0.028, 0.007, ROSA, { g: k }); });
      b.stab([0, 0.06, -0.12], [0, 0.03, -0.22], 0.01, 0.008, ROSA, { g: s }).stab([0, 0.03, -0.22], [0, 0.05, -0.33], 0.008, 0.003, ROSA, { g: s });
      b.beine(0.034, 0.035, 0.05, -0.08, 0.01, 0xf0b9ae, 0xf0b9ae, { f: false });
    } },
    wellensittich: { tempo: 0.2, schritt: 18, vogel: true, farben: [0x5cc24a, 0x4aa3e0, 0xf2d63c, 0xf0f4f8], bau: function (b) {
      var k = kopf(0.2, 0.04, 0.18);
      b.ei(0, 0.14, 0, 0.055, 0.085, 0.06, W, mit(STARR, { rx: -0.3 })).ei(0, 0.235, 0.035, 0.05, 0.05, 0.052, 0xfff2a0, { g: k }).ei(0, 0.225, 0.085, 0.015, 0.02, 0.018, 0xe9a23b, { g: k, fein: 6 }).ei(0, 0.243, 0.085, 0.014, 0.008, 0.008, 0x5a78c8, { g: k, fein: 5 });
      b.augen(0.032, 0.245, 0.068, 0.009, k).stab([0, 0.1, -0.05], [0, -0.03, -0.14], 0.03, 0.01, 0x3a5aa8);
      [-1, 1].forEach(function (i) { b.ei(i * 0.085, 0.175, -0.015, 0.075, 0.012, 0.045, 0xd9dcc0, mit(fluegel(i * 0.035, 0.18, i))).stab([i * 0.02, 0.07, 0.01], [i * 0.02, 0, 0.015], 0.007, 0.007, 0xc9a090); });
    } },
    schildkroete: { tempo: 0.16, schritt: 9, farben: [0x8a7a3c, 0x5e7d3f, 0x9a6a42], bau: function (b) {
      var k = kopf(0.1, 0.17, 0.15);
      b.ei(0, 0.1, 0, 0.17, 0.05, 0.2, 0xd8c07a).ei(0, 0.12, 0, 0.165, 0.115, 0.195, W, F);
      [[0, 0], [0, 0.105], [0, -0.105], [0.09, 0.05], [-0.09, 0.05], [0.09, -0.06], [-0.09, -0.06]].forEach(function (q) { b.ei(q[0], 0.225 - (q[0] * q[0] + q[1] * q[1]) * 3.6, q[1], 0.038, 0.016, 0.04, 0xe6d18a, { rz: -q[0] * 6, rx: q[1] * 5 }); });
      b.stab([0, 0.1, 0.16], [0, 0.14, 0.25], 0.035, 0.035, 0x8fa05a, { g: k }).ei(0, 0.15, 0.275, 0.045, 0.042, 0.055, 0x8fa05a, { g: k }).augen(0.033, 0.165, 0.3, 0.01, k);
      b.beine(0.13, 0.08, 0.12, -0.12, 0.028, 0x8fa05a, 0x7c8c4c, { f: false });
    } },
    schlange: { tempo: 0, schritt: 0, farben: [0xe07a3a, 0xf0d9a0, 0x6d8f4a, 0xd9d3d0], bau: function (b) {
      // Eingerollt: Spirale mit erhobenem Kopf
      var n = 34, vor = null, k = [0, 0.1, 0.05, 5, 0.022, 0];
      for (var i = 0; i <= n; i++) {
        var t = i / n, w = t * Math.PI * 5, r = 0.27 - 0.15 * t, p = [Math.cos(w) * r, 0.035 + t * 0.1, Math.sin(w) * r], d = 0.012 + 0.03 * Math.min(1, t * 4);
        if (vor) b.stab(vor.p, p, vor.d, d, i % 3 ? W : 0x7a4030, F);
        b.ei(p[0], p[1], p[2], d, d, d, i % 3 === 1 ? 0x7a4030 : W, { f: 1, fein: 5 });
        vor = { p: p, d: d };
      }
      [[0, 0.2, 0.05], [0, 0.3, 0.02], [0, 0.36, 0.08]].forEach(function (p) { b.stab(vor.p, p, vor.d, 0.036, W, mit(k)).ei(p[0], p[1], p[2], 0.037, 0.037, 0.037, W, mit(k)); vor = { p: p, d: 0.036 }; });
      b.ei(0, 0.375, 0.13, 0.048, 0.036, 0.07, W, mit(k)).augen(0.036, 0.393, 0.155, 0.011, k);
      [-1, 1].forEach(function (i) { b.stab([0, 0.368, 0.19], [i * 0.012, 0.366, 0.245], 0.004, 0.002, 0xd5402b, { g: k }); });
    } },
    spinne: { tempo: 0.12, schritt: 10, farben: [0x5a3b2c, 0x2e2a2c, 0x8a5a34], bau: function (b) {
      b.ei(0, 0.1, -0.09, 0.075, 0.065, 0.09, W, F).ei(0, 0.09, 0.03, 0.055, 0.042, 0.06, W, F).ei(0, 0.15, -0.09, 0.03, 0.018, 0.05, 0xe39a5a);
      b.augen(0.018, 0.122, 0.075, 0.012);
      for (var i = 0; i < 4; i++) [-1, 1].forEach(function (s) {
        var w = 0.95 - i * 0.62, x = Math.cos(w) * s, z = Math.sin(w), g = [0, 0.09, 0.03, 1, 0.16, i * 1.6 + (s > 0 ? 0 : 3)];
        b.stab([x * 0.04, 0.09, 0.03 + z * 0.04], [x * 0.14, 0.17, 0.03 + z * 0.13], 0.014, 0.016, W, mit(g)).ei(x * 0.14, 0.17, 0.03 + z * 0.13, 0.017, 0.017, 0.017, 0xe39a5a, { g: g, fein: 5 });
        b.stab([x * 0.14, 0.17, 0.03 + z * 0.13], [x * 0.24, 0.005, 0.03 + z * 0.22], 0.016, 0.009, W, mit(g));
      });
    } },
    gecko: { tempo: 0.35, schritt: 12, farben: [0xf0c84a, 0xe8a070, 0x9fc06a], bau: function (b) {
      var k = kopf(0.07, 0.13, 0.1), s = schwanz(0.06, -0.13, 0.3);
      b.ei(0, 0.07, 0, 0.055, 0.045, 0.15, W, F).ei(0, 0.095, 0.2, 0.058, 0.042, 0.075, W, mit(k)).augen(0.046, 0.118, 0.215, 0.017, k);
      [[0.02, 0.05], [-0.025, 0.0], [0.02, -0.06], [-0.015, 0.1]].forEach(function (q) { b.ei(q[0], 0.108, q[1], 0.014, 0.008, 0.017, 0x6b4a2a, { fein: 5 }); });
      b.stab([0, 0.065, -0.12], [0, 0.045, -0.25], 0.036, 0.03, W, mit(s)).stab([0, 0.045, -0.25], [0, 0.03, -0.38], 0.03, 0.006, 0xfff2dc, mit(s));
      [[-1, 0.1, 0], [1, 0.1, 3.1], [-1, -0.09, 3.1], [1, -0.09, 0]].forEach(function (q) { var g = bein(0.06, q[1], q[2], 0.5); b.stab([q[0] * 0.04, 0.06, q[1]], [q[0] * 0.11, 0.012, q[1] + 0.03], 0.016, 0.012, W, mit(g)).ei(q[0] * 0.115, 0.01, q[1] + 0.04, 0.018, 0.01, 0.024, W, mit(g, { fein: 5 })); });
    } }
  };

  // ---------- Material und Netze ----------
  var KOPF = "attribute vec3 aDreh; attribute vec3 aArt; attribute float aFell; attribute vec4 aLauf; attribute vec3 aFarbe;\n" +
    "vec3 sbTier(vec3 p, float ort) {\n" +
    "  if (aArt.x < 0.5) return p;\n" +
    "  if (aArt.x > 4.5) { p.x += ort * sin(aLauf.z * 1.6 + p.y * 9.0) * aArt.y; return p; }\n" +
    "  vec3 q = p - aDreh * ort; float a;\n" +
    "  if (aArt.x < 1.5) a = sin(aLauf.x + aArt.z) * aArt.y * aLauf.y;\n" +
    "  else if (aArt.x < 2.5) a = sin(aLauf.z * 1.1) * aArt.y + aLauf.w * 0.5;\n" +
    "  else if (aArt.x < 3.5) a = sin(aLauf.z * 7.0) * aArt.y;\n" +
    "  else a = aArt.y * mix(-1.35, sin(aLauf.x) * 0.9, aLauf.y);\n" +
    "  float c = cos(a), s = sin(a);\n" +
    "  if (aArt.x < 2.5) q = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c);\n" +
    "  else if (aArt.x < 3.5) q = vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s);\n" +
    "  else q = vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z);\n" +
    "  return q + aDreh * ort;\n}\n";
  function init(szene) {
    if (MAT) return;
    K = H.init(szene);
    MAT = H.material(1); MAT.vertexColors = true; MAT.name = "SbTier";
    MAT.onBeforeCompile = function (s) {
      s.vertexShader = KOPF + s.vertexShader
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = sbTier(objectNormal, 0.0);")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = sbTier(transformed, 1.0);")
        .replace("#include <color_vertex>", "#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, vColor.rgb * aFarbe, aFell);");
    };
    MAT.customProgramCacheKey = function () { return "sb-tier-1"; };
  }
  function form(art) {
    if (FORM[art]) return FORM[art];
    var b = new Bau(); ARTEN[art].bau(b);
    var Netz = Object.getPrototypeOf(K.inst.geometry.constructor), Attr = Object.getPrototypeOf(K.inst.instanceMatrix.constructor), g = new Netz();
    var setze = function (name, liste, n) { g.setAttribute(name, new Attr(new Float32Array(liste), n)); };
    setze("position", b.p, 3); setze("normal", b.n, 3); setze("color", b.c, 3); setze("aFell", b.f, 1); setze("aDreh", b.d, 3); setze("aArt", b.a, 3);
    g.setIndex(new Attr(new Uint16Array(b.i), 1));
    return (FORM[art] = g);
  }

  // Alle Tiere einer Art an einem Ort. setze() je Tier, danach fertig(anzahl).
  function schar(szene, art, max) {
    init(szene);
    var geo = form(art).clone(), I = K.inst.instanceMatrix.constructor, im = new K.inst.constructor(geo, MAT, max), d = K.dummy;
    var lauf = new I(new Float32Array(max * 4), 4), farbe = new I(new Float32Array(max * 3), 3);
    geo.setAttribute("aLauf", lauf); geo.setAttribute("aFarbe", farbe);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.visible = false; im.userData.sbPerfSkip = true;
    szene.add(im);
    var c = new K.Color();
    return {
      mesh: im, art: art,
      // t: x, y, z, yaw, s, farbe, gang (Phase), staerke (0..1), ruhe (Phase), neige (Kopf nach unten)
      setze: function (i, t) {
        d.position.set(t.x, t.y, t.z); d.rotation.set(0, t.yaw || 0, 0); d.scale.setScalar(t.s || 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
        lauf.setXYZW(i, t.gang || 0, t.staerke || 0, t.ruhe || 0, t.neige || 0);
        c.setHex(t.farbe === undefined ? ARTEN[art].farben[0] : t.farbe); farbe.setXYZ(i, c.r, c.g, c.b);
      },
      fertig: function (n) {
        im.count = n; im.visible = n > 0;
        if (n) { im.instanceMatrix.needsUpdate = true; lauf.needsUpdate = true; farbe.needsUpdate = true; }
      },
      weg: function () { szene.remove(im); im.dispose(); geo.dispose(); }
    };
  }

  // ---------- Verhalten: gemütlich umherlaufen ----------
  // frei(x, z) sagt, ob dort Platz ist; raum = { minX, maxX, minZ, maxZ }
  function streuner(art, raum, y, farbe, frei) {
    var a = ARTEN[art], t = { art: art, x: 0, z: 0, y: y, yaw: Math.random() * 6.28, s: 1, farbe: farbe, gang: Math.random() * 6, staerke: 0, ruhe: Math.random() * 60, neige: 0, warte: Math.random() * 3, raum: raum, grund: y };
    function punkt() {
      for (var i = 0; i < 12; i++) {
        var p = [raum.minX + Math.random() * (raum.maxX - raum.minX), raum.minZ + Math.random() * (raum.maxZ - raum.minZ)];
        if (!frei || frei(p[0], p[1])) return p;
      }
      return null;
    }
    var p0 = punkt() || [(raum.minX + raum.maxX) / 2, (raum.minZ + raum.maxZ) / 2]; t.x = p0[0]; t.z = p0[1];
    t.schritt = function (dt, tempo) {
      t.ruhe += dt;
      if (t.warte > 0 || !a.tempo) { t.warte -= dt; t.staerke = Math.max(0, t.staerke - dt * 5); t.y = t.grund; if (t.warte <= 0) t.ziel = punkt(); return; }
      if (!t.ziel) { t.warte = 1; return; }
      var v = a.tempo * (tempo || 1);
      if (gehe(t, t.ziel[0], t.ziel[1], v, dt) < 0.12 || (frei && !frei(t.x + Math.sin(t.yaw) * 0.25, t.z + Math.cos(t.yaw) * 0.25))) { t.ziel = null; t.warte = 1 + Math.random() * 5; t.neige = Math.random() < 0.35 ? 1 : 0; }
    };
    return t;
  }
  // Ein Schritt auf (zx, zz) zu; gibt den Restabstand zurück
  function gehe(t, zx, zz, v, dt) {
    var a = ARTEN[t.art], dx = zx - t.x, dz = zz - t.z, r = Math.hypot(dx, dz);
    var soll = Math.atan2(dx, dz), dy = Math.atan2(Math.sin(soll - t.yaw), Math.cos(soll - t.yaw));
    t.yaw += dy * Math.min(1, dt * 6);
    var weg = Math.min(r, v * dt * Math.max(0.15, Math.cos(dy)));
    if (r > 0.001) { t.x += dx / r * weg; t.z += dz / r * weg; }
    t.neige = 0; t.staerke = Math.min(1, t.staerke + dt * 5);
    t.gang += dt * a.schritt * Math.min(2, Math.max(0.6, v / (a.tempo || 1)));
    t.y = t.grund + (a.huepft ? Math.abs(Math.sin(t.gang * 0.5)) * a.huepft : 0);
    return r - weg;
  }

  // ---------- Herzchen ----------
  function herzen(szene) {
    init(szene);
    var F = [[0.09, 0.09, 0.05, -0.04, 0, 0, 0xff5a7a, 0, Math.PI / 4], [0.09, 0.09, 0.05, 0.04, 0, 0, 0xff5a7a, 0, Math.PI / 4], [0.09, 0.09, 0.05, 0, -0.045, 0, 0xff5a7a, 0, Math.PI / 4]], L = [];
    for (var i = 0; i < 5; i++) { var m = H.boxes(F, i ? L[0].m.material : H.material(1)); m.castShadow = false; m.visible = false; m.frustumCulled = false; if (!i && m.material.emissive) m.material.emissive.setHex(0x7a1028); szene.add(m); L.push({ m: m, t: 9 }); }
    return {
      an: function (x, y, z) { L.forEach(function (h, i) { h.t = -i * 0.16; h.x = x + (Math.random() - 0.5) * 0.6; h.y = y; h.z = z + (Math.random() - 0.5) * 0.6; }); },
      takt: function (dt, yaw) { L.forEach(function (h) { if (h.t > 1.4) { h.m.visible = false; return; } h.t += dt; h.m.visible = h.t > 0; if (h.t > 0) { h.m.position.set(h.x + Math.sin(h.t * 5) * 0.06, h.y + h.t * 0.7, h.z); h.m.rotation.y = yaw; h.m.scale.setScalar(Math.min(1, h.t * 5) * (h.t > 1 ? Math.max(0.01, (1.4 - h.t) / 0.4) : 1) * 1.5); } }); }
    };
  }

  // ---------- Kleine Bilder für Menüs: einmal je Art und Farbe gezeichnet ----------
  var BILD = {}, STUDIO = null;
  function bild(g, art, farbe) {
    var key = art + farbe, gr = 144;
    var c = document.createElement("canvas"); c.width = c.height = gr; c.className = "sb-tierbild"; c.setAttribute("aria-hidden", "true");
    if (!BILD[key]) BILD[key] = zeichne(g, art, farbe, gr);
    if (BILD[key]) c.getContext("2d").putImageData(BILD[key], 0, 0);
    return c;
  }
  function zeichne(g, art, farbe, gr) {
    try {
      init(g.world.scene);
      if (!STUDIO) {
        var S = g.world.scene.constructor, Licht = null, Himmel = null;
        g.world.scene.traverse(function (o) { if (o.isDirectionalLight && !Licht) Licht = o.constructor; if ((o.isHemisphereLight || o.isAmbientLight) && !Himmel) Himmel = o; });
        STUDIO = { s: new S(), cam: new g.camera.constructor(30, 1, 0.05, 20), rt: new g.composer.renderTarget1.constructor(gr, gr) };
        STUDIO.s.background = new K.Color().setHex(0xbfe3d0);
        if (Licht) { var l = new Licht(0xffffff, 2.6); l.position.set(1.5, 3, 2.5); STUDIO.s.add(l); }
        if (Himmel) { var a = new Himmel.constructor(0xffffff, Himmel.isHemisphereLight ? 0xb9c4a0 : 1.6, 1.8); STUDIO.s.add(a); }
      }
      var h = schar(STUDIO.s, art, 1); h.setze(0, { x: 0, y: 0, z: 0, yaw: 0.65, farbe: farbe }); h.fertig(1);
      var geo = h.mesh.geometry; geo.computeBoundingSphere();
      var b = geo.boundingSphere, r = b.radius * 2.25, cam = STUDIO.cam, R = g.renderer, alt = R.getRenderTarget(), sh = R.shadowMap.autoUpdate;
      cam.position.set(b.center.x, b.center.y + r * 0.65, b.center.z + r * 1.6); cam.lookAt(b.center); cam.updateMatrixWorld();
      R.shadowMap.autoUpdate = false; R.setRenderTarget(STUDIO.rt); R.clear(); R.render(STUDIO.s, cam);
      var px = new Uint8Array(gr * gr * 4); R.readRenderTargetPixels(STUDIO.rt, 0, 0, gr, gr, px);
      R.setRenderTarget(alt); R.shadowMap.autoUpdate = sh; h.weg();
      // Zeilen umdrehen und von linearem Licht in Bildschirmfarben umrechnen
      var out = new ImageData(gr, gr);
      for (var y = 0; y < gr; y++) for (var x = 0; x < gr; x++) { var q = ((gr - 1 - y) * gr + x) * 4, z = (y * gr + x) * 4; for (var k = 0; k < 3; k++) out.data[z + k] = 255 * Math.pow(px[q + k] / 255, 1 / 2.2); out.data[z + 3] = 255; }
      return out;
    } catch (e) { console.warn("Sonnenbucht Tierbild", e); return null; }
  }

  window.__SB_TIERE = { gelenk: { bein: bein, kopf: kopf, schwanz: schwanz, fluegel: fluegel, mit: mit }, arten: ARTEN, schar: schar, streuner: streuner, gehe: gehe, herzen: herzen, bild: bild };
})();
