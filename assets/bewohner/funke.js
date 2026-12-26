/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "funke", name: "Feuerwehrfrau Funke", rolle: "Feuerwehrfrau", icon: "🚒",
  aussehen: { wer: "maedchen", frisur: "kurz", haar: 0xd9a441, haut: 0xffe0c4, augen: 0x2f6fc4, oben: "pulli", obenF: 0x26303a, musterF: 0xffd23f, unten: "lang", untenF: 0x26303a, schuhF: 0xffd23f, form: "kraeftig" },
  plaetze: [
    { ab: 7, x: -128, z: 217.4, text: "vor der Feuerwache" },
    { ab: 18, x: -13, z: 217.4, text: "zwischen Haus-Shop und Restaurant" }
  ],
  gruss: ["Hallo. Keine Sorge, es brennt nicht. Ich putze nur.", "Gut, dass du kommst. Und gut, dass es nicht brennt.", "Rita glänzt heute extra für dich.", "Beste Hilfe der ganzen Wache! Du darfst Rita sogar polieren."],
  gespraeche: [
    { ab: 0, sagt: "Das ist die Rote Rita, mein Feuerwehrauto. Sie ist das sauberste der ganzen Stadt.", antworten: [
      { text: "Wie wird sie so glänzend?", sagt: "Mit einem weichen Tuch und einem Lied dabei. Das Lied ist wichtig." },
      { text: "Ist sie schnell?", sagt: "Sehr schnell. Nur an der Waschanlage bleibt sie gern stehen." } ] },
    { ab: 0, sagt: "In der Wache haben wir eine Rutschstange. Nach oben müssen wir leider trotzdem die Treppe nehmen.", antworten: [
      { text: "Rutschst du oft?", sagt: "Nur wenn es eilig ist. Oder wenn es Mittagessen gibt." },
      { text: "Wird dir dabei nicht schwindlig?", sagt: "Nein. Einmal festhalten, hui, und schon bin ich unten." } ] },
    { ab: 0, sagt: "Weißt du, wer nie müde wird? Der Rauchmelder. Er passt den ganzen Tag und die ganze Nacht auf.", antworten: [
      { text: "Und wenn er piept?", sagt: "Dann gehen alle nach draußen und rufen die 112. Ganz einfach." },
      { text: "Wird ihm nicht langweilig?", sagt: "Zum Glück schon. Ein gelangweilter Rauchmelder ist ein guter Rauchmelder." } ] },
    { ab: 1, sagt: "Viele fragen, was wir machen, wenn es nicht brennt. Üben, putzen, Kartoffeln schälen.", antworten: [
      { text: "Kartoffeln schälen?", sagt: "Na klar. Mit leerem Magen trägt niemand gern einen Schlauch." },
      { text: "Was übt ihr denn?", sagt: "Schläuche ausrollen. Und wieder einrollen. Das zweite dauert länger." } ] },
    { ab: 2, sagt: "Ich sage dir etwas: Ich habe Angst vor Spinnen. Dann rufe ich einfach jemanden, der sie nach draußen trägt.", antworten: [
      { text: "Du hast auch mal Angst?", sagt: "Klar, jeder Mensch. Um Hilfe zu bitten ist trotzdem mutig." },
      { text: "Ich trage sie für dich raus!", sagt: "Abgemacht! Du bist ab heute meine Spinnenwehr." } ] }
  ],
  tipps: [
    { ab: 0, text: "Du willst zur Feuerwehr? Mach zuerst den Feuerwehr-Kurs in der Schule." },
    { ab: 0, text: "Bei der Feuerwehr zählt die Zeit. Lauf schnell zum Feuer und lösche es, bevor sie um ist." },
    { ab: 1, text: "Für den Job als Putzkraft brauchst du keinen Kurs. Gut für den Anfang!" }
  ],
  mag: ["kartoffeln", "reis", "tomaten"],
  aufgaben: [
    { id: "erste-schicht", titel: "Mit anpacken", ab: 0, sagt: "Wer mit anpackt, lernt die Stadt am besten kennen. Such dir im Jobzentrum eine Arbeit und mach eine Schicht. Erzählst du mir davon?",
      schritte: [ { art: "ereignis", was: "schicht", anzahl: 1, text: "Mach eine Schicht in einem Job" },
        { art: "rede", mit: "funke", text: "Erzähl Feuerwehrfrau Funke von deiner Schicht", sagt: "Eine ganze Schicht? Respekt. Setz dich, du hast dir eine Pause verdient." } ],
      fertig: "Rita hupt einmal extra für dich.", lohn: { geld: 12, freundschaft: 3 } },
    { id: "wachenessen", titel: "Ofenkartoffeln für alle", ab: 1, sagt: "Heute gibt es in der Wache Ofenkartoffeln für alle, nur die Kartoffeln fehlen. Bringst du mir drei Portionen aus dem Supermarkt?",
      schritte: [ { art: "bringe", was: "kartoffeln", anzahl: 3, text: "Bring Feuerwehrfrau Funke drei Portionen Kartoffeln" } ],
      fertig: "Danke! Die erste Ofenkartoffel gehört dir.", lohn: { geld: 16, freundschaft: 4 } }
  ]
});
