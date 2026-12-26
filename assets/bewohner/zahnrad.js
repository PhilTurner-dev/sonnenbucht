/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "zahnrad", name: "Erfinder Zahnrad", rolle: "Erfinder", icon: "⚙️",
  aussehen: { wer: "junge", frisur: "bob", haar: 0x3f8fe0, haut: 0xf3c9a0, augen: 0x3c9a5a, oben: "kapuze", obenF: 0xff8a2a, unten: "lang", untenF: 0x8b96a6, brille: "eckig", brilleF: 0xe2453c, arm: "uhr", groesse: "klein" },
  plaetze: [
    { ab: 8, x: -49, z: 217.4, text: "vor dem Möbelladen" },
    { ab: 15, x: -141, z: 217.4, text: "neben dem Büro" },
    { ab: 20, x: -62, z: 217.4, text: "neben dem Supermarkt" }
  ],
  gruss: ["Hallo! Dich schreibe ich gleich auf einen Zettel.", "Moment, dich habe ich notiert! Du bist der nette Mensch von neulich.", "Schau an! Auf meiner Liste stehst du ganz oben.", "Dich vergesse ich nie! Dafür brauche ich nicht mal einen Zettel."],
  gespraeche: [
    { ab: 0, sagt: "Ich habe einen Wecker erfunden, der flüstert. So wird niemand geweckt.", antworten: [
      { text: "Aber ein Wecker soll doch wecken!", sagt: "Oh. Darum habe ich heute bis mittags geschlafen!" },
      { text: "Was flüstert er denn?", sagt: "Er flüstert: Bitte aufstehen. Glaube ich. Ich habe ja geschlafen." } ] },
    { ab: 0, sagt: "Mein Regenschirm hat jetzt ein Fenster. Leider vergesse ich oft, es zuzumachen.", antworten: [
      { text: "Bist du nass geworden?", sagt: "Nur am Kopf. Und an den Schultern. Und an den Füßen." },
      { text: "Wozu braucht er ein Fenster?", sagt: "Damit ich sehen kann, wann die Sonne wieder scheint!" } ] },
    { ab: 0, sagt: "Meine neue Maschine braucht noch einen Knopf. Soll ich den roten oder den grünen nehmen?", antworten: [
      { text: "Den roten!", sagt: "Rot, sehr gut! Jetzt muss ich nur noch erfinden, was er macht." },
      { text: "Den grünen!", sagt: "Grün wie ein Frosch! Dann quakt die Maschine vielleicht auch." } ] },
    { ab: 1, sagt: "Meine besten Ideen kamen aus Fehlern. Aus einem kaputten Toaster wurde eine Musikmaschine.", antworten: [
      { text: "Wie klingt sie denn?", sagt: "Sie macht Pling. Mehr noch nicht, aber es ist ein schönes Pling." },
      { text: "Mir geht auch manchmal etwas schief.", sagt: "Prima! Dann erfindest du bestimmt auch bald etwas." } ] },
    { ab: 2, sagt: "Das verrate ich nur dir: Ich habe eine Kiste gebaut, in die man schlechte Laune hineinrufen kann.", antworten: [
      { text: "Darf ich sie ausprobieren?", sagt: "Na klar! Danach schnell den Deckel zu, und schon geht es besser." },
      { text: "Was passiert mit der Laune?", sagt: "Die schläft darin ein. Am nächsten Tag ist die Kiste wieder leer." } ] }
  ],
  tipps: [
    { ab: 0, text: "Im Möbelladen kostet kein Stück mehr als 10 Euro. Ich habe alle Preisschilder gelesen." },
    { ab: 0, text: "Stell dir ein Bett ins Haus! Schlafen gibt neue Energie. Das habe ich gründlich getestet." },
    { ab: 1, text: "Im Haus-Shop ist das Studio das kleinste Haus. Ein guter Anfang für große Ideen!" }
  ],
  mag: ["chips", "limo", "fruchtgummi"],
  aufgaben: [
    { id: "moebeltest", titel: "Der Möbel-Roboter", ab: 0, sagt: "Ich baue einen Möbel-Roboter und muss wissen, wie man Möbel aussucht. Kaufst du eins im Möbelladen und erzählst mir davon?",
      schritte: [ { art: "ereignis", was: "moebel", anzahl: 1, text: "Kauf ein Möbelstück im Möbelladen" },
        { art: "rede", mit: "zahnrad", text: "Erzähl Erfinder Zahnrad davon", sagt: "Spannend, das schreibe ich sofort auf! Hm, wo ist denn jetzt der Zettel?" } ],
      fertig: "Egal, das merke ich mir. Danke dir!", lohn: { geld: 12, freundschaft: 3 } },
    { id: "raetselhilfe", titel: "Die stumme Maschine", ab: 1, sagt: "Meine Musikmaschine macht nicht einmal mehr Pling. Fragst du Professor Kniffel, woran das liegen könnte?",
      schritte: [ { art: "rede", mit: "kniffel", text: "Frag Professor Kniffel nach der Maschine", sagt: "Ein kniffliger Fall! Mein Rat: Erst einmal nachsehen, ob der Stecker steckt." },
        { art: "rede", mit: "zahnrad", text: "Sag Erfinder Zahnrad, was Kniffel rät", sagt: "Der Stecker? Moment … Oh. Pling! Sie geht wieder!" } ],
      fertig: "Danke! Den Rat klebe ich mir an die Werkstatttür.", lohn: { geld: 14, freundschaft: 4 } }
  ]
});
