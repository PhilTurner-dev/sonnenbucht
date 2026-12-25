/*
 * Sonnenbucht – Eigene Spielfigur für alle Spielmodi
 * Auswahl beim Einstieg, später jederzeit änderbar (Taste K, „Steuerung“, Handy) und in vier Läden.
 * Alles wird aus einfachen Formen gebaut, ohne fremde Vorlagen und ohne Namen oder andere Angaben zur Person.
 * Gespeichert wird nur das Aussehen, im eigenen Eintrag sb_figur_v1 auf dem Gerät.
 * Muss vor perf.js geladen werden, damit die Beine der Figur einzeln bleiben.
 */
(function () {
  "use strict";
  var LS = "sb_figur_v1", PI = Math.PI;

  // ====================================================================
  // Auswahl
  // ====================================================================
  var HAUT = [0xffe0c4, 0xf3c9a0, 0xe2ae86, 0xc98d5f, 0xa56a42, 0x7f4c2e, 0x573322];
  var HAAR = [0x1c1716, 0x3b2a20, 0x6b4226, 0xa5652e, 0xd9a441, 0xf0d48a, 0xb8401f, 0x9aa0a8, 0xf2f2f2, 0xff7fb0, 0x8a5cd6, 0x3f8fe0, 0x3fae6a];
  var AUGEN = [0x5a3a22, 0x2f6fc4, 0x3c9a5a, 0x7f8790, 0xb07a2a, 0x7a4fc0];
  var STOFF = [0x16b3a6, 0xe2453c, 0xff8a2a, 0xffd23f, 0x57b04a, 0x2f6fc4, 0x7a4fc0, 0xff7fb0, 0xf5f5f2, 0x8b96a6, 0x26303a, 0xd9c79e, 0x7a5236];
  var GESTELL = [0x16161a, 0xe2453c, 0x2f6fc4, 0xffd23f, 0xff7fb0, 0x57b04a, 0xf5f5f2, 0x7a4fc0];

  // Jede Zeile: Schlüssel, Überschrift, Farben oder Auswahl [Kennung, Name, Preis im Laden, Laden]
  var BEREICHE = {
    koerper: { name: "Figur", zeilen: [
      ["wer", "Ich bin", [["junge", "Junge"], ["maedchen", "Mädchen"]]],
      ["stil", "Stil", [["rund", "Normal"], ["klotz", "Klötzchen"], ["anime", "Anime"]]],
      ["form", "Körperform", [["schmal", "Schmal"], ["mittel", "Mittel"], ["kraeftig", "Kräftig"]]],
      ["groesse", "Größe", [["klein", "Klein"], ["mittel", "Mittel"], ["gross", "Groß"]]],
      ["haut", "Hautfarbe", HAUT], ["augen", "Augenfarbe", AUGEN]
    ] },
    haare: { name: "Haare", zeilen: [
      ["frisur", "Frisur", [["kurz", "Kurz"], ["stachel", "Strubbel"], ["locken", "Locken"], ["afro", "Afro"], ["bob", "Bob"], ["lang", "Lang"], ["schwanz", "Pferdeschwanz"], ["zoepfe", "Zöpfe"], ["dutt", "Dutt"], ["glatze", "Glatze"]]],
      ["haar", "Haarfarbe", HAAR],
      ["straehne", "Besondere Farbe", [["", "Ohne"], ["straehnen", "Bunte Strähnen", 3, "friseur"], ["regenbogen", "Regenbogen", 5, "friseur"]]]
    ] },
    kleidung: { name: "Kleidung", zeilen: [
      ["oben", "Oberteil", [["punkte", "Punkte-Hemd"], ["shirt", "T-Shirt"], ["streifen", "Streifen"], ["herz", "Herz-Shirt"], ["pulli", "Pullover"], ["kapuze", "Kapuzenjacke", 8, "mode"]]],
      ["obenF", "Farbe Oberteil", STOFF], ["musterF", "Farbe Muster", STOFF],
      ["unten", "Unterteil", [["kurz", "Kurze Hose"], ["lang", "Lange Hose"], ["rock", "Rock"], ["kleid", "Kleid"], ["ball", "Ballkleid", 9, "mode"]]],
      ["untenF", "Farbe Unterteil", STOFF], ["schuhF", "Farbe Schuhe", STOFF]
    ] },
    brille: { name: "Brillen", zeilen: [
      ["brille", "Brille", [["", "Keine"], ["sonne", "Sonnenbrille"], ["rund", "Runde Brille"], ["eckig", "Eckige Brille"], ["herz", "Herzbrille", 4, "brille"], ["stern", "Glitzerbrille", 5, "brille"]]],
      ["brilleF", "Farbe Brille", GESTELL]
    ] },
    hut: { name: "Hüte", zeilen: [
      ["hut", "Auf dem Kopf", [["", "Nichts"], ["kappe", "Kappe"], ["muetze", "Mütze"], ["sonnenhut", "Sonnenhut"], ["schleife", "Schleife"], ["blumen", "Blumenkranz", 3, "brille"], ["ohren", "Katzenohren", 4, "brille"]]],
      ["hutF", "Farbe", STOFF]
    ] },
    schmuck: { name: "Schmuck", zeilen: [
      ["ohrring", "Ohrringe", [["", "Keine"], ["gold", "Goldkugeln"], ["perlen", "Perlen", 4, "juwelier"]]],
      ["kette", "Kette", [["", "Keine"], ["gold", "Goldkette"], ["herz", "Herzkette", 5, "juwelier"], ["perlen", "Perlenkette", 6, "juwelier"]]],
      ["arm", "Am Arm", [["", "Nichts"], ["band", "Armband"], ["uhr", "Uhr", 7, "juwelier"]]],
      ["krone", "Krone", [["", "Keine"], ["krone", "Goldkrone", 10, "juwelier"]]]
    ] }
  };
  var LAEDEN = [
    { id: "friseur", name: "Friseur", bereiche: ["haare"], z: 151, farbe: 0xf6dfe4, akzent: 0xd94f7a, icon: "💇" },
    { id: "mode", name: "Modeladen", bereiche: ["kleidung"], z: 165, farbe: 0xe3ecd6, akzent: 0x3c8a5a, icon: "👕" },
    { id: "brille", name: "Brillen & Hüte", bereiche: ["brille", "hut"], z: 179, farbe: 0xdce8f3, akzent: 0x2f6fc4, icon: "👓" },
    { id: "juwelier", name: "Juwelier", bereiche: ["schmuck"], z: 193, farbe: 0xf3e8cf, akzent: 0x7a4fa8, icon: "💎" }
  ];
  var LADEN_X = -56, TUER_X = -49.6;
  // So sieht die Figur seit jeher aus
  var START = { wer: "junge", stil: "rund", form: "mittel", groesse: "mittel", haut: 0xe2ae86, augen: 0x5a3a22, frisur: "kurz", haar: 0x3b2a20, straehne: "",
    oben: "punkte", obenF: 0x16b3a6, musterF: 0xffe08a, unten: "kurz", untenF: 0xd9c79e, schuhF: 0xf5f5f2, brille: "sonne", brilleF: 0x16161a,
    hut: "", hutF: 0xe2453c, ohrring: "", kette: "", arm: "", krone: "" };

  var S = { w: null, besitz: [], probe: null, game: null };
  function zeilen() { var r = []; Object.keys(BEREICHE).forEach(function (b) { r = r.concat(BEREICHE[b].zeilen); }); return r; }
  function zeile(k) { return zeilen().filter(function (z) { return z[0] === k; })[0]; }
  function ware(k, v) { var z = zeile(k); return z && Array.isArray(z[2][0]) ? z[2].filter(function (o) { return o[0] === v; })[0] : null; }
  function gesperrt(k, v) { var o = ware(k, v); return !!(o && o[2]) && S.besitz.indexOf(k + ":" + v) < 0; }
  function lade() {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) {}
    S.besitz = Array.isArray(d.besitz) ? d.besitz.filter(function (x) { return typeof x === "string"; }) : [];
    S.w = {};
    // Nur bekannte Werte übernehmen, sonst gilt das Standard-Aussehen
    Object.keys(START).forEach(function (k) {
      var v = d.w && d.w[k], z = zeile(k), farben = typeof z[2][0] === "number";
      var gut = farben ? typeof v === "number" && v >= 0 && v <= 0xffffff : typeof v === "string" && ware(k, v) && !gesperrt(k, v);
      S.w[k] = gut ? v : START[k];
    });
  }
  function sichere() { try { localStorage.setItem(LS, JSON.stringify({ v: 1, w: S.w, besitz: S.besitz })); } catch (e) {} }

  // ====================================================================
  // Bausteine (Konstruktoren stammen aus der Szene)
  // ====================================================================
  var K = {};
  function init(g) {
    var geo = {};
    g.world.scene.traverse(function (o) {
      if (!K.inst && o.isInstancedMesh) K.inst = o.constructor;
      if (!K.Group && o.type === "Group") K.Group = o.constructor;
      if (o.geometry && !geo[o.geometry.type]) geo[o.geometry.type] = o.geometry.constructor;
      if (!K.Tex && o.material && o.material.map && o.material.map.isTexture) K.Tex = o.material.map;
      if (!K.basic && o.material && o.material.type === "MeshBasicMaterial") K.basic = o.material.constructor;
      if (!K.hemi && o.isHemisphereLight) K.hemi = o.constructor;
      if (!K.dir && o.isDirectionalLight) K.dir = o.constructor;
    });
    var kiste = g.crate.children[0];
    K.Mesh = kiste.constructor; K.Color = kiste.material.color.constructor;
    K.Plane = geo.PlaneGeometry;
    K.mat = new kiste.material.constructor({ color: 0xffffff, roughness: 0.62 });
    var Z = geo.CylinderGeometry, B = geo.SphereGeometry;
    K.form = {
      s: new B(1, 18, 14), d: new B(1, 18, 9, 0, PI * 2, 0, PI / 2), q: new geo.BoxGeometry(2, 2, 2), z: new Z(1, 1, 2, 18), c: new Z(0, 1, 2, 10),
      t: new geo.TorusGeometry(1, 0.13, 8, 22), r: new Z(0.74, 1, 2, 20), b: new Z(0.49, 1, 2, 22)
    };
    K.dummy = new K.Group();
  }
  // Teil: [Form, x, y, z, halbe Breite, halbe Höhe, halbe Tiefe, Farbe, Drehung x, y, z]
  // Im Klötzchen-Stil wird jede runde Form zu einem Quader mit gleichen Maßen.
  function baue(eltern, liste, klotz) {
    var g = new K.Group(), je = {}, c = new K.Color(), d = K.dummy;
    g.userData.sbFigur = true;
    liste.forEach(function (p) {
      var f = p[0], q = p.slice();
      if (klotz && f !== "q") {
        if (f === "d") { q[2] += p[5] / 2; q[5] = p[5] / 2; }
        if (f === "r" || f === "b") {
          // Rock in drei Stufen
          for (var n = 0; n < 3; n++) { var eng = f === "r" ? 0.78 + n * 0.11 : 0.55 + n * 0.225; (je.q = je.q || []).push(["q", p[1], p[2] + p[5] * (0.667 - n * 0.667), p[3], p[4] * eng, p[5] / 3, p[6] * eng, p[7]]); }
          return;
        }
        if (f === "s" || f === "d" || f === "c") { q[8] = q[9] = q[10] = 0; }
        if (f === "c") { q[4] *= 0.7; q[6] *= 0.7; }
        if (f === "t") {
          [[0, 1, 1.13, 0.13], [0, -1, 1.13, 0.13], [1, 0, 0.13, 1.13], [-1, 0, 0.13, 1.13]].forEach(function (r) {
            // Quadratischer Rahmen statt Ring; liegt der Ring flach, wandert die Höhe in die Tiefe
            var flach = !!p[8];
            (je.q = je.q || []).push(["q", p[1] + r[0] * p[4], p[2] + (flach ? 0 : r[1] * p[5]), p[3] + (flach ? r[1] * p[5] : 0), r[2] * p[4], flach ? 0.13 * p[6] : r[3] * p[5], flach ? r[3] * p[5] : 0.13 * p[6], p[7]]);
          });
          return;
        }
        f = "q";
      }
      (je[f] = je[f] || []).push(q);
    });
    Object.keys(je).forEach(function (f) {
      var l = je[f], m = new K.inst(K.form[f], K.mat, l.length);
      l.forEach(function (p, i) {
        d.position.set(p[1], p[2], p[3]); d.rotation.set(p[8] || 0, p[9] || 0, p[10] || 0); d.scale.set(p[4], p[5], p[6]);
        d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.setHex(p[7]));
      });
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.sbPerfSkip = true;
      g.add(m);
    });
    eltern.add(g);
    return g;
  }
  function dunkler(c, k) { return [16, 8, 0].reduce(function (r, s) { return r | Math.round(((c >> s) & 255) * (1 - k)) << s; }, 0); }

  // ---------- Kopf: Maße in Kopfradien, Gesicht nach +z ----------
  var GOLD = 0xf2b632, PERLE = 0xf7f1e6, BUNT = [0xe2453c, 0xff8a2a, 0xffd23f, 0x57b04a, 0x3f8fe0, 0x8a5cd6];
  function haare(w, l) {
    var n = 0, deck = { kappe: 1, muetze: 1, sonnenhut: 1 }[w.hut], an = w.stil === "anime", kl = w.stil === "klotz";
    if (w.frisur === "glatze") return;
    function H(f, x, y, z, a, b, c, rx, ry, rz) {
      var farbe = w.straehne === "regenbogen" ? BUNT[n % 6] : w.straehne === "straehnen" && n % 3 === 1 ? 0xff5fa8 : n % 2 ? w.haar : dunkler(w.haar, 0.07);
      n++; l.push([f, x, y, z, a, b, c, farbe, rx || 0, ry || 0, rz || 0]);
    }
    function pony() { if (!deck) for (var i = -2; i <= 2; i++) H("s", i * 0.34, 0.68 - Math.abs(i) * 0.05, kl ? 0.98 : 0.8 - Math.abs(i) * 0.1, 0.24, an ? 0.34 : 0.22, 0.16, 0, 0, i * 0.12); }
    // Grundhaar rund um den Schädel; das Gesicht bleibt frei
    if (kl) { H("q", 0, 1.02, 0, 1.08, 0.16, 1.08); H("q", 0, 0.3, -1.02, 1.08, 0.72, 0.1); H("q", -1.03, 0.4, -0.35, 0.08, 0.6, 0.75); H("q", 1.03, 0.4, -0.35, 0.08, 0.6, 0.75); }
    else if (deck) H("s", 0, 0.05, -0.13, 1.04, 0.98, 1.03);
    else H("s", 0, 0.15, -0.13, 1.05, 1.04, 1.04);
    var i, a;
    if (w.frisur === "kurz") { if (!deck) for (i = -2; i <= 2; i++) H("s", i * 0.3, 0.98 - Math.abs(i) * 0.08, 0.5, 0.26, 0.24, 0.42, 0.3); else pony(); }
    if (w.frisur === "stachel") {
      pony(); if (!deck) for (i = 0; i < 17; i++) { a = i * 2.4; var r = Math.sqrt(i / 17) * 0.95, h = an ? 0.52 : 0.38; H("c", Math.sin(a) * r, 1.28 - r * r * 0.72, Math.cos(a) * r - 0.15, 0.27, h, 0.27, Math.cos(a) * r * 0.95, 0, -Math.sin(a) * r * 0.95); }
      else for (i = -1; i <= 1; i++) H("c", i * 0.6, -0.1, -0.95, 0.25, 0.4, 0.25, PI);
    }
    if (w.frisur === "locken") for (i = 0; i < 34; i++) {
      a = i * 2.4; var y = 1 - i / 33 * 1.35, s = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * s;
      if ((z > 0.35 && y < 0.55) || (deck && y > 0.45)) continue;
      H("s", Math.sin(a) * s * 1.02, y * 1.02 + 0.12, z * 1.02 - 0.1, 0.33, 0.33, 0.33);
    }
    if (w.frisur === "afro") { if (!deck) H("s", 0, 0.72, -0.42, 1.36, 1.2, 1.24); H("s", -0.85, 0.05, -0.5, 0.52, 0.62, 0.62); H("s", 0.85, 0.05, -0.5, 0.52, 0.62, 0.62); }
    if (w.frisur === "bob" || w.frisur === "lang") {
      var L = w.frisur === "lang"; pony();
      [-1, 1].forEach(function (k) { H("s", k * 0.92, L ? -0.65 : -0.2, -0.12, 0.24, L ? 1.35 : 0.85, 0.5, 0, 0, k * 0.05); });
      H("s", 0, L ? -0.75 : -0.15, -0.82, 0.98, L ? 1.5 : 0.85, 0.36); H("s", -0.45, L ? -0.95 : -0.3, -0.9, 0.42, L ? 1.45 : 0.8, 0.34); H("s", 0.45, L ? -0.95 : -0.3, -0.9, 0.42, L ? 1.45 : 0.8, 0.34);
    }
    if (w.frisur === "schwanz") { pony(); l.push(["s", 0, 0.42, -1.2, 0.24, 0.24, 0.2, w.musterF]); H("s", 0, 0.1, -1.45, 0.32, 0.5, 0.3, 0.3); H("s", 0, -0.55, -1.5, 0.28, 0.6, 0.26); H("c", 0, -1.2, -1.42, 0.22, 0.32, 0.2, PI - 0.15); }
    if (w.frisur === "zoepfe") { pony(); [-1, 1].forEach(function (k) {
      for (i = 0; i < 5; i++) H("s", k * (1.05 + (i < 2 ? i * 0.06 : 0.1)), -0.25 - i * 0.3, -0.05, 0.25 - i * 0.012, 0.21, 0.25 - i * 0.012);
      l.push(["s", k * 1.15, -1.68, -0.05, 0.17, 0.12, 0.17, w.musterF]); H("c", k * 1.15, -1.92, -0.05, 0.16, 0.2, 0.16, PI);
    }); }
    if (w.frisur === "dutt") { pony(); if (!deck) { H("s", 0, 1.36, -0.35, 0.46, 0.42, 0.46); l.push(["t", 0, 1.08, -0.3, 0.42, 0.42, 0.9, w.musterF, PI / 2]); } else H("s", 0, 0.05, -1.25, 0.42, 0.42, 0.36); }
  }
  function kopf(w) {
    var l = [], an = w.stil === "anime", kl = w.stil === "klotz", haut = w.haut, z0 = kl ? 1 : an ? 0.88 : 0.87, i;
    if (kl) l.push(["q", 0, 0, 0, 1, 1, 1, haut]);
    if (an) l.push(["s", 0, 0.06, 0, 1, 0.98, 0.98, haut], ["s", 0, -0.22, 0.95, 0.05, 0.06, 0.06, dunkler(haut, 0.12)]);
    if (an && w.frisur !== "bob" && w.frisur !== "lang") [-1, 1].forEach(function (k) { l.push(["s", k * 0.98, -0.1, 0, 0.14, 0.24, 0.16, haut]); });
    // Augen
    var ax = an ? 0.42 : kl ? 0.46 : 0.38, ay = an ? 0 : 0.12, aw = an ? 0.25 : kl ? 0.24 : 0.17, ah = an ? 0.36 : kl ? 0.2 : 0.17, t = kl ? 0.02 : 0.1;
    [-1, 1].forEach(function (k) {
      var x = k * ax, dreh = kl ? 0 : k * 0.36;
      l.push(["s", x, ay, z0, aw, ah, t, 0xffffff, 0, dreh]);
      l.push(["s", x - k * 0.02, ay - 0.01, z0 + t * 0.55, aw * (an ? 0.76 : 0.6), ah * (an ? 0.82 : 0.66), t * 0.75, w.augen, 0, dreh]);
      l.push(["s", x - k * 0.02, ay - 0.01, z0 + t * 0.95, aw * 0.36, ah * (an ? 0.5 : 0.36), t * 0.6, 0x120d0c, 0, dreh]);
      l.push(["s", x + 0.05, ay + ah * 0.36, z0 + t * 1.45, aw * 0.2, ah * 0.18, t * 0.3, 0xffffff]);
      // Brauen und Wimpern
      l.push(["q", x, ay + ah + (an ? 0.16 : 0.14), z0 + (kl ? 0.02 : 0.03), aw * 1.05, 0.03, 0.03, dunkler(w.haar, 0.25), 0, dreh, -k * 0.03]);
      if (an || w.wer === "maedchen") l.push(["q", x + k * 0.02, ay + ah * 0.96, z0 + t * 0.6, aw * 1.06, 0.035, 0.05, 0x1a1210, 0, dreh, -k * 0.06]);
      if (w.wer === "maedchen") for (i = 0; i < 2; i++) l.push(["q", x + k * (aw * 1.08), ay + ah * (0.75 - i * 0.35), z0 + t * 0.2, 0.075, 0.022, 0.03, 0x1a1210, 0, dreh, k * (0.55 - i * 0.2)]);
      if (an) l.push(["s", k * 0.6, -0.36, 0.68, 0.15, 0.07, 0.05, 0xff9aa0, 0, k * 0.6]);
    });
    var my = -0.5, mz = kl ? 1.01 : an ? 0.82 : 0.86, mw = an ? 0.07 : 0.11;
    l.push(["q", 0, my, mz, mw, 0.028, 0.03, 0xb2454a]);
    [-1, 1].forEach(function (k) { l.push(["q", k * mw * 1.55, my + 0.05, mz - 0.015, mw * 0.75, 0.028, 0.03, 0xb2454a, 0, 0, k * 0.75]); });
    haare(w, l);
    // Hüte
    // Auf dem flachen Klötzchen-Kopf sitzt alles etwas höher
    function auf() { Array.prototype.forEach.call(arguments, function (t) { if (kl) t[2] += 0.2; l.push(t); }); }
    var hf = w.hutF, hd = dunkler(hf, 0.25);
    if (w.hut === "kappe") l.push(["d", 0, 0.42, -0.08, 1.16, 0.86, 1.18, hf], ["s", 0, 0.46, 1.2, 0.78, 0.07, 0.62, hd, 0.12], ["s", 0, 1.28, -0.08, 0.1, 0.07, 0.1, hd]);
    if (w.hut === "muetze") l.push(["d", 0, 0.46, -0.08, 1.17, 1.02, 1.17, hf], ["z", 0, 0.48, -0.08, 1.21, 0.15, 1.21, hd], ["s", 0, 1.55, -0.08, 0.27, 0.27, 0.27, 0xf5f5f2]);
    if (w.hut === "sonnenhut") l.push(["z", 0, 0.52, -0.08, 1.95, 0.04, 1.95, 0xecd08e], ["d", 0, 0.5, -0.08, 1.14, 0.85, 1.14, 0xf3dca2], ["z", 0, 0.64, -0.08, 1.16, 0.11, 1.16, hf]);
    if (w.hut === "schleife") auf(["s", -0.02, 1.13, 0.3, 0.13, 0.15, 0.13, hd], ["c", -0.36, 1.15, 0.3, 0.3, 0.27, 0.13, hf, 0, 0, -PI / 2], ["c", 0.32, 1.15, 0.3, 0.3, 0.27, 0.13, hf, 0, 0, PI / 2]);
    if (w.hut === "blumen") for (i = 0; i < 12; i++) { var a = i * PI / 6, q = kl ? 1.1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) : 1.02; l.push(["s", Math.sin(a) * q, 0.74 + Math.cos(a) * -0.06, Math.cos(a) * q - (kl ? 0 : 0.08), 0.19, 0.17, 0.19, [0xff7fb0, 0xffffff, 0xffd23f, 0x4f9a45][i % 4]]); }
    if (w.hut === "ohren") [-1, 1].forEach(function (k) { auf(["c", k * 0.58, 1.18, 0, 0.32, 0.34, 0.16, hf, 0, 0, -k * 0.28], ["c", k * 0.57, 1.14, 0.1, 0.19, 0.22, 0.1, 0xffb3c7, 0, 0, -k * 0.28]); });
    if (w.krone) { var ky = w.hut === "muetze" ? 1.35 : w.hut === "kappe" || w.hut === "sonnenhut" ? 1.2 : kl ? 1.28 : 1.12; l.push(["z", 0, ky, -0.1, 0.62, 0.13, 0.62, GOLD]); for (i = 0; i < 8; i++) { var b = i * PI / 4; l.push(["c", Math.sin(b) * 0.54, ky + 0.28, Math.cos(b) * 0.54 - 0.1, 0.13, 0.17, 0.13, GOLD], ["s", Math.sin(b) * 0.63, ky, Math.cos(b) * 0.63 - 0.1, 0.06, 0.06, 0.06, i % 2 ? 0xe2453c : 0x3f8fe0]); } }
    // Brillen sitzen vor den Augen
    var bz = z0 + (kl ? 0.12 : 0.2), bf = w.brilleF, bw = an ? 0.36 : 0.3;
    if (w.brille) {
      [-1, 1].forEach(function (k) {
        var x = k * ax;
        if (w.brille === "sonne") l.push([kl ? "q" : "z", x, ay, bz, bw, kl ? bw * 0.7 : 0.04, kl ? 0.05 : bw * 0.78, bf, kl ? 0 : PI / 2]);
        if (w.brille === "rund") l.push(["t", x, ay, bz, bw, bw, 0.5, bf]);
        if (w.brille === "eckig" || w.brille === "stern") {
          [[0, 1], [0, -1]].forEach(function (r) { l.push(["q", x, ay + r[1] * bw * 0.8, bz, bw + 0.04, 0.045, 0.04, bf]); });
          [-1, 1].forEach(function (r) { l.push(["q", x + r * bw, ay, bz, 0.045, bw * 0.8, 0.04, bf]); });
          if (w.brille === "stern") for (i = 0; i < 6; i++) { var c = i * PI / 3; l.push(["s", x + Math.cos(c) * bw * 1.12, ay + Math.sin(c) * bw * 0.98, bz + 0.05, 0.065, 0.065, 0.05, i % 2 ? 0xfff2b0 : 0xffffff]); }
        }
        if (w.brille === "herz") l.push(["s", x - 0.13, ay + 0.08, bz, 0.18, 0.18, 0.05, bf], ["s", x + 0.13, ay + 0.08, bz, 0.18, 0.18, 0.05, bf], ["q", x, ay - 0.06, bz, 0.18, 0.18, 0.045, bf, 0, 0, PI / 4]);
        l.push(["q", k * (kl ? 1.04 : 0.96), ay + 0.04, kl ? 0.5 : 0.42, 0.03, 0.035, kl ? 0.62 : 0.55, bf, 0, kl ? 0 : -k * 0.12]);
      });
      l.push(["q", 0, ay + 0.03, bz, ax - bw + 0.05, 0.04, 0.04, bf]);
    }
    if (w.ohrring) [-1, 1].forEach(function (k) { l.push(["s", k * (kl ? 1.1 : 1.06), -0.36, 0.05, 0.1, 0.1, 0.1, w.ohrring === "gold" ? GOLD : PERLE]); if (w.ohrring === "perlen") l.push(["s", k * (kl ? 1.1 : 1.06), -0.56, 0.05, 0.13, 0.13, 0.13, PERLE]); });
    return l;
  }

  // ---------- Körper: Maße in Metern, Füße bei 0 ----------
  function rumpf(w) {
    var l = [], kl = w.stil === "klotz", an = w.stil === "anime", o = w.obenF, m = w.musterF, i, k;
    var br = kl ? 0.235 : 0.2, vorn = kl ? 0.132 : 0.125, lang = w.oben === "pulli" || w.oben === "kapuze";
    if (kl) {
      l.push(["q", 0, 1.26, 0, 0.225, 0.24, 0.125, o], ["q", 0, 0.95, 0, 0.222, 0.08, 0.122, w.unten === "kleid" || w.unten === "ball" ? o : w.untenF]);
      if (w.oben === "punkte") for (i = 0; i < 8; i++) l.push(["q", (i % 2 ? 0.1 : -0.1) + (i % 4 > 1 ? 0.05 : -0.03), 1.1 + Math.floor(i / 2) * 0.1, 0, 0.025, 0.025, 0.13, m]);
    } else {
      // Hals und Ausschnitt schließen, wo das Muster des Hemds fehlt
      if (an) l.push(["z", 0, 1.5, 0, 0.045, 0.06, 0.045, w.haut]);
      if (w.oben !== "punkte") l.push(["s", 0, 1.475, 0.01, 0.12, 0.05, 0.1, o], ["q", 0, 1.432, 0.138, 0.06, 0.045, 0.018, o]);
    }
    if (w.oben === "streifen") for (i = 0; i < 4; i++) l.push(kl ? ["q", 0, 1.08 + i * 0.11, 0, 0.229, 0.022, 0.129, m] : ["z", 0, 1.1 + i * 0.09, 0, 0.198 + i * 0.012, 0.018, 0.126 + i * 0.008, m]);
    if (w.oben === "herz") l.push(["s", -0.045, 1.31, vorn + 0.012, 0.062, 0.062, 0.02, m], ["s", 0.045, 1.31, vorn + 0.012, 0.062, 0.062, 0.02, m], ["q", 0, 1.265, vorn + 0.012, 0.062, 0.062, 0.018, m, 0, 0, PI / 4]);
    if (w.oben === "pulli") l.push(["t", 0, 1.5, 0, 0.075, 0.075, 0.2, m, PI / 2], [kl ? "q" : "z", 0, 1.05, 0, br + 0.012, 0.03, vorn + 0.02, m]);
    if (w.oben === "kapuze") l.push(["s", 0, 1.47, -0.12, 0.13, 0.1, 0.08, dunkler(o, 0.15)], ["q", 0, 1.25, vorn + 0.012, 0.012, 0.21, 0.012, m], ["q", -0.09, 1.12, vorn + 0.008, 0.055, 0.045, 0.014, dunkler(o, 0.15)], ["q", 0.09, 1.12, vorn + 0.008, 0.055, 0.045, 0.014, dunkler(o, 0.15)],
      ["q", -0.035, 1.4, vorn + 0.02, 0.007, 0.05, 0.007, 0xffffff], ["q", 0.035, 1.4, vorn + 0.02, 0.007, 0.05, 0.007, 0xffffff]);
    if (w.unten === "rock") l.push(["r", 0, 0.8, 0, 0.29, 0.2, 0.24, w.untenF], [kl ? "q" : "z", 0, 1.0, 0, br + 0.02, 0.028, vorn + 0.03, dunkler(w.untenF, 0.2)]);
    if (w.unten === "kleid") l.push(["r", 0, 0.79, 0, 0.31, 0.24, 0.26, o], [kl ? "q" : "z", 0, 1.03, 0, br + 0.022, 0.028, vorn + 0.032, m]);
    if (w.unten === "ball") { l.push(["b", 0, 0.6, 0, 0.44, 0.44, 0.4, o], [kl ? "q" : "z", 0, 1.03, 0, br + 0.022, 0.03, vorn + 0.032, m]); if (kl) l.push(["q", 0, 0.2, 0, 0.445, 0.03, 0.405, m]); else for (i = 0; i < 12; i++) { k = i * PI / 6; l.push(["s", Math.sin(k) * 0.41, 0.24, Math.cos(k) * 0.37, 0.05, 0.05, 0.05, m]); } }
    var ky = kl ? 1.5 : 1.49;
    if (w.kette === "gold" || w.kette === "herz") l.push(["t", 0, ky, 0.03, 0.098, 0.115, 0.1, GOLD, PI / 2 + 0.35]);
    if (w.kette === "herz") l.push(["s", -0.014, 1.43, vorn + 0.03, 0.02, 0.02, 0.012, 0xe2453c], ["s", 0.014, 1.43, vorn + 0.03, 0.02, 0.02, 0.012, 0xe2453c], ["q", 0, 1.416, vorn + 0.03, 0.019, 0.019, 0.011, 0xe2453c, 0, 0, PI / 4]);
    if (w.kette === "perlen") for (i = 0; i < 16; i++) { k = i * PI / 8; l.push(["s", Math.sin(k) * 0.115, ky - 0.012 - Math.cos(k) * 0.035, 0.03 + Math.cos(k) * 0.115, 0.02, 0.02, 0.02, PERLE]); }
    return { teile: l, lang: lang };
  }
  // Ursprung an der Schulter
  function arm(w, seite, lang) {
    var l = [], kl = w.stil === "klotz", o = w.obenF;
    if (kl) l.push(["q", 0, -0.05, 0, 0.082, 0.16, 0.095, o], ["q", 0, -0.37, 0, 0.076, 0.2, 0.088, lang ? o : w.haut], ["q", 0, -0.55, 0, 0.078, 0.06, 0.09, w.haut]);
    else if (lang) l.push(["z", 0, -0.34, 0, 0.066, 0.16, 0.068, o], ["z", 0, -0.49, 0, 0.07, 0.02, 0.072, w.musterF]);
    if (seite < 0 && w.arm === "band") l.push([kl ? "q" : "z", 0, -0.515, 0, kl ? 0.086 : 0.06, 0.018, kl ? 0.098 : 0.062, w.musterF], ["s", 0, -0.515, kl ? 0.1 : 0.062, 0.018, 0.018, 0.012, GOLD]);
    if (seite < 0 && w.arm === "uhr") l.push([kl ? "q" : "z", 0, -0.515, 0, kl ? 0.086 : 0.06, 0.016, kl ? 0.098 : 0.062, 0x26303a], ["z", seite * (kl ? 0.088 : 0.062), -0.515, 0, 0.032, 0.01, 0.032, GOLD, 0, 0, PI / 2], ["z", seite * (kl ? 0.098 : 0.072), -0.515, 0, 0.024, 0.005, 0.024, 0xffffff, 0, 0, PI / 2]);
    return l;
  }
  // Ursprung an der Hüfte
  function bein(w) {
    var l = [], kl = w.stil === "klotz", lang = w.unten === "lang", hose = w.unten === "kleid" || w.unten === "ball" ? dunkler(w.obenF, 0.1) : w.untenF;
    if (kl) l.push(["q", 0, -0.13, 0, 0.1, 0.17, 0.11, hose], ["q", 0, -0.55, 0, 0.094, 0.27, 0.104, lang ? hose : w.haut], ["q", 0, -0.84, 0.03, 0.102, 0.06, 0.15, w.schuhF], ["q", 0, -0.885, 0.03, 0.104, 0.015, 0.153, 0x2b2b30]);
    else if (lang) l.push(["z", 0, -0.52, 0, 0.077, 0.27, 0.079, hose]);
    return l;
  }

  // ====================================================================
  // Figur anziehen
  // ====================================================================
  var F = { extra: [], teile: {} };
  function merke(g) {
    g.playerVis.group.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh || !/^(Body|Leg[LR]|Arm[LR])_\d$/.test(o.name)) return;
      F.teile[o.name] = o; o.userData.sbPerfSkip = true;
    });
  }
  function anziehen() {
    var w = {}, k;
    for (k in S.w) w[k] = S.w[k];
    if (S.probe) w[S.probe.k] = S.probe.v;
    kleide(S.game.playerVis, F, w);
  }
  // Zieht einer Figur (v = Gruppe und Gelenke, f = ihre Grundteile und Extras) das Aussehen w an
  function kleide(v, f, w) {
    var k, add = function (eltern, liste) { var e = baue(eltern, liste, kl); f.extra.push(e); return e; };
    f.extra.forEach(function (e) { if (e.parent) e.parent.remove(e); e.children.forEach(function (m) { m.dispose(); }); });
    f.extra = [];
    var rund = w.stil === "rund", kl = w.stil === "klotz", an = w.stil === "anime";
    var altesHaar = rund && w.frisur === "kurz" && !w.straehne && !{ kappe: 1, muetze: 1, sonnenhut: 1 }[w.hut];
    var hose = w.unten === "kleid" || w.unten === "ball" ? dunkler(w.obenF, 0.1) : w.untenF;
    Object.keys(f.teile).forEach(function (n) {
      var o = f.teile[n], m = o.material.name;
      if (m === "Gun") return;
      o.visible = !kl;
      if (m === "Skin") { o.material.color.setHex(w.haut); if (n === "Body_4") o.visible = rund; }
      if (m === "Hair") { o.material.color.setHex(w.haar); o.visible = altesHaar; }
      if (m === "Glasses") o.visible = false;
      if (m === "Shirt") o.material.color.setHex(w.obenF);
      if (m === "ShirtAccent") { o.material.color.setHex(w.musterF); o.visible = !kl && w.oben === "punkte"; }
      if (m === "Shorts") o.material.color.setHex(hose);
      if (m === "Shoe") o.material.color.setHex(w.schuhF);
    });
    var R = kl ? 0.165 : an ? 0.185 : 0.13, y = kl ? 1.665 : an ? 1.7 : 1.655, kw = w;
    if (altesHaar) { kw = {}; for (k in w) kw[k] = w[k]; kw.frisur = "glatze"; }
    var ko = add(v.group, kopf(kw)); ko.position.y = y; ko.scale.set(R, R, R);
    var r = rumpf(w); add(v.group, r.teile);
    [["armL", -1], ["armR", 1]].forEach(function (a) { var l = arm(w, a[1], r.lang); if (l.length) add(v[a[0]], l); });
    ["legL", "legR"].forEach(function (b) { var l = bein(w); if (l.length) add(v[b], l); });
    var b = { schmal: 0.9, mittel: 1, kraeftig: 1.13 }[w.form] * (an ? 0.92 : 1), h = { klein: 0.86, mittel: 1, gross: 1.07 }[w.groesse];
    v.group.scale.set(b * h, h, b * h);
    // Der Kopf behält seine Breite, nur der Körper wird schmaler oder kräftiger
    if (!rund) ko.scale.set(R / b, R, R / b);
  }
  // Weitere Figuren für andere Module: gleiche Bausteine, eigene Farben. aussehen: Werte wie in START.
  function neueFigur(aussehen) {
    var alt = S.game.playerVis, n = { extra: [], teile: {} }, v = {}, weg = [];
    v.group = alt.group.clone(true);
    // Kopie und Vorbild haben denselben Aufbau, die Gelenke stehen an gleicher Stelle
    var a = [], b = [];
    alt.group.traverse(function (o) { a.push(o); }); v.group.traverse(function (o) { b.push(o); });
    ["armL", "armR", "legL", "legR"].forEach(function (k) { v[k] = b[a.indexOf(alt[k])]; v[k].rotation.set(0, 0, 0); });
    v.group.traverse(function (o) {
      if (o.userData.sbFigur) weg.push(o);
      else if (o.isMesh && F.teile[o.name]) { n.teile[o.name] = o; o.material = o.material.clone(); if (o.material.name === "Gun") o.visible = false; }
    });
    weg.forEach(function (o) { o.parent.remove(o); });
    v.group.position.set(0, 0, 0); v.group.rotation.set(0, 0, 0); v.group.visible = true;
    // Nur der Körper wirft Schatten, das halbiert den Zeichenaufwand
    function schatten() { v.group.traverse(function (o) { if (o.isMesh) o.castShadow = /^Body/.test(o.name) || o.parent === n.extra[1]; }); }
    v.kleide = function (a) { var w = {}; Object.keys(START).forEach(function (k) { w[k] = a[k] === undefined ? START[k] : a[k]; }); if (!a.stil) w.stil = S.w.stil; if (!a.brille) w.brille = ""; kleide(v, n, w); schatten(); };
    v.kleide(aussehen);
    return v;
  }

  // ====================================================================
  // Vorschau: gleicher Renderer, eigene kleine Szene
  // ====================================================================
  var V = { dreh: 0.45, zug: null, nah: 0 };
  function vorschauBauen(g) {
    V.szene = new g.world.scene.constructor(); V.szene.background = new K.Color(0x27304d);
    V.cam = new g.camera.constructor(30, 1, 0.1, 30);
    var h = new K.hemi(0xffffff, 0x8a8078, 1.5), d = new K.dir(0xfff1dc, 2.1), e = new K.dir(0xbfd4ff, 0.8);
    d.position.set(2, 4, 5); e.position.set(-4, 2, -3); d.castShadow = e.castShadow = false;
    var boden = new K.Mesh(K.form.z, K.mat.clone()); boden.material.color.setHex(0x3d4a72); boden.scale.set(0.75, 0.03, 0.75); boden.position.y = -0.035;
    V.szene.add(h, d, e, boden);
  }
  function vorschau() {
    var g = S.game, r = g.renderer, c = UI.bild, grp = g.playerVis.group, v = g.playerVis, pr = r.getPixelRatio();
    var bw = c.clientWidth, bh = c.clientHeight;
    if (!bw || !bh) return;
    var f = Math.min(1, g.canvas.width / pr / bw, g.canvas.height / pr / bh), w = Math.floor(bw * f), h = Math.floor(bh * f);
    if (!V.zug) V.dreh += 0.006;
    var nah = { haare: 1, brille: 1, hut: 1 }[UI.tab] && UI.art !== "frage" ? 1 : UI.tab === "schmuck" && UI.art !== "frage" ? 0.75 : 0; V.nah += (nah - V.nah) * 0.12;
    var gr = grp.scale.y, dist = Math.max(3.95, 2.5 * h / w) * (1 - V.nah) + Math.max(2.05, 1.5 * h / w) * V.nah, ziel = (0.98 * (1 - V.nah) + 1.62 * V.nah) * gr;
    V.cam.aspect = w / h; V.cam.updateProjectionMatrix(); V.cam.position.set(0, ziel + 0.25, dist); V.cam.lookAt(0, ziel, 0);
    // Figur kurz in die Vorschau-Szene holen und danach genau so zurückgeben
    var el = grp.parent, idx = el.children.indexOf(grp), alt = { p: grp.position.clone(), r: grp.rotation.clone(), s: grp.visible }, gl = [v.armL, v.armR, v.legL, v.legR], ar = gl.map(function (o) { return o.rotation.clone(); });
    var gun = F.teile.ArmR_3, gv = gun && gun.visible;
    V.szene.add(grp); grp.position.set(0, 0, 0); grp.rotation.set(0, V.dreh, 0); grp.visible = true; if (gun) gun.visible = false;
    gl.forEach(function (o, i) { o.rotation.set(0, 0, i === 0 ? -0.1 : i === 1 ? 0.1 : 0); });
    try {
      r.setRenderTarget(null); r.setViewport(0, 0, w, h); r.setScissor(0, 0, w, h); r.setScissorTest(true);
      r.render(V.szene, V.cam);
      var pw = Math.floor(w * pr), ph = Math.floor(h * pr);
      if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
      c.getContext("2d").drawImage(g.canvas, 0, g.canvas.height - ph, pw, ph, 0, 0, pw, ph);
    } finally {
      r.setScissorTest(false); r.setViewport(0, 0, g.canvas.width / pr, g.canvas.height / pr);
      el.add(grp); el.children.splice(el.children.indexOf(grp), 1); el.children.splice(idx, 0, grp);
      grp.position.copy(alt.p); grp.rotation.copy(alt.r); grp.visible = alt.s; if (gun) gun.visible = gv;
      gl.forEach(function (o, i) { o.rotation.copy(ar[i]); });
    }
  }

  // ====================================================================
  // Fenster
  // ====================================================================
  var UI = { art: "", tab: "koerper" };
  function h(tag, p) {
    var e = document.createElement(tag); p = p || {};
    if (tag === "button") e.type = "button";
    if (p.cls) e.className = p.cls;
    if (p.text !== undefined) e.textContent = p.text;
    if (p.attr) Object.keys(p.attr).forEach(function (k) { e.setAttribute(k, p.attr[k]); });
    if (p.on) e.addEventListener("click", p.on);
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) e.append(arguments[i]);
    return e;
  }
  function leben() { var l = window.__SB_LIFE; return l && l.aktiv() ? l : null; }
  function preis(n) { return leben() ? n + " €" : "$" + n; }
  function geld() { return leben() ? leben().stand().geld : S.game.save.money; }
  function zahle(n) {
    if (geld() < n) return false;
    if (leben()) return leben().zahle(n);
    S.game.save.money -= n; S.game.writeNow(); return true;
  }
  function offen() { return !!UI.box && UI.box.classList.contains("on"); }
  // art: "frage" (vor dem Start), "figur" (alles) oder ein Laden
  function zeige(art, opt) {
    var g = S.game; opt = opt || {};
    UI.art = art; UI.danach = opt.danach || null; UI.laden = LAEDEN.filter(function (l) { return l.id === art; })[0] || null;
    UI.tabs = UI.laden ? UI.laden.bereiche : Object.keys(BEREICHE);
    if (UI.tabs.indexOf(UI.tab) < 0 || art === "frage") UI.tab = UI.tabs[0];
    if (!offen()) {
      UI.lock = !!opt.lock || document.pointerLockElement === g.canvas; UI.modus = g.mode;
      if (document.pointerLockElement) document.exitPointerLock();
      g.keys.clear(); g.fireHeld = false;
      if (g.started) g.mode = "figur";
      V.dreh = 0.45; UI.getippt = false;
      UI.box.classList.add("on"); document.documentElement.classList.add("sb-figur-an");
    }
    S.probe = null; male(true); UI.innen.focus({ preventScroll: true });
  }
  function schliesse(abbruch) {
    var g = S.game, danach = UI.danach;
    if (S.probe) { S.probe = null; anziehen(); }
    if (UI.box.contains(document.activeElement)) document.activeElement.blur();
    UI.box.classList.remove("on"); document.documentElement.classList.remove("sb-figur-an"); UI.danach = null;
    if (g.started) {
      g.mode = "play"; g.keys.clear();
      if (UI.lock) { try { var r = g.canvas.requestPointerLock(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
    }
    if (danach && !abbruch) danach();
  }
  function waehle(k, v) {
    S.probe = null;
    if (gesperrt(k, v)) S.probe = { k: k, v: v };
    else {
      S.w[k] = v;
      // Junge oder Mädchen gibt nur eine Frisur vor, solange noch keine andere gewählt ist
      if (k === "wer" && v === "maedchen" && S.w.frisur === "kurz") S.w.frisur = "lang";
      // Hinter der Sonnenbrille wäre die neue Augenfarbe nicht zu sehen
      if (k === "augen" && S.w.brille === "sonne") S.w.brille = "";
      if (k === "wer" && v === "junge" && S.w.frisur === "lang") S.w.frisur = "kurz";
      sichere();
    }
    anziehen(); male();
  }
  function zufall() {
    zeilen().forEach(function (z) {
      if (UI.laden && !UI.laden.bereiche.some(function (b) { return BEREICHE[b].zeilen.indexOf(z) >= 0; })) return;
      if (z[0] === "wer" || z[0] === "stil") return;
      var l = z[2].map(function (o) { return Array.isArray(o) ? o[0] : o; }).filter(function (v) { return !gesperrt(z[0], v); });
      S.w[z[0]] = l[Math.floor(Math.random() * l.length)];
    });
    S.probe = null; sichere(); anziehen(); male();
  }
  function kaufe() {
    var p = S.probe, o = p && ware(p.k, p.v);
    if (!o || !UI.laden || UI.laden.id !== o[3]) return;
    if (!zahle(o[2])) return;
    S.besitz.push(p.k + ":" + p.v); S.probe = null; S.w[p.k] = p.v; sichere();
    try { S.game.audio.cash(); } catch (e) {}
    anziehen(); male();
  }
  function male(neu) {
    var fr = UI.art === "frage", y = neu ? 0 : UI.liste.scrollTop, alt = document.activeElement, merk = alt && UI.innen.contains(alt) ? alt.getAttribute("data-w") : null;
    UI.innen.classList.toggle("frage", fr);
    UI.titel.textContent = fr ? "Willst du deine Figur ändern?" : UI.laden ? UI.laden.name : "Deine Figur";
    UI.geld.textContent = UI.laden ? (leben() ? geld() + " €" : "$" + geld()) : "";
    UI.nav.textContent = ""; UI.nav.hidden = fr || UI.tabs.length < 2;
    UI.tabs.forEach(function (t) { UI.nav.append(h("button", { text: BEREICHE[t].name, attr: { "aria-pressed": String(t === UI.tab), "data-w": "tab:" + t }, on: function () { UI.tab = t; if (S.probe) { S.probe = null; anziehen(); } male(true); } })); });
    UI.liste.textContent = "";
    if (!fr) BEREICHE[UI.tab].zeilen.forEach(function (z) {
      var k = z[0], farben = typeof z[2][0] === "number", reihe = h("div", { cls: farben ? "fg-farben" : "fg-wahl", attr: { role: "group", "aria-label": z[1] } });
      z[2].forEach(function (o, i) {
        var v = farben ? o : o[0], an = S.probe && S.probe.k === k ? S.probe.v === v : S.w[k] === v, zu = !farben && gesperrt(k, v);
        var b = h("button", { text: farben ? "" : o[1] + (zu ? " · " + preis(o[2]) : ""), cls: zu ? "zu" : "", attr: { "aria-pressed": String(an), "data-w": k + ":" + v }, on: function () { waehle(k, v); } });
        if (farben) { b.style.background = "#" + ("00000" + o.toString(16)).slice(-6); b.setAttribute("aria-label", z[1] + " " + (i + 1)); }
        reihe.append(b);
      });
      UI.liste.append(h("h3", { text: z[1] }), reihe);
    });
    UI.liste.scrollTop = y;
    // Fußzeile: Kaufen, Hinweis oder Knöpfe
    UI.fuss.textContent = "";
    var o = S.probe && ware(S.probe.k, S.probe.v);
    if (fr) UI.fuss.append(h("button", { cls: "fg-haupt", text: "Los geht's", attr: { id: "sb-figur-los" }, on: function () { schliesse(); } }), h("button", { cls: "fg-neben", text: "Figur ändern", attr: { id: "sb-figur-aendern" }, on: function () { var d = UI.danach; zeige("figur", { danach: d }); } }));
    else {
      if (o) {
        var l = LAEDEN.filter(function (x) { return x.id === o[3]; })[0], hier = UI.laden === l, reicht = geld() >= o[2];
        UI.fuss.append(h("p", { text: hier ? (reicht ? "Anprobe: " + o[1] : "Dafür reicht dein Geld noch nicht.") : "Anprobe: " + o[1] + ". Kaufen kannst du das im Spiel im Laden „" + l.name + "“." }));
        if (hier && reicht) UI.fuss.append(h("button", { cls: "fg-haupt", text: "Kaufen · " + preis(o[2]), attr: { id: "sb-figur-kauf" }, on: kaufe }));
      }
      UI.fuss.append(h("button", { cls: "fg-neben", text: "Zufall", on: zufall }), h("button", { cls: o && UI.laden ? "fg-neben" : "fg-haupt", text: UI.danach ? "Fertig, los geht's" : "Fertig", attr: { id: "sb-figur-fertig" }, on: function () { schliesse(); } }));
    }
    var f = merk && Array.prototype.filter.call(UI.innen.querySelectorAll("[data-w]"), function (b) { return b.getAttribute("data-w") === merk; })[0];
    (f || UI.innen).focus({ preventScroll: true });
  }
  function fenster() {
    var s = document.createElement("style"); s.id = "sb-figur-style";
    s.textContent = [
      "#sb-figur{position:fixed;inset:0;z-index:40;display:none;background:#10142a;color:#f6f1ea}#sb-figur.on{display:block}",
      "#sb-figur .fg-in{height:100%;display:grid;grid-template:auto auto minmax(0,1fr) auto/minmax(280px,42%) minmax(0,1fr);outline:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}",
      "#sb-figur header{grid-area:1/2;display:flex;align-items:center;gap:12px;padding:18px 20px 10px}#sb-figur h2{flex:1;margin:0;font-size:26px;line-height:1.15}#sb-figur header span{font-size:20px;font-weight:800;color:#ffd35a}",
      "#sb-figur button{min-width:44px;min-height:44px;padding:9px 16px;border-radius:999px;background:#ffffff1a;color:#fff;font-size:16px;font-weight:750;line-height:1.2;touch-action:manipulation}",
      "#sb-figur header button{padding:0;width:44px;height:44px;flex:none}",
      "#sb-figur canvas{grid-area:1/1/5/2;width:100%;height:100%;min-height:0;display:block;background:#27304d;touch-action:none;cursor:grab}",
      "#sb-figur nav{grid-area:2/2;display:flex;gap:6px;padding:0 20px 8px;overflow-x:auto;touch-action:pan-x}#sb-figur nav[hidden]{display:none}#sb-figur nav button{flex:none}",
      "#sb-figur nav button[aria-pressed=true]{background:#ffd35a;color:#231a05}",
      "#sb-figur .fg-liste{grid-area:3/2;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:0 20px 14px}#sb-figur h3{margin:12px 0 7px;font-size:15px;color:#ffd0bf}",
      "#sb-figur .fg-wahl,#sb-figur .fg-farben{display:flex;flex-wrap:wrap;gap:8px}#sb-figur .fg-wahl button[aria-pressed=true]{background:#fff;color:#141826}",
      "#sb-figur .fg-wahl .zu{background:transparent;box-shadow:inset 0 0 0 2px #ffd35a88}#sb-figur .fg-wahl .zu[aria-pressed=true]{background:#ffd35a;color:#231a05}",
      "#sb-figur .fg-farben button{width:46px;height:46px;padding:0;box-shadow:inset 0 0 0 2px #ffffff40}#sb-figur .fg-farben button[aria-pressed=true]{box-shadow:0 0 0 3px #10142a,0 0 0 6px #fff}",
      "#sb-figur footer{grid-area:4/2;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:10px;padding:12px 20px 18px}#sb-figur footer p{flex:1 1 220px;margin:0;font-size:15px;line-height:1.35}",
      "#sb-figur .fg-haupt{background:#ffd35a;color:#231a05;min-height:52px;padding:10px 24px}#sb-figur .fg-neben{min-height:52px;padding:10px 22px}",
      "#sb-figur button:focus-visible{outline:3px solid #8fd0ff;outline-offset:2px}",
      "#sb-figur .frage header{grid-area:2/2;padding-bottom:4px}#sb-figur .frage footer{grid-area:3/2;align-content:flex-start;justify-content:flex-start}#sb-figur .frage{grid-template-rows:34% auto minmax(0,1fr) auto}",
      "#sb-figur-btn,#sb-figur-hilfe{min-height:44px;background:#ffffff24;color:#fff;box-shadow:inset 0 0 0 1px #ffffff59}#sb-figur-btn{display:block;margin:10px 0 12px}#sb-figur-hilfe{margin-right:8px}",
      "@media (max-width:640px) and (orientation:portrait){#sb-figur .fg-in{grid-template:auto 36% auto minmax(0,1fr) auto/1fr}#sb-figur header{grid-area:1/1;padding:10px 12px 8px 16px}#sb-figur h2{font-size:22px}#sb-figur canvas{grid-area:2/1}#sb-figur nav{grid-area:3/1;padding:10px 12px 4px}#sb-figur .fg-liste{grid-area:4/1;padding:0 14px 10px}#sb-figur footer{grid-area:5/1;padding:10px 14px 12px}#sb-figur footer button{flex:1 1 auto}#sb-figur nav button{padding:9px 13px;font-size:15px}",
      "#sb-figur .frage{grid-template:auto minmax(0,1fr) auto/1fr}#sb-figur .frage header{grid-area:1/1}#sb-figur .frage footer{grid-area:3/1;justify-content:stretch}}",
      "@media (max-height:480px){#sb-figur header{padding:8px 16px 4px}#sb-figur h2{font-size:20px}#sb-figur footer{padding:6px 16px 8px}#sb-figur .fg-haupt,#sb-figur .fg-neben{min-height:44px;padding:8px 18px}}"
    ].join("\n");
    document.head.append(s);
    UI.titel = h("h2", { attr: { id: "sb-figur-titel" } }); UI.geld = h("span"); UI.nav = h("nav"); UI.liste = h("div", { cls: "fg-liste" }); UI.fuss = h("footer");
    UI.bild = h("canvas", { attr: { role: "img", "aria-label": "Vorschau deiner Figur, mit Wischen drehen" } });
    UI.innen = h("div", { cls: "fg-in", attr: { role: "dialog", "aria-modal": "true", "aria-labelledby": "sb-figur-titel", tabindex: "-1" } }, UI.bild,
      h("header", {}, UI.titel, UI.geld, h("button", { text: "✕", attr: { "aria-label": "Schließen" }, on: function () { schliesse(true); } })), UI.nav, UI.liste, UI.fuss);
    UI.box = h("div", { attr: { id: "sb-figur" } }, UI.innen);
    document.body.append(UI.box);
    UI.bild.addEventListener("pointerdown", function (e) { V.zug = { x: e.clientX, d: V.dreh }; UI.bild.setPointerCapture(e.pointerId); });
    UI.bild.addEventListener("pointermove", function (e) { if (V.zug) V.dreh = V.zug.d + (e.clientX - V.zug.x) * 0.012; });
    ["pointerup", "pointercancel"].forEach(function (n) { UI.bild.addEventListener(n, function () { V.zug = null; }); });
    // Der Fingertipp, der das Fenster öffnet, darf darin nichts auslösen
    UI.box.addEventListener("pointerdown", function () { UI.getippt = true; }, true);
    UI.box.addEventListener("click", function (e) { if (e.detail > 0 && !UI.getippt) { e.preventDefault(); e.stopPropagation(); } }, true);
    window.addEventListener("keydown", function (e) {
      if (offen()) {
        if (e.code === "Escape") { e.preventDefault(); schliesse(UI.art === "frage"); }
        if (e.key === "Tab") {
          var f = Array.prototype.filter.call(UI.innen.querySelectorAll("button"), function (x) { return x.offsetParent; }), i = f.indexOf(document.activeElement);
          if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
        }
        e.stopImmediatePropagation();
      } else if (e.code === "KeyK" && !e.repeat && S.game.started && S.game.mode === "play" && darf()) zeige("figur");
    }, true);
  }
  // Während einer Schicht oder im Auto bleibt die Figur, wie sie ist
  function darf() { return !S.game.player.car && !(leben() && leben().schicht()); }
  function menue(g) {
    var start = document.getElementById("start-btn"), gefragt = false;
    (document.getElementById("sb-gp2-good") ? document.getElementById("sb-gp2-good").parentNode : start.parentNode).after(h("button", { text: "Figur ändern", attr: { id: "sb-figur-btn" }, on: function () { zeige("figur"); } }));
    // Vor dem Einstieg in jeden Modus einmal fragen; danach läuft der Start wie bisher
    window.addEventListener("click", function (e) {
      if (gefragt || g.started || !start.contains(e.target)) return;
      e.stopImmediatePropagation(); e.preventDefault();
      zeige("frage", { danach: function () { gefragt = true; start.click(); } });
    }, true);
    var zu = document.getElementById("help-close");
    zu.before(h("button", { text: "Figur ändern", attr: { id: "sb-figur-hilfe" }, on: function () {
      if (!darf()) { g.hud.toast("Das geht gerade nicht."); return; }
      g.hud.showHelp(false); g.mode = "play"; zeige("figur", { lock: true });
    } }));
    document.querySelectorAll(".controls").forEach(function (ul) { ul.append(h("li", { cls: "keys-only" }, h("kbd", { text: "K" }), " Figur ändern")); });
  }

  // ====================================================================
  // Läden: vier Häuser an einer Straße zwischen Startplatz und Einkaufsviertel
  // ====================================================================
  function schild(text, b, hoehe, farbe) {
    var c = document.createElement("canvas"); c.width = 768; c.height = Math.round(768 * hoehe / b);
    var x = c.getContext("2d"), px = Math.round(c.height * 0.64);
    x.fillStyle = "#" + ("00000" + farbe.toString(16)).slice(-6); x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = "#ffffffcc"; x.lineWidth = 7; x.strokeRect(9, 9, c.width - 18, c.height - 18);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    do { x.font = "900 " + px + "px Avenir Next,Segoe UI,Helvetica Neue,Arial,sans-serif"; px -= 2; } while (x.measureText(text).width > c.width - 60 && px > 12);
    x.fillText(text, c.width / 2, c.height / 2 + 4);
    var t = new K.Tex.constructor(c); t.colorSpace = "srgb"; t.anisotropy = 4; t.needsUpdate = true;
    var m = new K.Mesh(new K.Plane(b, hoehe), new K.basic({ map: t, toneMapped: false }));
    m.userData.sbPerfSkip = true;
    return m;
  }
  function laedenBauen(g) {
    var H = window.__SB_HOUSES; if (!H) return;
    var scene = g.world.scene; H.init(scene);
    LAEDEN.forEach(function (l) {
      var b = 11, t = 9, v = t / 2, p = [], hell = 0xfff8ec, glas = 0x7fc4de, a = l.akzent, n;
      // Baukörper, Sockel, Dachrand
      p.push([b, 4.1, t, 0, 0, 0, l.farbe], [b + 0.2, 0.4, t + 0.2, 0, 0, 0, 0x8b8f98], [b + 0.4, 0.3, t + 0.4, 0, 4.1, 0, a], [b + 0.1, 0.5, 0.25, 0, 4.4, v, l.farbe], [b + 0.3, 0.12, 0.4, 0, 4.9, v, hell], [b * 0.6, 0.35, t * 0.5, 0, 4.4, -0.8, hell]);
      // Tür mit Rahmen, Griff und Matte
      p.push([2.2, 2.75, 0.16, 0, 0, v + 0.02, hell], [1.8, 2.5, 0.12, 0, 0.05, v + 0.08, a], [1.4, 1.7, 0.08, 0, 0.6, v + 0.13, glas], [0.08, 0.5, 0.1, 0.72, 1, v + 0.2, 0xffd36b], [2.2, 0.05, 1.2, 0, 0.02, v + 0.9, a], [3.2, 0.06, 6.6, 0, 0, v + 2.9, 0xd8cdb8]);
      // Schaufenster mit Bank und gestreifter Markise
      [-1, 1].forEach(function (s) {
        var x = s * 3.35;
        p.push([3.7, 2.1, 0.12, x, 0.6, v + 0.02, hell], [3.4, 1.8, 0.1, x, 0.75, v + 0.06, 0x35566b], [3.9, 0.12, 0.5, x, 0.55, v + 0.2, hell], [0.8, 0.5, 0.8, s * 5, 0, v + 0.9, 0xb5653f], [0.7, 0.5, 0.7, s * 5, 0.5, v + 0.9, 0x3c8a3a], [0.4, 0.25, 0.4, s * 5, 0.95, v + 0.9, 0xff7fb0]);
      });
      for (n = 0; n < 12; n++) p.push([b / 12, 0.1, 1.5, -b / 2 + (n + 0.5) * b / 12, 2.85, v + 0.68, n % 2 ? hell : a, 0.3]);
      // Auslage
      [-4.2, -2.5, 2.5, 4.2].forEach(function (x, i) {
        var z = v + 0.16, f = [0xe2453c, 0xffd23f, 0x57b04a, 0x7a4fc0][i];
        if (l.id === "mode") p.push([0.5, 0.75, 0.1, x, 1.35, z, f], [0.85, 0.2, 0.1, x, 1.85, z, f], [0.44, 0.45, 0.08, x, 0.88, z, 0x26303a], [0.2, 0.22, 0.08, x, 2.12, z, 0xe2ae86]);
        if (l.id === "friseur") p.push([0.5, 0.6, 0.08, x, 1.2, z, 0xf3c9a0], [0.62, 0.26, 0.1, x, 1.7, z, f], [0.12, 0.7, 0.1, x - 0.26, 1.15, z, f], [0.12, 0.7, 0.1, x + 0.26, 1.15, z, f]);
        if (l.id === "brille") p.push([0.42, 0.3, 0.06, x - 0.28, 1.75, z, f], [0.42, 0.3, 0.06, x + 0.28, 1.75, z, f], [0.2, 0.06, 0.06, x, 1.87, z, f], [0.7, 0.07, 0.12, x, 0.98, z, f], [0.4, 0.26, 0.12, x, 1.05, z, f]);
        if (l.id === "juwelier") p.push([0.55, 0.55, 0.06, x, 1.35, z, 0x9fe3f2, 0, PI / 4], [0.3, 0.3, 0.08, x, 1.47, z + 0.01, 0xffffff, 0, PI / 4], [0.8, 0.12, 0.12, x, 0.95, z, 0x7a4fa8]);
      });
      // Zeichen auf dem Dach
      if (l.id === "friseur") for (n = 0; n < 7; n++) p.push([0.5, 0.3, 0.5, 5.0, 4.95 + n * 0.3, v - 0.1, [0xe2453c, 0xffffff, 0x2f6fc4][n % 3]]);
      if (l.id === "mode") p.push([1.2, 1.3, 0.25, 0, 5, v - 0.1, 0xffd23f], [2.2, 0.5, 0.25, 0, 5.9, v - 0.1, 0xffd23f]);
      if (l.id === "brille") [-0.95, 0.95].forEach(function (x) { p.push([1.4, 0.16, 0.2, x, 5.1, v - 0.1, 0x26303a], [1.4, 0.16, 0.2, x, 6.1, v - 0.1, 0x26303a], [0.16, 1.1, 0.2, x - 0.65, 5.1, v - 0.1, 0x26303a], [0.16, 1.1, 0.2, x + 0.65, 5.1, v - 0.1, 0x26303a], [1.2, 0.9, 0.08, x, 5.2, v - 0.1, glas]); });
      if (l.id === "juwelier") p.push([1.2, 1.2, 0.4, 0, 5.2, v - 0.1, 0x9fe3f2, 0, PI / 4], [0.7, 0.7, 0.46, 0, 5.45, v - 0.1, 0xe8fbff, 0, PI / 4]);
      var grp = new K.Group(), m = H.boxes(p), s = schild(l.name.toUpperCase(), 6.4, 0.95, a);
      m.name = "sb-laden"; s.position.set(0, 3.6, v + 0.12);
      grp.add(m, s); grp.position.set(LADEN_X, 0.22, l.z); grp.rotation.y = PI / 2; scene.add(grp);
      g.world.city.boxes.push({ minX: LADEN_X - t / 2, maxX: LADEN_X + t / 2, minZ: l.z - b / 2, maxZ: l.z + b / 2, h: 4.9 });
    });
    g.grid = new g.grid.constructor(g.world.city.boxes);
  }
  function amLaden(g) {
    if (g.player.car || !darf()) return null;
    var p = g.player;
    return LAEDEN.filter(function (l) { return Math.hypot(p.x - TUER_X, p.z - l.z) < 2.9; })[0] || null;
  }
  function tuerAnschliessen(g) {
    var alt = g.interact;
    g.interact = function () {
      var l = this.mode === "play" && amLaden(this);
      if (l) { zeige(l.id); return; }
      alt.apply(this, arguments);
    };
  }
  function anschliessen(g) {
    // Hinweis „E Öffnen“: Gut/Böse nutzen die Funktion der Instanz, Leben die Grundfunktion
    var P = Object.getPrototypeOf(g.hud), karte = g.hud.drawMinimap;
    [g.hud, P].forEach(function (o) {
      if (!Object.prototype.hasOwnProperty.call(o, "update")) return;
      var update = o.update;
      o.update = function (e) {
        var l = amLaden(g);
        if (l && e && (!e.prompt || /Einsteigen/.test(e.prompt))) e.prompt = "E  Öffnen · " + l.name;
        return update.call(this, e);
      };
    });
    g.hud.drawMinimap = function (px, pz, yaw) { karte.apply(this, arguments); punkte(this, px, pz, yaw); };
    tuerAnschliessen(g);
    window.addEventListener("sb-life-start", function () { tuerAnschliessen(g); });
    // Solange das Fenster offen ist, wird nur die Vorschau gezeichnet
    var comp = g.composer, render = comp.render;
    comp.render = function () { if (offen()) { try { vorschau(); } catch (e) { console.warn("Sonnenbucht Figur", e); } return; }
      // Unter langen Kleidern machen die Beine kleinere Schritte
      if (S.w.unten === "ball") { g.playerVis.legL.rotation.x *= 0.3; g.playerVis.legR.rotation.x *= 0.3; }
      return render.apply(this, arguments); };
  }
  // Die Minikarte ist per CSS gespiegelt, Buchstaben werden daher gegengespiegelt
  function punkte(hud, px, pz, yaw) {
    var c = hud.ctx, R = 84, f = R / 125;
    c.save(); c.setTransform(2, 0, 0, 2, 0, 0);
    LAEDEN.forEach(function (l) {
      var dx = (LADEN_X - px) * f, dy = -(l.z - pz) * f, co = Math.cos(yaw), si = Math.sin(yaw), x = dx * co + dy * si, y = -dx * si + dy * co;
      if (Math.hypot(x, y) > R - 6) return;
      c.save(); c.translate(R + x, R + y); c.scale(-1, 1);
      c.fillStyle = "#" + ("00000" + l.akzent.toString(16)).slice(-6); c.strokeStyle = "#fff"; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 4.6, 0, 7); c.fill(); c.stroke();
      c.fillStyle = "#fff"; c.font = "800 6px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(l.name.charAt(0), 0, 0.4);
      c.restore();
    });
    c.restore();
  }

  window.__SB_FIGUR = {
    version: 1,
    oeffne: function (opt) { if (darf()) zeige("figur", opt); },
    laeden: function () { return LAEDEN.map(function (l) { return { id: l.id, name: l.name, icon: l.icon, x: TUER_X, z: l.z }; }); },
    auswahl: function () { return zeilen().map(function (z) { return [z[0], z[2]]; }); }, neueFigur: neueFigur,
    offen: offen, stand: function () { return JSON.parse(JSON.stringify({ w: S.w, besitz: S.besitz })); }
  };

  // Früh vormerken (vor perf.js), anschließen, sobald Schwimmen und Gut/Böse bereit sind
  (function warte(n) {
    var g = window.__SB_GAME, gp = window.__SB_GP2;
    if (g && g.playerVis && !S.game) {
      try { S.game = g; init(g); merke(g); lade(); laedenBauen(g); anziehen(); fenster(); vorschauBauen(g); } catch (e) { console.warn("Sonnenbucht Figur", e); return; }
    }
    if (S.game && gp && gp.installed && window.__SWIM && window.__SWIM.installed && document.getElementById("sb-life-card")) {
      try { anschliessen(g); menue(g); } catch (e) { console.warn("Sonnenbucht Figur", e); }
      return;
    }
    if (n < 1800) setTimeout(function () { warte(n + 1); }, 30);
  })(0);
})();
