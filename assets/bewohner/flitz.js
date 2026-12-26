/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "flitz", name: "Postbotin Flitz", rolle: "Postbotin", icon: "📮",
  aussehen: { wer: "maedchen", frisur: "schwanz", haar: 0x1c1716, haut: 0xa56a42, augen: 0x5a3a22, oben: "kapuze", obenF: 0xffd23f, unten: "kurz", untenF: 0x2f6fc4, schuhF: 0xe2453c, hut: "kappe", hutF: 0xffd23f, form: "schmal" },
  plaetze: [
    { ab: 6, x: -140, z: 217.4, text: "neben dem Büro" },
    { ab: 10, x: -115, z: 217.4, text: "neben der Feuerwache" },
    { ab: 14, x: -13, z: 217.4, text: "zwischen Haus-Shop und Restaurant" },
    { ab: 18, x: -36, z: 217.4, text: "neben dem Möbelladen" }
  ],
  gruss: ["Hallo! Kurz stehen bleiben ist erlaubt. Aber nur kurz!", "Na, schon wieder du! Keine Zeit, aber für dich schon.", "Hui, da bist du! Für dich bin ich extra schnell gelaufen.", "Für dich laufe ich jede Abkürzung doppelt!"],
  gespraeche: [
    { ab: 0, sagt: "Heute sind es schon zweitausend Schritte, und ich verzähle mich nie. Willst du mitzählen?", antworten: [
      { text: "Gern, ich zähle mit.", sagt: "Super! Zweitausendeins, zweitausendzwei …" },
      { text: "Ich laufe viel langsamer.", sagt: "Kein Problem! Dann zähle ich eben langsamer." } ] },
    { ab: 0, sagt: "Hör mal, dieses Paket raschelt. Was ist wohl drin?", antworten: [
      { text: "Popcorn?", sagt: "Genau! Das ist für Kapitän Brise. Er hat es bestimmt schon gehört." },
      { text: "Vielleicht Socken?", sagt: "Socken rascheln nie. Aber eine gute Idee!" } ] },
    { ab: 0, sagt: "Schnelle Frage: Welche Schuhe sind schneller, rot oder blau?", antworten: [
      { text: "Blau.", sagt: "Hm, meine sind rot. Wir machen einfach ein Wettrennen!" },
      { text: "Rot.", sagt: "Finde ich auch! Deshalb trage ich rote." } ] },
    { ab: 1, sagt: "Weißt du, was der schönste Brief war, den ich je gebracht habe?", antworten: [
      { text: "Von wem kam er?", sagt: "Von jemandem, der besser malt als schreibt." },
      { text: "Was stand drin?", sagt: "Ein Dankeschön. Aber gemalt, nicht geschrieben." } ] },
    { ab: 2, sagt: "Ich bringe jeden Tag Post, aber selbst bekomme ich nie welche. Würdest du mir schreiben?", antworten: [
      { text: "Ja, gleich morgen!", sagt: "Wirklich? Dann bringe ich mir die Post selbst. Ganz schnell!" },
      { text: "Wohin soll ich denn schreiben?", sagt: "Schreib einfach: An die Schnellste im Viertel. Das bin ich!" } ] }
  ],
  tipps: [
    { ab: 0, text: "Kurz gesagt: Tippe im Handy auf „Hinführen“ und folge dem gelben Pfeil." },
    { ab: 0, text: "Siehst du ein gelbes Ausrufezeichen über jemandem? Dort wartet eine Aufgabe." },
    { ab: 1, text: "Kurz und knapp: Arbeit kostet Energie. Essen, Schlafen, Restaurant oder Hotel füllen sie wieder auf." }
  ],
  mag: ["bananen", "saft", "orangen"],
  aufgaben: [
    { id: "briefrunde", titel: "Zwei Briefe zu viel", ab: 0, sagt: "Ich hab zwei Briefe zu viel in der Tasche. Die Runde schaff ich heute nicht allein. Hilfst du mir?",
      schritte: [ { art: "gehe", ort: "hotel", text: "Bring den ersten Brief zum Hotel" },
        { art: "gehe", ort: "feuerwache", text: "Bring den zweiten Brief zur Feuerwache" } ],
      fertig: "Danke! Zwei Briefe, keine Verspätung. Du bist schneller als ich.", lohn: { geld: 12, freundschaft: 3 } },
    { id: "geheimpost", titel: "Geheimpost für Zahnrad", ab: 1, sagt: "Dieser Brief an Erfinder Zahnrad hat keinen Absender. Ich bin so neugierig! Bringst du ihn hin?",
      schritte: [ { art: "rede", mit: "zahnrad", text: "Gib Erfinder Zahnrad den Brief", sagt: "Oh, den habe ich mir selbst geschickt! Damit ich nicht vergesse, neue Schrauben zu kaufen." },
        { art: "rede", mit: "flitz", text: "Erzähl Postbotin Flitz, von wem der Brief war", sagt: "Haha! Er schreibt sich selbst Post? Typisch Zahnrad." } ],
      fertig: "Danke! Ich hatte schon drei Vermutungen, alle viel zu komisch.", lohn: { geld: 14, freundschaft: 4 } }
  ]
});
