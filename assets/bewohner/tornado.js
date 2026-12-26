/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "tornado", name: "Trainerin Tornado", rolle: "Fußballtrainerin", icon: "⚽",
  aussehen: { wer: "maedchen", frisur: "afro", haar: 0x1c1716, haut: 0x7f4c2e, augen: 0x5a3a22, oben: "shirt", obenF: 0xe2453c, unten: "kurz", untenF: 0xf5f5f2, schuhF: 0xffd23f, arm: "band", form: "mittel", groesse: "gross" },
  plaetze: [
    { ab: 6, x: -193, z: 217.4, text: "vor der Schule" },
    { ab: 12, x: 28, z: 217.4, text: "beim Fußballplatz" },
    { ab: 19, x: -90, z: 217.4, text: "vor der Polizeiwache" }
  ],
  gruss: ["Hopp, hopp, hallo! Neu auf dem Platz?", "Du schon wieder? Prima! Bist du aufgewärmt?", "Auf dich habe ich gewartet! Komm, wir hüpfen eine Runde.", "Endlich! Ohne dich ist meine Mannschaft nicht komplett."],
  gespraeche: [
    { ab: 0, sagt: "Ich mache nebenbei Kniebeugen, das stört doch nicht? Wärmst du dich lieber mit Hüpfen oder Strecken auf?", antworten: [
      { text: "Mit Hüpfen!", sagt: "Super! Hüpf, hüpf, und schon ist man wach." },
      { text: "Mit Strecken.", sagt: "Auch gut! Ich strecke mich immer, bis es im Trikot zwickt." } ] },
    { ab: 0, sagt: "Mein letzter Elfmeter ist in einem Baum gelandet. Da sitzt der Ball immer noch.", antworten: [
      { text: "Wie hast du das denn geschafft?", sagt: "Mit ganz viel Schwung und wenig Zielen. Heute mache ich es andersherum." },
      { text: "Vielleicht wohnt da jetzt ein Vogel.", sagt: "Dann hat er das rundeste Haus der Stadt!" } ] },
    { ab: 0, sagt: "Was ist schöner: selbst ein Tor machen oder jemandem den Ball perfekt zuspielen?", antworten: [
      { text: "Selbst ein Tor machen!", sagt: "Stark! Vergiss danach nicht, dich bei der Vorlage zu bedanken." },
      { text: "Den Ball zuspielen.", sagt: "So denken die Besten! Ohne Vorlage gibt es kein Tor." } ] },
    { ab: 1, sagt: "Gestern haben wir verloren. Danach haben wir trotzdem zusammen gelacht. Was hilft dir nach einem verlorenen Spiel?", antworten: [
      { text: "Etwas Leckeres essen.", sagt: "Sehr klug! Mit vollem Bauch sieht alles besser aus." },
      { text: "Gleich noch einmal üben.", sagt: "Toller Einsatz! Aber eine kleine Pause gehört auch dazu." } ] },
    { ab: 2, sagt: "Früher habe ich mich nicht getraut mitzuspielen. Dann hat mich einfach jemand gefragt.", antworten: [
      { text: "Zum Glück!", sagt: "Ja! Darum frage ich heute immer alle, die am Rand stehen." },
      { text: "Darf ich auch mal mitspielen?", sagt: "Immer! Dein Platz in der Mannschaft ist schon frei." } ] }
  ],
  tipps: [
    { ab: 0, text: "Fußballprofis bekommen den höchsten Lohn. Mach dafür zuerst den Sport-Kurs in der Schule." },
    { ab: 0, text: "Beim Job als Fußballprofi gibt es Elfmeter. Ruhig bleiben, genau zielen, dann klappt es." },
    { ab: 1, text: "Iss etwas vor der Schicht! Arbeiten kostet Energie, und mit leerem Bauch läuft keiner gern." }
  ],
  mag: ["bananen", "wasser", "broetchen"],
  aufgaben: [
    { id: "aufwaermen", titel: "Aufwärmrunde starten", ab: 0, sagt: "Eine Laufrunde macht wach! Lauf erst zur Polizeiwache und dann zum Fußballplatz. Bist du dabei?",
      schritte: [ { art: "gehe", ort: "polizei", text: "Lauf zur Polizeiwache" },
        { art: "gehe", ort: "stadion", text: "Lauf weiter zum Fußballplatz" } ],
      fertig: "Geschafft! Jetzt bist du warm und bereit für alles.", lohn: { geld: 8, freundschaft: 3 } },
    { id: "pausensnack", titel: "Bananen für die Mannschaft", ab: 1, sagt: "Meine Mannschaft hat nach dem Training riesigen Hunger. Bringst du uns drei Portionen Bananen aus dem Supermarkt?",
      schritte: [ { art: "bringe", was: "bananen", anzahl: 3, text: "Bring Trainerin Tornado drei Portionen Bananen" } ],
      fertig: "Du bist unser Mannschaftsliebling! Die Bananen sind gleich verputzt.", lohn: { geld: 14, freundschaft: 4 } }
  ]
});
