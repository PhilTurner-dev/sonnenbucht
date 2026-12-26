/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "pfeffer", name: "Koch Pfeffer", rolle: "Koch im Restaurant", icon: "🍲",
  aussehen: { wer: "junge", frisur: "locken", haar: 0x3b2a20, haut: 0xe2ae86, augen: 0xb07a2a, oben: "streifen", obenF: 0xf5f5f2, musterF: 0x26303a, unten: "lang", untenF: 0x26303a, hut: "muetze", hutF: 0xf5f5f2, form: "kraeftig" },
  plaetze: [
    { ab: 7, x: -75, z: 217.4, text: "vor dem Supermarkt" },
    { ab: 11, x: 6, z: 217.4, text: "vor dem Restaurant" }
  ],
  gruss: ["Hallihallo! Hast du Hunger mitgebracht?", "Aha, die gute Nase kommt wieder! Heute duftet es nach Suppe.", "Mein Lieblingsgast! Der Topf ist schon warm.", "Komm her, beste Kochhilfe der ganzen Stadt!"],
  gespraeche: [
    { ab: 0, sagt: "Meine Suppe war heute so scharf, dass ich drei Gläser Wasser trinken musste.", antworten: [
      { text: "War da Chili drin?", sagt: "Ja, eine ganze Schote! Ich habe vorher nicht probiert." },
      { text: "Ich mag nichts Scharfes.", sagt: "Dann koche ich für dich extra mild, versprochen." } ] },
    { ab: 0, sagt: "Ich stelle die wichtigste Frage überhaupt: Nudeln oder Pfannkuchen?", antworten: [
      { text: "Nudeln, klar!", sagt: "Richtig! Mit Tomatensauce schmeckt einfach alles." },
      { text: "Pfannkuchen!", sagt: "Oh ja! Mit Bananen darin könnte ich zehn davon essen." } ] },
    { ab: 0, sagt: "Ich singe beim Kochen sehr laut. Dabei vergesse ich leider oft den Herd.", antworten: [
      { text: "Brennt dann etwas an?", sagt: "Fast jedes Mal! Dann singe ich eben ein Lied über Kohle." },
      { text: "Ich singe auch gern.", sagt: "Super! Dann singen wir zusammen und rühren." } ] },
    { ab: 1, sagt: "Ich brauche deine Meinung: Soll mein neues Gericht süß oder salzig sein?", antworten: [
      { text: "Süß, bitte!", sagt: "Dann gibt es Bananen-Pfannkuchen! Ich fange gleich an." },
      { text: "Salzig!", sagt: "Ofenkartoffeln mit Gewürzmischung! Sehr gute Wahl." } ] },
    { ab: 2, sagt: "Mein erstes selbst gekochtes Essen waren Nudeln. Sie wurden ein einziger Klumpen, aber Oma hat alles aufgegessen.", antworten: [
      { text: "War der Klumpen lecker?", sagt: "Kein bisschen! Aber sie hat jeden Bissen gelobt." },
      { text: "Mir ist das auch schon passiert.", sagt: "Dann gehören wir beide zum Klub der Klumpenköche!" } ] }
  ],
  tipps: [
    { ab: 0, text: "Zum Kochen brauchst du eine Küche mit Herd und Zutaten aus dem Supermarkt." },
    { ab: 0, text: "Für meine Pasta brauchst du Nudeln, Tomaten und Kräuter. Mehr nicht!" },
    { ab: 1, text: "Für Bananen-Pfannkuchen nimmst du Mehl, Haferdrink und Bananen." }
  ],
  mag: ["tomaten", "kraeuter", "oel"],
  aufgaben: [
    { id: "tomaten", titel: "Tomaten für die Suppe", ab: 0, sagt: "Ich will Tomatensuppe kochen, aber mir sind die Tomaten ausgegangen. Bringst du mir drei Portionen aus dem Supermarkt?",
      schritte: [ { art: "bringe", was: "tomaten", anzahl: 3, text: "Bring Koch Pfeffer drei Portionen Tomaten" } ],
      fertig: "Wunderbar! Der erste Teller gehört dir, versprochen.", lohn: { geld: 12, freundschaft: 3 } },
    { id: "kochprobe", titel: "Kochprobe in deiner Küche", ab: 1, sagt: "Du hast das Zeug zum Kochen! Trau dich und koch zu Hause selbst etwas. Dafür brauchst du eine Küche mit Herd.",
      schritte: [ { art: "ereignis", was: "gekocht", anzahl: 1, text: "Koch zu Hause ein Gericht" },
        { art: "rede", mit: "pfeffer", text: "Erzähl Koch Pfeffer davon", sagt: "Selbst gekocht? Dann gehörst du jetzt in jede gute Küche!" } ],
      fertig: "Ich bin so stolz, mir brennt gleich die Suppe an.", lohn: { geld: 15, freundschaft: 4 } }
  ]
});
