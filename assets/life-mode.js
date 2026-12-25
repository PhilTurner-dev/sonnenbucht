/*
 * Sonnenbucht – Leben-Modus, Stufe 1 (Jobs, Schule, Haus, Möbel, Einkaufen, Kochen, Restaurant, Hotel)
 * Eigenständiges Modul. Ändert keine anderen Dateien.
 *
 * Grundsätze:
 *  - Bis zum Start im Leben-Modus fügt das Modul nur die Auswahlkarte im Startmenü hinzu. Alle Eingriffe in die
 *    Spielinstanz (window.__SB_GAME) und alle 3D-Objekte entstehen erst in activate(). In Gut/Böse läuft nur der Wald mit (gastStart).
 *  - Eigener Spielstand unter "sb_life_v1". Der Spielstand von Gut/Böse wird im Leben-Modus nie geschrieben.
 *  - Neue Meshes tragen userData.sbPerfSkip, damit perf.js sie nicht in statische Batches einfriert.
 *    Gleichartige Quader liegen selbst in wenigen InstancedMeshes (wenig Draw-Calls auf dem iPhone).
 *  - Alle Lebensmittel sind pflanzlich, es gibt keine Waffen und keinen Schaden. Das wird im Spiel nicht kommentiert.
 *
 * Schnittstelle für weitere Module: window.__SB_LIFE und das Ereignis "sb-life-start" auf window.
 * Erweiterungen (z. B. tierhandlung.js) tragen sich vorher in window.__SB_LIFE_PLUS ein, alle Felder sind freiwillig:
 *   { id, orte, laeden, moebel, stand(roh), start(api), takt(g, dt), aktion(g), aktionZuletzt(g), handy: { id, name, zeige(b) } }
 *   ueberall: true startet die Erweiterung auch in Gut und Böse. Dann ist api.gast gesetzt: ohne Geld, Energie und Handy.
 *   Wechselt man danach in den Leben-Modus, wird start(api) ein zweites Mal mit der neuen api aufgerufen.
 */
