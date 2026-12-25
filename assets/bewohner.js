/*
 * Sonnenbucht – Bewohner im Leben-Modus: reden, Tipps, Aufgaben, Geschenke, Freundschaft.
 *
 * Die Inhalte stehen in assets/bewohner/, eine Datei je Bewohner. Hier steht nur der Ablauf. Der Spielstand gehört zum Leben-Modus.
 * Schnittstelle: window.__SB_BEWOHNER.melde("ereignis", anzahl) zählt Aufgaben mit Schritt "ereignis" weiter,
 * window.SB_BEWOHNER_PRUEFE(daten, bekannt) liefert eine Liste von Fehlern (leer = alles gut).
 */
(function () {
  "use strict";

  var STUFEN = [{ ab: 0, name: "Neu kennengelernt" }, { ab: 3, name: "Bekannt" }, { ab: 9, name: "Befreundet" }, { ab: 18, name: "Beste Freunde" }];
  var PAUSE = 40;            // Sekunden, bis dasselbe wieder Freundschaftspunkte bringt
  var ABSTAND = 0.8;         // Meter, näher kommt man zu Fuß an niemanden heran
  var GELD_MAX = 20, PUNKTE_MAX = 5;
  var ARTEN = { gehe: 1, bringe: 1, rede: 1, ereignis: 1 };

  // ====================================================================
  // Prüfung der Daten (auch von werkzeuge/pruefe-bewohner.js benutzt)
  // ====================================================================
  // bekannt: { essen: [ids], orte: [ids], ereignisse: [namen], aussehen: { schlüssel: null (Farbe) | [erlaubte Werte] } }
  function pruefe(daten, bekannt) {
    var f = [], ids = {};
    function sag(wo, was) { f.push(wo + ": " + was); }
    function text(wo, t, max) {
      if (typeof t !== "string" || !t.trim()) { sag(wo, "Text fehlt"); return; }
      if (t.length > max) sag(wo, "Text zu lang (" + t.length + " von höchstens " + max + " Zeichen)");
      if (/https?:|www\.|@|[<>]/i.test(t)) sag(wo, "keine Links, Adressen oder HTML");
      if (/waffe|pistole|schieß|töte|blut|leder|pelz|fleisch|wurst|schinken|alkohol|\bbier\b|\bwein\b|zigarette/i.test(t)) sag(wo, "unpassendes Wort: " + t);
    }
    function stufe(wo, n) { if (n !== Math.floor(n) || n < 0 || n >= STUFEN.length) sag(wo, "ab muss 0 bis " + (STUFEN.length - 1) + " sein"); }
    function liste(wo, l, min) { if (!Array.isArray(l) || l.length < min) { sag(wo, "mindestens " + min + " nötig"); return []; } return l; }
    if (!Array.isArray(daten)) return ["Daten: Liste erwartet"];
    daten.forEach(function (b, i) {
      if (!b || !/^[a-z0-9-]{2,20}$/.test(b.id)) sag("Bewohner " + (i + 1), "id fehlt oder ungültig (a-z, 0-9, -)");
      else if (ids[b.id]) sag(b.id, "id doppelt"); else ids[b.id] = b;
    });
    if (f.length) return f;
    daten.forEach(function (b) {
      var w = b.id, tipps = liste(w + ".tipps", b.tipps, 1), aufgaben = {};
      text(w + ".name", b.name, 24); text(w + ".rolle", b.rolle, 40); text(w + ".icon", b.icon, 8);
      Object.keys(b.aussehen || {}).forEach(function (k) {
        var a = bekannt.aussehen, v = b.aussehen[k];
        if (!a.hasOwnProperty(k)) sag(w + ".aussehen", "unbekannt: " + k);
        else if (a[k] ? a[k].indexOf(v) < 0 : typeof v !== "number" || v < 0 || v > 0xffffff) sag(w + ".aussehen." + k, "ungültiger Wert " + v);
      });
      liste(w + ".plaetze", b.plaetze, 1).forEach(function (p, i, l) {
        var o = w + ".plaetze[" + i + "]";
        if (typeof p.x !== "number" || typeof p.z !== "number" || Math.abs(p.x) > 340 || Math.abs(p.z) > 270) sag(o, "x oder z fehlt oder liegt außerhalb der Stadt");
        if (typeof p.ab !== "number" || p.ab < 0 || p.ab >= 24 || (i && p.ab <= l[i - 1].ab)) sag(o, "ab muss eine Uhrzeit von 0 bis 23 sein und steigen");
        text(o + ".text", p.text, 50);
      });
      if (liste(w + ".gruss", b.gruss, STUFEN.length).length > STUFEN.length) sag(w + ".gruss", "genau " + STUFEN.length + " nötig");
      (b.gruss || []).forEach(function (t, i) { text(w + ".gruss[" + i + "]", t, 90); });
      liste(w + ".gespraeche", b.gespraeche, 2).forEach(function (g, i) {
        var o = w + ".gespraeche[" + i + "]", a = liste(o + ".antworten", g.antworten, 2);
        stufe(o, g.ab); text(o, g.sagt, 180); if (a.length > 3) sag(o, "höchstens 3 Antworten");
        a.forEach(function (x, j) { text(o + ".antworten[" + j + "]", x.text, 60); text(o + ".antworten[" + j + "].sagt", x.sagt, 140); });
      });
      tipps.forEach(function (t, i) { stufe(w + ".tipps[" + i + "]", t.ab); text(w + ".tipps[" + i + "]", t.text, 140); });
      liste(w + ".mag", b.mag, 1).forEach(function (e) { if (bekannt.essen.indexOf(e) < 0) sag(w + ".mag", "unbekanntes Essen " + e); });
      liste(w + ".aufgaben", b.aufgaben, 0).forEach(function (q) {
        var o = w + ".aufgaben." + q.id;
        if (!/^[a-z0-9-]{2,20}$/.test(q.id) || aufgaben[q.id]) sag(o, "id ungültig oder doppelt");
        aufgaben[q.id] = 1;
        stufe(o, q.ab); text(o + ".titel", q.titel, 34); text(o + ".sagt", q.sagt, 200); text(o + ".fertig", q.fertig, 140);
        var l = q.lohn || {};
        if (!(l.geld >= 0 && l.geld <= GELD_MAX && l.geld === Math.floor(l.geld))) sag(o + ".lohn.geld", "0 bis " + GELD_MAX);
        if (!(l.freundschaft >= 1 && l.freundschaft <= PUNKTE_MAX && l.freundschaft === Math.floor(l.freundschaft))) sag(o + ".lohn.freundschaft", "1 bis " + PUNKTE_MAX);
        liste(o + ".schritte", q.schritte, 1).forEach(function (s, i) {
          var p = o + ".schritte[" + i + "]";
          if (!ARTEN[s.art]) { sag(p, "unbekannte Art " + s.art); return; }
          text(p + ".text", s.text, 60);
          if (s.art === "gehe" && bekannt.orte.indexOf(s.ort) < 0 && !(typeof s.x === "number" && typeof s.z === "number")) sag(p, "ort unbekannt, oder x und z angeben");
          if (s.art === "bringe" && bekannt.essen.indexOf(s.was) < 0) sag(p, "unbekanntes Essen " + s.was);
          if (s.art === "ereignis" && bekannt.ereignisse.indexOf(s.was) < 0) sag(p, "unbekanntes Ereignis " + s.was);
          if ((s.art === "bringe" || s.art === "ereignis") && !(s.anzahl >= 1 && s.anzahl <= 9 && s.anzahl === Math.floor(s.anzahl))) sag(p, "anzahl 1 bis 9");
          if (s.art === "rede") { if (!ids[s.mit]) sag(p, "unbekannter Bewohner " + s.mit); text(p + ".sagt", s.sagt, 180); }
        });
      });
    });
    return f;
  }
  // Ereignisse, die Schritte zählen können; weitere Module melden eigene über melde()
  var EREIGNISSE = ["schicht", "gekocht", "moebel"];
  window.SB_BEWOHNER_PRUEFE = pruefe;
  window.SB_BEWOHNER_EREIGNISSE = EREIGNISSE;

  // ====================================================================
  // Spielstand: je Bewohner Punkte, gehörte Gespräche, erledigte und laufende Aufgabe
  // ====================================================================
  var DATEN = window.SB_BEWOHNER_DATEN || [], B = {}, S = {}, M = null, G = null;
  DATEN.forEach(function (b) { B[b.id] = b; });

  function ganz(n, lo, hi) { return typeof n === "number" && isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : lo; }
  function pruefeStand(d) {
    var aus = {};
    DATEN.forEach(function (b) {
      var r = d && d[b.id] || {}, q = r.lauf && b.aufgaben.filter(function (a) { return a.id === r.lauf.id; })[0], n;
      n = aus[b.id] = { punkte: ganz(r.punkte, 0, 999), thema: ganz(r.thema, 0, 9999), tipp: ganz(r.tipp, 0, 9999),
        fertig: b.aufgaben.map(function (a) { return a.id; }).filter(function (id) { return Array.isArray(r.fertig) && r.fertig.indexOf(id) >= 0; }),
        lauf: q ? { id: q.id, schritt: ganz(r.lauf.schritt, 0, q.schritte.length - 1), n: ganz(r.lauf.n, 0, 9) } : null };
      if (n.lauf && n.fertig.indexOf(n.lauf.id) >= 0) n.lauf = null;
    });
    return aus;
  }
  function sichere() { M.sichern(); }

  function stufe(b) { var n = 0; STUFEN.forEach(function (s, i) { if (S[b.id].punkte >= s.ab) n = i; }); return n; }
  function herzen(b) { var n = stufe(b); return "♥".repeat(n) + "♡".repeat(STUFEN.length - 1 - n); }
  var zuletzt = {}, zeit = 0;
  function punkte(b, n, was) {
    if (was) { var k = b.id + was; if (zuletzt[k] !== undefined && zeit - zuletzt[k] < PAUSE) return; zuletzt[k] = zeit; }
    var vor = stufe(b); S[b.id].punkte += n; sichere();
    if (stufe(b) > vor) M.toast(b.name + ": " + STUFEN[stufe(b)].name + " " + herzen(b));
  }

  // ====================================================================
  // Aufgaben
  // ====================================================================
  function laufende() {
    return DATEN.filter(function (b) { return S[b.id].lauf; }).map(function (b) {
      var l = S[b.id].lauf, q = b.aufgaben.filter(function (a) { return a.id === l.id; })[0];
      return { b: b, l: l, q: q, s: q.schritte[l.schritt] };
    });
  }
  function naechste(b) {
    var s = S[b.id];
    return s.lauf ? null : b.aufgaben.filter(function (q) { return s.fertig.indexOf(q.id) < 0 && q.ab <= stufe(b); })[0] || null;
  }
  function wichtig(b) {
    return !!naechste(b) || laufende().some(function (a) {
      return a.s.art === "rede" ? a.s.mit === b.id : a.b === b && a.s.art === "bringe" && (M.st().vorrat[a.s.was] || 0) >= a.s.anzahl;
    });
  }
  // Wohin der gelbe Pfeil für einen Schritt zeigt
  function wohin(a) {
    var s = a.s, o = M.daten.ORTE;
    if (s.art === "gehe") return s.ort ? { id: "aufgabe", name: s.ziel || o[s.ort].name, x: o[s.ort].x, z: 219.3 } : { id: "aufgabe", name: s.ziel || "Ziel", x: s.x, z: s.z };
    if (s.art === "ereignis") return null;
    return zuBewohner(s.art === "rede" ? B[s.mit] : a.b);
  }
  function zuBewohner(b) { var p = PERSON[b.id]; return { id: "bewohner-" + b.id, name: b.name, icon: b.icon, x: p.x, z: p.z }; }
  // Liefert den Text für das Fenster, wenn damit die ganze Aufgabe fertig ist
  function weiter(a) {
    a.l.schritt++; a.l.n = 0;
    if (a.l.schritt < a.q.schritte.length) {
      sichere(); var s = a.q.schritte[a.l.schritt];
      M.fuehre(wohin({ b: a.b, l: a.l, q: a.q, s: s })); M.toast("Weiter: " + s.text);
      return null;
    }
    S[a.b.id].lauf = null; S[a.b.id].fertig.push(a.q.id); M.fuehre(null);
    if (a.q.lohn.geld) M.verdiene(a.q.lohn.geld);
    punkte(a.b, a.q.lohn.freundschaft); sichere();
    M.toast("Aufgabe geschafft: " + a.q.titel + (a.q.lohn.geld ? " · +" + a.q.lohn.geld + " €" : ""));
    return a.q.fertig;
  }
  function melde(was, n) {
    if (!B_API.aktiv) return;
    laufende().forEach(function (a) {
      if (a.s.art !== "ereignis" || a.s.was !== was) return;
      a.l.n += n || 1; sichere();
      if (a.l.n >= a.s.anzahl) weiter(a);
    });
  }

  // ====================================================================
  // Fenster
  // ====================================================================
  function knopf(text, fn, cls) { return M.h("button", { cls: "lf-btn " + (cls || "answer"), text: text, on: fn }); }
  function satz(t) { return M.h("p", { cls: "lf-q", text: t }); }
  function zeige(b, teile) {
    M.fenster(b.name, function (box) {
      box.append(M.h("p", { cls: "lf-note", text: b.rolle + " · " + STUFEN[stufe(b)].name + " " + herzen(b) }));
      teile.forEach(function (t) { box.append(t); });
    }, { fokus: ".lf-btn" });
  }
  function sagt(b, text) { zeige(b, [satz(text), knopf("Weiter", function () { oeffne(b, true); }, "wide"), knopf("Tschüss!", M.zu, "ghost wide")]); }

  function reden(b) {
    var l = b.gespraeche.filter(function (g) { return g.ab <= stufe(b); }), g = l[S[b.id].thema % l.length];
    S[b.id].thema++; punkte(b, 1, "reden"); sichere();
    zeige(b, [satz(g.sagt)].concat(g.antworten.map(function (a) { return knopf(a.text, function () { sagt(b, a.sagt); }); })));
  }
  function tipp(b) {
    var l = b.tipps.filter(function (t) { return t.ab <= stufe(b); }), t = l[S[b.id].tipp % l.length];
    S[b.id].tipp++; sichere(); sagt(b, t.text);
  }
  function schenken(b) {
    var v = M.st().vorrat, da = M.daten.ESSEN.filter(function (e) { return v[e.id]; });
    zeige(b, [satz(da.length ? "Oh, ein Geschenk für mich?" : "Du hast gerade nichts im Vorrat. Im Supermarkt gibt es leckere Sachen.")].concat(da.map(function (e) {
      return knopf(e.icon + " " + e.name + " (" + v[e.id] + ")", function () {
        if (!M.nimm(e.id, 1)) return;
        var lieb = b.mag.indexOf(e.id) >= 0;
        punkte(b, lieb ? 2 : 1, "schenken"); bewege(b, "winken");
        sagt(b, lieb ? e.name + "? Das mag ich am allerliebsten. Danke!" : "Wie nett von dir, vielen Dank!");
      });
    }), [knopf("Zurück", function () { oeffne(b, true); }, "ghost wide")]));
  }
  function aufgabe(b, q) {
    zeige(b, [satz(q.sagt), M.h("p", { cls: "lf-note lf-gold", text: "Belohnung: " + (q.lohn.geld ? q.lohn.geld + " € und " : "") + "Freundschaft" }),
      knopf("Ja, gern!", function () {
        S[b.id].lauf = { id: q.id, schritt: 0, n: 0 }; sichere(); M.zu();
        var s = q.schritte[0]; M.fuehre(s.art === "bringe" && (M.st().vorrat[s.was] || 0) < s.anzahl ? laden() : wohin({ b: b, s: s, q: q }));
        M.toast("Aufgabe: " + s.text);
      }), knopf("Vielleicht später", function () { oeffne(b, true); })]);
  }
  function laden() { return { id: "supermarkt", name: "Supermarkt", x: M.daten.ORTE.supermarkt.x, z: 219.3 }; }

  function oeffne(b, nochmal) {
    // Erst nachsehen, ob dieses Gespräch einen Schritt erledigt
    if (!nochmal) {
      var a = laufende().filter(function (a) { return a.s.art === "rede" && a.s.mit === b.id; })[0];
      if (a) { var antwort = a.s.sagt, ende = weiter(a); sagt(b, antwort + (ende && a.b === b ? " " + ende : "")); return; }
    }
    var s = S[b.id], neu = naechste(b), l = laufende().filter(function (a) { return a.b === b; })[0], v = M.st().vorrat, k = [];
    if (l && l.s.art === "bringe" && (v[l.s.was] || 0) >= l.s.anzahl) k.push(knopf("Hier, das habe ich dir mitgebracht!", function () { if (M.nimm(l.s.was, l.s.anzahl)) { bewege(b, "winken"); sagt(b, weiter(l) || "Danke dir!"); } }, "wide"));
    else if (l) k.push(M.h("p", { cls: "lf-note lf-gold", text: "Deine Aufgabe: " + l.s.text }));
    if (neu) k.push(knopf("Kann ich dir helfen?", function () { aufgabe(b, neu); }, "wide"));
    k.push(knopf("Reden", function () { reden(b); }), knopf("Hast du einen Tipp?", function () { tipp(b); }), knopf("Etwas schenken", function () { schenken(b); }),
      knopf("Winken", function () { M.zu(); bewege(b, "winken"); punkte(b, 1, "winken"); }));
    if (stufe(b) >= 2) k.push(knopf("Zusammen tanzen", function () { M.zu(); bewege(b, "tanzen"); punkte(b, 1, "tanzen"); M.toast(b.name + " tanzt mit dir!"); }));
    k.push(knopf("Tschüss!", M.zu, "ghost wide"));
    zeige(b, [satz(nochmal ? "Was möchtest du machen?" : b.gruss[stufe(b)])].concat(k));
  }
  function handy(box) {
    var l = laufende();
    if (l.length) box.append(M.h("h3", { text: "Deine Aufgaben" }));
    l.forEach(function (a) {
      var z = wohin(a), n = a.s.anzahl > 1 && a.s.art === "ereignis" ? " (" + a.l.n + " von " + a.s.anzahl + ")" : "";
      box.append(M.row("⭐", a.q.titel, a.s.text + n, z && M.h("button", { cls: "lf-btn", text: "Hinführen", on: function () { M.fuehre(z); M.zu(); } }), "hi"));
    });
    box.append(M.h("h3", { text: "Bewohner" }));
    DATEN.forEach(function (b) {
      box.append(M.row(b.icon, b.name + " " + herzen(b), "Gerade " + PERSON[b.id].platz.text + (naechste(b) ? " · hat eine Aufgabe für dich" : ""),
        M.h("button", { cls: "lf-btn", text: "Hinführen", on: function () { M.fuehre(zuBewohner(b)); M.zu(); M.toast("Folge dem gelben Pfeil: " + b.name); } })));
    });
  }

  // ====================================================================
  // Figuren in der Welt
  // ====================================================================
  var PERSON = {}, stil = "";
  function platz(b) {
    var std = window.__SB_DAYNIGHT ? window.__SB_DAYNIGHT.getHour() : 12, l = b.plaetze, p = l[l.length - 1];
    l.forEach(function (q) { if (std >= q.ab) p = q; });
    return p;
  }
  function bewege(b, was) { var p = PERSON[b.id]; p.tut = was; p.t = 0; }
  function stelleAuf() {
    var F = window.__SB_FIGUR;
    stil = F.stand().w.stil;
    DATEN.forEach(function (b, i) {
      var p = platz(b), v = F.neueFigur(b.aussehen);
      v.group.position.set(p.x, 0, p.z); G.world.scene.add(v.group);
      // Gelbes Ausrufezeichen, wenn hier eine Aufgabe wartet oder weitergeht
      var ruf = window.__SB_HOUSES.boxes([[0.13, 0.42, 0.13, 0, 2.42, 0, 0xffd23f], [0.13, 0.13, 0.13, 0, 2.2, 0, 0xffd23f]]);
      ruf.castShadow = false; G.world.scene.add(ruf);
      PERSON[b.id] = { v: v, ruf: ruf, x: p.x, z: p.z, dreh: Math.PI, platz: p, tut: "", t: 0, gang: i };
    });
  }
  function tick(dt) {
    var pl = G.player, w = window.__SB_FIGUR.stand().w.stil;
    zeit += dt;
    if (w !== stil) { stil = w; DATEN.forEach(function (b) { PERSON[b.id].v.kleide(b.aussehen); }); }
    DATEN.forEach(function (b) {
      var p = PERSON[b.id], ziel = platz(b), d = Math.hypot(pl.x - p.x, pl.z - p.z), v = p.v, soll = Math.PI, schritt = 0;
      p.platz = ziel; p.t += dt;
      var wx = ziel.x - p.x, wz = ziel.z - p.z, weg = Math.hypot(wx, wz);
      if (weg > 0.1 && d > 3.2) {
        // Unbeobachtet springen, sonst gemütlich zu Fuß
        if (d > 90 || weg > 160) { p.x = ziel.x; p.z = ziel.z; }
        else { var s = Math.min(weg, 1.5 * dt); p.x += wx / weg * s; p.z += wz / weg * s; soll = Math.atan2(wx, wz); p.gang += dt * 7; schritt = Math.sin(p.gang) * 0.45; }
      } else if (d < 9) soll = Math.atan2(pl.x - p.x, pl.z - p.z);
      v.group.visible = d < 60;
      p.ruf.visible = v.group.visible && wichtig(b);
      if (!v.group.visible) return;
      // Fest wie eine Person: Wer hineinläuft, gleitet außen vorbei (Wände bleiben Wände)
      if (d < ABSTAND && !pl.car && Math.abs(pl.y || 0) < 1.8) {
        var rx = d > 0.01 ? (pl.x - p.x) / d : 0, rz = d > 0.01 ? (pl.z - p.z) / d : -1;
        var n = G.moveCircle(pl.x, pl.z, rx * (ABSTAND - d), rz * (ABSTAND - d), 0.42);
        pl.x = n.x; pl.z = n.z;
      }
      p.ruf.position.set(p.x, Math.sin(zeit * 3) * 0.06, p.z); p.ruf.rotation.y = zeit * 1.5;
      p.dreh += Math.atan2(Math.sin(soll - p.dreh), Math.cos(soll - p.dreh)) * Math.min(1, dt * 6);
      var a = p.tut === "winken" && p.t < 2.4, t = p.tut === "tanzen" && p.t < 8, atem = Math.sin(zeit * 1.6 + p.gang) * 0.04;
      if (p.tut && !a && !t) p.tut = "";
      v.group.position.set(p.x, t ? Math.abs(Math.sin(p.t * 6)) * 0.12 : 0, p.z);
      v.group.rotation.y = p.dreh + (t ? Math.sin(p.t * 3) * 0.6 : 0);
      v.legL.rotation.x = t ? Math.sin(p.t * 6) * 0.4 : schritt; v.legR.rotation.x = -v.legL.rotation.x;
      v.armL.rotation.set(t ? -2.2 + Math.sin(p.t * 6) * 0.5 : -schritt * 0.8, 0, -0.08 - atem);
      v.armR.rotation.set(t ? -2.2 - Math.sin(p.t * 6) * 0.5 : schritt * 0.8, 0, a ? 2.5 + Math.sin(p.t * 10) * 0.35 : 0.08 + atem);
    });
    // Schritte „gehe“ und mitgezählte Schichten
    laufende().forEach(function (a) {
      if (a.s.art !== "gehe") return;
      var z = wohin(a); if (!pl.car && Math.hypot(pl.x - z.x, pl.z - z.z) < 5) weiter(a);
    });
    if ((mess += dt) > 1) { mess = 0; zaehle(); }
  }
  // Der Leben-Modus meldet nichts selbst; neue Schichten, Gerichte und Möbel erkennt man am Spielstand
  var mess = 0, alt = null;
  function zaehle() {
    var s = M.st(), sum = function (o) { return Object.keys(o).reduce(function (n, k) { return n + o[k]; }, 0); }, neu = { schicht: sum(s.schichten), gekocht: sum(s.gerichte), moebel: s.moebel.length };
    if (alt) Object.keys(neu).forEach(function (k) { if (neu[k] > alt[k]) melde(k, neu[k] - alt[k]); });
    alt = neu;
  }

  function start(api) {
    if (!window.__SB_FIGUR || !window.__SB_FIGUR.neueFigur) return;
    M = api; G = api.g; S = api.st().bewohner;
    try { stelleAuf(); zaehle(); B_API.aktiv = true; } catch (e) { console.warn("Sonnenbucht Bewohner", e); }
  }
  function nah() {
    if (!B_API.aktiv) return null;
    var best = null, bd = 2.6;
    DATEN.forEach(function (b) { var p = PERSON[b.id], d = Math.hypot(G.player.x - p.x, G.player.z - p.z); if (d < bd) { bd = d; best = b; } });
    return best && { label: "Reden · " + best.name, d: bd, fn: function () { oeffne(best); } };
  }
  var B_API = window.__SB_BEWOHNER = {
    version: 1, aktiv: false, melde: melde,
    stand: function () { return JSON.parse(JSON.stringify(S)); },
    wo: function (id) { var p = PERSON[id]; return p && { x: p.x, z: p.z, text: p.platz.text }; }
  };
  // Anmeldung beim Leben-Modus (life-mode.js wird danach geladen)
  if (DATEN.length) (window.__SB_LIFE_PLUS = window.__SB_LIFE_PLUS || []).push({
    id: "bewohner", stand: pruefeStand, start: start, aktion: nah,
    takt: function (g, dt) { if (B_API.aktiv) tick(dt); },
    handy: { id: "leute", name: "Leute", zeige: handy }
  });
})();
