/*
 * Sonnenbucht – Haus-Baukasten für alle Spielmodi
 * Eigenständiges Modul ohne eigenen three.js-Import: Konstruktoren stammen aus der laufenden Szene.
 *
 *  - Fassaden mit echten Fensteröffnungen, Rahmen, Fensterläden, Gesimsen, Geländern und Dächern
 *  - wohnhaus(): komplettes begehbares Haus mit Treppen, allen Etagen und Dachterrasse
 *  - Alles besteht aus Quadern in wenigen InstancedMeshes (wenig Draw-Calls auf dem iPhone).
 *
 * Koordinaten im Haus: x nach rechts, y nach oben, z nach vorne (Haustür). f = +1/−1 dreht die Vorderseite nach +z/−z.
 * Schnittstelle: window.__SB_HOUSES
 */
(function () {
  "use strict";

  // ====================================================================
  // Bausteine
  // ====================================================================
  var K = {};
  function init(scene) {
    if (K.dummy) return K;
    scene.traverse(function (o) {
      if (!K.Group && o.type === "Group") K.Group = o.constructor;
      if (!o.geometry || !o.material || Array.isArray(o.material)) return;
      var p = o.geometry.parameters || {};
      if (!K.inst && o.isInstancedMesh && o.geometry.type === "BoxGeometry" && p.width === 1 && p.height === 1 && p.depth === 1 && o.material.type === "MeshLambertMaterial") K.inst = o;
    });
    if (!K.Group || !K.inst) throw new Error("Vorlagen in der Szene fehlen");
    K.Color = K.inst.material.color.constructor;
    K.mat = material(1);
    K.dummy = new K.Group();
    return K;
  }
  function material(deckkraft) {
    var m = K.inst.material.clone();
    m.map = null; m.vertexColors = false; m.color.setHex(0xffffff);
    if (m.emissive) m.emissive.setHex(0);
    m.transparent = deckkraft < 1; m.opacity = deckkraft;
    return m;
  }
  // Teil: [Breite, Höhe, Tiefe, x, y unten, z, Farbe, Drehung x, Drehung z]
  function boxes(list, mat) {
    var im = new K.inst.constructor(K.inst.geometry, mat || K.mat, list.length), d = K.dummy, c = new K.Color();
    list.forEach(function (b, i) {
      d.position.set(b[3], b[4] + b[1] / 2, b[5]); d.rotation.set(b[7] || 0, b[9] || 0, b[8] || 0); d.scale.set(b[0], b[1], b[2]);
      d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.setHex(b[6]));
    });
    im.castShadow = im.receiveShadow = true;
    im.userData.sbPerfSkip = true;
    im.computeBoundingSphere(); // mit voller Anzahl, weil "count" später gekürzt wird
    return im;
  }
  function drop(o) { if (!o) return; if (o.parent) o.parent.remove(o); if (o.isInstancedMesh) o.dispose(); }
  function mix(a, b, k) {
    var r = 0;
    for (var s = 16; s >= 0; s -= 8) r |= Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k) << s;
    return r;
  }

  // ====================================================================
  // Fassade: eine Wandseite. u läuft an der Wand entlang, "aus" zeigt nach außen.
  // ====================================================================
  function seite(out, s, hw, hd, f) {
    return function (breite, hoehe, dicke, u, y, aus, farbe, kipp) {
      if (s < 2) {
        var v = s ? -1 : 1;
        out.push([breite, hoehe, dicke, u, y, f * v * (hd + aus), farbe, f * v * (kipp || 0), 0]);
      } else {
        var w = s === 2 ? -1 : 1;
        out.push([dicke, hoehe, breite, w * (hw + aus), y, f * u, farbe, 0, -w * (kipp || 0)]);
      }
    };
  }
  // Wandfläche mit ausgesparten Öffnungen {u, w, y, h} (y ab Wandfuß)
  function wand(P, len, y0, H, off, dicke, farbe, loch) {
    var x = -len / 2;
    loch.slice().sort(function (a, b) { return a.u - b.u; }).forEach(function (o) {
      var l = o.u - o.w / 2, r = o.u + o.w / 2;
      if (l - x > 0.01) P(l - x, H, dicke, (x + l) / 2, y0, off, farbe);
      if (o.y > 0.01) P(o.w, o.y, dicke, o.u, y0, off, farbe);
      if (H - o.y - o.h > 0.01) P(o.w, H - o.y - o.h, dicke, o.u, y0 + o.y + o.h, off, farbe);
      x = r;
    });
    if (len / 2 - x > 0.01) P(len / 2 - x, H, dicke, (x + len / 2) / 2, y0, off, farbe);
  }
  // Rahmen, Sprossen, Fensterbank; auf Wunsch Läden und Blumenkasten
  function fenster(P, G, y0, o, st) {
    var y = y0 + o.y, m = -0.125, r = st.rahmen;
    P(0.08, o.h, 0.32, o.u - o.w / 2 + 0.04, y, m, r); P(0.08, o.h, 0.32, o.u + o.w / 2 - 0.04, y, m, r);
    P(o.w, 0.08, 0.32, o.u, y + o.h - 0.08, m, r); P(o.w + 0.24, 0.08, 0.5, o.u, y - 0.04, m, r);
    var n = Math.max(1, Math.round(o.w / 1));
    for (var i = 1; i < n + (n === 1 ? 1 : 0); i++) P(0.05, o.h, 0.08, n === 1 ? o.u : o.u - o.w / 2 + i * o.w / n, y, m, r);
    if (o.h > 1.2 && !st.modern) P(o.w, 0.05, 0.08, o.u, y + o.h * 0.68, m, r);
    if (G) G(o.w - 0.1, o.h - 0.1, 0.03, o.u, y + 0.05, m, 0xa9dcf2);
    // Vorhänge innen
    [-1, 1].forEach(function (k) { P(Math.min(0.3, o.w * 0.2), o.h + 0.2, 0.05, o.u + k * (o.w / 2 - 0.02), y - 0.05, -0.31, st.vorhang); });
    P(o.w + 0.5, 0.05, 0.05, o.u, y + o.h + 0.15, -0.31, 0x8a5a34);
    if (st.laden && o.w < 1.8) [-1, 1].forEach(function (k) {
      var u = o.u + k * (o.w / 2 + 0.24);
      P(0.42, o.h + 0.04, 0.07, u, y - 0.02, 0.035, st.laden);
      for (var j = 0; j < 4; j++) P(0.32, 0.05, 0.03, u, y + 0.12 + j * (o.h - 0.24) / 3.4, 0.085, mix(st.laden, 0xffffff, 0.25));
    });
    if (st.kasten && o.kasten) {
      P(o.w, 0.2, 0.26, o.u, y - 0.24, 0.17, 0x9a5a3c);
      for (var q = 0; q < 4; q++) P(0.2, 0.18, 0.2, o.u - o.w / 2 + (q + 0.5) * o.w / 4, y - 0.08, 0.18, q % 2 ? 0xff7fb0 : 0xffd23f);
    }
    if (st.markise && o.markise) P(o.w + 0.3, 0.07, 0.8, o.u, y + o.h + 0.02, 0.36, st.markise, 0.3);
  }

  // ====================================================================
  // Begehbares Wohnhaus
  // ====================================================================
  var LH = 3, FB = 0.05, WH = 2.8, WAND = 0.25; // Etagenhöhe, Fußboden, lichte Höhe, Wandstärke
  var LAUF = 4.6, TB = 1.4;                      // Treppenlänge und -breite

  function masse(t) {
    var hw = t.w / 2, hd = t.d / 2, n = t.etagen, treppe = n > 1;
    return { hw: hw, hd: hd, n: n, treppe: treppe, xa: -hw + WAND, xi: -hw + WAND + TB, zu: LAUF / 2, oben: treppe ? n : 0 };
  }
  // Öffnungen einer Wandseite; Reihenfolge: vorne, hinten, links, rechts
  function oeffnungen(t, s, e) {
    var m = masse(t), st = t.stil, len = s < 2 ? t.w : t.d, out = [], fw = st.fw || 1.2, fh = st.fh || 1.4, sill = st.sill === undefined ? 0.9 : st.sill;
    if (s === 0 && e === 0) {
      out.push({ u: 0, w: 1.8, y: 0, h: 2.35, tuer: true });
      var frei = m.hw - 0.9, w = Math.min(st.gross ? 3.4 : fw * 1.4, frei - 1.5);
      if (st.laden) w = Math.min(w, frei - 2);
      if (w > 0.7) [-1, 1].forEach(function (k) { out.push({ u: k * (0.9 + frei / 2), w: w, y: st.gross ? 0.35 : sill, h: st.gross ? 2.05 : fh, kasten: true, markise: true }); });
      return out;
    }
    if (s === 2 && m.treppe) return [-1.7, 1.7].map(function (u) { return { u: u, w: 0.8, y: 1.3, h: 1.2 }; });
    var raum = fw + (st.laden ? 1.35 : 1), n = Math.max(1, Math.floor((len - 0.9) / raum)), g = st.gross && s < 2;
    if (g) { n = Math.max(2, Math.floor(len / 4.4)); }
    for (var i = 0; i < n; i++) out.push({ u: -len / 2 + (i + 0.5) * len / n, w: g ? 2.6 : fw, y: g ? 0.35 : sill, h: g ? 2.05 : fh, kasten: s === 0, markise: false });
    return out;
  }
  // Volle Wandseite einer Etage samt Fenstern, innen und außen
  function wandseite(t, f, s, e, out, glas) {
    var m = masse(t), st = t.stil, P = seite(out, s, m.hw, m.hd, f), G = glas && seite(glas, s, m.hw, m.hd, f), y0 = e * LH + FB, loch = oeffnungen(t, s, e);
    var a = s < 2 ? t.w : t.d - 0.34, i = s < 2 ? t.w - 0.34 : t.d - 0.5, innen = t.innen[Math.min(e, t.innen.length - 1)];
    var aussen = e === 0 && st.sockelfarbe ? st.sockelfarbe : t.wand;
    wand(P, a, y0, WH, -0.085, 0.17, aussen, loch);
    wand(P, i, y0, WH, -0.21, 0.08, innen, loch);
    // Fußleiste innen, Sockel außen
    var tief = loch.map(function (o) { return o.tuer ? o : null; }).filter(Boolean);
    wand(P, i, y0, 0.14, -0.27, 0.05, 0xffffff, tief);
    if (e === 0) wand(P, s < 2 ? t.w + 0.12 : t.d, y0 - 0.05, 0.4, 0.04, 0.1, st.sockel || 0x8b8f98, tief);
    // Gesims je Etage
    P((s < 2 ? t.w : t.d) + 0.24, 0.16, 0.18, 0, y0 + WH - 0.02, 0.05, st.band || 0xffffff);
    // Ecken
    if (s < 2) [-1, 1].forEach(function (k) {
      if (st.quader) for (var q = 0; q < 5; q++) P(q % 2 ? 0.34 : 0.5, 0.5, 0.08, k * (m.hw - (q % 2 ? 0.13 : 0.21)), y0 + 0.42 + q * 0.47, 0.03, st.band || 0xffffff);
    });
    loch.forEach(function (o) { if (!o.tuer) fenster(P, G, y0, o, st); });
    if (s === 0 && e === 0) haustuer(P, t, y0, m);
    if (s === 0 && e > 0 && st.linien) P(0.12, WH, 0.1, 0, y0, 0.05, t.dach);
  }
  function haustuer(P, t, y0, m) {
    var st = t.stil, r = st.rahmen;
    [-1, 1].forEach(function (k) { P(0.14, 2.42, 0.36, k * 0.97, y0, -0.1, r); });
    P(2.08, 0.14, 0.36, 0, y0 + 2.35, -0.1, r);
    // Offene Tür, nach innen geschwenkt
    P(0.08, 2.25, 0.9, -0.84, y0 + 0.03, -0.75, st.tuer); P(0.04, 0.6, 0.5, -0.78, y0 + 1.45, -0.75, 0xa9dcf2); P(0.1, 0.06, 0.06, -0.77, y0 + 1.05, -1.1, 0xffd36b);
    // Vordach mit Stützen, Stufe, Laterne, Hausnummer
    var tief = st.saeulen ? 1.9 : 1.2;
    P(3, 0.14, tief, 0, y0 + 2.62, tief / 2, t.dach); P(3.16, 0.08, tief + 0.1, 0, y0 + 2.74, tief / 2, r);
    if (st.saeulen) [-1, 1].forEach(function (k) { P(0.26, 2.6, 0.26, k * 1.3, y0, tief - 0.2, r); P(0.4, 0.16, 0.4, k * 1.3, y0, tief - 0.2, r); P(0.4, 0.14, 0.4, k * 1.3, y0 + 2.5, tief - 0.2, r); });
    else [-1, 1].forEach(function (k) { P(0.07, 0.07, 1.1, k * 1.35, y0 + 2.28, 0.45, st.tuer, 0.55); });
    P(3, 0.06, tief + 0.1, 0, y0 - 0.05, tief / 2, st.sockel || 0x8b8f98); P(1.4, 0.03, 0.75, 0, y0 + 0.01, 0.65, st.tuer);
    [-1, 1].forEach(function (k) { P(0.16, 0.3, 0.16, k * 1.22, y0 + 1.75, 0.1, 0xffe9a8); P(0.2, 0.05, 0.2, k * 1.22, y0 + 2.05, 0.1, 0x26303a); });
  }

  // Niedrige Wand statt der Seite, vor der gerade die Kamera steht
  function wandNiedrig(t, f, s, e, out) {
    var m = masse(t), P = seite(out, s, m.hw, m.hd, f), len = s < 2 ? t.w : t.d - 0.5;
    var tief = oeffnungen(t, s, e).filter(function (o) { return o.tuer; });
    wand(P, len, e * LH + FB, 0.35, -0.125, 0.25, t.wand, tief);
    wand(P, len + 0.06, e * LH + FB + 0.35, 0.06, -0.125, 0.3, 0xffffff, tief);
  }

  // Geländer entlang einer Strecke in x oder z (vordere Koordinaten)
  function gelaender(Q, x1, z1, x2, z2, y, farbe, hell) {
    var l = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(l / 0.55)), quer = Math.abs(x2 - x1) > Math.abs(z2 - z1);
    for (var i = 0; i <= n; i++) Q(0.06, 0.95, 0.06, x1 + (x2 - x1) * i / n, y, z1 + (z2 - z1) * i / n, hell);
    Q(quer ? l + 0.1 : 0.12, 0.08, quer ? 0.12 : l + 0.1, (x1 + x2) / 2, y + 0.95, (z1 + z2) / 2, farbe);
  }

  // Fußboden der Etage e mit Treppenloch, dazu die Treppe nach oben
  function boden(t, f, e, out) {
    var m = masse(t), st = t.stil, dach = m.treppe && e === m.n;
    var Q = function (w, h, d, x, y, z, c, rx, rz) { out.push([w, h, d, x, y, f * z, c, f * (rx || 0), rz || 0]); };
    var y = e * LH, loch = m.treppe && e > 0, x0 = -m.hw + 0.02, x1 = m.hw - 0.02, z1 = m.hd - 0.02;
    function platte(h, yy, farbe, dx) {
      // Platte in bis zu drei Stücken um das Treppenloch
      var a = x0 + dx, b = x1 - dx, c = z1 - dx;
      if (!loch) { Q(b - a, h, 2 * c, (a + b) / 2, yy, 0, farbe); return; }
      Q(b - m.xi, h, 2 * c, (b + m.xi) / 2, yy, 0, farbe);
      [-1, 1].forEach(function (k) { Q(m.xi - a, h, c - m.zu, (a + m.xi) / 2, yy, k * (c + m.zu) / 2, farbe); });
    }
    platte(0.17, y - 0.15, 0xf4efe6, 0);
    var holz = dach ? 0xb98a5c : t.boden[Math.min(e, t.boden.length - 1)], in0 = WAND;
    platte(0.03, y + 0.02, holz, in0);
    // Dielen: jede zweite Reihe etwas dunkler
    var bw = dach ? 0.4 : 0.55, dunkel = mix(holz, 0x3a2418, 0.13);
    for (var x = (loch ? m.xi : -m.hw + in0) + bw * 1.5; x < m.hw - in0 - bw / 2; x += bw * 2) Q(bw, 0.012, t.d - 2 * in0, x, y + 0.045, 0, dunkel);
    // Fliesen im Eingang
    if (e === 0) for (var i = 0; i < 4; i++) for (var j = 0; j < 3; j++) Q(0.6, 0.02, 0.6, -0.9 + i * 0.6, y + 0.045, m.hd - 0.55 - j * 0.6, (i + j) % 2 ? 0xf4efe6 : 0xb9c4cc);
    // Lichtschacht-Kanten und Geländer am Treppenloch
    if (loch) {
      gelaender(Q, m.xi, -m.zu, m.xi, m.zu, y + FB, st.gelaender, 0xffffff);
      if (e === m.n) gelaender(Q, m.xa, m.zu, m.xi, m.zu, y + FB, st.gelaender, 0xffffff);
    }
    // Treppe nach oben: unten = vorne, oben = hinten
    if (m.treppe && e < m.n) {
      var N = 15, sh = LH / N, sl = LAUF / N, xm = (m.xa + m.xi) / 2;
      for (var k = 0; k < N; k++) {
        var top = y + FB + (k + 1) * sh, zz = m.zu - (k + 0.5) * sl;
        if (e === 0) Q(TB - 0.02, top - 0.05 - y - 0.03, sl, xm, y + 0.03, zz, 0xf4efe6);
        else Q(TB - 0.02, sh, sl + 0.02, xm, top - 0.05 - sh, zz, 0xf4efe6);
        Q(TB, 0.05, sl + 0.05, xm, top - 0.05, zz + 0.02, holz);
        Q(TB * 0.55, 0.012, sl + 0.05, xm, top, zz + 0.02, t.dach);
      }
      var w = Math.atan2(LH, LAUF), lang = Math.hypot(LH, LAUF);
      Q(0.1, 0.08, lang, m.xi, y + FB + LH / 2 + 0.9, 0, st.gelaender, w);
      for (var g = 0; g < 8; g++) Q(0.05, 0.9, 0.05, m.xi, y + FB + (g + 0.5) * LH / 8, m.zu - (g + 0.5) * LAUF / 8, 0xffffff);
    }
  }

  // Dachterrasse: Brüstung oder Ziegelkranz, Pergola, Kübel, Kamin
  function terrasse(t, f, out) {
    var m = masse(t), st = t.stil, y = m.n * LH + FB, s, c = mix(t.wand, 0xffffff, 0.5);
    var Q = function (w, h, d, x, yy, z, col, rx, rz) { out.push([w, h, d, x, yy, f * z, col, f * (rx || 0), rz || 0]); };
    for (s = 0; s < 4; s++) {
      var P = seite(out, s, m.hw, m.hd, f), len = s < 2 ? t.w : t.d - 0.5;
      if (t.form === "sattel") {
        P(len, 1, 0.22, 0, y - 0.05, -0.125, c); P(len + 0.1, 0.08, 0.32, 0, y + 0.95, -0.125, st.rahmen);
        // Drei Ziegelreihen, schräg nach außen
        var voll = s < 2 ? t.w : t.d;
        for (var r = 0; r < 3; r++) P(voll + 1.1 - r * 0.32, 0.1, 0.5, 0, y - 0.12 + r * 0.33, 0.42 - r * 0.19, r % 2 ? mix(t.dach, 0, 0.12) : t.dach, 0.95);
        P(voll + 1.24, 0.12, 0.14, 0, y - 0.36, 0.62, st.rahmen);
      } else {
        P(len, 0.45, 0.22, 0, y - 0.05, -0.125, t.wand); P(len + 0.1, 0.07, 0.3, 0, y + 0.4, -0.125, st.rahmen);
        var n = Math.round(len / 1.1);
        for (var i = 0; i <= n; i++) P(0.06, 0.55, 0.06, -len / 2 + 0.05 + i * (len - 0.1) / n, y + 0.45, -0.125, st.gelaender);
        P(len, 0.07, 0.1, 0, y + 1, -0.125, st.gelaender); P(len, 0.04, 0.05, 0, y + 0.72, -0.125, st.gelaender);
        P((s < 2 ? t.w : t.d) + 0.5, 0.18, 0.3, 0, y - 0.2, 0.12, t.dach);
      }
    }
    fest(t).filter(function (q) { return q.e === m.n; }).forEach(function (q) {
      if (q.art === "kuebel") {
        Q(0.56, 0.5, 0.56, q.x, y, q.z, 0xc9683f); Q(0.64, 0.08, 0.64, q.x, y + 0.46, q.z, 0xb2562f);
        Q(0.6, 0.45, 0.6, q.x, y + 0.54, q.z, 0x3c8a3a); Q(0.36, 0.3, 0.36, q.x + 0.05, y + 0.92, q.z - 0.04, 0x57a84e);
        [[-0.2, 0.2], [0.18, -0.16], [0.1, 0.24]].forEach(function (b, k) { Q(0.14, 0.14, 0.14, q.x + b[0], y + 0.95, q.z + b[1], k % 2 ? 0xffd23f : 0xff7fb0); });
      } else if (q.art === "kamin") {
        Q(0.7, 1.7, 0.7, q.x, y, q.z, 0xa5583f); Q(0.86, 0.14, 0.86, q.x, y + 1.7, q.z, 0xf4efe6); Q(0.34, 0.3, 0.34, q.x, y + 1.84, q.z, 0x5a3a30);
      }
    });
    // Pergola über der hinteren rechten Ecke, darunter Lichterkette
    var px = m.hw - 0.55, pw = Math.min(3.6, t.w - 5), pz = -m.hd + 0.55, pd = Math.min(2.6, t.d / 2 - 1.2), ph = 2.5;
    [[px, pz], [px - pw, pz], [px, pz + pd], [px - pw, pz + pd]].forEach(function (b) { Q(0.14, ph, 0.14, b[0], y, b[1], 0xffffff); });
    [0, pd].forEach(function (d) { Q(pw + 0.7, 0.14, 0.12, px - pw / 2, y + ph, pz + d, 0xffffff); });
    for (var l = 0, ln = Math.round(pw / 0.5); l <= ln; l++) Q(0.09, 0.1, pd + 0.7, px - l * pw / ln, y + ph + 0.14, pz + pd / 2, 0xffffff);
    for (var k = 0; k < 7; k++) Q(0.1, 0.1, 0.1, px - (k + 0.5) * pw / 7, y + ph - 0.16 - Math.sin((k + 0.5) / 7 * Math.PI) * 0.18, pz + pd, [0xffe14a, 0xff7fb0, 0x7de0ff][k % 3]);
  }
  // Fest eingebaute Dinge mit Platzbedarf: e = Etage, a/c = halbe Kante
  function fest(t) {
    var m = masse(t), out = [];
    if (!m.treppe) return out;
    [[1, 1], [-1, 1], [0.1, 1]].forEach(function (k) { out.push({ art: "kuebel", e: m.n, x: k[0] * (m.hw - 0.65), z: k[1] * (m.hd - 0.65), a: 0.32, c: 0.32 }); });
    if (t.form === "sattel") out.push({ art: "kamin", e: m.n, x: m.hw - 0.7, z: 0.6, a: 0.4, c: 0.4 });
    var pw = Math.min(3.6, t.w - 5), pd = Math.min(2.6, t.d / 2 - 1.2), px = m.hw - 0.55, pz = -m.hd + 0.55;
    [[px, pz], [px - pw, pz], [px, pz + pd], [px - pw, pz + pd]].forEach(function (b) { out.push({ art: "pfosten", e: m.n, x: b[0], z: b[1], a: 0.08, c: 0.08 }); });
    return out;
  }
  // Satteldach für Häuser ohne Terrasse
  function satteldach(t, f, out) {
    var m = masse(t), y = m.n * LH - 0.1, a = 0.62, hd = m.hd + 0.6, len = hd / Math.cos(a), rh = Math.tan(a) * m.hd, N = 6, st = t.stil;
    out.push([t.w, 0.14, t.d, 0, y, 0, 0xf4efe6]);
    for (var l = 0; l < 7; l++) out.push([t.w - 0.1, rh / 7 + 0.02, t.d * (1 - (l + 0.95) / 7), 0, y + 0.1 + l * rh / 7, 0, t.wand]);
    [-1, 1].forEach(function (s) {
      for (var k = 0; k < N; k++) {
        var z = hd - (k + 0.5) * hd / N, yy = y + 0.2 + (m.hd - z) * Math.tan(a);
        out.push([t.w + 0.9, 0.13, len / N + 0.1, 0, yy, s * z, k % 2 ? mix(t.dach, 0, 0.12) : t.dach, s * a]);
      }
      // Schräger Streifen macht aus den Giebelstufen eine glatte Kante
      [-1, 1].forEach(function (k) { out.push([0.12, 0.46, m.hd / Math.cos(a) - 0.25, k * (m.hw - 0.05), y - 0.2 + (m.hd / 2) * Math.tan(a), s * m.hd / 2, t.wand, s * a]); });
      [-1, 1].forEach(function (k) { out.push([0.12, 0.24, len, k * (m.hw + 0.45), y + 0.14 + (m.hd - hd / 2) * Math.tan(a), s * hd / 2, st.rahmen, s * a]); });
    });
    out.push([t.w + 0.95, 0.16, 0.3, 0, y + 0.3 + rh, 0, mix(t.dach, 0, 0.2)]);
    out.push([0.7, 1.7, 0.7, m.hw * 0.5, y + rh * 0.45, -f * m.hd * 0.4, 0xa5583f], [0.86, 0.14, 0.86, m.hw * 0.5, y + rh * 0.45 + 1.7, -f * m.hd * 0.4, 0xf4efe6]);
    // Rundes Giebelfenster, seitlich
    [-1, 1].forEach(function (k) { out.push([0.08, 0.8, 0.8, k * (m.hw + 0.02), y + 0.35, 0, st.rahmen], [0.08, 0.6, 0.6, k * (m.hw + 0.05), y + 0.45, 0, 0x7fc4de]); });
  }

  // Alle Teile eines Hauses. out/fl/glas sind nach Etagen sortiert, die Zahlenreihen nennen die Menge bis zur Etage.
  function wohnhaus(t, f) {
    var m = masse(t), T = { m: m, out: [], fl: [], glas: [], outBis: [0], flBis: [], glasBis: [0], fest: fest(t) }, e, s;
    for (e = 0; e < m.n; e++) {
      for (s = 0; s < 4; s++) wandseite(t, f, s, e, T.out, T.glas);
      T.outBis.push(T.out.length); T.glasBis.push(T.glas.length);
    }
    if (!m.treppe) satteldach(t, f, T.out);
    for (e = 0; e <= m.oben; e++) { boden(t, f, e, T.fl); if (m.treppe && e === m.n) terrasse(t, f, T.fl); T.flBis.push(T.fl.length); }
    return T;
  }

  // ====================================================================
  // Häuser in der Stadt (alle Spielmodi): nicht betretbar, gleiche Bausteine, sparsamer aufgebaut
  // ====================================================================
  // Fensterreihen vor einem geschlossenen Baukörper. ohne(s, e, u) lässt einzelne Fenster weg.
  function fassade(out, cx, y0, cz, w, d, etagen, f, st, ohne) {
    var teil = [];
    for (var s = 0; s < 4; s++) {
      var roh = seite(teil, s, w / 2, d / 2, f), len = s < 2 ? w : d;
      // Rahmen und Glas sitzen vor der Wand statt in einer Öffnung
      var P = function (b, h, t, u, y, aus, c, k) { if (aus > -0.3) roh(b, h, aus === -0.125 && t > 0.2 ? (t > 0.4 ? 0.3 : 0.16) : t, u, y, aus === -0.125 ? 0.06 : aus, c, k); };
      var G = function (b, h, t, u, y) { roh(b, h, 0.06, u, y, 0.03, GLAS); };
      var fw = st.fw || 1.2, n = Math.max(1, Math.floor((len - 0.8) / (fw + (st.laden ? 1.4 : 1.1))));
      for (var e = 0; e < etagen; e++) {
        for (var i = 0; i < n; i++) {
          var u = -len / 2 + (i + 0.5) * len / n;
          if (ohne && ohne(s, e, u, fw)) continue;
          fenster(P, G, y0 + e * LH + FB, { u: u, w: fw, y: st.sill === undefined ? 0.9 : st.sill, h: st.fh || 1.4, kasten: s === 0, markise: s === 0 && e === 0 }, st);
        }
        if (e || !st.ohneBand) roh(len + 0.2, 0.14, 0.16, 0, y0 + (e + 1) * LH - 0.12, 0.05, st.band || 0xffffff);
      }
    }
    teil.forEach(function (b) { b[3] += cx; b[5] += cz; out.push(b); });
  }
  var FARBEN = [
    { wand: 0xf7d9b8, dach: 0xb5583f, laden: 0x3f8f86, tuer: 0x3f8f86 }, { wand: 0xcfe3ee, dach: 0x44698a, laden: 0, tuer: 0xf2a33a },
    { wand: 0xf5e6a8, dach: 0xa5503a, laden: 0x4a78a8, tuer: 0x8a3f2a }, { wand: 0xf3c4bb, dach: 0x6d4a3a, laden: 0, tuer: 0x2f5d50 },
    { wand: 0xfaf4e8, dach: 0x2a8c86, laden: 0x2a8c86, tuer: 0xc04a35 }, { wand: 0xd8e6c8, dach: 0x8a4a35, laden: 0x6d4a3a, tuer: 0x6d4a3a },
    { wand: 0xc97a5a, dach: 0x4a4d58, laden: 0, tuer: 0x26303a }
  ];
  var GLAS = 0x3f7fa0;
  function zufall(a, b) { var n = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return n - Math.floor(n); }

  // Ein geschlossenes Wohnhaus, Vorderseite +z, um den Ursprung
  function stadthaus(z) {
    var c = FARBEN[Math.floor(z * 6.999)], etagen = z * 17 % 1 < 0.35 ? 1 : 2, flach = etagen > 1 && z * 29 % 1 < 0.45, out = [];
    var t = { w: 8 + Math.round(z * 41 % 1 * 3), d: 7, etagen: etagen, wand: c.wand, dach: c.dach, form: flach ? "flach" : "sattel",
      stil: { rahmen: 0xffffff, laden: c.laden, tuer: c.tuer, gelaender: c.dach, kasten: true, saeulen: z * 53 % 1 < 0.4, sockel: 0xa79a8a, fw: 1.1, fh: 1.35 } };
    out.push([t.w, etagen * LH, t.d, 0, 0, 0, t.wand], [t.w + 0.16, 0.4, t.d + 0.16, 0, 0, 0, t.stil.sockel]);
    fassade(out, 0, 0, 0, t.w, t.d, etagen, 1, t.stil, function (s, e, u, fw) { return s === 0 && e === 0 && Math.abs(u) < 0.9 + fw / 2 + (t.stil.laden ? 0.5 : 0.35); });
    haustuer(function (b, h, d, u, y, aus, col, k) { if (aus > -0.4) seite(out, 0, t.w / 2, t.d / 2, 1)(b, h, d, u, y, aus, col, k); }, t, FB, masse(t));
    out.push([1.8, 2.35, 0.1, 0, FB, t.d / 2 + 0.02, t.stil.tuer], [0.9, 0.7, 0.06, 0, FB + 1.4, t.d / 2 + 0.07, 0xa9dcf2], [0.08, 0.08, 0.1, 0.65, FB + 1.05, t.d / 2 + 0.1, 0xffd36b]);
    if (flach) { out.push([t.w - 0.3, 0.1, t.d - 0.3, 0, etagen * LH - 0.02, 0, 0xb98a5c]); terrasse(t, 1, out); } else satteldach(t, 1, out);
    for (var k = 0; k < 3; k++) out.push([1.5, 0.05, 0.8, 0, 0, t.d / 2 + 1.7 + k, 0xd8cdb8]);
    return { t: t, teile: out, hoch: etagen * LH + (flach ? 1 : 2.5) };
  }
  // Vierteldrehung nach +x, danach verschieben
  function setze(b, quer, x, z) {
    return quer ? [b[2], b[1], b[0], x + b[5], b[4] + 0.225, z - b[3], b[6], b[8] || 0, -(b[7] || 0)] : [b[0], b[1], b[2], x + b[3], b[4] + 0.225, z + b[5], b[6], b[7] || 0, b[8] || 0];
  }
  function spiegle(b) { return [b[0], b[1], b[2], -b[3], b[4], -b[5], b[6], -(b[7] || 0), -(b[8] || 0)]; }

  // Freie Stellen am Straßenrand suchen; feste Regeln, damit die Stadt immer gleich aussieht
  function plaetze(g) {
    var c = g.world.city, leben = window.__SB_LIFE && window.__SB_LIFE.daten, out = [];
    var tabu = c.boxes.map(function (b) { return [b.minX, b.maxX, b.minZ, b.maxZ, 3]; });
    c.patches.forEach(function (b) { tabu.push([b.minX, b.maxX, b.minZ, b.maxZ, 1]); });
    c.roads.forEach(function (r) { var h = r.w / 2; tabu.push([Math.min(r.x1, r.x2) - h, Math.max(r.x1, r.x2) + h, Math.min(r.z1, r.z2) - h, Math.max(r.z1, r.z2) + h, 2.5]); });
    c.places.concat(c.parked || [], [c.spawn, c.shop], c.shopSlots || []).forEach(function (p) { if (p && isFinite(p.x)) tabu.push([p.x, p.x, p.z, p.z, 7]); });
    c.palms.concat(c.lights, c.props).forEach(function (p) { tabu.push([p.x, p.x, p.z, p.z, 1.5]); });
    if (leben) {
      leben.PLOTS.forEach(function (p) { tabu.push([p.x - 9, p.x + 9, p.z - 14, p.z + 14, 3]); });
      tabu.push([-260, 80, 206, 262, 0]); // Viertel des Leben-Modus
    }
    var land = c.zones.filter(function (z) { return z.id === "mainland" || z.id === "beach"; });
    function frei(a, b, u, v) {
      if (!land.some(function (z) { return z.rects.some(function (r) { return a > r.minX + 4 && b < r.maxX - 4 && u > r.minZ + 4 && v < r.maxZ - 4; }); })) return false;
      return !tabu.some(function (t) { return a < t[1] + t[4] && b > t[0] - t[4] && u < t[3] + t[4] && v > t[2] - t[4]; });
    }
    c.roads.forEach(function (r) {
      var laengs = Math.abs(r.x2 - r.x1) > Math.abs(r.z2 - r.z1), a = laengs ? Math.min(r.x1, r.x2) : Math.min(r.z1, r.z2), b = laengs ? Math.max(r.x1, r.x2) : Math.max(r.z1, r.z2);
      [-1, 1].forEach(function (s) {
        for (var p = a + 12; p < b - 12; p += 4) {
          var ab = r.w / 2 + 8.5, x = laengs ? p : r.x1 + s * ab, z = laengs ? r.z1 + s * ab : p, k = zufall(x, z), h = stadthaus(k), w = h.t.w / 2 + 0.6, d = h.t.d / 2 + 0.6;
          var hx = laengs ? w : d, hz = laengs ? d : w;
          // Vorne bleibt Platz für Vordach und Gehweg
          if (!frei(x - hx, x + hx, z - hz, z + hz)) continue;
          if (zufall(z, x) < 0.35) { p += 14; continue; } // Lücken für Wege und Ausweichmanöver
          out.push({ x: x, z: z, quer: !laengs, dreh: s > 0, haus: h });
          tabu.push([x - hx, x + hx, z - hz, z + hz, 5]);
        }
      });
    });
    return out;
  }
  // Große Flächen (Wände, Dächer, Fenster) stehen immer, Kleinteile nur in der Nähe der Kamera.
  var GROB = 180, FEIN = 90, NAH = 105, feine = [];
  function stadt(g) {
    var K0 = init(g.world.scene), grob = {}, fein = {}, zahl = 0, menge = [0, 0], scene = g.world.scene;
    function feld(liste, x, z, k) { var n = Math.floor(x / k) + "|" + Math.floor(z / k); return liste[n] || (liste[n] = []); }
    plaetze(g).forEach(function (p) {
      var a = feld(grob, p.x, p.z, GROB), b = feld(fein, p.x, p.z, FEIN);
      // Haustür zur Straße: Straße liegt bei s = +1 auf der negativen Seite
      p.haus.teile.forEach(function (q) {
        var m = [q[0], q[1], q[2]].sort(function (u, v) { return v - u; });
        (m[0] * m[1] > 1.3 && m[1] > 0.3 || q[6] === GLAS ? a : b).push(setze(p.dreh ? spiegle(q) : q, p.quer, p.x, p.z));
      });
      var hx = (p.quer ? p.haus.t.d : p.haus.t.w) / 2, hz = (p.quer ? p.haus.t.w : p.haus.t.d) / 2;
      g.world.city.boxes.push({ minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz, h: p.haus.hoch });
      zahl++;
    });
    Object.keys(grob).forEach(function (k) { var m = boxes(grob[k], K0.mat); m.name = "sb-houses"; menge[0] += grob[k].length; scene.add(m); });
    Object.keys(fein).forEach(function (k) {
      var m = boxes(fein[k], K0.mat), n = k.split("|");
      m.name = "sb-houses-detail"; m.castShadow = false; m.visible = false; menge[1] += fein[k].length; scene.add(m);
      feine.push({ mesh: m, x: n[0] * FEIN, z: n[1] * FEIN });
    });
    g.grid = new g.grid.constructor(g.world.city.boxes);
    var cam = g.updateCamera;
    g.updateCamera = function () {
      var r = cam.apply(this, arguments), c = this.camera.position;
      feine.forEach(function (f) {
        var dx = Math.max(f.x - c.x, 0, c.x - f.x - FEIN), dz = Math.max(f.z - c.z, 0, c.z - f.z - FEIN);
        f.mesh.visible = dx * dx + dz * dz < NAH * NAH;
      });
      return r;
    };
    window.__SB_HOUSES.stadt = { haeuser: zahl, grob: menge[0], fein: menge[1] };
  }
  (function warte(n) {
    var g = window.__SB_GAME;
    if (g && g.grid && window.__SB_GP2 && window.__SB_GP2.installed && window.__PERF && window.__PERF.installed) {
      try { stadt(g); } catch (e) { console.warn("Sonnenbucht Häuser", e); }
      return;
    }
    if (n < 1200) setTimeout(function () { warte(n + 1); }, 50);
  })(0);

  window.__SB_HOUSES = {
    version: 1, init: init, material: material, boxes: boxes, drop: drop, mix: mix, seite: seite, wand: wand, fenster: fenster, fassade: fassade,
    wohnhaus: wohnhaus, wandseite: wandseite, wandNiedrig: wandNiedrig, masse: masse, fest: fest, LH: LH, FB: FB, LAUF: LAUF
  };
})();