(function () {
  "use strict";

  // ====================================================================
  // Daten
  // ====================================================================
  var LS_SAVE = "sb_life_v1", LS_MENU = "sb_life_menu", LS_GAST = "sb_wald_v1", GAST = false;
  var START_GELD = 150;
  var RAEUBER_GRENZE = 100;      // Nebenjob Räuber nur unter diesem Kontostand
  var MOEBEL_MAX = 10;           // kein Möbelstück kostet mehr
  var SCHICHT_ENERGIE = 15;
  var GROUND = 0.225, FLOOR = 0.27;

  // Das Viertel liegt südlich der Straße z = 210; die Fronten zeigen nach Norden (−z).
  var FRONT = 221, DOOR_Z = 219.3;
  var ORTE = {
    schule:     { name: "Schule",         x: -200, w: 26, d: 11, h: 9,    farbe: 0xf3d9a4, akzent: 0x2a8c86, icon: "🎓" },
    jobs:       { name: "Jobzentrum",     x: -172, w: 14, d: 10, h: 7,    farbe: 0xd9e6f2, akzent: 0x3a6ea5, icon: "💼" },
    buero:      { name: "Büro",           x: -148, w: 14, d: 11, h: 17,   farbe: 0xc9d3dc, akzent: 0x4a5a6a, icon: "🏢" },
    feuerwache: { name: "Feuerwache",     x: -122, w: 18, d: 11, h: 7.5,  farbe: 0xf0e4d8, akzent: 0xd5402b, icon: "🚒" },
    polizei:    { name: "Polizeiwache",   x: -96,  w: 16, d: 10, h: 8,    farbe: 0xe6ecf5, akzent: 0x1f4fd8, icon: "🚓" },
    supermarkt: { name: "Supermarkt",     x: -68,  w: 22, d: 11, h: 6,    farbe: 0xe8f3dc, akzent: 0x3c9a4a, icon: "🛒" },
    moebel:     { name: "Möbelladen",     x: -42,  w: 14, d: 10, h: 6.5,  farbe: 0xf6e3c6, akzent: 0xb5784a, icon: "🛋️" },
    immobilien: { name: "Haus-Shop",      x: -20,  w: 12, d: 10, h: 6.5,  farbe: 0xf7d6cc, akzent: 0xe0654a, icon: "🏠" },
    restaurant: { name: "Restaurant",     x: 0,    w: 14, d: 10, h: 6,    farbe: 0xfbe8d2, akzent: 0xc23b5a, icon: "🍽️" },
    hotel:      { name: "Hotel",          x: 20,   w: 14, d: 11, h: 19,   farbe: 0xf4dfe8, akzent: 0x8a4fa8, icon: "🛏️" },
    stadion:    { name: "Fußballplatz",   x: 52,   w: 40, d: 26, h: 0,    farbe: 0x4f9a45, akzent: 0xffffff, icon: "⚽" }
  };

  var PLUS = window.__SB_LIFE_PLUS || [];
  PLUS.forEach(function (e) { Object.keys(e.orte || {}).forEach(function (k) { ORTE[k] = e.orte[k]; }); });

  // Freie Grundstücke; f = Richtung der Haustür (−1 = Norden, +1 = Süden)
  var PLOTS = [
    { id: 1, name: "Südwiese",      x: -160, z: 246,  f: -1 },
    { id: 2, name: "Sonnengarten",  x: -31,  z: 246,  f: -1 },
    { id: 3, name: "Nordufer West", x: -130, z: -234, f: 1 },
    { id: 4, name: "Nordufer Ost",  x: 20,   z: -234, f: 1 },
    { id: 5, name: "Strandallee",   x: 318,  z: -176, f: 1 },
    { id: 6, name: "Strandpark",    x: 318,  z: 172,  f: -1 }
  ];

  var JOBS = {
    putz:      { name: "Putzkraft",         lohn: 18, ort: "hotel",      kurs: null,        icon: "🧽", info: "Flecken im Viertel wegwischen" },
    buero:     { name: "Büroarbeit",        lohn: 32, ort: "buero",      kurs: "buero",     icon: "🗂️", info: "Akten schnell und richtig sortieren" },
    polizei:   { name: "Polizei",           lohn: 42, ort: "polizei",    kurs: "polizei",   icon: "👮", info: "Auf Streife gehen und Leuten helfen" },
    feuerwehr: { name: "Feuerwehr",         lohn: 45, ort: "feuerwache", kurs: "feuerwehr", icon: "🧯", info: "Kleine Brände löschen, bevor die Zeit um ist" },
    fussball:  { name: "Fußballprofi",      lohn: 50, ort: "stadion",    kurs: "fussball",  icon: "⚽", info: "Beim Elfmeterschießen genau treffen" }
  };

  // Je Frage steht die richtige Antwort an erster Stelle; angezeigt wird gemischt.
  var KURSE = {
    buero: { name: "Büro-Kurs", icon: "🗂️", fuer: "Büroarbeit", fragen: [
      ["Was ist 7 × 8?", "56", "54", "63"],
      ["Ein Ordner kostet 3 €. Was kosten 6 Ordner?", "18 €", "9 €", "36 €"],
      ["Welches Wort steht im Alphabet zuerst?", "Akte", "Brief", "Computer"],
      ["Wie viele Minuten sind eineinhalb Stunden?", "90", "60", "150"],
      ["Was gehört an den Anfang eines Briefs?", "Die Anrede", "Die Unterschrift", "Der Gruß am Ende"],
      ["Was ist die Hälfte von 250?", "125", "120", "150"]
    ] },
    polizei: { name: "Polizei-Kurs", icon: "👮", fuer: "Polizei", fragen: [
      ["Welche Notrufnummer hat die Polizei in Deutschland?", "110", "115", "111"],
      ["Die Fußgängerampel ist rot. Was machst du?", "Stehen bleiben", "Schnell rennen", "Langsam gehen"],
      ["Jemand findet einen Geldbeutel. Wohin damit?", "Ins Fundbüro oder zur Polizei", "In den Müll", "Selbst behalten"],
      ["Was schützt beim Radfahren den Kopf?", "Ein Helm", "Eine Mütze", "Eine Sonnenbrille"],
      ["Zwei Leute streiten sich. Was hilft zuerst?", "Ruhig bleiben und zuhören", "Mitstreiten", "Laut schreien"],
      ["Welche Farbe hat ein Stoppschild?", "Rot", "Blau", "Grün"]
    ] },
    feuerwehr: { name: "Feuerwehr-Kurs", icon: "🧯", fuer: "Feuerwehr", fragen: [
      ["Welche Notrufnummer hat die Feuerwehr?", "112", "110", "101"],
      ["Es brennt in einem Haus. Was benutzt du nicht?", "Den Aufzug", "Die Treppe", "Den Notausgang"],
      ["Was braucht ein Feuer zum Brennen?", "Sauerstoff", "Wasser", "Sand"],
      ["Fett in der Pfanne brennt. Was darf nicht hinein?", "Wasser", "Ein Deckel darauf", "Eine Löschdecke darauf"],
      ["Was macht ein Rauchmelder?", "Er piept bei Rauch", "Er löscht das Feuer", "Er macht das Licht an"],
      ["Was sagst du beim Notruf zuerst?", "Wo es passiert ist", "Was du gegessen hast", "Wie das Wetter ist"]
    ] },
    fussball: { name: "Sport-Kurs", icon: "⚽", fuer: "Fußballprofi", fragen: [
      ["Wie viele Spieler hat eine Fußballmannschaft auf dem Feld?", "11", "9", "13"],
      ["Wie lange dauert ein Fußballspiel ohne Nachspielzeit?", "90 Minuten", "60 Minuten", "120 Minuten"],
      ["Wer darf den Ball im Strafraum in die Hand nehmen?", "Der Torwart", "Der Stürmer", "Der Trainer"],
      ["Was machst du vor dem Training?", "Aufwärmen", "Schlafen", "Viel essen"],
      ["Was bedeutet eine rote Karte?", "Platzverweis", "Einwurf", "Tor"],
      ["Was ist beim Mannschaftssport am wichtigsten?", "Zusammenspielen", "Nur selbst schießen", "Den anderen ärgern"]
    ] },
    aufbau: { name: "Weiterbildung", icon: "⭐", fuer: "20 % mehr Lohn in jedem Job", fragen: [
      ["Du verdienst 40 € und gibst 25 € aus. Was bleibt?", "15 €", "25 €", "65 €"],
      ["Was ist 20 % von 50?", "10", "20", "25"],
      ["Du sparst jede Woche 5 €. Wie viel hast du nach 8 Wochen?", "40 €", "13 €", "85 €"],
      ["Was hilft bei einer großen Aufgabe?", "In kleine Schritte teilen", "Alles auf einmal", "Gar nicht anfangen"],
      ["Welche Zahl fehlt: 3, 6, 12, 24, …?", "48", "36", "30"],
      ["Was ist ein Budget?", "Ein Plan für dein Geld", "Ein Vogel", "Ein Werkzeug"]
    ] }
  };

  var STREIFE = [
    ["Ein Kind hat seinen Roller verloren. Was tust du?", "Beim Suchen helfen", "Weitergehen", "Laut lachen"],
    ["Ein Fahrrad blockiert den Gehweg.", "Zur Seite stellen", "Mitten auf die Straße legen", "Ignorieren"],
    ["Eine Frau findet den Weg zum Hotel nicht.", "Den Weg freundlich zeigen", "In die falsche Richtung schicken", "Nicht antworten"],
    ["Jemand möchte bei Rot über die Straße.", "Bitten, auf Grün zu warten", "Mitlaufen", "Wegschauen"],
    ["Ein Mann hat einen Schlüssel gefunden.", "Ins Fundbüro bringen", "Wegwerfen", "Verstecken"],
    ["Zwei Nachbarn streiten über laute Musik.", "Zusammen eine Lösung suchen", "Die Musik lauter machen", "Beide anschreien"],
    ["Ein Radfahrer fährt im Dunkeln ohne Licht.", "Auf das Licht hinweisen", "Nichts sagen", "Hinterherrennen"]
  ];

  // w/d = Breite und Tiefe, innen/boden = Farben je Etage, stil = Fassade (siehe houses.js). Ab 2 Etagen gibt es eine Dachterrasse.
  var HAEUSER = [
    { id: "studio", name: "Studio", klasse: "Klein", preis: 90, w: 7, d: 6.5, etagen: 1, wand: 0xf6d9c0, dach: 0xb5583f, form: "sattel", info: "1 Zimmer, gemütlich",
      innen: [0xfbeedd], boden: [0xc99a68], stil: { rahmen: 0xffffff, laden: 0x3f8f86, tuer: 0x3f8f86, vorhang: 0xf2b8a0, kasten: true, fw: 1, fh: 1.3 } },
    { id: "wohnung", name: "Kleine Wohnung", klasse: "Klein", preis: 160, w: 9, d: 8, etagen: 2, wand: 0xcfe3ee, dach: 0x44698a, form: "flach", info: "2 Etagen und Dachterrasse",
      innen: [0xeaf4f8, 0xfde8d4], boden: [0xc99a68, 0xb58a63], stil: { rahmen: 0xffffff, tuer: 0xf2a33a, vorhang: 0xf5c878, gelaender: 0x44698a, markise: 0xf2a33a, modern: true, fw: 1.4, fh: 1.4 } },
    { id: "stadthaus", name: "Stadthaus", klasse: "Mittel", preis: 380, w: 9.5, d: 9, etagen: 3, wand: 0xc97a5a, dach: 0x55403a, form: "sattel", info: "3 Etagen und Dachterrasse",
      innen: [0xf6ead8, 0xdcead8, 0xe2e4f4], boden: [0xa9744a, 0xc99a68, 0xc99a68], stil: { rahmen: 0xfff4e2, band: 0xfff4e2, sockelfarbe: 0xe9d3b8, tuer: 0x2f5d50, vorhang: 0x8fb8a4, gelaender: 0x2f3a40, quader: true, kasten: true, fw: 1.1, fh: 1.7, sill: 0.65 } },
    { id: "familie", name: "Einfamilienhaus", klasse: "Mittel", preis: 520, w: 11.5, d: 9, etagen: 2, wand: 0xfaf0dc, dach: 0xc04a35, form: "sattel", info: "2 große Etagen, Dachterrasse",
      innen: [0xfff6e0, 0xdfeef6], boden: [0xb9814f, 0xd0a878], stil: { rahmen: 0xffffff, laden: 0x4a78a8, tuer: 0xc04a35, vorhang: 0x9cc0de, gelaender: 0xa9744a, kasten: true, saeulen: true, sockel: 0xa79a8a, fw: 1.2, fh: 1.4 } },
    { id: "villa-palme", name: "Villa Palmengarten", klasse: "Villa", preis: 1200, w: 13.5, d: 9.5, etagen: 2, wand: 0xffffff, dach: 0x2a8c86, form: "flach", pool: true, info: "Glasfronten, Dachterrasse, Pool",
      innen: [0xf4f8f6, 0xe4f1ec], boden: [0xd8c3a5, 0xc99a68], stil: { rahmen: 0x33424a, band: 0xe8efee, tuer: 0x2a8c86, vorhang: 0x9ad4cc, gelaender: 0x2a8c86, gross: true, modern: true, saeulen: true, sockel: 0xb9c4cc, fw: 1.5, fh: 1.6, sill: 0.7 } },
    { id: "villa-gold", name: "Villa Abendsonne", klasse: "Villa", preis: 1600, w: 14.5, d: 9.5, etagen: 3, wand: 0xffe2b8, dach: 0xd98a2b, form: "sattel", pool: true, info: "3 Etagen, Dachterrasse, Pool",
      innen: [0xfff1d6, 0xf7e0dc, 0xe0ecf4], boden: [0xe6d6bd, 0xa9744a, 0xc99a68], stil: { rahmen: 0xffffff, band: 0xffffff, tuer: 0x8a3f2a, vorhang: 0xe8b0a0, gelaender: 0xb5822c, gross: true, saeulen: true, quader: true, sockel: 0xcbb592, fw: 1.3, fh: 1.7, sill: 0.65 } }
  ];

  // Teile: [Breite, Höhe, Tiefe, x, y unten, z, Farbe]; Vorderseite zeigt nach −z. r = Platzbedarf (halbe Kante)
  var MOEBEL = [
    { id: "bett", name: "Bett", preis: 10, icon: "🛏️", r: [0.75, 1.1], teile: [[1.5, 0.35, 2.2, 0, 0, 0, 0x9a6a42], [1.4, 0.2, 2.0, 0, 0.35, 0, 0xffffff], [1.42, 0.1, 1.3, 0, 0.5, -0.33, 0x4f8fd0], [1.1, 0.14, 0.4, 0, 0.55, 0.75, 0xf6f1ea], [1.5, 0.9, 0.12, 0, 0, 1.08, 0x7d5330]] },
    { id: "herd", name: "Küche mit Herd", preis: 10, icon: "🍳", r: [1.1, 0.35], teile: [[2.2, 0.9, 0.7, 0, 0, 0, 0xf4efe6], [2.24, 0.06, 0.74, 0, 0.9, 0, 0x4b5563], [0.6, 0.5, 0.03, -0.6, 0.2, -0.36, 0x26303a], [0.24, 0.03, 0.24, -0.75, 0.96, -0.12, 0xe8344a], [0.24, 0.03, 0.24, -0.42, 0.96, 0.12, 0x15181d], [0.34, 0.24, 0.34, -0.42, 0.98, 0.12, 0xb8c0c8], [0.5, 0.03, 0.36, 0.6, 0.95, 0, 0xb8c0c8]] },
    { id: "sofa", name: "Sofa", preis: 9, icon: "🛋️", r: [1.05, 0.45], teile: [[2.1, 0.42, 0.9, 0, 0.05, 0, 0xe0654a], [2.1, 0.5, 0.24, 0, 0.45, 0.33, 0xc9543b], [0.22, 0.65, 0.9, -0.94, 0.05, 0, 0xc9543b], [0.22, 0.65, 0.9, 0.94, 0.05, 0, 0xc9543b], [0.4, 0.3, 0.14, -0.5, 0.48, 0.16, 0xffd35a]] },
    { id: "kuehlschrank", name: "Kühlschrank", preis: 8, icon: "🧊", r: [0.4, 0.38], teile: [[0.8, 1.85, 0.75, 0, 0, 0, 0xdfe7ee], [0.76, 0.03, 0.02, 0, 1.15, -0.38, 0x8b96a6], [0.05, 0.4, 0.05, 0.28, 1.25, -0.4, 0x6d747d], [0.05, 0.5, 0.05, 0.28, 0.55, -0.4, 0x6d747d]] },
    { id: "fernseher", name: "Fernseher", preis: 8, icon: "📺", r: [0.8, 0.25], teile: [[1.6, 0.4, 0.45, 0, 0, 0, 0x7d5330], [1.4, 0.8, 0.08, 0, 0.5, 0, 0x15181d], [1.3, 0.7, 0.02, 0, 0.55, -0.05, 0x39a7c9], [0.3, 0.12, 0.2, 0, 0.4, 0, 0x15181d]] },
    { id: "schreibtisch", name: "Schreibtisch", preis: 7, icon: "💻", r: [0.75, 0.38], teile: [[1.5, 0.06, 0.75, 0, 0.72, 0, 0xd9b27c], [0.08, 0.72, 0.7, -0.68, 0, 0, 0x8a5a34], [0.08, 0.72, 0.7, 0.68, 0, 0, 0x8a5a34], [0.5, 0.34, 0.04, 0, 0.82, 0.15, 0x26303a], [0.5, 0.03, 0.2, 0, 0.78, -0.12, 0xb8c0c8]] },
    { id: "tisch", name: "Tisch", preis: 6, icon: "🪵", r: [0.8, 0.5], teile: [[1.6, 0.08, 1, 0, 0.7, 0, 0xc98f55], [0.1, 0.7, 0.1, -0.7, 0, -0.4, 0x8a5a34], [0.1, 0.7, 0.1, 0.7, 0, -0.4, 0x8a5a34], [0.1, 0.7, 0.1, -0.7, 0, 0.4, 0x8a5a34], [0.1, 0.7, 0.1, 0.7, 0, 0.4, 0x8a5a34], [0.3, 0.12, 0.3, 0, 0.78, 0, 0xffd35a]] },
    { id: "regal", name: "Bücherregal", preis: 5, icon: "📚", r: [0.6, 0.2], teile: [[1.2, 1.7, 0.06, 0, 0, 0.17, 0x7d5330], [0.06, 1.7, 0.4, -0.57, 0, 0, 0x9a6a42], [0.06, 1.7, 0.4, 0.57, 0, 0, 0x9a6a42], [1.1, 0.05, 0.38, 0, 0.1, 0, 0x9a6a42], [1.1, 0.05, 0.38, 0, 0.65, 0, 0x9a6a42], [1.1, 0.05, 0.38, 0, 1.2, 0, 0x9a6a42], [0.5, 0.36, 0.24, -0.22, 0.15, 0, 0xd5402b], [0.4, 0.32, 0.24, 0.25, 0.7, 0, 0x2f7dff], [0.6, 0.34, 0.24, -0.1, 1.25, 0, 0x3c9a4a]] },
    { id: "teppich", name: "Teppich", preis: 4, icon: "🟥", flach: true, r: [1.2, 0.8], teile: [[2.4, 0.02, 1.6, 0, 0, 0, 0xb23a5a], [2.0, 0.025, 1.2, 0, 0, 0, 0xffd9a0], [1.6, 0.03, 0.8, 0, 0, 0, 0x2a8c86]] },
    { id: "stuhl", name: "Stuhl", preis: 3, icon: "🪑", r: [0.28, 0.28], teile: [[0.5, 0.06, 0.5, 0, 0.42, 0, 0xc98f55], [0.5, 0.5, 0.06, 0, 0.48, 0.22, 0xc98f55], [0.06, 0.42, 0.06, -0.2, 0, -0.2, 0x8a5a34], [0.06, 0.42, 0.06, 0.2, 0, -0.2, 0x8a5a34], [0.06, 0.42, 0.06, -0.2, 0, 0.2, 0x8a5a34], [0.06, 0.42, 0.06, 0.2, 0, 0.2, 0x8a5a34]] },
    { id: "lampe", name: "Stehlampe", preis: 3, icon: "💡", r: [0.22, 0.22], teile: [[0.36, 0.05, 0.36, 0, 0, 0, 0x4b5563], [0.06, 1.35, 0.06, 0, 0.05, 0, 0x4b5563], [0.42, 0.36, 0.42, 0, 1.38, 0, 0xffe9a8]] },
    { id: "pflanze", name: "Zimmerpflanze", preis: 2, icon: "🪴", r: [0.25, 0.25], teile: [[0.36, 0.34, 0.36, 0, 0, 0, 0xc9683f], [0.08, 0.4, 0.08, 0, 0.34, 0, 0x5c7a3a], [0.55, 0.3, 0.55, 0, 0.6, 0, 0x3c9a4a], [0.36, 0.26, 0.36, 0.05, 0.86, 0, 0x57b864]] }
  ].filter(function (m) { return m.preis <= MOEBEL_MAX; });
  // Möbel mit "extra" gibt es nicht im Möbelladen, sie lassen sich aber genauso aufstellen
  PLUS.forEach(function (e) { (e.moebel || []).forEach(function (m) { m.extra = true; MOEBEL.push(m); }); });

  // e = Energie beim Essen; ohne e nur zum Kochen
  var ESSEN = [
    { id: "tomaten", name: "Tomaten", art: "Gemüse", preis: 2, icon: "🍅", e: 6 },
    { id: "paprika", name: "Paprika", art: "Gemüse", preis: 2, icon: "🫑", e: 6 },
    { id: "zucchini", name: "Zucchini", art: "Gemüse", preis: 2, icon: "🥒" },
    { id: "karotten", name: "Karotten", art: "Gemüse", preis: 1, icon: "🥕", e: 6 },
    { id: "kartoffeln", name: "Kartoffeln", art: "Gemüse", preis: 2, icon: "🥔" },
    { id: "salat", name: "Salat", art: "Gemüse", preis: 1, icon: "🥬", e: 4 },
    { id: "aepfel", name: "Äpfel", art: "Obst", preis: 2, icon: "🍎", e: 8 },
    { id: "bananen", name: "Bananen", art: "Obst", preis: 2, icon: "🍌", e: 9 },
    { id: "erdbeeren", name: "Erdbeeren", art: "Obst", preis: 3, icon: "🍓", e: 8 },
    { id: "orangen", name: "Orangen", art: "Obst", preis: 2, icon: "🍊", e: 8 },
    { id: "nudeln", name: "Nudeln (Packung)", art: "Nudeln & Backen", preis: 2, icon: "🍝" },
    { id: "reis", name: "Reis", art: "Nudeln & Backen", preis: 2, icon: "🍚" },
    { id: "broetchen", name: "Brötchen", art: "Nudeln & Backen", preis: 1, icon: "🥯", e: 7 },
    { id: "mehl", name: "Mehl", art: "Nudeln & Backen", preis: 1, icon: "🌾" },
    { id: "kaese", name: "Cashew-Käse", art: "Kühlregal", preis: 3, icon: "🧀", e: 6 },
    { id: "bratling", name: "Erbsen-Bratlinge", art: "Kühlregal", preis: 4, icon: "🟤" },
    { id: "tofu", name: "Räuchertofu", art: "Kühlregal", preis: 3, icon: "🧊", e: 6 },
    { id: "hack", name: "Soja-Hack", art: "Kühlregal", preis: 4, icon: "🫘" },
    { id: "haferdrink", name: "Haferdrink", art: "Kühlregal", preis: 2, icon: "🥛", e: 5 },
    { id: "kraeuter", name: "Kräuter", art: "Gewürze & Saucen", preis: 1, icon: "🌿" },
    { id: "gewuerze", name: "Gewürzmischung", art: "Gewürze & Saucen", preis: 1, icon: "🧂" },
    { id: "sojasauce", name: "Sojasauce", art: "Gewürze & Saucen", preis: 2, icon: "🍶" },
    { id: "oel", name: "Olivenöl", art: "Gewürze & Saucen", preis: 3, icon: "🫒" },
    { id: "fruchtgummi", name: "Fruchtgummis", art: "Süßes & Knabbern", preis: 2, icon: "🍬", e: 5 },
    { id: "schokolade", name: "Dunkle Schokolade", art: "Süßes & Knabbern", preis: 2, icon: "🍫", e: 6 },
    { id: "chips", name: "Paprika-Chips", art: "Süßes & Knabbern", preis: 2, icon: "🥔", e: 5 },
    { id: "popcorn", name: "Popcorn", art: "Süßes & Knabbern", preis: 2, icon: "🍿", e: 5 },
    { id: "wasser", name: "Wasser", art: "Getränke", preis: 1, icon: "💧", e: 3 },
    { id: "saft", name: "Orangensaft", art: "Getränke", preis: 2, icon: "🧃", e: 6 },
    { id: "limo", name: "Zitronenlimo", art: "Getränke", preis: 2, icon: "🍋", e: 5 }
  ];

  var REZEPTE = [
    { id: "pasta", name: "Pasta mit Tomatensauce", icon: "🍝", e: 40, aus: ["nudeln", "tomaten", "kraeuter"] },
    { id: "pfanne", name: "Bunte Gemüsepfanne", icon: "🥘", e: 40, aus: ["paprika", "zucchini", "karotten", "oel"] },
    { id: "burger", name: "Veggie-Burger", icon: "🍔", e: 45, aus: ["broetchen", "bratling", "salat", "tomaten"] },
    { id: "obstsalat", name: "Obstsalat", icon: "🍓", e: 30, aus: ["aepfel", "bananen", "erdbeeren", "orangen"] },
    { id: "kaesenudeln", name: "Käse-Nudeln", icon: "🧀", e: 42, aus: ["nudeln", "kaese", "haferdrink"] },
    { id: "ofenkartoffeln", name: "Ofenkartoffeln", icon: "🥔", e: 35, aus: ["kartoffeln", "oel", "gewuerze"] },
    { id: "reistofu", name: "Gebratener Reis mit Tofu", icon: "🍚", e: 45, aus: ["reis", "tofu", "karotten", "sojasauce"] },
    { id: "chili", name: "Chili mit Soja-Hack", icon: "🌶️", e: 50, aus: ["hack", "tomaten", "paprika", "gewuerze"] },
    { id: "pfannkuchen", name: "Bananen-Pfannkuchen", icon: "🥞", e: 38, aus: ["mehl", "haferdrink", "bananen"] }
  ];

  var SPEISEKARTE = [
    { name: "Tomatensuppe mit Brot", preis: 6, e: 35, icon: "🍅" },
    { name: "Gemüse-Curry mit Reis", preis: 9, e: 55, icon: "🍛" },
    { name: "Pizza mit Cashew-Käse", preis: 10, e: 60, icon: "🍕" },
    { name: "Großer Veggie-Burger mit Pommes", preis: 12, e: 70, icon: "🍔" },
    { name: "Schokokuchen mit Beeren", preis: 5, e: 25, icon: "🍰" },
    { name: "Frische Limonade", preis: 3, e: 12, icon: "🍋" }
  ];
  var ZIMMER = [
    { name: "Einzelzimmer", preis: 12, icon: "🛏️", info: "Ruhig und sauber" },
    { name: "Doppelzimmer mit Meerblick", preis: 25, icon: "🌅", info: "Balkon und Frühstück" },
    { name: "Suite", preis: 60, icon: "✨", info: "Ganz oben, mit Whirlpool" }
  ];

  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function euro(n) { return n.toLocaleString("de-DE") + " €"; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ====================================================================
  // Spielstand
  // ====================================================================
  function readLS(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function writeLS(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }

  function freshState() {
    var s = { v: 1, geld: START_GELD, energie: 100, job: null, quali: [], schichten: {}, raeuber: false,
      vorrat: {}, gerichte: {}, haus: null, moebel: [] };
    PLUS.forEach(function (e) { if (e.stand) s[e.id] = e.stand(null); });
    return s;
  }
  function int(v, def, lo, hi) { return typeof v === "number" && isFinite(v) ? clamp(Math.floor(v), lo, hi) : def; }
  function counts(src, list) {
    var out = {};
    if (src && typeof src === "object") list.forEach(function (it) { var n = int(src[it.id], 0, 0, 99); if (n) out[it.id] = n; });
    return out;
  }
  // Jeder geladene Stand wird Feld für Feld geprüft; Unbekanntes fällt weg.
  function loadState() {
    var s = freshState(), raw;
    try { raw = JSON.parse(readLS(LS_SAVE)); } catch (e) { raw = null; }
    if (!raw || raw.v !== 1) return s;
    s.geld = int(raw.geld, s.geld, 0, 999999);
    s.energie = int(raw.energie, s.energie, 0, 100);
    if (Array.isArray(raw.quali)) s.quali = Object.keys(KURSE).filter(function (k) { return raw.quali.indexOf(k) >= 0; });
    if (JOBS.hasOwnProperty(raw.job) && (!JOBS[raw.job].kurs || s.quali.indexOf(JOBS[raw.job].kurs) >= 0)) s.job = raw.job;
    Object.keys(JOBS).forEach(function (j) { s.schichten[j] = int(raw.schichten && raw.schichten[j], 0, 0, 9999); });
    s.raeuber = raw.raeuber === true;
    s.vorrat = counts(raw.vorrat, ESSEN);
    s.gerichte = counts(raw.gerichte, REZEPTE);
    if (raw.haus && byId(HAEUSER, raw.haus.typ)) s.haus = { typ: raw.haus.typ, platz: byId(PLOTS, raw.haus.platz) ? raw.haus.platz : null };
    var typ = s.haus && byId(HAEUSER, s.haus.typ), hoch = typ && typ.etagen > 1 ? typ.etagen : 0;
    if (Array.isArray(raw.moebel)) raw.moebel.slice(0, 80).forEach(function (m) {
      if (!m || !byId(MOEBEL, m.id)) return;
      var steht = s.haus && s.haus.platz && isFinite(m.x) && isFinite(m.z) && typeof m.x === "number" && typeof m.z === "number";
      s.moebel.push(steht ? { id: m.id, x: clamp(m.x, -8, 8), z: clamp(m.z, -8, 8), r: int(m.r, 0, 0, 3), e: int(m.e, 0, 0, hoch) } : { id: m.id });
    });
    PLUS.forEach(function (e) { if (e.stand) s[e.id] = e.stand(raw[e.id] || null); });
    enforceRobberRule(s);
    return s;
  }

  // Räuber-Regel an einer einzigen Stelle: nur unter 100 € und niemals zusammen mit dem Polizeijob.
  function robberBlock(s) {
    if (s.job === "polizei") return "Du arbeitest bei der Polizei. Wechsle zuerst deinen Polizeijob.";
    if (s.geld >= RAEUBER_GRENZE) return "Nur mit weniger als " + euro(RAEUBER_GRENZE) + " auf dem Konto.";
    return "";
  }
  function enforceRobberRule(s) { if (s.raeuber && robberBlock(s)) { s.raeuber = false; return true; } return false; }

  function jobBlock(s, id) {
    var j = JOBS[id];
    if (id === "polizei" && s.raeuber) return "Beende zuerst den Nebenjob Räuber.";
    if (j.kurs && s.quali.indexOf(j.kurs) < 0) return "Dafür brauchst du den " + KURSE[j.kurs].name + " in der Schule.";
    return "";
  }
  function stufe(s, id) { return Math.min(4, Math.floor((s.schichten[id] || 0) / 3)); }
  function lohn(s, id) { return Math.round(JOBS[id].lohn * (1 + 0.1 * stufe(s, id) + (s.quali.indexOf("aufbau") >= 0 ? 0.2 : 0))); }

  var L = { gewaehlt: readLS(LS_MENU) === "1", aktiv: false, game: null, st: loadState(), nav: null, shift: null, bau: null, drinnen: false, etage: 0, lauf: null, y: 0, kamY: 0, sicht: null, tick: 0 };
  function save() { writeLS(LS_SAVE, JSON.stringify(L.st)); }
  function setMoney(n) {
    L.st.geld = clamp(Math.round(n), 0, 999999);
    if (enforceRobberRule(L.st)) toast("Ab " + euro(RAEUBER_GRENZE) + " ist Schluss mit dem Nebenjob Räuber.");
  }
  function pay(n) {
    if (L.st.geld < n) { toast("Dafür reicht dein Geld nicht."); return false; }
    setMoney(L.st.geld - n); sound("cash");
    return true;
  }
  function addEnergy(n) { L.st.energie = clamp(Math.round(L.st.energie + n), 0, 100); }
  function toast(t) { if (L.game) L.game.hud.toast(t); }
  function sound(name) { try { L.game.audio[name](); } catch (e) {} }

  // ====================================================================
  // 3D-Bausteine (Konstruktoren stammen aus der Szene, kein eigener three.js-Import)
  // ====================================================================
  var H = window.__SB_HOUSES, K = null;
  function findProtos(scene) {
    K = H.init(scene);
    scene.traverse(function (o) {
      if (!K.plane && !o.isInstancedMesh && o.geometry && o.geometry.type === "PlaneGeometry" && o.material && o.material.map && o.material.map.isCanvasTexture) K.plane = o;
    });
    if (!K.plane) throw new Error("Vorlagen in der Szene fehlen");
  }
  function boxes(list, mat) { return H.boxes(list, mat); }
  function drop(o) { H.drop(o); }

  var FONT = "'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
  function sign(text, w, h, x, y, z, ry, bg) {
    var c = document.createElement("canvas"); c.width = 768; c.height = Math.round(768 * h / w);
    var g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#ffffffcc"; g.lineWidth = 8; g.strokeRect(10, 10, c.width - 20, c.height - 20);
    g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
    var px = Math.round(c.height * 0.62);
    do { g.font = "900 " + px + "px " + FONT; px -= 2; } while (g.measureText(text).width > c.width - 70 && px > 12);
    g.fillText(text, c.width / 2, c.height / 2 + 4);
    var src = K.plane.material.map, t = new src.constructor(c);
    t.colorSpace = src.colorSpace; t.anisotropy = 4; t.needsUpdate = true;
    var o = K.plane.clone(false), m = K.plane.material.clone(), pp = K.plane.geometry.parameters || {};
    m.map = t; m.color.setHex(0xffffff); m.transparent = false; m.opacity = 1; m.toneMapped = false; m.fog = false;
    o.material = m; o.visible = true; o.userData = { sbPerfSkip: true };
    o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(w / (pp.width || 1), h / (pp.height || 1), 1);
    o.castShadow = o.receiveShadow = false;
    return o;
  }

  function rebuildGrid(g) { g.grid = new g.grid.constructor(g.world.city.boxes); }
  function setSolids(g, old, list) {
    var b = g.world.city.boxes;
    old.forEach(function (s) { var i = b.indexOf(s); if (i >= 0) b.splice(i, 1); });
    list.forEach(function (s) { b.push(s); });
    rebuildGrid(g);
    return list;
  }

  // ---------- Viertel ----------
  function person(x, z, hemd, hose, haar) {
    return [[0.16, 0.8, 0.18, x - 0.11, GROUND, z, hose], [0.16, 0.8, 0.18, x + 0.11, GROUND, z, hose],
      [0.5, 0.6, 0.28, x, GROUND + 0.8, z, hemd], [0.13, 0.55, 0.16, x - 0.33, GROUND + 0.82, z, hemd], [0.13, 0.55, 0.16, x + 0.33, GROUND + 0.82, z, hemd],
      [0.3, 0.3, 0.3, x, GROUND + 1.44, z, 0xe0a983], [0.33, 0.12, 0.33, x, GROUND + 1.72, z, haar]];
  }
  function buildQuarter(g, scene) {
    var p = [], solids = [], glas = 0x2f5f7c, hell = 0xfff8ec, dunkel = 0x26303a;
    // Gehweg vor den Läden
    p.push([288, 0.05, 5, -70, GROUND, 218.4, 0xd8cdb8]);
    Object.keys(ORTE).forEach(function (id) {
      var o = ORTE[id];
      o.id = id; o.tz = o.z || DOOR_Z;
      if (id === "stadion" || o.frei) return; // o.frei: Ort ohne Gebäude (Erweiterungen), eigene Lage in o.z
      var cz = FRONT + o.d / 2, x0 = o.x - o.w / 2;
      p.push([o.w, o.h, o.d, o.x, GROUND, cz, o.farbe], [o.w + 0.3, 0.45, o.d + 0.3, o.x, GROUND, cz, dunkel],
        [o.w + 0.5, 0.4, o.d + 0.5, o.x, GROUND + o.h, cz, o.akzent], [o.w * 0.6, 0.5, o.d * 0.6, o.x, GROUND + o.h + 0.4, cz, hell]);
      // Tür mit Rahmen und Matte
      p.push([2.3, 2.75, 0.14, o.x, GROUND, FRONT - 0.05, o.akzent], [1.8, 2.45, 0.1, o.x, GROUND + 0.05, FRONT - 0.14, glas],
        [0.06, 2.45, 0.12, o.x, GROUND + 0.05, FRONT - 0.16, hell], [2.4, 0.04, 1.2, o.x, GROUND + 0.05, FRONT - 0.95, o.akzent]);
      // Fenster: Erdgeschoss links/rechts der Tür, darüber je Etage eine Reihe
      var seite = (o.w - 3.4) / 2;
      if (id !== "feuerwache") [-1, 1].forEach(function (s) {
        var fx = o.x + s * (1.7 + seite / 2);
        p.push([seite - 0.7, 1.9, 0.1, fx, GROUND + 0.75, FRONT - 0.04, hell], [seite - 0.95, 1.65, 0.1, fx, GROUND + 0.87, FRONT - 0.09, glas]);
      });
      // Obergeschosse rundum mit gerahmten Fenstern; vorne bleibt Platz für das Namensschild
      var stock = Math.floor((o.h - 0.4) / H.LH), schild = Math.min(o.w - 1.2, 9) / 2 + 0.7;
      H.fassade(p, o.x, GROUND + 0.1, cz, o.w, o.d, stock, -1, { rahmen: hell, band: o.akzent, fw: 1.4, fh: 1.5, modern: true, ohneBand: true }, function (s, e, u) {
        return s === 0 && (e === 0 || (e === 1 && (id === "feuerwache" || Math.abs(u) < schild)));
      });
      // Vordach
      p.push([Math.min(o.w - 1, 9), 0.16, 1.5, o.x, GROUND + 3.0, FRONT - 0.7, o.akzent]);
      solids.push({ minX: x0, maxX: x0 + o.w, minZ: FRONT, maxZ: FRONT + o.d, h: o.h });
      var sw = Math.min(o.w - 1.2, 9);
      scene.add(sign(o.name.toUpperCase(), sw, sw * 0.17, o.x, GROUND + 4.1, FRONT - 0.12, Math.PI, "#" + ("00000" + o.akzent.toString(16)).slice(-6)));
    });
    // Schule: Turm mit Uhr, Fahnen
    var s = ORTE.schule;
    p.push([4, 4, 4, s.x, GROUND + s.h, FRONT + 3, s.farbe], [4.4, 0.4, 4.4, s.x, GROUND + s.h + 4, FRONT + 3, s.akzent], [1.8, 1.8, 0.1, s.x, GROUND + s.h + 1.3, FRONT + 0.95, 0xffffff],
      [0.1, 0.75, 0.06, s.x, GROUND + s.h + 2.15, FRONT + 0.88, dunkel], [0.6, 0.1, 0.06, s.x - 0.28, GROUND + s.h + 2.1, FRONT + 0.88, dunkel]);
    [-10, 10].forEach(function (dx, i) { p.push([0.1, 6, 0.1, s.x + dx, GROUND, FRONT - 1.6, 0xd8dde3], [1.4, 0.8, 0.05, s.x + dx + 0.75, GROUND + 5.1, FRONT - 1.6, i ? 0xffb02e : 0x39a7c9]); });
    // Feuerwache: Tore, Schlauchturm, Löschfahrzeug
    var f = ORTE.feuerwache;
    [-5.4, 5.4].forEach(function (dx) {
      p.push([4.6, 3.6, 0.1, f.x + dx, GROUND, FRONT - 0.05, 0xffffff]);
      for (var k = 0; k < 4; k++) p.push([4.2, 0.7, 0.1, f.x + dx, GROUND + 0.15 + k * 0.84, FRONT - 0.1, 0xd5402b]);
    });
    p.push([3, 5, 3, f.x + 7, GROUND + f.h, FRONT + 6, f.farbe], [3.4, 0.4, 3.4, f.x + 7, GROUND + f.h + 5, FRONT + 6, f.akzent]);
    var tx = f.x + 12.2, tz = 225;
    p.push([2.2, 1.7, 6, tx, GROUND + 0.5, tz, 0xd5402b], [2.1, 0.9, 1.6, tx, GROUND + 1.9, tz - 2.1, glas], [2.25, 0.2, 6.05, tx, GROUND + 1.1, tz, 0xffffff],
      [0.5, 0.15, 4.6, tx, GROUND + 2.35, tz + 0.7, 0xd8dde3], [1.6, 0.22, 0.4, tx, GROUND + 2.8, tz - 2.1, 0x2a6bff]);
    [-1.9, 1.9].forEach(function (dz) { p.push([2.35, 0.9, 0.9, tx, GROUND, tz + dz, 0x15181d]); });
    solids.push({ minX: tx - 1.2, maxX: tx + 1.2, minZ: tz - 3, maxZ: tz + 3, h: 2.6 });
    // Supermarkt: Obstkisten
    var m = ORTE.supermarkt;
    [[-8.6, 0xe23b2e], [-7.2, 0xffa41f], [-5.8, 0xffdf3f], [5.8, 0x57b864], [7.2, 0x8a4fa8], [8.6, 0xff7f50]].forEach(function (k) {
      p.push([1.2, 0.6, 0.9, m.x + k[0], GROUND, FRONT - 0.7, 0xb07a45], [1.05, 0.18, 0.75, m.x + k[0], GROUND + 0.56, FRONT - 0.7, k[1]]);
    });
    // Restaurant: Tische mit Schirmen
    var r = ORTE.restaurant;
    [-5, 5].forEach(function (dx) {
      p.push([1.1, 0.08, 1.1, r.x + dx, GROUND + 0.74, FRONT - 2.2, 0xffffff], [0.1, 2.3, 0.1, r.x + dx, GROUND, FRONT - 2.2, 0x8b96a6], [2.4, 0.12, 2.4, r.x + dx, GROUND + 2.3, FRONT - 2.2, r.akzent],
        [0.45, 0.45, 0.45, r.x + dx - 0.95, GROUND, FRONT - 2.2, 0xb5784a], [0.45, 0.45, 0.45, r.x + dx + 0.95, GROUND, FRONT - 2.2, 0xb5784a]);
      solids.push({ minX: r.x + dx - 0.5, maxX: r.x + dx + 0.5, minZ: FRONT - 2.7, maxZ: FRONT - 1.7, h: 0.9 });
    });
    // Fußballplatz
    var a = ORTE.stadion, ax = a.x, az = FRONT + 1 + a.d / 2, hw = a.w / 2, hd = a.d / 2;
    for (var st = 0; st < 8; st++) p.push([a.w / 8, 0.05, a.d, ax - hw + (st + 0.5) * a.w / 8, GROUND, az, st % 2 ? 0x4f9a45 : 0x5cab50]);
    [[a.w - 1, 0.12, 0, -hd + 0.5], [a.w - 1, 0.12, 0, hd - 0.5], [0.12, a.d - 1, -hw + 0.5, 0], [0.12, a.d - 1, hw - 0.5, 0], [0.12, a.d - 1, 0, 0],
      [5, 0.12, -hw + 3, -5], [5, 0.12, -hw + 3, 5], [0.12, 10, -hw + 5.5, 0], [5, 0.12, hw - 3, -5], [5, 0.12, hw - 3, 5], [0.12, 10, hw - 5.5, 0]
    ].forEach(function (l) { p.push([l[0], 0.02, l[1], ax + l[2], GROUND + 0.05, az + l[3], 0xffffff]); });
    [-1, 1].forEach(function (sd) {
      var gx = ax + sd * (hw - 0.5);
      p.push([0.14, 2.3, 0.14, gx, GROUND, az - 3, 0xffffff], [0.14, 2.3, 0.14, gx, GROUND, az + 3, 0xffffff], [0.14, 0.14, 6.1, gx, GROUND + 2.3, az, 0xffffff], [0.05, 2.2, 6, gx + sd * 0.45, GROUND, az, 0xc9d3dc]);
    });
    p.push([0.34, 0.34, 0.34, ax + hw - 6, GROUND + 0.06, az, 0xffffff], [0.16, 3.6, 0.16, ax - 4, GROUND, FRONT - 0.6, 0x6d747d], [0.16, 3.6, 0.16, ax + 4, GROUND, FRONT - 0.6, 0x6d747d]);
    scene.add(sign("FUSSBALLPLATZ", 9, 1.5, ax, GROUND + 3.4, FRONT - 0.7, Math.PI, "#3c7a35"));
    // Leute im Viertel
    [[-193, 217.6, 0xffb02e, 0x2b3a5a, 0x3a2418], [-163, 218, 0x3c9a4a, 0x4b5563, 0x15181d], [-77, 217.8, 0xe0654a, 0x26303a, 0x8a5a34], [-49, 218, 0x39a7c9, 0x5a4634, 0xd9a520], [9, 218, 0x8a4fa8, 0x26303a, 0x3a2418]]
      .forEach(function (q) { p.push.apply(p, person(q[0], q[1], q[2], q[3], q[4])); });
    scene.add(boxes(p));

    // Grundstücke: Rasen, Eckpfosten, Schild
    var gp = [];
    L.plotSigns = {};
    PLOTS.forEach(function (q) {
      gp.push([18, 0.05, 18, q.x, GROUND, q.z, 0x7cb35f], [1.8, 0.03, 9, q.x, GROUND + 0.05, q.z + q.f * 4.5, 0xe2d6c2]);
      [[-8.8, -8.8], [8.8, -8.8], [-8.8, 8.8], [8.8, 8.8]].forEach(function (e) { gp.push([0.25, 0.9, 0.25, q.x + e[0], GROUND, q.z + e[1], 0xffffff]); });
      var grp = new K.Group(), sx = q.x + 5.6, sz = q.z + q.f * 8.2;
      grp.add(boxes([[0.12, 1.2, 0.12, sx - 1.2, GROUND, sz, 0x7d5330], [0.12, 1.2, 0.12, sx + 1.2, GROUND, sz, 0x7d5330], [3, 1.1, 0.1, sx, GROUND + 1.1, sz, 0x7d5330]]));
      grp.add(sign("BAUPLATZ " + q.id, 2.9, 1, sx, GROUND + 1.65, sz + q.f * 0.07, q.f > 0 ? 0 : Math.PI, "#3c7a35"));
      scene.add(grp); L.plotSigns[q.id] = grp;
    });
    scene.add(boxes(gp));
    setSolids(g, [], solids);
  }

  // ---------- Eigenes Haus ----------
  // Die Teile kommen aus houses.js. Drinnen sieht man alles bis zur eigenen Etage; Wände, vor denen die Kamera
  // steht, werden niedrig. Kollision gibt es immer nur für die aktuelle Etage (oder den Treppenlauf).
  // L.etage = Etage (0 = Erdgeschoss, letzte = Dachterrasse), L.lauf = Treppenlauf oder null, L.y = Höhe der Figur.
  var HOME = { group: null, teile: null, out: null, fl: null, glas: null, furn: null, base: null, seiten: [], solids: [] };
  function homeInfo() {
    var h = L.st.haus;
    if (!h || !h.platz) return null;
    return { typ: byId(HAEUSER, h.typ), plot: byId(PLOTS, h.platz) };
  }
  function etagenName(t, e) { return e === 0 ? "Erdgeschoss" : e >= t.etagen ? "Dachterrasse" : e + ". Stock"; }
  function buildHome(g) {
    var scene = g.world.scene, i = homeInfo();
    [HOME.out, HOME.fl, HOME.glas, HOME.furn, HOME.base].concat(HOME.seiten).forEach(drop); drop(HOME.group);
    HOME.group = HOME.out = HOME.fl = HOME.glas = HOME.furn = HOME.base = null; HOME.seiten = [];
    PLOTS.forEach(function (q) { L.plotSigns[q.id].visible = !(i && i.plot === q); });
    L.drinnen = false; L.etage = 0; L.lauf = null; L.y = 0; L.sicht = null;
    if (!i) { HOME.solids = setSolids(g, HOME.solids, []); return; }
    var t = i.typ, q = i.plot, f = q.f, hw = t.w / 2, hd = t.d / 2, T = HOME.teile = H.wohnhaus(t, f);
    var grp = HOME.group = new K.Group(); grp.position.set(q.x, FLOOR, q.z); scene.add(grp);
    // Vorgarten: Plattenweg, Blumenkübel, Briefkasten, Zaun, Pool
    var base = [], zaun = t.stil.laden || t.stil.gelaender || 0xffffff;
    for (var k = 0; k < 4; k++) base.push([1.5, 0.05, 0.8, k % 2 ? 0.08 : -0.08, 0, f * (hd + 1.7 + k * 1.02), 0xd8cdb8]);
    [-1, 1].forEach(function (s) { base.push([0.8, 0.6, 0.8, s * 2.1, 0, f * (hd + 0.7), 0xc9683f], [0.7, 0.35, 0.7, s * 2.1, 0.55, f * (hd + 0.7), 0x3c8a3a], [0.4, 0.22, 0.4, s * 2.1, 0.86, f * (hd + 0.7), 0xff7fb0]); });
    base.push([0.1, 1, 0.1, 1.5, 0, f * 8.4, 0x7d5330], [0.34, 0.32, 0.5, 1.5, 1, f * 8.4, t.dach]);
    [-1, 1].forEach(function (s) {
      for (var z = 0; z < 12; z++) base.push([0.08, 0.8, 0.14, s * 8.6, 0, -8.2 + z * 1.49, 0xffffff]);
      [0.3, 0.6].forEach(function (y) { base.push([0.05, 0.1, 16.6, s * 8.6, y, 0, 0xffffff]); });
      for (var x = 0; x < 5; x++) base.push([0.14, 0.8, 0.08, s * (2.4 + x * 1.5), 0, f * 8.6, 0xffffff]);
      [0.3, 0.6].forEach(function (y) { base.push([6.2, 0.1, 0.05, s * 5.5, y, f * 8.6, 0xffffff]); });
      base.push([0.24, 1.05, 0.24, s * 2.3, 0, f * 8.6, zaun]);
    });
    if (t.pool) {
      base.push([5.4, 0.12, 2.9, -5.2, 0, f * (hd + 2.4), 0xffffff], [4.9, 0.14, 2.4, -5.2, 0, f * (hd + 2.4), 0x2fb6c9]);
      [[4.4, 0], [6.2, 1]].forEach(function (b) { base.push([0.75, 0.16, 1.9, b[0], 0.2, f * (hd + 2.2), 0xffffff], [0.75, 0.12, 0.7, b[0], 0.42, f * (hd + 1.5), t.dach, -f * 0.7], [0.65, 0.2, 1.7, b[0], 0, f * (hd + 2.2), 0x9a6a42]); });
    }
    HOME.base = boxes(base);
    HOME.out = boxes(T.out); HOME.fl = boxes(T.fl);
    if (!HOME.glasMat) { HOME.glasMat = H.material(0.38); HOME.glasMat.depthWrite = false; }
    HOME.glas = boxes(T.glas, HOME.glasMat); HOME.glas.castShadow = false;
    [HOME.base, HOME.out, HOME.fl, HOME.glas].forEach(function (o) { grp.add(o); });
    raeumeTreppe(t);
    buildFurniture(g);
    zeigeEtage(null);
  }
  // Ältere Spielstände kennen keine Treppe: Was jetzt im Weg stünde, wandert ins Lager.
  function raeumeTreppe(t) {
    var n = 0;
    L.st.moebel.forEach(function (m) {
      if (m.x === undefined) return;
      var fp = footprint(byId(MOEBEL, m.id), m.r);
      if (!imWeg(t, m.e || 0, m.x, m.z, fp[0], fp[1], byId(MOEBEL, m.id).flach)) return;
      delete m.x; delete m.z; delete m.r; delete m.e; n++;
    });
    if (n) { save(); setTimeout(function () { toast(n === 1 ? "Ein Möbelstück stand der Treppe im Weg und ist jetzt im Lager." : n + " Möbel standen der Treppe im Weg und sind jetzt im Lager."); }, 3500); }
  }
  // Treppe mit Zugängen, Haustür und eingebaute Dinge bleiben frei
  function imWeg(t, e, x, z, a, c, flach) {
    var m = H.masse(t), f = homeInfo().plot.f;
    var hits = function (hx, hz, ha, hc) { return Math.abs(x - hx) < a + ha - 0.02 && Math.abs(z - f * hz) < c + hc - 0.02; };
    if (m.treppe && hits((m.xa + m.xi) / 2, 0, (m.xi - m.xa) / 2 + 0.06, m.zu + (flach ? 0 : 1))) return true;
    if (flach) return false;
    if (e === 0 && hits(0, m.hd - 0.7, 0.9, 0.7)) return true;
    return H.fest(t).some(function (q) { return q.e === e && hits(q.x, q.z, q.a, q.c); });
  }
  function footprint(def, r) { return r % 2 ? [def.r[1], def.r[0]] : def.r; }
  function buildFurniture(g) {
    drop(HOME.furn); HOME.furn = null;
    var i = homeInfo(), parts = [], bis = L.sicht === null ? 99 : L.sicht;
    if (i) L.st.moebel.forEach(function (m) {
      if (m.x === undefined || (m.e || 0) > bis) return;
      byId(MOEBEL, m.id).teile.forEach(function (b) { parts.push(turned(b, m)); });
    });
    if (parts.length) { HOME.furn = boxes(parts); HOME.group.add(HOME.furn); }
    homeSolids(g);
  }
  // Kollision der aktuellen Etage: Wände, Tür nur unten, Treppengeländer, Möbel
  function homeSolids(g) {
    var i = homeInfo(), out = [];
    if (i) {
      var t = i.typ, f = i.plot.f, m = H.masse(t), e = L.etage, lauf = L.lauf, hoch = L.drinnen ? 0.95 : m.n * H.LH;
      var add = function (x1, x2, z1, z2) {
        var za = f > 0 ? z1 : -z2, zb = f > 0 ? z2 : -z1;
        out.push({ minX: i.plot.x + x1, maxX: i.plot.x + x2, minZ: i.plot.z + za, maxZ: i.plot.z + zb, h: hoch });
      };
      add(-m.hw, m.hw, -m.hd, -m.hd + 0.25); add(-m.hw, -m.hw + 0.25, -m.hd, m.hd); add(m.hw - 0.25, m.hw, -m.hd, m.hd);
      if (e === 0 && !lauf) { add(-m.hw, -0.9, m.hd - 0.25, m.hd); add(0.9, m.hw, m.hd - 0.25, m.hd); } else add(-m.hw, m.hw, m.hd - 0.25, m.hd);
      if (m.treppe) {
        add(m.xi - 0.05, m.xi + 0.05, -m.zu, m.zu);
        if (lauf === null && e === 0) add(-m.hw, m.xi, -m.zu, -m.zu + 0.1);
        if (lauf === null && e === m.n) add(-m.hw, m.xi, m.zu - 0.1, m.zu);
      }
      // Gartenzaun, vorne mit Tor
      [[-8.65, -8.55, -8.2, 8.65], [8.55, 8.65, -8.2, 8.65], [-8.6, -2.3, 8.55, 8.65], [2.3, 8.6, 8.55, 8.65]].forEach(function (b) { add(b[0], b[1], b[2], b[3]); out[out.length - 1].h = 0.8; });
      if (lauf === null) {
        H.fest(t).forEach(function (q) { if (q.e === e) add(q.x - q.a, q.x + q.a, q.z - q.c, q.z + q.c); });
        L.st.moebel.forEach(function (q) {
          var def = byId(MOEBEL, q.id);
          if (q.x === undefined || def.flach || (q.e || 0) !== e) return;
          var fp = footprint(def, q.r);
          out.push({ minX: i.plot.x + q.x - fp[0], maxX: i.plot.x + q.x + fp[0], minZ: i.plot.z + q.z - fp[1], maxZ: i.plot.z + q.z + fp[1], h: 1 });
        });
      }
    }
    HOME.solids = setSolids(g, HOME.solids, out);
  }
  // Sichtbare Etage umschalten; null = Ansicht von außen
  function zeigeEtage(e) {
    var T = HOME.teile, i = homeInfo(), innen = e !== null;
    HOME.seiten.forEach(drop); HOME.seiten = [];
    HOME.out.count = innen ? T.outBis[Math.min(e, T.m.n)] : T.out.length;
    HOME.fl.count = innen ? T.flBis[e] : T.fl.length;
    HOME.glas.count = innen ? T.glasBis[Math.min(e, T.m.n)] : T.glas.length;
    [HOME.out, HOME.fl, HOME.glas].forEach(function (o) { o.visible = o.count > 0; });
    if (innen && e < T.m.n) for (var s = 0; s < 4; s++) {
      var voll = [], tief = [];
      H.wandseite(i.typ, i.plot.f, s, e, voll, null); H.wandNiedrig(i.typ, i.plot.f, s, e, tief);
      voll = boxes(voll); tief = boxes(tief); tief.visible = false;
      HOME.seiten.push(voll, tief); HOME.group.add(voll); HOME.group.add(tief);
    }
    L.sicht = e;
    buildFurniture(L.game);
  }
  // Jede Kamerabewegung: Wände zwischen Kamera und Raum absenken
  function cutaway(g) {
    if (!HOME.seiten.length) return;
    var i = homeInfo(), m = HOME.teile.m, c = g.camera.position, x = c.x - i.plot.x, z = (c.z - i.plot.z) * i.plot.f;
    [z > m.hd - 0.6, z < -m.hd + 0.6, x < -m.hw + 0.6, x > m.hw - 0.6].forEach(function (weg, s) { HOME.seiten[s * 2].visible = !weg; HOME.seiten[s * 2 + 1].visible = weg; });
  }
  // Vierteldrehungen: Grundfläche tauschen und Position mitdrehen
  function turned(b, m) {
    var r = m.r || 0, x = b[3], z = b[5];
    for (var k = 0; k < r; k++) { var t = x; x = z; z = -t; }
    return [r % 2 ? b[2] : b[0], b[1], r % 2 ? b[0] : b[2], m.x + x, b[4] + 0.05 + (m.e || 0) * H.LH, m.z + z, b[6]];
  }
  function updateInside(g) {
    var i = homeInfo(), p = g.player;
    if (!i) return;
    var m = HOME.teile.m, x = p.x - i.plot.x, z = (p.z - i.plot.z) * i.plot.f, inside = !p.car && Math.abs(x) < m.hw && Math.abs(z) < m.hd;
    var alt = L.etage + "|" + L.lauf + "|" + L.drinnen;
    if (!inside) { L.etage = 0; L.lauf = null; L.y = 0; }
    else {
      var auf = m.treppe && x < m.xi && Math.abs(z) < m.zu, k = clamp((m.zu - z) / H.LAUF, 0, 1);
      if (L.lauf === null && auf) L.lauf = clamp(z > 0 ? L.etage : L.etage - 1, 0, m.n - 1);
      else if (L.lauf !== null && !auf) { L.etage = L.lauf + (k > 0.5 ? 1 : 0); L.lauf = null; }
      L.y = H.FB + H.LH * (L.lauf === null ? L.etage : L.lauf + k);
    }
    L.drinnen = inside;
    if (!inside && L.bau) stopBau();
    var sicht = !inside ? null : L.lauf === null ? L.etage : L.lauf + (k > 0.6 ? 1 : 0);
    if (sicht !== L.sicht) zeigeEtage(sicht);
    else if (alt !== L.etage + "|" + L.lauf + "|" + inside) homeSolids(g);
  }
  function nearFurniture(g, ids, rad) {
    var i = homeInfo(), best = null, bd = rad;
    if (!i || !L.drinnen) return null;
    L.st.moebel.forEach(function (m) {
      if (m.x === undefined || L.lauf !== null || (m.e || 0) !== L.etage || ids.indexOf(m.id) < 0) return;
      var fp = footprint(byId(MOEBEL, m.id), m.r);
      var d = Math.hypot(Math.max(0, Math.abs(g.player.x - i.plot.x - m.x) - fp[0]), Math.max(0, Math.abs(g.player.z - i.plot.z - m.z) - fp[1]));
      if (d < bd) { bd = d; best = m; }
    });
    return best;
  }

  // ---------- Einrichten ----------
  function startBau(entry) {
    var g = L.game;
    closePanel();
    if (!L.drinnen) { toast("Geh dafür in dein Haus."); return; }
    stopBau();
    L.bau = { m: entry, r: entry.r || 0, ok: false, x: 0, z: 0 };
    if (entry.x !== undefined) { delete entry.x; delete entry.z; delete entry.r; delete entry.e; buildFurniture(g); save(); }
    L.bau.mat = H.material(0.7);
    updateBau(g);
  }
  function stopBau() {
    if (!L.bau) return;
    drop(L.bau.mesh); L.bau.mat.dispose(); L.bau = null;
  }
  function updateBau(g) {
    var b = L.bau, i = homeInfo(), def = byId(MOEBEL, b.m.id), fp = footprint(def, b.r), t = i.typ;
    var dist = Math.max(fp[0], fp[1]) + 0.9, lx = t.w / 2 - 0.3 - fp[0], lz = t.d / 2 - 0.3 - fp[1];
    var snap = function (v) { return Math.round(v * 4) / 4; };
    b.x = clamp(snap(g.player.x + Math.sin(g.viewYaw) * dist - i.plot.x), -lx, lx);
    b.z = clamp(snap(g.player.z + Math.cos(g.viewYaw) * dist - i.plot.z), -lz, lz);
    var hits = function (x, z, a, c) { return Math.abs(b.x - x) < fp[0] + a - 0.02 && Math.abs(b.z - z) < fp[1] + c - 0.02; };
    b.ok = L.lauf === null && !imWeg(t, L.etage, b.x, b.z, fp[0], fp[1], def.flach) && (!!def.flach || !(hits(g.player.x - i.plot.x, g.player.z - i.plot.z, 0.42, 0.42) ||
      L.st.moebel.some(function (m) {
        if (m.x === undefined || (m.e || 0) !== L.etage || byId(MOEBEL, m.id).flach) return false;
        var o = footprint(byId(MOEBEL, m.id), m.r);
        return hits(m.x, m.z, o[0], o[1]);
      })));
    if (b.mr !== b.r) {
      drop(b.mesh); b.mr = b.r;
      b.mesh = boxes(def.teile.map(function (q) { return turned(q, { x: 0, z: 0, r: b.r }); }), b.mat);
      b.mesh.castShadow = false;
      HOME.group.add(b.mesh);
    }
    b.mesh.position.set(b.x, 0.02 + L.etage * H.LH, b.z);
    b.mat.color.setHex(b.ok ? 0xffffff : 0xff5a5a);
  }
  function placeBau() {
    var b = L.bau;
    if (!b.ok) { toast("Hier ist kein Platz."); return; }
    b.m.x = b.x; b.m.z = b.z; b.m.r = b.r; b.m.e = L.etage;
    stopBau(); buildFurniture(L.game); save(); sound("pickup");
    toast(byId(MOEBEL, b.m.id).name + " steht!");
  }

  // ====================================================================
  // Schichten
  // ====================================================================
  function canWork() {
    if (L.st.energie < SCHICHT_ENERGIE) { toast("Du bist zu müde. Iss etwas oder schlaf dich aus."); return false; }
    return true;
  }
  function startShift(kind) {
    var g = L.game;
    if (L.shift || !canWork()) return;
    if (kind === "raeuber" ? !L.st.raeuber || robberBlock(L.st) : L.st.job !== kind) return;
    stopBau();
    if (kind === "buero") { officeGame(); return; }
    if (kind === "fussball") { penaltyGame(); return; }
    closePanel();
    var conf = {
      putz:      { n: 6, ort: "hotel", titel: "Putzkraft", was: "Fleck", text: "Flecken" },
      feuerwehr: { n: 4, ort: "feuerwache", titel: "Feuerwehr", was: "Feuer", text: "Brände", zeit: 100 },
      polizei:   { n: 4, ort: "polizei", titel: "Polizei-Streife", was: "Hier hilft jemand Rat", text: "Einsätze" },
      raeuber:   { n: 5, ort: "jobs", titel: "Beute-Runde", was: "Beutel", text: "Beutel", zeit: 70 }
    }[kind];
    if (kind === "polizei") conf.was = "Hilfe gesucht";
    var o = ORTE[conf.ort], s = L.shift = { kind: kind, c: conf, t: 0, done: 0, gut: 0, items: [], lights: [] };
    var fragen = shuffle(STREIFE);
    spots(g, o.x, conf.n).forEach(function (q, i) {
      var it = { x: q.x, z: q.z, p: 0, frage: fragen[i % fragen.length], mesh: itemMesh(kind, i) };
      it.mesh.position.set(q.x, 0, q.z); g.world.scene.add(it.mesh); s.items.push(it);
    });
    if (kind === "raeuber") for (var k = 0; k < 2; k++) {
      var m = H.material(0.45); if (m.emissive) m.emissive.setHex(0x806a10);
      var li = { mesh: boxes([[4.4, 0.04, 4.4, 0, GROUND + 0.08, 0, 0xffe14a]], m), mat: m, cx: o.x + (k ? 16 : -16), cz: k ? 218 : 240, a: k * 3 };
      li.mesh.castShadow = false; g.world.scene.add(li.mesh); s.lights.push(li);
    }
    toast({ putz: "Lauf zu den Flecken. Gewischt wird von allein.", feuerwehr: "Lauf zum Feuer und lösche mit „Aktion“ (E).",
      polizei: "Geh zu den Leuten und hilf ihnen mit „Aktion“ (E).", raeuber: "Sammle die Beutel und bleib aus dem Suchlicht!" }[kind]);
  }
  function blocked(g, x, z, r) {
    return g.grid.query(x, z, r + 1).some(function (b) { return x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r; });
  }
  // Freie Punkte rund um den Arbeitsplatz, mit Abstand zueinander
  function spots(g, cx, n) {
    var out = [];
    for (var tries = 0; out.length < n && tries < 2000; tries++) {
      var x = clamp(cx + (Math.random() * 2 - 1) * 36, -243, 74), z = Math.random() < 0.6 ? 217 + Math.random() * 2.5 : 234 + Math.random() * 18;
      var abstand = tries < 1500 ? 8 : 3;
      if (blocked(g, x, z, 0.9) || out.some(function (o) { return Math.hypot(o.x - x, o.z - z) < abstand; })) continue;
      out.push({ x: x, z: z });
    }
    return out;
  }
  function itemMesh(kind, i) {
    var y = GROUND + 0.05;
    if (kind === "putz") return boxes([[1.5, 0.03, 1.1, 0, y, 0, 0x6b5233], [0.9, 0.035, 1.6, 0.2, y, 0.1, 0x7d6240], [0.4, 0.04, 0.4, -0.8, y, 0.6, 0x5a4428]]);
    if (kind === "feuerwehr") return boxes([[1.1, 0.25, 1.1, 0, y, 0, 0x4a3324], [0.9, 0.7, 0.9, 0, y + 0.2, 0, 0xff5a1f], [0.6, 1.2, 0.6, 0.05, y + 0.25, 0, 0xff8a1f], [0.3, 1.6, 0.3, -0.05, y + 0.25, 0.05, 0xffe14a]]);
    if (kind === "raeuber") return boxes([[0.6, 0.5, 0.5, 0, y, 0, 0x9a7b4f], [0.4, 0.2, 0.34, 0, y + 0.5, 0, 0x8a6a40], [0.44, 0.06, 0.38, 0, y + 0.52, 0, 0xffd35a]]);
    return boxes(person(0, 0, [0xe0654a, 0x39a7c9, 0xffb02e, 0x8a4fa8][i % 4], 0x26303a, [0x3a2418, 0xd9a520, 0x15181d][i % 3])
      .concat([[0.14, 0.5, 0.14, 0, GROUND + 2.4, 0, 0xffe14a], [0.14, 0.14, 0.14, 0, GROUND + 2.12, 0, 0xffe14a]]));
  }
  function nearestItem(g) {
    var best = null, bd = 1e9;
    if (L.shift) L.shift.items.forEach(function (it) {
      if (it.weg) return;
      var d = Math.hypot(g.player.x - it.x, g.player.z - it.z);
      if (d < bd) { bd = d; best = it; }
    });
    return best && { it: best, d: bd };
  }
  function itemDone(it, gut) {
    var s = L.shift;
    it.weg = true; drop(it.mesh); s.done++; if (gut) s.gut++;
    sound("pickup");
    if (s.done >= s.items.length) finishWalk();
  }
  function updateShift(g, dt) {
    var s = L.shift, c = s.c, near = nearestItem(g), foot = !g.player.car;
    s.t += dt;
    if (s.kind === "feuerwehr") s.items.forEach(function (it, i) { if (!it.weg) it.mesh.scale.y = 1 - it.p * 0.25 + Math.sin(L.tick * 9 + i) * 0.08; });
    if (near && foot && s.kind === "putz") {
      if (near.d < 2) { near.it.p += dt / 0.9; near.it.mesh.scale.setScalar(Math.max(0.05, 1 - near.it.p)); if (near.it.p >= 1) itemDone(near.it, true); }
    }
    if (s.kind === "raeuber") {
      if (near && foot && near.d < 1.4) { itemDone(near.it, true); if (!L.shift) return; }
      s.cd = Math.max(0, (s.cd || 0) - dt);
      s.lights.forEach(function (li) {
        li.a += dt * 0.55;
        var x = li.cx + Math.sin(li.a) * 24, z = li.cz + Math.sin(li.a * 1.7) * (li.cz > 230 ? 9 : 1.5);
        li.mesh.position.set(x, 0, z);
        if (s.cd <= 0 && Math.abs(g.player.x - x) < 2.3 && Math.abs(g.player.z - z) < 2.3) {
          s.cd = 3; g.flash = 0.5;
          if (s.gut > 0) { s.gut--; toast("Vom Suchlicht erwischt! Ein Beutel ist weg."); } else toast("Achtung, Suchlicht!");
        }
      });
    }
    if (c.zeit && s.t >= c.zeit) finishWalk();
  }
  function clearShift() {
    var s = L.shift;
    if (!s) return;
    s.items.forEach(function (it) { drop(it.mesh); });
    s.lights.forEach(function (li) { drop(li.mesh); li.mat.dispose(); });
    L.shift = null;
  }
  function finishWalk() {
    var s = L.shift, n = s.items.length, q = s.gut / n;
    if (s.kind === "putz" && s.t > 120) q *= 0.8;
    clearShift();
    finishShift(s.kind, q, s.gut + " von " + n + " " + s.c.text);
  }
  function finishShift(kind, q, text) {
    var st = L.st, plus;
    st.energie = Math.max(0, st.energie - SCHICHT_ENERGIE);
    if (kind === "raeuber") {
      plus = Math.round(q * 40);
      // Erst die Runde abrechnen, dann greift die 100-€-Grenze
      showResult("Beute-Runde vorbei", text, plus, "");
    } else {
      var vorher = stufe(st, kind);
      plus = Math.round(lohn(st, kind) * (0.5 + 0.5 * q));
      st.schichten[kind] = (st.schichten[kind] || 0) + 1;
      showResult("Feierabend!", text, plus, stufe(st, kind) > vorher ? "Gehaltserhöhung! Du verdienst jetzt " + euro(lohn(st, kind)) + " pro Schicht." : "");
    }
    setMoney(st.geld + plus); save(); sound("cash");
  }
  function showResult(titel, text, plus, extra) {
    openPanel(titel, function (b) {
      b.append(h("div", { cls: "lf-big" }, h("b", { text: "+" + euro(plus) }), h("p", { text: text }), extra ? h("p", { cls: "lf-gold", text: extra }) : null),
        h("button", { cls: "lf-btn wide", text: "Weiter", on: closePanel }));
    });
  }

  // ---------- Büro: Akten der Reihe nach antippen ----------
  function officeGame() {
    var runde = 0, fehler = 0, next, zahlen;
    function neu() {
      zahlen = [];
      while (zahlen.length < 9) { var z = 1 + Math.floor(Math.random() * (runde ? 99 : 20)); if (zahlen.indexOf(z) < 0) zahlen.push(z); }
      next = zahlen.slice().sort(function (a, b) { return a - b; });
    }
    neu();
    openPanel("Büroarbeit", function (b) {
      var grid = h("div", { cls: "lf-tiles" });
      var info = h("p", { cls: "lf-note", text: "Runde " + (runde + 1) + " von 2 · Tippe die Akten von der kleinsten zur größten Zahl an." });
      zahlen.forEach(function (z) {
        var t = h("button", { cls: "lf-tile", text: String(z), on: function () {
          if (z !== next[0]) { fehler++; t.classList.remove("bad"); void t.offsetWidth; t.classList.add("bad"); return; }
          next.shift(); t.disabled = true; t.classList.add("ok"); sound("ui");
          if (next.length) return;
          if (++runde < 2) { neu(); renderPanel(); return; }
          finishShift("buero", clamp(1 - fehler * 0.12, 0, 1), fehler ? fehler + " Fehler beim Sortieren" : "Alles fehlerfrei sortiert");
        } });
        grid.append(t);
      });
      b.append(info, grid);
    });
  }

  // ---------- Fußball: im richtigen Moment schießen ----------
  function penaltyGame() {
    var schuss = 0, tore = 0, pos = 0, dir = 1, last = 0, zone, pause = 0, lauf = true, marker, ziel, info, btn;
    function neueZone() { var w = 24 - schuss * 3; zone = [8 + Math.random() * (84 - w), w]; }
    function schiessen() {
      if (pause) return;
      var treffer = pos >= zone[0] && pos <= zone[0] + zone[1];
      schuss++; if (treffer) tore++;
      info.textContent = (treffer ? "TOR! " : "Knapp vorbei. ") + tore + " Tore, Schuss " + schuss + " von 5";
      info.className = "lf-note " + (treffer ? "lf-gold" : "");
      sound(treffer ? "cash" : "ui"); pause = 0.9; btn.disabled = true;
    }
    function frame(now) {
      if (!lauf || !marker.isConnected) return;
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
      if (pause > 0) {
        pause -= dt;
        if (pause <= 0) {
          pause = 0;
          if (schuss >= 5) { lauf = false; finishShift("fussball", tore / 5, tore + " von 5 Elfmetern getroffen"); return; }
          neueZone(); btn.disabled = false; btn.focus({ preventScroll: true }); zeige();
        }
      } else {
        pos += dir * dt * (60 + schuss * 14);
        if (pos > 100) { pos = 100; dir = -1; } else if (pos < 0) { pos = 0; dir = 1; }
        marker.style.left = pos + "%";
      }
      requestAnimationFrame(frame);
    }
    function zeige() { ziel.style.left = zone[0] + "%"; ziel.style.width = zone[1] + "%"; }
    neueZone();
    openPanel("Elfmeterschießen", function (b) {
      info = h("p", { cls: "lf-note", text: "Schieß, wenn der Ball im grünen Feld ist. 5 Schüsse." });
      ziel = h("i", { cls: "z" }); marker = h("i", { cls: "m", text: "⚽" });
      btn = h("button", { cls: "lf-btn wide big", text: "Schuss!", on: schiessen });
      b.append(info, h("div", { cls: "lf-goal" }, ziel, marker), btn);
      zeige(); requestAnimationFrame(frame);
    }, { fokus: ".lf-btn.big" });
  }

  // ---------- Fragen (Schule und Streife) ----------
  function quiz(titel, fragen, brauche, fertig) {
    var i = 0, richtig = 0, antworten = shuffle(fragen[0].slice(1)), gewaehlt = null;
    openPanel(titel, function (b) {
      var f = fragen[i];
      b.append(h("p", { cls: "lf-note", text: "Frage " + (i + 1) + " von " + fragen.length + (brauche ? " · " + brauche + " richtige brauchst du" : "") }), h("p", { cls: "lf-q", text: f[0] }));
      antworten.forEach(function (a) {
        b.append(h("button", { cls: "lf-btn answer" + (gewaehlt === null ? "" : a === f[1] ? " ok" : a === gewaehlt ? " bad" : ""), text: a, disabled: gewaehlt !== null, on: function () {
          gewaehlt = a; if (a === f[1]) { richtig++; sound("pickup"); } else sound("dry");
          renderPanel();
        } }));
      });
      if (gewaehlt !== null) b.append(h("button", { cls: "lf-btn wide", text: "Weiter", on: function () {
        if (++i >= fragen.length) { fertig(richtig); return; }
        gewaehlt = null; antworten = shuffle(fragen[i].slice(1)); renderPanel();
      } }));
    });
  }
  function startKurs(id) {
    var k = KURSE[id];
    quiz(k.name, shuffle(k.fragen).slice(0, 4), 3, function (n) {
      var ok = n >= 3;
      if (ok && L.st.quali.indexOf(id) < 0) { L.st.quali.push(id); save(); sound("cash"); }
      openPanel(ok ? "Bestanden!" : "Noch nicht geschafft", function (b) {
        b.append(h("div", { cls: "lf-big" }, h("b", { text: n + " von 4" }), h("p", { text: ok ? "Neu für dich: " + k.fuer : "Du brauchst 3 richtige Antworten. Versuch es gleich noch einmal!" })),
          ok ? h("button", { cls: "lf-btn wide", text: "Zurück zur Schule", on: function () { openPlace("schule"); } }) : h("button", { cls: "lf-btn wide", text: "Noch einmal", on: function () { startKurs(id); } }));
      });
    });
  }

  // ====================================================================
  // Fenster (Läden, Handy, Mini-Spiele)
  // ====================================================================
  var UI = { panel: null, render: null };
  function h(tag, p) {
    var e = document.createElement(tag);
    p = p || {};
    if (tag === "button") e.type = "button";
    if (p.cls) e.className = p.cls;
    if (p.text !== undefined) e.textContent = p.text;
    if (p.disabled) e.disabled = true;
    if (p.attr) Object.keys(p.attr).forEach(function (k) { e.setAttribute(k, p.attr[k]); });
    if (p.on) e.addEventListener("click", p.on);
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) e.append(arguments[i]);
    return e;
  }
  function row(icon, titel, text, btn, cls) {
    return h("div", { cls: "lf-row " + (cls || "") }, h("span", { cls: "lf-ico", text: icon, attr: { "aria-hidden": "true" } }),
      h("div", { cls: "lf-main" }, h("b", { text: titel }), text ? h("p", { text: text }) : null), btn || null);
  }
  function buy(preis, fn, label) {
    return h("button", { cls: "lf-btn", text: (label ? label + " · " : "") + euro(preis), disabled: L.st.geld < preis, on: function () {
      if (pay(preis)) { fn(); save(); renderPanel(); }
    } });
  }
  function head(t) { return h("h3", { text: t }); }

  function openPanel(titel, render, opt) {
    var g = L.game;
    opt = opt || {};
    if (!UI.panel.classList.contains("on")) {
      UI.lock = document.pointerLockElement === g.canvas;
      if (UI.lock) document.exitPointerLock();
      g.keys.clear(); g.fireHeld = false;
      if (g.player.car) g.player.car.speed = 0;
    }
    g.mode = "life";
    UI.title.textContent = titel; UI.render = render; UI.tabs = opt.tabs || null;
    UI.panel.classList.add("on"); UI.getippt = false;
    renderPanel(true);
    var f = opt.fokus && UI.body.querySelector(opt.fokus);
    (f || UI.box).focus({ preventScroll: true });
  }
  function renderPanel(neu) {
    if (!UI.render) return;
    var y = neu === true ? 0 : UI.body.scrollTop;
    var fokus = UI.body.contains(document.activeElement);
    UI.money.textContent = L.aktiv ? euro(L.st.geld) : "";
    UI.nav.textContent = "";
    if (UI.tabs) UI.tabs.forEach(function (t) {
      UI.nav.append(h("button", { cls: "lf-tab", text: t[1], attr: { "aria-pressed": String(t[0] === UI.tab) }, on: function () { UI.tab = t[0]; renderPanel(true); } }));
    });
    UI.nav.hidden = !UI.tabs;
    var an = UI.nav.querySelector("[aria-pressed=true]");
    if (an) UI.nav.scrollLeft = an.offsetLeft - UI.nav.offsetLeft - (UI.nav.clientWidth - an.offsetWidth) / 2;
    UI.body.textContent = ""; UI.render(UI.body); UI.body.scrollTop = y;
    if (fokus && !UI.body.contains(document.activeElement)) UI.box.focus({ preventScroll: true });
  }
  function closePanel() {
    if (!UI.panel.classList.contains("on")) return;
    // Fokus abgeben, sonst schluckt das unsichtbare Fenster die nächste Taste
    if (UI.panel.contains(document.activeElement)) document.activeElement.blur();
    UI.panel.classList.remove("on"); UI.render = null; UI.body.textContent = "";
    L.game.mode = "play"; L.game.keys.clear();
    if (UI.lock) { try { var r = L.game.canvas.requestPointerLock(); if (r && r.catch) r.catch(function () {}); } catch (e) {} }
  }

  function openPlace(id) {
    var o = ORTE[id];
    openPanel(o.name, function (b) {
      if (L.st.job && JOBS[L.st.job].ort === id) {
        var j = JOBS[L.st.job];
        b.append(row(j.icon, "Schicht als " + j.name, j.info + " · bis zu " + euro(lohn(L.st, L.st.job)), h("button", { cls: "lf-btn", text: "Starten", on: function () { startShift(L.st.job); } }), "hi"));
      }
      PLACES[id](b);
    });
  }

  function workplace(jobId) {
    return function (b) {
      if (L.st.job === jobId) return;
      b.append(h("p", { cls: "lf-note", text: "Hier arbeitet: " + JOBS[jobId].name + ". " + (jobBlock(L.st, jobId) || "Den Job bekommst du im Jobzentrum.") }));
    };
  }
  var PLACES = {
    jobs: function (b) {
      var st = L.st;
      Object.keys(JOBS).forEach(function (id) {
        var j = JOBS[id], block = jobBlock(st, id), mein = st.job === id;
        b.append(row(j.icon, j.name, euro(lohn(st, id)) + " pro Schicht · " + (block || j.info),
          h("button", { cls: "lf-btn", text: mein ? "Dein Job" : block ? "Gesperrt" : "Annehmen", disabled: mein || !!block, on: function () {
            if (jobBlock(st, id)) return;
            st.job = id; save(); sound("pickup");
            L.nav = navTo(j.ort); toast("Neuer Job: " + j.name + ". Arbeitsort: " + ORTE[j.ort].name + ".");
            renderPanel();
          } }), mein ? "hi" : ""));
      });
      b.append(head("Nebenjob"));
      var rb = robberBlock(st);
      if (st.raeuber) {
        b.append(row("🎒", "Räuber", "Sammle 5 Beutel und weiche dem Suchlicht aus. Bis zu 40 €.", h("button", { cls: "lf-btn", text: "Runde starten", on: function () { startShift("raeuber"); } }), "hi"),
          h("button", { cls: "lf-btn ghost wide", text: "Nebenjob Räuber beenden", on: function () { st.raeuber = false; save(); renderPanel(); } }));
      } else {
        b.append(row("🎒", "Räuber", rb || "Beutel sammeln und dem Suchlicht ausweichen.", h("button", { cls: "lf-btn", text: rb ? "Gesperrt" : "Annehmen", disabled: !!rb, on: function () {
          if (robberBlock(st)) return;
          st.raeuber = true; save(); renderPanel();
        } })));
      }
    },
    schule: function (b) {
      b.append(h("p", { cls: "lf-note", text: "Jeder Kurs hat 4 Fragen. Mit 3 richtigen Antworten bestehst du. Die Schule kostet nichts." }));
      Object.keys(KURSE).forEach(function (id) {
        var k = KURSE[id], hat = L.st.quali.indexOf(id) >= 0;
        b.append(row(k.icon, k.name, "Für: " + k.fuer, h("button", { cls: "lf-btn", text: hat ? "Geschafft ✓" : "Lernen", disabled: hat, on: function () { startKurs(id); } }), hat ? "hi" : ""));
      });
    },
    supermarkt: function (b) {
      var art = "";
      ESSEN.forEach(function (it) {
        if (it.art !== art) { art = it.art; b.append(head(art)); }
        b.append(row(it.icon, it.name, "Im Vorrat: " + (L.st.vorrat[it.id] || 0), buy(it.preis, function () { L.st.vorrat[it.id] = Math.min(99, (L.st.vorrat[it.id] || 0) + 1); })));
      });
    },
    moebel: function (b) {
      b.append(h("p", { cls: "lf-note", text: L.st.haus ? "Gekaufte Möbel stellst du in deinem Haus auf." : "Möbel warten im Lager, bis du ein Haus hast." }));
      MOEBEL.forEach(function (m) {
        if (m.extra) return;
        var n = L.st.moebel.filter(function (x) { return x.id === m.id; }).length;
        b.append(row(m.icon, m.name, "Du hast: " + n, buy(m.preis, function () { L.st.moebel.push({ id: m.id }); })));
      });
    },
    immobilien: function (b) {
      var st = L.st, klasse = "", alt = st.haus && byId(HAEUSER, st.haus.typ), zurueck = alt ? Math.round(alt.preis / 2) : 0;
      if (st.haus) b.append(row("🔑", "Dein Zuhause: " + alt.name, st.haus.platz ? "Grundstück: " + byId(PLOTS, st.haus.platz).name : "Noch ohne Grundstück",
        h("button", { cls: "lf-btn", text: st.haus.platz ? "Umziehen" : "Bauplatz wählen", on: choosePlot }), "hi"));
      if (alt) b.append(h("p", { cls: "lf-note", text: "Beim Tausch bekommst du " + euro(zurueck) + " für dein altes Haus. Deine Möbel kommen ins Lager." }));
      HAEUSER.forEach(function (t) {
        if (t.klasse !== klasse) { klasse = t.klasse; b.append(head({ Klein: "Wohnung & Studio", Mittel: "Häuser", Villa: "Villen" }[klasse])); }
        var mein = alt === t, preis = Math.max(0, t.preis - zurueck), reicht = st.geld >= preis;
        var btn = h("button", { cls: "lf-btn", text: mein ? "Deins" : euro(preis), disabled: mein || !reicht, on: function () {
          if (alt && !btn.dataset.sicher) { btn.dataset.sicher = "1"; btn.textContent = "Wirklich tauschen?"; return; }
          if (!pay(preis)) return;
          st.haus = { typ: t.id, platz: null };
          st.moebel = st.moebel.map(function (m) { return { id: m.id }; });
          stopBau(); buildHome(L.game); save(); choosePlot();
        } });
        var r = row("", t.name, t.info + (mein || reicht ? "" : " · Dir fehlen " + euro(preis - st.geld)), btn, mein ? "hi" : "");
        r.replaceChild(housePreview(t), r.firstChild);
        b.append(r);
      });
    },
    restaurant: function (b) {
      energyLine(b);
      SPEISEKARTE.forEach(function (s) { b.append(row(s.icon, s.name, "+" + s.e + " Energie", buy(s.preis, function () { addEnergy(s.e); toast("Guten Appetit!"); }))); });
    },
    hotel: function (b) {
      energyLine(b);
      ZIMMER.forEach(function (z) { b.append(row(z.icon, z.name, z.info + " · Schlafen bis zum Morgen", h("button", { cls: "lf-btn", text: euro(z.preis), disabled: L.st.geld < z.preis, on: function () { if (pay(z.preis)) sleep(); } }))); });
    },
    buero: workplace("buero"), feuerwache: workplace("feuerwehr"), polizei: workplace("polizei"), stadion: workplace("fussball")
  };
  PLUS.forEach(function (e) { Object.keys(e.laeden || {}).forEach(function (k) { PLACES[k] = e.laeden[k]; }); });
  function energyLine(b) { b.append(h("p", { cls: "lf-note", text: "Deine Energie: " + L.st.energie + " von 100" })); }
  function sleep() {
    addEnergy(100); save(); closePanel();
    var g = L.game, d = window.__SB_DAYNIGHT;
    g.flash = 1;
    if (d && d.setHour) d.setHour(7);
    toast("Guten Morgen! Du bist ausgeschlafen.");
  }
  // Kleine Hausansicht aus Formen, passend zu Farbe, Größe und Dach
  function housePreview(t) {
    var c = document.createElement("canvas"); c.width = 128; c.height = 112; c.className = "lf-haus"; c.setAttribute("aria-hidden", "true");
    var g = c.getContext("2d"), hex = function (n) { return "#" + ("00000" + n.toString(16)).slice(-6); };
    var w = t.w * 7.4, eh = 19, hh = t.etagen * eh, x = 64 - w / 2, y = 102 - hh;
    g.fillStyle = "#8fd0ea"; g.fillRect(0, 0, 128, 112); g.fillStyle = "#7cb35f"; g.fillRect(0, 98, 128, 14);
    g.fillStyle = hex(t.wand); g.fillRect(x, y, w, hh);
    var hell = hex(t.stil.rahmen);
    if (t.etagen < 2) { g.fillStyle = hex(t.dach); g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 6, y - 20); g.lineTo(x + w - 6, y - 20); g.lineTo(x + w + 5, y); g.fill(); }
    else {
      // Dachterrasse: Pergola, Geländer, Ziegelkranz
      g.fillStyle = "#ffffff"; g.fillRect(x + w - 32, y - 22, 28, 2); [30, 6].forEach(function (d) { g.fillRect(x + w - d, y - 22, 2, 18); });
      g.fillStyle = "#3c8a3a"; g.fillRect(x + 5, y - 13, 6, 8);
      g.fillStyle = hex(t.form === "sattel" ? t.dach : t.stil.gelaender);
      if (t.form === "sattel") { g.beginPath(); g.moveTo(x - 5, y + 1); g.lineTo(x, y - 8); g.lineTo(x + w, y - 8); g.lineTo(x + w + 5, y + 1); g.fill(); }
      else { g.fillRect(x, y - 9, w, 2); for (var b = 0; b <= 8; b++) g.fillRect(x + b * (w - 1) / 8, y - 9, 1, 9); g.fillStyle = hex(t.dach); g.fillRect(x - 3, y - 1, w + 6, 3); }
    }
    for (var e = 0; e < t.etagen; e++) for (var k = 0, n = Math.max(2, Math.floor(w / 20)); k < n; k++) {
      var fx = x + (k + 0.5) * w / n - 5; if (!e && Math.abs(fx + 5 - 64) < 10) continue;
      var fy = 102 - (e + 1) * eh + 5;
      if (t.stil.laden) { g.fillStyle = hex(t.stil.laden); g.fillRect(fx - 4, fy, 18, 9); }
      g.fillStyle = hell; g.fillRect(fx - 1, fy - 1, 12, 11); g.fillStyle = "#5fa8c8"; g.fillRect(fx, fy, 10, 9); g.fillStyle = hell; g.fillRect(fx + 4.5, fy, 1, 9);
    }
    g.fillStyle = hell; g.fillRect(57, 85, 14, 17); g.fillStyle = hex(t.stil.tuer); g.fillRect(59, 87, 10, 15);
    if (t.pool) { g.fillStyle = "#2fb6c9"; g.fillRect(8, 103, 40, 6); }
    return c;
  }

  // ---------- Karte ----------
  // Norden (−z) ist oben. Die Punkte sind echte Schaltflächen über der Zeichnung.
  function mapView(punkte) {
    var city = L.game.world.city, B = { x0: -260, x1: 510, z0: -292, z1: city.zones.some(function (z) { return z.wald; }) ? 372 : 292 }, sx = B.x1 - B.x0, sz = B.z1 - B.z0;
    var c = document.createElement("canvas"); c.width = 1000; c.height = Math.round(1000 * sz / sx);
    var g = c.getContext("2d"), k = c.width / sx, f = L.game.focus();
    g.fillStyle = "#1a8fa3"; g.fillRect(0, 0, c.width, c.height);
    g.scale(k, k); g.translate(-B.x0, -B.z0);
    city.zones.forEach(function (z) { g.fillStyle = z.bridge ? "#5c6573" : z.id === "beach" ? "#f0d7a6" : z.wald ? "#4f9a45" : "#d9d0bc"; z.rects.forEach(function (r) { g.fillRect(r.minX, r.minZ, r.maxX - r.minX, r.maxZ - r.minZ); }); });
    g.fillStyle = "#79b864"; city.patches.forEach(function (r) { if (r.kind === "park") g.fillRect(r.minX, r.minZ, r.maxX - r.minX, r.maxZ - r.minZ); });
    g.strokeStyle = "#3c4452"; city.roads.forEach(function (r) { g.lineWidth = r.w; g.beginPath(); g.moveTo(r.x1, r.z1); g.lineTo(r.x2, r.z2); g.stroke(); });
    g.fillStyle = "#ff2d55"; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.z, 9, 0, 7); g.fill(); g.stroke();
    var wrap = h("div", { cls: "lf-map" }, c);
    punkte.forEach(function (p) {
      var b = h("button", { cls: "lf-pin" + (p.an ? " on" : ""), text: p.text, attr: { "aria-label": p.name }, on: p.on });
      b.style.left = (p.x - B.x0) / sx * 100 + "%"; b.style.top = (p.z - B.z0) / sz * 100 + "%";
      wrap.append(b);
    });
    return wrap;
  }
  function choosePlot() {
    var st = L.st;
    function nimm(q) {
      st.haus.platz = q.id;
      buildHome(L.game); save(); sound("cash");
      L.nav = navTo("zuhause"); closePanel();
      toast("Dein Haus steht: " + q.name + "! Folge dem gelben Pfeil.");
    }
    openPanel("Bauplatz wählen", function (b) {
      b.append(h("p", { cls: "lf-note", text: "Such dir ein freies Grundstück aus. Der rote Punkt bist du." }),
        mapView(PLOTS.map(function (q) { return { x: q.x, z: q.z, text: String(q.id), name: "Bauplatz " + q.id + ", " + q.name, an: st.haus.platz === q.id, on: function () { nimm(q); } }; })));
      PLOTS.forEach(function (q) {
        var hier = st.haus.platz === q.id;
        b.append(row(String(q.id), q.name, "", h("button", { cls: "lf-btn", text: hier ? "Hier wohnst du" : "Hier bauen", disabled: hier, on: function () { nimm(q); } }), hier ? "hi" : ""));
      });
    });
  }
  function navTo(id) {
    if (id === "zuhause") {
      var i = homeInfo();
      return i && { id: id, name: "Zuhause", x: i.plot.x, z: i.plot.z + i.plot.f * (i.typ.d / 2 + 1.2) };
    }
    return { id: id, name: ORTE[id].name, x: ORTE[id].x, z: ORTE[id].z || DOOR_Z };
  }

  // ---------- Kochen ----------
  function fehlt(r) { return r.aus.filter(function (z) { return !L.st.vorrat[z]; }); }
  function recipes(b, amHerd) {
    REZEPTE.forEach(function (r) {
      var f = fehlt(r), z = r.aus.map(function (id) { return byId(ESSEN, id).name + (L.st.vorrat[id] ? " ✓" : ""); }).join(", ");
      b.append(row(r.icon, r.name, z, amHerd ? h("button", { cls: "lf-btn", text: f.length ? "Zutaten fehlen" : "Kochen", disabled: !!f.length, on: function () { cook(r); } }) : null, f.length ? "" : "hi"));
    });
  }
  function openStove() {
    openPanel("Kochen", function (b) { b.append(h("p", { cls: "lf-note", text: "Mit ✓ hast du die Zutat im Vorrat. Einkaufen kannst du im Supermarkt." })); recipes(b, true); });
  }
  function cook(r) {
    var schritt = 0, schritte = ["Schneiden", "In den Topf geben", "Umrühren", "Abschmecken"];
    openPanel(r.name, function (b) {
      b.append(h("div", { cls: "lf-big" }, h("span", { cls: "lf-topf", text: schritt < 4 ? "🍲" : r.icon })), h("div", { cls: "lf-bar" }, h("i", { attr: { style: "width:" + schritt * 25 + "%" } })));
      if (schritt < 4) { b.append(h("button", { cls: "lf-btn wide big", text: schritte[schritt], on: function () {
        sound("ui");
        if (++schritt === 4) {
          if (fehlt(r).length) { openStove(); return; }
          r.aus.forEach(function (z) { if (!--L.st.vorrat[z]) delete L.st.vorrat[z]; });
          L.st.gerichte[r.id] = (L.st.gerichte[r.id] || 0) + 1; save(); sound("cash");
        }
        renderPanel();
      } })); return; }
      b.append(h("p", { cls: "lf-note center", text: "Fertig! Das duftet." }),
        h("button", { cls: "lf-btn wide", text: "Gleich essen · +" + r.e + " Energie", on: function () { eatDish(r); openStove(); } }),
        h("button", { cls: "lf-btn ghost wide", text: "In den Vorrat", on: openStove }));
    }, { fokus: ".lf-btn.big" });
  }
  function eatDish(r) {
    if (!L.st.gerichte[r.id]) return;
    if (!--L.st.gerichte[r.id]) delete L.st.gerichte[r.id];
    addEnergy(r.e); save(); toast("Lecker! +" + r.e + " Energie");
  }

  // ---------- Handy ----------
  var PHONE = {
    ich: function (b) {
      var st = L.st, j = st.job && JOBS[st.job];
      b.append(row("💶", "Konto", euro(st.geld)), row("🔋", "Energie", st.energie + " von 100 · Essen und Schlafen füllen sie auf"),
        row(j ? j.icon : "💼", "Job", j ? j.name + " · Stufe " + (stufe(st, st.job) + 1) + " · " + euro(lohn(st, st.job)) + " pro Schicht" : "Noch keiner. Im Jobzentrum findest du einen.",
          h("button", { cls: "lf-btn", text: j ? "Zur Arbeit" : "Hinführen", on: function () { L.nav = navTo(j ? j.ort : "jobs"); closePanel(); } })));
      if (st.raeuber) b.append(row("🎒", "Nebenjob", "Räuber · Runden startest du im Jobzentrum"));
      b.append(row("🎓", "Kurse", st.quali.length ? st.quali.map(function (q) { return KURSE[q].name; }).join(", ") : "Noch keine"));
      if (window.__SB_FIGUR) b.append(row("🧍", "Deine Figur", "Aussehen ändern. Besonderes gibt es beim Friseur, im Modeladen, bei Brillen & Hüte und beim Juwelier.", h("button", { cls: "lf-btn", text: "Ändern", on: function () {
        var lock = UI.lock; UI.lock = false; closePanel(); window.__SB_FIGUR.oeffne({ lock: lock });
      } })));
      b.append(h("button", { cls: "lf-btn ghost wide", text: "Speichern und zum Startmenü", on: function () { save(); window.location.reload(); } }));
    },
    karte: function (b) {
      var ziele = Object.keys(ORTE).map(navTo).concat(window.__SB_FIGUR ? window.__SB_FIGUR.laeden() : []), zu = navTo("zuhause");
      if (zu) ziele.unshift(zu);
      var los = function (z) { return function () { L.nav = z; closePanel(); toast("Folge dem gelben Pfeil: " + z.name); }; };
      b.append(mapView([{ x: -70, z: 226, text: "★", name: "Einkaufs- und Arbeitsviertel", on: los(navTo("supermarkt")) }].concat(zu ? [{ x: zu.x, z: zu.z, text: "⌂", name: "Zuhause", an: true, on: los(zu) }] : [])));
      if (L.nav) b.append(h("button", { cls: "lf-btn ghost wide", text: "Wegweiser zu „" + L.nav.name + "“ ausschalten", on: function () { L.nav = null; renderPanel(); } }));
      ziele.forEach(function (z) { b.append(row(ORTE[z.id] ? ORTE[z.id].icon : z.icon || "🏡", z.name, "", h("button", { cls: "lf-btn", text: "Hinführen", on: los(z) }))); });
    },
    vorrat: function (b) {
      var st = L.st, leer = true;
      energyLine(b);
      REZEPTE.forEach(function (r) { if (st.gerichte[r.id]) { leer = false; b.append(row(r.icon, r.name + " × " + st.gerichte[r.id], "+" + r.e + " Energie", h("button", { cls: "lf-btn", text: "Essen", on: function () { eatDish(r); renderPanel(); } }), "hi")); } });
      ESSEN.forEach(function (it) {
        var n = st.vorrat[it.id]; if (!n) return;
        leer = false;
        b.append(row(it.icon, it.name + " × " + n, it.e ? "+" + it.e + " Energie" : "Zum Kochen", it.e ? h("button", { cls: "lf-btn", text: "Essen", on: function () {
          if (!--st.vorrat[it.id]) delete st.vorrat[it.id];
          addEnergy(it.e); save(); renderPanel();
        } }) : null));
      });
      if (leer) b.append(h("p", { cls: "lf-note", text: "Noch leer. Im Supermarkt gibt es alles." }));
    },
    rezepte: function (b) { b.append(h("p", { cls: "lf-note", text: "Gekocht wird zu Hause an „Küche mit Herd“." })); recipes(b, false); },
    zuhause: function (b) {
      var st = L.st, i = homeInfo();
      if (!st.haus) { b.append(h("p", { cls: "lf-note", text: "Du hast noch kein Haus. Im Haus-Shop findest du eins für jedes Budget." }), h("button", { cls: "lf-btn wide", text: "Zum Haus-Shop", on: function () { L.nav = navTo("immobilien"); closePanel(); } })); return; }
      if (!i) { b.append(h("button", { cls: "lf-btn wide", text: "Bauplatz wählen", on: choosePlot })); return; }
      b.append(row("🏡", i.typ.name, "Grundstück: " + i.plot.name, L.drinnen ? null : h("button", { cls: "lf-btn", text: "Hinführen", on: function () { L.nav = navTo("zuhause"); closePanel(); } }), "hi"),
        head("Möbel"));
      if (!st.moebel.length) b.append(h("p", { cls: "lf-note", text: "Noch keine Möbel. Im Möbelladen kostet kein Stück mehr als " + euro(MOEBEL_MAX) + "." }));
      else if (!L.drinnen) b.append(h("p", { cls: "lf-note", text: "Geh in dein Haus, um Möbel aufzustellen." }));
      st.moebel.forEach(function (m) {
        var d = byId(MOEBEL, m.id), steht = m.x !== undefined;
        b.append(row(d.icon, d.name, steht ? "Steht hier: " + etagenName(i.typ, m.e || 0) : "Im Lager", L.drinnen ? h("button", { cls: "lf-btn", text: steht ? "Umstellen" : "Aufstellen", on: function () { startBau(m); } }) : null));
      });
    }
  };
  PLUS.forEach(function (e) { if (e.handy) PHONE[e.handy.id] = e.handy.zeige; });
  function openPhone(tab) {
    if (L.shift) return;
    stopBau();
    UI.tab = tab || UI.tab || "ich";
    openPanel("Handy", function (b) { PHONE[UI.tab](b); }, { tabs: [["ich", "Ich"], ["karte", "Karte"], ["vorrat", "Vorrat"], ["rezepte", "Rezepte"], ["zuhause", "Zuhause"]].concat(PLUS.filter(function (e) { return e.handy; }).map(function (e) { return [e.handy.id, e.handy.name]; })) });
  }

  // ====================================================================
  // Aktionen in der Welt
  // ====================================================================
  function swimming() { var s = window.__SWIM; return !!s && s.state !== "land" && s.state !== undefined; }
  function plusAktion(g, art) {
    for (var i = 0; i < PLUS.length; i++) { var a = PLUS[i][art] && PLUS[i][art](g); if (a) return a; }
    return null;
  }
  function currentAction(g) {
    if (g.player.car || swimming()) return null;
    var p = g.player;
    if (L.bau) return { label: "Hinstellen", fn: placeBau };
    if (L.shift) {
      var n = nearestItem(g), k = L.shift.kind;
      if (n && k === "feuerwehr" && n.d < 3.6) return { label: "Löschen", fn: function () { n.it.p++; sound("ui"); if (n.it.p >= 3) itemDone(n.it, true); } };
      if (n && k === "polizei" && n.d < 2.8) return { label: "Helfen", fn: function () {
        quiz("Streife", [n.it.frage], 0, function (r) { closePanel(); toast(r ? "Gut gemacht!" : "Beim nächsten Mal klappt es besser."); itemDone(n.it, r > 0); });
      } };
      return null;
    }
    if (nearFurniture(g, ["herd"], 1.3)) return { label: "Kochen", fn: openStove };
    if (nearFurniture(g, ["bett"], 1.1)) return { label: "Schlafen", fn: sleep };
    if (L.lauf !== null) return null;
    var plus = plusAktion(g, "aktion");
    if (plus) return plus;
    if (L.drinnen) return { label: "Einrichten", fn: function () { openPhone("zuhause"); } };
    var best = null, bd = 2.9;
    Object.keys(ORTE).forEach(function (id) { if (ORTE[id].frei) return; var d = Math.hypot(p.x - ORTE[id].x, p.z - DOOR_Z); if (d < bd) { bd = d; best = id; } });
    if (best) return { label: "Öffnen · " + ORTE[best].name, fn: function () { openPlace(best); } };
    if (L.st.haus) for (var i = 0; i < PLOTS.length; i++) {
      var q = PLOTS[i];
      if (q.id !== L.st.haus.platz && Math.hypot(p.x - q.x - 5.6, p.z - q.z - q.f * 8.6) < 2.6) return { label: "Bauplatz ansehen", fn: choosePlot };
    }
    return parkedCar(g, 3.8) ? null : plusAktion(g, "aktionZuletzt");
  }
  function parkedCar(g, rad) { var c = g.nearestCar(rad); return c && c.role !== "traffic" && Math.abs(c.speed) < 8 ? c : null; }

  function lifeTick(g, dt) {
    L.tick += dt;
    updateInside(g);
    if (L.bau) updateBau(g);
    if (L.shift) updateShift(g, dt);
    if (L.nav) { var f = g.focus(); if (Math.hypot(f.x - L.nav.x, f.z - L.nav.z) < 4) L.nav = null; }
    // Kleine Erholung, damit man auch ohne Geld nie feststeckt
    if (L.st.energie < 40 && !L.shift) { L.rest = (L.rest || 0) + dt; if (L.rest > 1.5) { L.rest = 0; addEnergy(1); } }
    // Abends leuchten die Fenster warm
    var dn = window.__SB_DAYNIGHT, nacht = !!dn && dn.isNight();
    if (HOME.glasMat && HOME.nacht !== nacht) { HOME.nacht = nacht; HOME.glasMat.emissive.setHex(nacht ? 0xffc766 : 0); HOME.glasMat.opacity = nacht ? 0.75 : 0.38; }
    PLUS.forEach(function (e) { if (e.takt) e.takt(g, dt); });
    updateTool();
  }
  // Leiste für Einrichten und laufende Schicht
  function updateTool() {
    var m = L.bau ? "bau" : L.shift ? "schicht" : "";
    if (UI.toolMode === m) return;
    UI.toolMode = m; UI.tool.textContent = ""; UI.tool.classList.toggle("on", !!m);
    if (m === "bau") UI.tool.append(h("button", { cls: "lf-btn lf-stell", text: "Hinstellen", on: tap(placeBau) }), h("button", { cls: "lf-btn ghost", text: "Drehen", on: tap(turnBau) }), h("button", { cls: "lf-btn ghost", text: "Ins Lager", on: tap(stopBau) }));
    if (m === "schicht") UI.tool.append(h("button", { cls: "lf-btn ghost", text: "Abbrechen", on: tap(function () { clearShift(); toast("Abgebrochen. Dafür gibt es keinen Lohn."); }) }));
    UI.phone.classList.toggle("off", m === "schicht");
  }
  function tap(fn) { return function (e) { e.currentTarget.blur(); fn(); }; }
  function turnBau() { if (L.bau) L.bau.r = (L.bau.r + 1) % 4; }

  function hudInfo(e) {
    var st = L.st, s = L.shift;
    if (s) {
      e.missionTitle = s.c.titel;
      e.missionSub = s.c.text + ": " + s.done + " von " + s.items.length + (s.c.zeit ? " · noch " + Math.max(0, Math.ceil(s.c.zeit - s.t)) + " s" : "");
    } else if (L.bau) {
      e.missionTitle = "Einrichten: " + byId(MOEBEL, L.bau.m.id).name; e.missionSub = L.bau.ok ? "Dreh dich und such einen Platz" : "Hier ist kein Platz";
    } else {
      e.missionTitle = st.job ? JOBS[st.job].name + (st.raeuber ? " & Räuber" : "") : st.raeuber ? "Nebenjob Räuber" : "Leben-Modus";
      e.missionSub = L.nav ? "Unterwegs: " + L.nav.name : L.drinnen ? "Zuhause · " + etagenName(homeInfo().typ, L.etage) : !st.job ? "Such dir im Jobzentrum einen Job" : !st.haus ? "Spar auf dein eigenes Haus" : "Mach, worauf du Lust hast";
    }
    e.hp = st.energie; e.armor = 0; e.weapon = ""; e.crosshair = false; e.alert = false; e.hit = false; e.vignette = 0;
    var a = currentAction(L.game);
    e.prompt = a ? "E  " + a.label : L.game.player.car ? (document.documentElement.classList.contains("sb-touch") ? "" : "E  Aussteigen") : !L.shift && !L.drinnen && !swimming() && parkedCar(L.game, 3.8) ? "E  Einsteigen" : "";
  }

  // Etagenhöhe über eine eigene Gruppe, damit auch die von perf.js gebündelten Körperteile mitgehen
  function hoehe(g) {
    if (L.lift) return;
    var oSync = g.syncActors, oCam = g.updateCamera;
    L.lift = new K.Group();
    g.world.scene.add(L.lift); L.lift.add(g.playerVis.group);
    g.syncActors = function () { L.lift.position.y = this.player.car ? 0 : L.y; oSync.apply(this, arguments); };
    g.updateCamera = function (dt) {
      var a = window.__AIM; if (a && L.aktiv) a.want = a.rmb = false;
      // Die Grundkamera rechnet auf Bodenhöhe; die Etagenhöhe kommt danach weich dazu
      var y = this.snapCam ? L.y : L.kamY + (L.y - L.kamY) * (1 - Math.exp(-9 * (dt || 0)));
      this.camPos.y -= L.kamY; this.look.y -= L.kamY;
      oCam.apply(this, arguments);
      this.camPos.y += y; this.look.y += y; L.kamY = y;
      if (y > 0.001) { this.camera.position.copy(this.camPos); this.camera.lookAt(this.look); }
      cutaway(this);
    };
  }

  // ====================================================================
  // Gut und Böse: nur Erweiterungen mit "ueberall" (der Wald), mit eigenem Spielstand unter LS_GAST.
  // Geld, Energie, Handy und der Spielstand vom Leben-Modus bleiben unberührt.
  // ====================================================================
  function gastStart(g) {
    var teile = PLUS.filter(function (e) { return e.ueberall; }), roh = null, st = { energie: 100 }, hud = g.hud, jetzt = null;
    GAST = true;
    if (!teile.length) return;
    try { roh = JSON.parse(readLS(LS_GAST)); } catch (e) {}
    teile.forEach(function (e) { if (e.stand) st[e.id] = e.stand(roh && roh[e.id] || null); });
    findProtos(g.world.scene);
    L.game = g; buildPanel(); hoehe(g);
    var a = api(g);
    a.gast = true; a.st = function () { return st; }; a.energie = a.verdiene = function () {};
    a.sichern = function () { writeLS(LS_GAST, JSON.stringify(st)); };
    teile.forEach(function (e) { e.start(a); });
    function aktion(art) { for (var i = 0; i < teile.length; i++) { var x = teile[i][art] && teile[i][art](g); if (x) return x; } return null; }
    var oSim = g.sim, oInteract = g.interact, oFire = g.tryFire, oUpdate = hud.update, oMap = hud.drawMinimap;
    g.sim = function (dt) { oSim.apply(this, arguments); if (this.mode === "play" && !L.aktiv) teile.forEach(function (e) { e.takt(g, dt); }); };
    // Oben im Baumhaus wird nicht geschossen
    g.tryFire = function () { if (!L.aktiv && L.y > 0) return; return oFire.apply(this, arguments); };
    hud.update = function (e) {
      jetzt = null;
      if (!L.aktiv && !g.player.car && !swimming()) {
        var x = !e.prompt || /Einsteigen/.test(e.prompt) ? aktion("aktion") : null;
        if (!x && !e.prompt) x = aktion("aktionZuletzt");
        if (x) { jetzt = x; e.prompt = "E  " + x.label; }
      }
      return oUpdate.apply(this, arguments);
    };
    g.interact = function () {
      // Nur wenn der Hinweis wirklich dasteht: Aufträge, Läden und Bank gehen vor
      var p = document.getElementById("prompt");
      if (!L.aktiv && this.mode === "play" && jetzt && !this.player.car && p && p.textContent.indexOf(jetzt.label) >= 0) { jetzt.fn(); return; }
      return oInteract.apply(this, arguments);
    };
    hud.drawMinimap = function (e, t, n) { oMap.apply(this, arguments); if (!L.aktiv) drawIcons(hud, e, t, n, teile); };
  }

  // ====================================================================
  // Aktivierung: erst hier wird die Spielinstanz angepasst
  // ====================================================================
  function activate(g) {
    if (L.aktiv) return;
    var scene = g.world.scene, hud = g.hud, noop = function () {};
    findProtos(scene);
    L.game = g; L.aktiv = true;
    document.documentElement.classList.add("sb-life");
    buildUi();
    buildQuarter(g, scene);
    buildHome(g);
    [[-156, 214.2], [-84, 214.2], [-8, 214.2]].forEach(function (c, i) {
      var car = g.makeCar(["sedan", "van", "wedge"][i], [0x39a7c9, 0xf4efe6, 0xffb02e][i], c[0], c[1], Math.PI / 2, "parked", 1, 0);
      g.cars.push(car); scene.add(car.visual.group);
    });

    // Kein Schaden, keine Waffen, kein Schreiben in den Spielstand von Gut/Böse
    ["writeNow", "touchSave", "damagePlayer", "damageCar", "die", "tryFire", "cycleWeapon", "selectWeapon", "useMedkit", "openShop", "ambushCheck", "resetSave"].forEach(function (k) { g[k] = noop; });
    g.fireControl = function () { this.fireHeld = false; };
    g.playerVis.group.traverse(function (o) { if (o.material && o.material.name === "Gun") o.visible = false; });
    var oPose = g.pose;
    g.pose = function (vis, t) {
      oPose.apply(this, arguments);
      if (vis === this.playerVis && !this.player.car) { var s = Math.sin(t) * 0.5; vis.armL.rotation.x = -s; vis.armR.rotation.x = s; }
    };

    // Ziel und Wegweiser statt Liefermission
    g.mission = { fromId: "sb-life", toId: "sb-life", cargo: "", phase: "life", ambushA: true, ambushB: true };
    function target() { var n = L.shift && nearestItem(g); return n ? { name: L.shift.c.was, x: n.it.x, z: n.it.z } : L.shift ? null : L.nav; }
    var oPlace = g.place;
    g.place = function (id) {
      if (id !== "sb-life") return oPlace.call(this, id);
      var t = target(), f = this.focus();
      return t || { id: id, name: "", x: f.x, z: f.z };
    };
    var oMarker = hud.setMarker, oToast = hud.toast, oMap = hud.drawMinimap, oSim = g.sim, oInteract = g.interact;
    hud.setMarker = function (e) { oMarker.call(this, target() ? e : null); };
    hud.toast = function (t) {
      if (/Gegner|Vipers|Sirene|Rolle:/.test(t)) return;
      oToast.call(this, t.replace(" Schießen geht im Wasser nicht.", ""));
    };
    hoehe(g);
    g.syncActors = (function (vorher) { return function () { vorher.apply(this, arguments); this.world.beacon.visible = !!target(); }; })(g.syncActors);
    g.sim = function (dt) { oSim.apply(this, arguments); if (this.mode === "play") lifeTick(this, dt); };
    g.interact = function () {
      if (this.mode !== "play") return;
      if (this.player.car || swimming()) { oInteract.apply(this, arguments); return; }
      var a = currentAction(this);
      if (a) { a.fn(); return; }
      var c = !L.shift && parkedCar(this, 3.6);
      if (c) this.enterCar(c);
    };
    // Direkt auf die Grundfunktion: die Bank- und Gefängnis-Hinweise gehören nicht in den Leben-Modus
    var baseUpdate = Object.getPrototypeOf(hud).update;
    hud.update = function (e) {
      hudInfo(e);
      baseUpdate.call(this, e);
      var t = euro(L.st.geld);
      if (this.moneyEl.textContent !== t) this.moneyEl.textContent = t;
    };
    hud.drawMinimap = function (e, t, n, s, r, a, o) { oMap.call(this, e, t, n, target() ? s : null, target() ? r : [], a, o); drawIcons(hud, e, t, n); };

    var i = homeInfo(), p = g.player;
    if (i) { p.x = i.plot.x; p.z = i.plot.z + i.plot.f * (i.typ.d / 2 + 4); g.viewYaw = i.plot.f > 0 ? Math.PI : 0; }
    else { p.x = ORTE.jobs.x; p.z = 212; g.viewYaw = 0; }
    p.yaw = g.viewYaw; g.viewPitch = 0.08; g.snapCam = true;
    PLUS.forEach(function (e) { if (e.start) e.start(api(g)); });
    save();
    window.dispatchEvent(new CustomEvent("sb-life-start", { detail: window.__SB_LIFE }));
  }

  // Alles, was Erweiterungen brauchen; "st" ist der echte Spielstand
  function api(g) {
    return { g: g, L: L, st: function () { return L.st; }, h: h, row: row, buy: buy, head: head, fenster: openPanel, neu: renderPanel, zu: closePanel, handy: openPhone,
      toast: toast, sound: sound, zahle: pay, sichern: save, energie: addEnergy, euro: euro, schild: sign, boxes: boxes, drop: drop, setSolids: setSolids,
      zuhause: homeInfo, moebelListe: MOEBEL, einrichten: startBau, moebelNeu: function () { if (HOME.group) buildFurniture(g); },
      verdiene: function (n) { setMoney(L.st.geld + n); save(); sound("cash"); },
      // Lebensmittel aus dem Vorrat nehmen: ganz oder gar nicht
      nimm: function (id, n) {
        n = n || 1; if ((L.st.vorrat[id] || 0) < n) return false;
        if (!(L.st.vorrat[id] -= n)) delete L.st.vorrat[id];
        save(); return true;
      },
      // Gelber Pfeil: { id, name, x, z } oder null
      fuehre: function (z) { L.nav = z; }, wohin: function () { return L.nav; }, daten: window.__SB_LIFE.daten,
      schwimmt: swimming, ziel: function (id) { L.nav = navTo(id); }, boden: GROUND, haus: { boden: FLOOR, etage: H.LH } };
  }

  // Die Minikarte ist im Leben-Modus per CSS seitenrichtig gespiegelt; Zeichen werden daher gegengespiegelt.
  function drawIcons(hud, px, pz, yaw, teile) {
    var c = hud.ctx, R = 84, f = R / 125;
    c.save(); c.setTransform(2, 0, 0, 2, 0, 0);
    c.beginPath(); c.arc(R, R, R - 1, 0, 7); c.clip();
    function icon(x, z, farbe, text) {
      var dx = (x - px) * f, dy = -(z - pz) * f, co = Math.cos(yaw), si = Math.sin(yaw);
      var sx = dx * co + dy * si, sy = -dx * si + dy * co;
      if (Math.hypot(sx, sy) > R - 6) return;
      c.save(); c.translate(R + sx, R + sy); c.scale(-1, 1);
      c.fillStyle = farbe; c.strokeStyle = "#fff"; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 6.5, 0, 7); c.fill(); c.stroke();
      c.fillStyle = "#fff"; c.font = "800 8px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 0, 0.5);
      c.restore();
    }
    if (teile) { teile.forEach(function (e) { Object.keys(e.orte).forEach(function (id) { var o = e.orte[id]; icon(o.x, o.z, "#3c7a35", o.name.charAt(0)); }); }); c.restore(); return; }
    Object.keys(ORTE).forEach(function (id) { var o = ORTE[id]; icon(o.x, o.z || FRONT + 5, "#" + ("00000" + (id === "stadion" ? 0x3c7a35 : o.akzent).toString(16)).slice(-6), o.name.charAt(0)); });
    PLOTS.forEach(function (q) { var mein = L.st.haus && L.st.haus.platz === q.id; icon(q.x, q.z, mein ? "#ff5d45" : "#6b8f4a", mein ? "⌂" : String(q.id)); });
    c.restore();
  }

  // ====================================================================
  // Oberfläche
  // ====================================================================
  function addStyle() {
    var s = document.createElement("style");
    s.id = "sb-life-style";
    s.textContent = [
      ".gp2-card.life{grid-column:1/-1;background:linear-gradient(135deg,#1f4a2be6,#4a4312e6)}",
      ".gp2-card.life i{background:linear-gradient(135deg,#8fe36b,#ffd35a)}",
      ".gp2-card.life[aria-pressed=true]{border-color:#b9ec6a;box-shadow:0 0 0 3px #b9ec6a40,0 10px 26px #7fc24a55}",
      ".life-ctl{display:none}html.sb-life-sel .controls:not(.life-ctl){display:none}html.sb-life-sel .life-ctl{display:grid}",
      // Im Leben-Modus nicht gebraucht
      "html.sb-life #sb-gp2-hud,html.sb-life #weapon,html.sb-life #crosshair,html.sb-life #aim-overlay,html.sb-life #alert,html.sb-life #armor-row,html.sb-life #tc-fire,html.sb-life #tc-weapon,html.sb-life #tc-medkit,html.sb-life #tc-aim{display:none!important}",
      "html.sb-life .on-foot #tc-action{width:88px;height:88px;right:0;bottom:0;font-size:13px}",
      // Handy-Knopf und Leiste
      "#sb-life-phone{position:absolute;z-index:3;right:22px;bottom:136px;min-width:44px;min-height:44px;padding:8px 16px;border-radius:999px;background:linear-gradient(135deg,#8fe36b,#ffd35a);color:#14220c;font-size:15px;font-weight:800;pointer-events:auto;touch-action:manipulation;box-shadow:0 8px 20px #0005}",
      "#sb-life-phone.off{display:none}",
      "html.sb-touch .lf-stell{display:none}#sb-life-tool{position:absolute;z-index:3;left:50%;bottom:140px;transform:translateX(-50%);display:none;flex-wrap:wrap;gap:8px;justify-content:center;pointer-events:none}#sb-life-tool.on{display:flex}#sb-life-tool button{pointer-events:auto;touch-action:manipulation}#sb-life-tool .ghost{background:#101424e6}",
      "html.sb-touch #sb-life-phone{right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(200px + env(safe-area-inset-bottom,0px));min-width:76px;min-height:52px}",
      // Fenster
      "#sb-life-panel{position:fixed;inset:0;z-index:30;display:none;place-items:center;padding:20px;background:#0a0810a6}#sb-life-panel.on{display:grid}",
      "#sb-life-panel .lf-box{display:flex;flex-direction:column;width:min(640px,100%);max-height:100%;min-height:0;border-radius:22px;background:#151a2b;color:#f6f1ea;box-shadow:0 24px 70px #0009;overflow:hidden;outline:none}",
      "#sb-life-panel header{display:flex;align-items:center;gap:12px;padding:14px 14px 10px 20px}#sb-life-panel h2{margin:0;flex:1;font-size:24px;line-height:1.15}",
      "#sb-life-panel .lf-money{font-size:20px;font-weight:800;color:#ffd35a;white-space:nowrap;font-variant-numeric:tabular-nums}",
      "#sb-life-panel .lf-x{width:44px;height:44px;padding:0;background:#ffffff1f;color:#fff;font-size:18px}",
      "#sb-life-panel nav{flex:none;display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px}#sb-life-panel nav[hidden]{display:none}",
      ".lf-tab{flex:1 0 auto;min-width:44px;min-height:44px;padding:8px 12px;background:#ffffff14;color:#f6f1ea;font-size:15px}.lf-tab[aria-pressed=true]{background:#b9ec6a;color:#14220c}",
      "#sb-life-panel .lf-body{overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;padding:4px 14px 18px;display:flex;flex-direction:column;gap:8px}",
      ".lf-body>*{flex:none}.lf-body h3{margin:12px 6px 0;font-size:15px;color:#ffd0bf}",
      ".lf-row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:#ffffff0d}.lf-row.hi{background:#b9ec6a26;box-shadow:inset 0 0 0 1.5px #b9ec6a66}",
      ".lf-ico{flex:none;width:36px;font-size:26px;line-height:1;text-align:center;font-weight:800}.lf-haus{flex:none;width:76px;height:66px;border-radius:10px}",
      ".lf-main{flex:1;min-width:0}.lf-main b{font-size:16px;line-height:1.25}.lf-main p{margin:2px 0 0;font-size:14px;line-height:1.35;color:#d9d2cc}",
      ".lf-btn{min-height:44px;min-width:44px;padding:9px 15px;background:#ffd35a;color:#231a05;font-size:15px;line-height:1.2;touch-action:manipulation}.lf-row .lf-btn{flex:none;max-width:44%}.lf-btn:active:not(:disabled){transform:scale(.96)}",
      ".lf-btn.ghost{background:#ffffff14;color:#fff;box-shadow:inset 0 0 0 1px #ffffff59}.lf-btn.wide{width:100%;margin-top:4px}.lf-btn.big{min-height:64px;font-size:20px}.lf-btn:disabled{opacity:.55}",
      ".lf-btn.answer{width:100%;border-radius:14px;background:#ffffff1a;color:#fff;text-align:left;font-size:17px;min-height:52px}.lf-btn.answer:disabled{opacity:.7}.lf-btn.answer.ok{background:#3c9a4a;opacity:1}.lf-btn.answer.bad{background:#b23a4a;opacity:1}",
      ".lf-note{margin:4px 6px;font-size:15px;line-height:1.4;color:#d9d2cc}.lf-note.center{text-align:center}.lf-q{margin:4px 6px 8px;font-size:20px;line-height:1.3;font-weight:750}.lf-gold,.lf-note.lf-gold{color:#ffd35a;font-weight:750}",
      ".lf-big{text-align:center;padding:14px 6px}.lf-big b{font-size:44px;color:#b9ec6a}.lf-big p{margin:6px 0 0;font-size:17px;line-height:1.4}.lf-topf{font-size:72px;line-height:1.1}",
      ".lf-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.lf-tile{min-height:72px;border-radius:14px;background:#f4ecdc;color:#26303a;font-size:26px}.lf-tile.ok{background:#3c9a4a;color:#fff;opacity:1}.lf-tile.bad{animation:lfshake .3s}@keyframes lfshake{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}",
      ".lf-goal{position:relative;height:84px;margin:10px 16px 16px;border-radius:12px;background:#4f9a45;box-shadow:inset 0 0 0 3px #fff}.lf-goal .z{position:absolute;top:3px;bottom:3px;background:#b9ec6a;border-radius:6px}.lf-goal .m{position:absolute;top:50%;width:40px;height:40px;margin:-20px 0 0 -20px;font:normal 34px/40px sans-serif;text-align:center}",
      ".lf-bar{height:14px;margin:0 6px 10px;border-radius:99px;background:#ffffff1f;overflow:hidden}.lf-bar i{display:block;height:100%;background:#b9ec6a;transition:width .2s}",
      ".sb-tierbild{flex:none;width:64px;height:64px;border-radius:14px}.sb-tk{display:flex;gap:14px;align-items:center;padding:10px 6px}.sb-tk>.sb-tierbild{width:132px;height:132px;border-radius:20px}.sb-tk>div{flex:1;min-width:0}.sb-tk b{font-size:19px}.sb-tk p{margin:4px 0 10px;font-size:15px;line-height:1.35;color:#d9d2cc}@media (max-width:520px){.sb-tk>.sb-tierbild{width:104px;height:104px}.sb-tierbild{width:52px;height:52px}}",
      ".lf-map{position:relative;border-radius:14px;overflow:hidden}.lf-map canvas{display:block;width:100%;height:auto}.lf-pin{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;padding:0;background:#3c7a35;color:#fff;font-size:17px;box-shadow:0 0 0 2px #fff,0 4px 10px #0007}.lf-pin.on{background:#ff5d45}",
      "@media (max-width:520px){#sb-life-panel{padding:calc(8px + env(safe-area-inset-top,0px)) 8px calc(8px + env(safe-area-inset-bottom,0px))}.lf-body{padding-left:10px!important;padding-right:10px!important}.lf-row{gap:8px;padding:10px}.lf-tab{padding:8px 9px;font-size:14px}.lf-map .lf-pin{width:44px;height:44px}}",
      // iPhone hoch: Uhr, Knöpfe und Leiste so setzen, dass sich nichts überlappt
      "@media (max-width:480px) and (orientation:portrait){html.sb-life.sb-touch #sb-dn-clock{top:calc(96px + env(safe-area-inset-top,0px))!important;left:calc(12px + env(safe-area-inset-left,0px));right:auto!important}html.sb-life.sb-touch #help-btn{top:calc(158px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px))}html.sb-life.sb-touch #input-toggle{top:calc(158px + env(safe-area-inset-top,0px));left:calc(128px + env(safe-area-inset-left,0px))}html.sb-life.sb-touch #status{top:calc(92px + env(safe-area-inset-top,0px))}html.sb-life.sb-touch #minimap{top:calc(162px + env(safe-area-inset-top,0px))}html.sb-life.sb-touch #speed{top:calc(262px + env(safe-area-inset-top,0px))}html.sb-life.sb-touch #toast{top:calc(290px + env(safe-area-inset-top,0px));width:max-content;max-width:calc(100vw - 32px);text-align:center}html.sb-touch #sb-life-tool{left:12px;right:112px;bottom:auto;top:calc(212px + env(safe-area-inset-top,0px));transform:none;justify-content:flex-start}}",
      // iPhone quer
      "@media (max-height:480px) and (orientation:landscape){html.sb-life.sb-touch #toast{top:calc(98px + env(safe-area-inset-top,0px))}html.sb-touch #sb-life-phone{right:calc(210px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px))}html.sb-touch #sb-life-tool{left:calc(12px + env(safe-area-inset-left,0px));bottom:auto;top:calc(146px + env(safe-area-inset-top,0px));transform:none}#sb-life-panel{padding:8px max(12px,env(safe-area-inset-right,0px))}}",
      "@media (prefers-reduced-motion:reduce){.lf-tile.bad{animation:none;background:#e79a9a}.lf-bar i{transition:none}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function buildUi() {
    var hudEl = document.getElementById("hud");
    UI.phone = h("button", { text: "Handy", attr: { id: "sb-life-phone", title: "Handy (Taste H)" }, on: tap(function () { openPhone(); }) });
    UI.tool = h("div", { attr: { id: "sb-life-tool" } });
    hudEl.append(UI.phone, UI.tool);
    buildPanel();
    var hp = document.querySelector("#status .hp-row span");
    if (hp) hp.textContent = "Energie";
  }
  // Fenster für alle Modi
  function buildPanel() {
    if (UI.panel) return;
    UI.title = h("h2", { attr: { id: "sb-life-title" } }); UI.money = h("span", { cls: "lf-money" }); UI.nav = h("nav"); UI.body = h("div", { cls: "lf-body" });
    UI.box = h("div", { cls: "lf-box", attr: { role: "dialog", "aria-modal": "true", "aria-labelledby": "sb-life-title", tabindex: "-1" } },
      h("header", {}, UI.title, UI.money, h("button", { cls: "lf-x", text: "✕", attr: { "aria-label": "Schließen" }, on: closePanel })), UI.nav, UI.body);
    UI.panel = h("div", { attr: { id: "sb-life-panel" } }, UI.box);
    document.body.append(UI.panel);
    // Nur Klicks annehmen, die auch im Fenster begonnen haben: sonst kauft der Fingertipp,
    // der das Fenster öffnet, gleich den Artikel darunter (Klick folgt auf Touch verzögert)
    UI.panel.addEventListener("pointerdown", function () { UI.getippt = true; }, true);
    UI.panel.addEventListener("click", function (e) {
      if (e.detail > 0 && !UI.getippt) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    // Tippen in Fenster und Leiste darf nicht als Spieleingabe ankommen
    UI.panel.addEventListener("keydown", function (e) {
      if (e.key === "Tab") {
        var f = Array.prototype.filter.call(UI.box.querySelectorAll("button:not(:disabled)"), function (x) { return x.offsetParent; }), i = f.indexOf(document.activeElement);
        if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      }
      if (e.key !== "Escape") e.stopPropagation();
    });
    window.addEventListener("keydown", function (e) {
      if (e.repeat) return;
      var offen = UI.panel.classList.contains("on");
      if (e.code === "Escape" && offen) closePanel();
      else if (!L.aktiv) return;
      else if (e.code === "Escape" && L.bau) stopBau();
      else if (e.code === "KeyH" && L.game.mode === "play") openPhone();
      else if (e.code === "KeyR" && L.game.mode === "play") turnBau();
    });
  }

  // ---------- Startmenü ----------
  function buildMenu(g) {
    var cards = document.querySelector("#sb-gp2-choose .gp2-cards"), start = document.getElementById("start");
    var startBtn = document.getElementById("start-btn"), resetBtn = document.getElementById("reset-btn");
    var lead = start.querySelector(".lead"), eyebrow = start.querySelector(".eyebrow"), money = document.getElementById("menu-money"), runs = document.getElementById("menu-runs");
    var good = document.getElementById("sb-gp2-good"), bad = document.getElementById("sb-gp2-bad");
    addStyle();
    var card = h("button", { cls: "gp2-card life", attr: { id: "sb-life-card" } }, h("i", { text: "⌂", attr: { "aria-hidden": "true" } }), h("b", { text: "Leben-Modus" }),
      h("span", { text: "Arbeiten, Haus einrichten, kochen" }), h("em", { cls: "gp2-tick", text: "GEWÄHLT", attr: { style: "font-style:normal" } }));
    cards.append(card);
    document.querySelectorAll(".controls").forEach(function (ul) {
      var neu = h("ul", { cls: "controls life-ctl" });
      [["WASD", "Laufen und lenken", "Joystick"], ["Maus", "Umsehen", "Wischen"], ["Shift", "Schneller laufen und fahren", "Sprint"], ["E", "Türen, Autos, Arbeiten, Kochen", "Aktion"],
        ["H", "Karte, Vorrat, Rezepte, Zuhause", "Handy"], ["R", "Möbel drehen", ""], ["T", "Tageszeit wechseln", "Uhr"], ["M", "Musik", ""]].forEach(function (z) {
        neu.append(h("li", { cls: "keys-only" }, h("kbd", { text: z[0] }), " " + z[1]));
        if (z[2]) neu.append(h("li", { cls: "touch-only" }, h("kbd", { text: z[2] }), " " + z[1]));
      });
      ul.after(neu);
    });
    var alt = { lead: lead.textContent, eyebrow: eyebrow.textContent, start: startBtn.textContent, money: money.textContent, runs: runs.textContent, reset: resetBtn.textContent };
    function zeige() {
      var an = L.gewaehlt;
      document.documentElement.classList.toggle("sb-life-sel", an);
      card.setAttribute("aria-pressed", String(an));
      if (an) { good.setAttribute("aria-pressed", "false"); bad.setAttribute("aria-pressed", "false"); }
      lead.textContent = an ? "Such dir einen Job, geh zur Schule und spar auf dein eigenes Haus. Richte es ein, koche leckere Gerichte und lebe in Sonnenbucht, wie du magst." : alt.lead;
      eyebrow.textContent = an ? "Dein Alltag in der Bucht" : alt.eyebrow;
      startBtn.textContent = an ? "Leben beginnen" : alt.start;
      money.textContent = an ? "Konto: " + euro(L.st.geld) : alt.money;
      runs.textContent = an ? (L.st.haus ? "Zuhause: " + byId(HAEUSER, L.st.haus.typ).name : "Noch kein eigenes Haus") : alt.runs;
      resetBtn.textContent = alt.reset; delete resetBtn.dataset.sicher;
    }
    function waehle(an) {
      if (an === L.gewaehlt) return;
      if (an) { alt.money = money.textContent; alt.runs = runs.textContent; }
      L.gewaehlt = an; writeLS(LS_MENU, an ? "1" : "0"); zeige();
    }
    card.addEventListener("click", function () { waehle(true); });
    good.addEventListener("click", function () { waehle(false); });
    bad.addEventListener("click", function () { waehle(false); });
    // Fängt Start und Löschen nur ab, wenn der Leben-Modus gewählt ist; sonst läuft alles wie bisher.
    start.addEventListener("click", function (e) {
      if (!L.gewaehlt) return;
      if (startBtn.contains(e.target)) { e.stopPropagation(); activate(g); g.begin(); toast("Willkommen! Mit dem Handy findest du alles."); }
      else if (resetBtn.contains(e.target)) {
        e.stopPropagation();
        if (!resetBtn.dataset.sicher) { resetBtn.dataset.sicher = "1"; resetBtn.textContent = "Wirklich löschen?"; return; }
        L.st = freshState(); save(); zeige();
      }
    }, true);
    if (L.gewaehlt) zeige();
    var oBegin = g.begin;
    g.begin = function () {
      if (!L.aktiv && !GAST) { try { gastStart(this); } catch (e) { console.warn("Sonnenbucht Wald", e); } }
      return oBegin.apply(this, arguments);
    };
  }

  window.__SB_LIFE = {
    version: 1,
    aktiv: function () { return L.aktiv; },
    stand: function () { return JSON.parse(JSON.stringify(L.st)); },
    daten: { ORTE: ORTE, PLOTS: PLOTS, JOBS: JOBS, KURSE: KURSE, HAEUSER: HAEUSER, MOEBEL: MOEBEL, ESSEN: ESSEN, REZEPTE: REZEPTE, SPEISEKARTE: SPEISEKARTE, STREIFE: STREIFE },
    regeln: { raeuberSperre: function () { return robberBlock(L.st); }, jobSperre: function (id) { return jobBlock(L.st, id); } },
    oeffne: openPlace, handy: openPhone, zahle: function (n) { var ok = pay(n); if (ok) save(); return ok; }, schicht: function () { return L.shift; },
    ort: function () { return { drinnen: L.drinnen, etage: L.etage, lauf: L.lauf, y: L.y }; }
  };

  (function wait(n) {
    var g = window.__SB_GAME, gp = window.__SB_GP2;
    if (g && gp && gp.installed) { buildMenu(g); return; }
    if (n < 900) setTimeout(function () { wait(n + 1); }, 50);
  })(0);
})();
