/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "klee", name: "Gärtnerin Klee", rolle: "Stadtgärtnerin", icon: "🌻",
  aussehen: { wer: "maedchen", frisur: "zoepfe", haar: 0xb8401f, haut: 0xffe0c4, augen: 0x3c9a5a, oben: "shirt", obenF: 0x57b04a, unten: "lang", untenF: 0x7a5236, hut: "sonnenhut", hutF: 0xd9c79e, form: "mittel" },
  plaetze: [
    { ab: 7, x: -182, z: 217.4, text: "zwischen Schule und Jobzentrum" },
    { ab: 13, x: -108, z: 217.4, text: "neben der Feuerwache" },
    { ab: 18, x: -52, z: 217.4, text: "neben dem Möbelladen" }
  ],
  gruss: ["Oh, Besuch im Blumenbeet! Tritt bitte nicht auf den Käfer.", "Schön, dich zu sehen! Die Blumen freuen sich auch.", "Da bist du ja! Der Lange Lulatsch hat schon nach dir geschaut.", "Mein Lieblingsmensch! Für dich blüht heute alles extra."],
  gespraeche: [
    { ab: 0, sagt: "Das ist der Lange Lulatsch, meine Sonnenblume. Weißt du, warum er so heißt?", antworten: [
      { text: "Weil sie so hoch ist?", sagt: "Genau! Er ist schon größer als ich." },
      { text: "Weil sie so dünn ist?", sagt: "Stimmt! Lang und dünn, eben ein Lulatsch." } ] },
    { ab: 0, sagt: "Manche sagen, Pflanzen hören gern Musik. Glaubst du das auch?", antworten: [
      { text: "Ja, am liebsten ruhige Lieder.", sagt: "Das glaube ich auch! Meine Bohnen wiegen sich, wenn Triller spielt." },
      { text: "Ich glaube, sie schlafen lieber.", sagt: "Auch möglich! Dann gieße ich leise, damit nichts aufwacht." } ] },
    { ab: 0, sagt: "Auf meinem Hut sitzt jeden Morgen derselbe Marienkäfer. Er kommt einfach mit zur Arbeit.", antworten: [
      { text: "Wie heißt er?", sagt: "Kürbiskern! Er ist aber viel hübscher als einer." },
      { text: "Der Käfer mag deinen Hut.", sagt: "Er kommt pünktlich. Besser als mein Wecker." } ] },
    { ab: 1, sagt: "Ich habe noch einen freien Platz im Beet. Welche Blume soll ich da pflanzen?", antworten: [
      { text: "Etwas Gelbes!", sagt: "Gelb! Dann wird das Beet wie eine kleine Sonne." },
      { text: "Etwas, das duftet.", sagt: "Gute Idee! Nach dem Regen duftet es dann am schönsten." } ] },
    { ab: 2, sagt: "Weißt du, warum ich Gärtnerin bin? Als Kind habe ich einen Apfelkern verloren, und daraus wuchs ein Baum.", antworten: [
      { text: "Das ist ja wie Zauberei!", sagt: "Fand ich auch! Unter dem Baum sitze ich noch heute gern." },
      { text: "Was ist aus dem Baum geworden?", sagt: "Er steht immer noch da und trägt jedes Jahr Äpfel." } ] }
  ],
  tipps: [
    { ab: 0, text: "Im Möbelladen gibt es auch Zimmerpflanzen. Rede ruhig mit ihnen, das mache ich auch." },
    { ab: 0, text: "Für Obstsalat brauchst du Äpfel, Bananen, Erdbeeren und Orangen. Der Supermarkt hat alles." },
    { ab: 1, text: "Im Haus-Shop gibt es Häuser mit Dachterrasse, aber erst ab zwei Etagen." }
  ],
  mag: ["karotten", "salat", "wasser"],
  aufgaben: [
    { id: "giesswasser", titel: "Neue Blumen gießen", ab: 0, sagt: "Meine neuen Blumen haben Durst und ich auch. Der Schlauch ist noch nicht angeschlossen. Bringst du mir zwei Flaschen Wasser aus dem Supermarkt?",
      schritte: [ { art: "bringe", was: "wasser", anzahl: 2, text: "Bring Gärtnerin Klee zwei Flaschen Wasser" } ],
      fertig: "Wunderbar! Eine für die Blumen, eine für mich. Danke dir!", lohn: { geld: 8, freundschaft: 3 } },
    { id: "blumengruss", titel: "Ein Beet für Triller", ab: 1, sagt: "Ich möchte ein Beet für Musikerin Triller pflanzen. Fragst du sie nach ihrer Lieblingsfarbe?",
      schritte: [ { art: "rede", mit: "triller", text: "Frag Musikerin Triller nach ihrer Lieblingsfarbe", sagt: "Gelb! Gelb klingt wie der fröhlichste Ton in meinem Lieblingslied." },
        { art: "rede", mit: "klee", text: "Erzähl Gärtnerin Klee, welche Farbe Triller mag", sagt: "Gelb! Dann singt das Beet den ganzen Sommer. Triller wird staunen." } ],
      fertig: "Danke dir! Ich stecke die Samen gleich in die Erde.", lohn: { geld: 12, freundschaft: 4 } }
  ]
});
