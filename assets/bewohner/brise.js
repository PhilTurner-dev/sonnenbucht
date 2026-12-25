/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "brise", name: "Kapitän Brise", rolle: "Kapitän im Ruhestand", icon: "⚓",
  aussehen: { wer: "junge", frisur: "kurz", haar: 0xd8dde2, haut: 0xc98f64, augen: 0x2f6fc4, oben: "pulli", obenF: 0x26303a, musterF: 0xf5f5f2, unten: "lang", untenF: 0x2f6fc4, hut: "kappe", hutF: 0xf5f5f2, groesse: "gross" },
  plaetze: [
    { ab: 6, x: 27, z: 217.4, text: "beim Fußballplatz" },
    { ab: 12, x: -31, z: 217.4, text: "zwischen Möbelladen und Haus-Shop" },
    { ab: 18, x: -85, z: 217.4, text: "neben der Polizeiwache" }
  ],
  gruss: ["Ahoi! Neu im Hafen?", "Ahoi, da bist du ja wieder!", "Ahoi, mein Freund! Setz dich in den Wind.", "Ahoi, erster Offizier!"],
  gespraeche: [
    { ab: 0, sagt: "Früher bin ich um die ganze Welt gesegelt. Heute reicht mir der Blick aufs Meer.", antworten: [
      { text: "Was war das schönste Land?", sagt: "Das, in dem mich jemand zum Essen eingeladen hat." },
      { text: "Wirst du nie seekrank?", sagt: "Nur im Bus. Ganz ehrlich." } ] },
    { ab: 0, sagt: "Hast du die neuen Fontänen im Fluss gesehen? Da werde ich ganz nass vor Freude.", antworten: [
      { text: "Ja, die sind toll!", sagt: "Nicht wahr? Wie eine Schule fröhlicher Wale." },
      { text: "Noch nicht.", sagt: "Dann nichts wie hin, immer Richtung Brücke!" } ] },
    { ab: 1, sagt: "Ich suche einen Namen für mein altes Ruderboot. Hast du eine Idee?", antworten: [
      { text: "Kleine Welle", sagt: "Kleine Welle! Das male ich gleich an den Bug." },
      { text: "Schneller Blitz", sagt: "Bei meinem Tempo? Das wird lustig!" } ] },
    { ab: 2, sagt: "Ein guter Freund ist wie ein Leuchtturm. Man sieht ihn auch bei Nebel.", antworten: [
      { text: "Dann bist du mein Leuchtturm.", sagt: "Jetzt habe ich etwas im Auge. Bestimmt Gischt." },
      { text: "Schön gesagt!", sagt: "Das habe ich auf hoher See gelernt." } ] }
  ],
  tipps: [
    { ab: 0, text: "Im Handy unter „Karte“ zeigt dir ein gelber Pfeil den Weg." },
    { ab: 0, text: "Häuser mit zwei Etagen haben eine Dachterrasse. Der Ausblick lohnt sich." },
    { ab: 1, text: "Nach drei Schichten im selben Job steigt dein Lohn." }
  ],
  mag: ["orangen", "limo", "chips"],
  aufgaben: [
    { id: "rundgang", titel: "Der große Rundgang", ab: 0, sagt: "Meine Beine sind müde. Schaust du für mich nach, ob an der Schule und an der Feuerwache alles in Ordnung ist?",
      schritte: [ { art: "gehe", ort: "feuerwache", text: "Schau an der Feuerwache vorbei" }, { art: "gehe", ort: "schule", text: "Schau an der Schule vorbei" }, { art: "rede", mit: "brise", text: "Berichte Kapitän Brise", sagt: "Alles ruhig? Dann kann ich heute gut schlafen." } ],
      fertig: "Danke, du hast gute Augen!", lohn: { geld: 12, freundschaft: 3 } },
    { id: "arbeit", titel: "Fleißige Hände", ab: 1, sagt: "Ein echter Seemann packt an. Mach eine Schicht in deinem Job und erzähl mir davon!",
      schritte: [ { art: "ereignis", was: "schicht", anzahl: 1, text: "Mach eine Schicht in deinem Job" }, { art: "rede", mit: "brise", text: "Erzähl Kapitän Brise davon", sagt: "Gut gemacht! Ich bin stolz auf dich." } ],
      fertig: "Auf dich ist Verlass.", lohn: { geld: 15, freundschaft: 4 } }
  ]
});
