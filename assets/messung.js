/*
 * Sonnenbucht – grobe Nutzungsmessung: welcher Modus gespielt wird und wie lange an welchem Ort im Spiel
 * Gesendet werden nur drei Ereignisse an PostHog (Server in der EU):
 *   "spielstart" { modus }                     einmal je Modus und Besuch
 *   "spielzeit"  { modus, ort, tun, sekunden } gebündelt alle fünf Minuten und beim Verlassen der Seite
 *   "abruf"      { art }                       Aufruf durch ein Programm: "erkannt" (Bot, Link-Vorschau) oder "ohne Eingabe" (Seite verlassen, ohne etwas zu berühren)
 * Abrufe zählen nie als Spieler: Sie bekommen eine Wegwerfnummer, und ein erkanntes Programm löst kein anderes Ereignis aus.
 * Verschiedene Spieler unterscheidet eine reine Zufallsnummer im Browser. Sie gilt zwölf Monate, Ausschalten löscht sie.
 * Hier keine Namen, Spielstände oder eingegebenen Texte ergänzen. Ohne Schlüssel, außerhalb von github.io und nach dem Ausschalten wird nichts gesendet.
 */
(function () {
  "use strict";

  var SCHLUESSEL = "phc_CKNStHQH6cucQwcg7NwFvWvPBBVwT6vKeDsYyHR9SfTR", ZIEL = "https://eu.i.posthog.com/batch/";
  var LS_AUS = "sb_messung_aus", LS_NR = "sb_messung_nr", JAHR = 365 * 864e5, SENDEN_ALLE = 300, PAUSE = 60; // Sekunden; nach PAUSE ohne Eingabe zählt die Zeit nicht mehr
  // "[^u]bot", weil es Handys der Marke Cubot gibt
  var PROGRAMM = navigator.webdriver || /(^|[^u])bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|^whatsapp/i.test(navigator.userAgent);
  var zeiten = {}, begonnen = {}, nr = "", eingabe = 0, uhr = 0, seit = 0, abgerufen = false;

  if (!SCHLUESSEL || !/\.github\.io$/.test(location.hostname)) return;
  if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl) return;

  function aus() { try { return localStorage.getItem(LS_AUS) === "1"; } catch (e) { return false; } }

  function zufall() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }

  // Zufallsnummer dieses Browsers; ist der Speicher gesperrt, gilt sie nur für diesen Besuch
  function nummer() {
    if (nr) return nr;
    try {
      var alt = (localStorage.getItem(LS_NR) || "").split("|");
      if (/^[0-9a-f]{32}$/.test(alt[0]) && Date.now() - alt[1] < JAHR) return (nr = alt[0]);
    } catch (e) { /* Speicher gesperrt */ }
    nr = zufall();
    try { localStorage.setItem(LS_NR, nr + "|" + Date.now()); } catch (e) { /* Speicher gesperrt */ }
    return nr;
  }

  function sende(liste, wer) {
    if (!liste.length || aus()) return;
    var jetzt = new Date().toISOString();
    var text = JSON.stringify({ api_key: SCHLUESSEL, batch: liste.map(function (e) {
      // Kein Personenprofil anlegen und keinen Standort aus der IP-Adresse ableiten
      var p = { $process_person_profile: false, $geoip_disable: true };
      Object.keys(e.daten).forEach(function (k) { p[k] = e.daten[k]; });
      return { event: e.name, distinct_id: wer || nummer(), timestamp: jetzt, properties: p };
    }) });
    // Als einfacher Text, damit der Browser vorher keine Zusatzanfrage stellt; beim Verlassen der Seite geht nur sendBeacon
    try { navigator.sendBeacon(ZIEL, text); } catch (e) { /* ohne Messung weiterspielen */ }
  }

  function sendeZeiten() {
    var liste = Object.keys(zeiten).map(function (k) {
      var t = k.split("|");
      return { name: "spielzeit", daten: { modus: t[0], ort: t[1], tun: t[2], sekunden: Math.round(zeiten[k]) } };
    }).filter(function (e) { return e.daten.sekunden > 0; });
    zeiten = {}; seit = 0;
    sende(liste);
  }

  // Höchstens einmal je Besuch, mit Wegwerfnummer
  function abruf(art) {
    if (abgerufen) return;
    abgerufen = true;
    sende([{ name: "abruf", daten: { art: art } }], zufall());
  }

  // ---------- Was passiert gerade? ----------
  function modus() {
    var L = window.__SB_LIFE, G = window.__SB_GP2;
    return L && L.aktiv() ? "Leben" : G && G.alignment === "boese" ? "Böse" : "Gut";
  }
  var ORTE = { airport: "Flughafen", mainland: "Stadt", beach: "Strand", "pier-beach": "Strand", "pier-main": "Stadt", port: "Hafen" };
  function ort(g, leben) {
    if (leben && window.__SB_LIFE.ort().drinnen) return "Zuhause";
    var p = g.player.car || g.player, x = p.x, z = p.z, name = "Wasser";
    if (z > 262 && x > -250 && x < -50) return "Wald";
    if (leben && z > 205 && z < 262 && x > -220 && x < 90) return "Läden und Jobs";
    g.world.city.zones.forEach(function (o) {
      o.rects.forEach(function (r) {
        if (o.id === "sea" || x < r.minX || x > r.maxX || z < r.minZ || z > r.maxZ) return;
        if (name === "Wasser" || o.bridge) name = o.bridge ? "Brücken" : ORTE[o.id] || "Stadt";
      });
    });
    return name;
  }
  function tun(g, leben) {
    if (leben && window.__SB_LIFE.schicht()) return "Arbeiten";
    if (g.mode !== "play") return "Menü oder Laden";
    return g.player.car ? "Fahren" : "Zu Fuß";
  }

  function takt() {
    var g = window.__SB_GAME, jetzt = performance.now() / 1000, dt = Math.min(2, jetzt - uhr);
    uhr = jetzt;
    if (!g || !g.started || !g.world || document.hidden || jetzt - eingabe > PAUSE) return;
    var m = modus(), k = [m, ort(g, m === "Leben"), tun(g, m === "Leben")].join("|");
    if (!begonnen[m]) { begonnen[m] = true; sende([{ name: "spielstart", daten: { modus: m } }]); }
    zeiten[k] = (zeiten[k] || 0) + dt;
    seit += dt;
    if (seit >= SENDEN_ALLE) sendeZeiten();
  }

  // ---------- Hinweis im Startmenü ----------
  function hinweis() {
    var karte = document.querySelector("#start .card");
    if (!karte) return;
    var d = document.createElement("details"), s = document.createElement("summary"), p = document.createElement("p"), b = document.createElement("button");
    d.id = "sb-messung"; d.style.cssText = "margin-top:14px;padding:4px 12px 10px;border-radius:12px;background:rgba(20,24,38,.72);font-size:13px;line-height:1.45";
    s.textContent = "Für Eltern: Was das Spiel zählt"; s.style.cssText = "cursor:pointer;padding:6px 0";
    p.style.margin = "4px 0 10px";
    p.textContent = "Das Spiel zählt grob mit, welcher Modus gespielt wird und wie lange an welchem Ort im Spiel. So sehen wir, was Spaß macht. " +
      "Namen, Spielstände und der Standort werden nicht gesendet, und es gibt keine Werbung. Gezählt wird mit dem Dienst PostHog auf Servern in der EU. " +
      "Damit wir verschiedene Spieler zählen können, merkt sich der Browser eine Zufallsnummer. Sie sagt nichts über dich aus und gilt höchstens zwölf Monate. " +
      "Seitenaufrufe, bei denen niemand etwas berührt, zählen wir getrennt und ohne diese Nummer. " +
      "Die IP-Adresse wird nicht gespeichert. Beim Ausschalten wird die Zufallsnummer gelöscht.";
    b.type = "button"; b.className = "ghost";
    function zeige() { b.textContent = aus() ? "Zählen wieder einschalten" : "Zählen ausschalten"; }
    b.addEventListener("click", function () {
      try { if (aus()) localStorage.removeItem(LS_AUS); else { localStorage.setItem(LS_AUS, "1"); localStorage.removeItem(LS_NR); } } catch (e) { /* Speicher gesperrt */ }
      zeiten = {}; nr = ""; zeige();
    });
    zeige(); d.append(s, p, b); karte.appendChild(d);
  }

  ["pointerdown", "pointermove", "keydown"].forEach(function (n) { window.addEventListener(n, function () { eingabe = performance.now() / 1000; }, { passive: true, capture: true }); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) sendeZeiten(); });
  window.addEventListener("pagehide", function () { if (!eingabe) abruf("ohne Eingabe"); sendeZeiten(); });
  hinweis();
  if (PROGRAMM) { abruf("erkannt"); return; }
  setInterval(function () { try { takt(); } catch (e) { console.warn("Sonnenbucht Messung", e); } }, 1000);
})();
