/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "triller", name: "Musikerin Triller", rolle: "Straßenmusikerin", icon: "🎵",
  aussehen: { wer: "maedchen", frisur: "lang", haar: 0xff7fb0, haut: 0xc98d5f, augen: 0x7a4fc0, oben: "herz", obenF: 0x7a4fc0, musterF: 0xffd23f, unten: "rock", untenF: 0x16b3a6, hut: "blumen", hutF: 0xffd23f, form: "mittel" },
  plaetze: [
    { ab: 9, x: -14, z: 217.4, text: "neben dem Haus-Shop" },
    { ab: 14, x: 14, z: 217.4, text: "vor dem Hotel" },
    { ab: 19, x: -106, z: 217.4, text: "neben der Polizeiwache" }
  ],
  gruss: ["Lalala … oh, hallo! Hast du mir zugehört?", "Ich habe dich schon an deinen Schritten erkannt!", "Wie schön! Ich habe gerade an dein Lied gedacht.", "Komm her! Für dich singe ich etwas ganz Neues."],
  gespraeche: [
    { ab: 0, sagt: "Ich höre überall Musik, sogar im Wasserhahn. Was klingt schöner: das Meer oder eine Fahrradklingel?", antworten: [
      { text: "Das Meer!", sagt: "Ja, es rauscht so weich. Ich summe immer leise mit." },
      { text: "Die Fahrradklingel!", sagt: "Klingeling! Damit fängt mein nächstes Lied an." } ] },
    { ab: 0, sagt: "Ich schreibe ein Lied über Gemüse. Mir fehlt nur noch ein Reim auf Tomate.", antworten: [
      { text: "Karate!", sagt: "Die Tomate macht Karate! Das wird der beste Vers von allen." },
      { text: "Limonade!", sagt: "Fast! Das klingt so lecker, das nehme ich trotzdem." } ] },
    { ab: 0, sagt: "Musik geht in die Kehle oder in die Füße. Was machst du lieber: singen oder tanzen?", antworten: [
      { text: "Singen!", sagt: "Dann singen wir zusammen. Du die Melodie, ich das Lalala." },
      { text: "Tanzen!", sagt: "Dann spiele ich, und du wirbelst. Aber pass auf die Laterne auf!" } ] },
    { ab: 1, sagt: "Vor jedem Konzert kribbelt mein Bauch, als wären Schmetterlinge darin. Was hilft dagegen?", antworten: [
      { text: "Tief durchatmen.", sagt: "Stimmt! Dreimal atmen, und die Schmetterlinge setzen sich hin." },
      { text: "An etwas Schönes denken.", sagt: "Dann denke ich an dich in der ersten Reihe." } ] },
    { ab: 2, sagt: "Mein allererstes Lied war für meinen Teddybären. Es hatte nur drei Töne. Soll ich es dir vorsingen?", antworten: [
      { text: "Ja, bitte!", sagt: "La, la, laaa! Das war es schon. Er hat immer sehr leise geklatscht." },
      { text: "Fand er es schön?", sagt: "Er ist nie eingeschlafen. Das ist doch ein gutes Zeichen!" } ] }
  ],
  tipps: [
    { ab: 0, text: "Schenk den Leuten, was sie gern mögen. Dann wächst die Freundschaft schneller als ein Ohrwurm." },
    { ab: 0, text: "Mit guten Freunden kannst du hier sogar tanzen. Einfach ansprechen und los!" },
    { ab: 1, text: "Bist du müde? Schlaf im eigenen Bett oder im Hotel, dann hast du wieder Energie." }
  ],
  mag: ["erdbeeren", "limo", "popcorn"],
  aufgaben: [
    { id: "stimmoel", titel: "Trillers kratzige Stimme", ab: 0, sagt: "Ich habe so lange gesungen, dass meine Stimme kratzt. Holst du mir zwei Flaschen Orangensaft aus dem Supermarkt?",
      schritte: [ { art: "bringe", was: "saft", anzahl: 2, text: "Bring Musikerin Triller zwei Flaschen Orangensaft" } ],
      fertig: "Mmh, danke! Hörst du? Meine Stimme klingt schon wieder rund.", lohn: { geld: 9, freundschaft: 3 } },
    { id: "publikum", titel: "Ein Konzert am Abend", ab: 1, sagt: "Heute Abend gebe ich ein kleines Konzert. Lädst du Trainerin Tornado und Bäckerin Zimt für mich ein?",
      schritte: [ { art: "rede", mit: "tornado", text: "Lade Trainerin Tornado zum Konzert ein", sagt: "Ein Konzert? Ich bin dabei! Klatschen ist schließlich auch Sport." },
        { art: "rede", mit: "zimt", text: "Lade Bäckerin Zimt zum Konzert ein", sagt: "Wie schön! Ich komme gern und bringe frische Brötchen mit." },
        { art: "rede", mit: "triller", text: "Sag Musikerin Triller, dass beide kommen", sagt: "Beide kommen? Jetzt kribbelt mein Bauch, aber vor Freude!" } ],
      fertig: "Danke dir! Dein Platz ist natürlich ganz vorn.", lohn: { geld: 14, freundschaft: 4 } }
  ]
});
