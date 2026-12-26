/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "kniffel", name: "Professor Kniffel", rolle: "Rätsel-Professor", icon: "🧩",
  aussehen: { wer: "junge", frisur: "stachel", haar: 0xf2f2f2, haut: 0xf3c9a0, augen: 0x7f8790, oben: "punkte", obenF: 0x7a4fc0, musterF: 0xffd23f, unten: "lang", untenF: 0x26303a, brille: "rund", brilleF: 0x16161a, form: "schmal", groesse: "gross" },
  plaetze: [
    { ab: 7, x: -208, z: 217.4, text: "vor der Schule" },
    { ab: 14, x: -160, z: 217.4, text: "zwischen Jobzentrum und Büro" },
    { ab: 19, x: -27, z: 217.4, text: "neben dem Haus-Shop" }
  ],
  gruss: ["Guten Tag! Magst du Rätsel? Ich habe ungefähr tausend.", "Du kommst mir bekannt vor. Ein Rätsel? Nein, du bist es!", "Mein kluger Kopf ist wieder da!", "Für dich habe ich immer ein neues Rätsel, beste Spürnase der Stadt!"],
  gespraeche: [
    { ab: 0, sagt: "Kleines Ratespiel: Was hat Zähne, kann aber nicht beißen?", antworten: [
      { text: "Ein Kamm!", sagt: "Richtig! Der Kamm hat Zähne und kämmt trotzdem brav." },
      { text: "Eine Haarbürste!", sagt: "Die Bürste hat Borsten, keine Zähne. Aber gut überlegt!" } ] },
    { ab: 0, sagt: "Hast du meine Brille gesehen? Ich suche schon seit zehn Minuten.", antworten: [
      { text: "Auf deiner Nase!", sagt: "Stimmt! Ohne Brille hätte ich sie dort nie gesehen." },
      { text: "Im Kühlschrank?", sagt: "Da habe ich schon nachgesehen. Es war kalt, aber keine Brille da." } ] },
    { ab: 0, sagt: "Hör zu: Was wird beim Abtrocknen immer nasser?", antworten: [
      { text: "Das Handtuch!", sagt: "Genau! Es wird nass, damit du trocken bleibst." },
      { text: "Mein Bauch!", sagt: "Lustig gedacht! Aber nass wird dabei immer nur das Handtuch." } ] },
    { ab: 1, sagt: "Darf man auch falsch raten? Ich mache das oft.", antworten: [
      { text: "Natürlich darf man.", sagt: "Natürlich! Ich lerne am liebsten aus falschen Versuchen." },
      { text: "Nein, gar nicht.", sagt: "Streng! Aber wer nie falsch rät, entdeckt auch nichts Neues." } ] },
    { ab: 2, sagt: "Mein allererstes Rätsel hat niemand gelöst. Nicht einmal ich.", antworten: [
      { text: "Was war es denn?", sagt: "Das steht in meinem Notizheft. Und das suche ich auch gerade." },
      { text: "Ich löse es für dich!", sagt: "Sehr gern! Aber Vorsicht, ich grüble schon seit Jahren daran." } ] }
  ],
  tipps: [
    { ab: 0, text: "Als Putzkraft brauchst du keinen Kurs. Alle anderen Jobs gibt es erst nach einem Kurs." },
    { ab: 0, text: "Nach der Weiterbildung in der Schule zahlt jeder Job mehr. Ich habe es nachgerechnet." },
    { ab: 1, text: "Bücherregal und Schreibtisch gibt es im Möbelladen, jedes kostet höchstens zehn Euro." }
  ],
  mag: ["schokolade", "aepfel", "nudeln"],
  aufgaben: [
    { id: "spurensuche", titel: "Kniffels Notizheft", ab: 0, sagt: "Mein Notizheft ist weg. Ich war heute beim Restaurant und beim Supermarkt. Hilfst du mir beim Suchen?",
      schritte: [ { art: "gehe", ort: "restaurant", text: "Schau beim Restaurant nach" },
        { art: "gehe", ort: "supermarkt", text: "Schau beim Supermarkt nach" },
        { art: "rede", mit: "kniffel", text: "Geh zurück zu Professor Kniffel", sagt: "Nirgends zu finden? Moment, was klemmt denn da?" } ],
      fertig: "Es steckte unter meinem eigenen Arm! Danke, dass du gesucht hast.", lohn: { geld: 10, freundschaft: 3 } },
    { id: "nervennahrung", titel: "Nervennahrung für Kniffel", ab: 1, sagt: "Ich denke seit Stunden über ein schweres Rätsel nach. Bringst du mir zwei Tafeln Dunkle Schokolade für meinen Kopf?",
      schritte: [ { art: "bringe", was: "schokolade", anzahl: 2, text: "Bring Professor Kniffel zwei Tafeln Dunkle Schokolade" } ],
      fertig: "Danke! Mit Schokolade denkt es sich gleich viel leichter.", lohn: { geld: 12, freundschaft: 4 } }
  ]
});
