/* Sonnenbucht – Bewohner. Format und Regeln: docs/bewohner.md, prüfen mit: node werkzeuge/pruefe-bewohner.js */
(window.SB_BEWOHNER_DATEN = window.SB_BEWOHNER_DATEN || []).push({
  id: "zimt", name: "Bäckerin Zimt", rolle: "Bäckerin", icon: "🥐",
  aussehen: { wer: "maedchen", frisur: "dutt", haar: 0xa5652e, haut: 0xf0c8a0, augen: 0x3c9a5a, oben: "streifen", obenF: 0xf5f5f2, musterF: 0xe2453c, unten: "rock", untenF: 0xe2453c, form: "kraeftig" },
  plaetze: [
    { ab: 6, x: -58, z: 217.4, text: "vor dem Supermarkt" },
    { ab: 13, x: -7, z: 217.4, text: "vor dem Restaurant" },
    { ab: 20, x: 13, z: 217.4, text: "vor dem Hotel" }
  ],
  gruss: ["Hallo! Dich kenne ich noch gar nicht.", "Ah, du bist es! Schön.", "Da ist ja mein Lieblingsbesuch!", "Komm her, beste Hilfe der ganzen Stadt!"],
  gespraeche: [
    { ab: 0, sagt: "Ich backe jeden Morgen, wenn alle noch schlafen. Magst du den Duft von frischem Brot?", antworten: [
      { text: "Ja, am liebsten noch warm!", sagt: "Genau richtig! Warm schmeckt es am besten." },
      { text: "Ich mag lieber Kuchen.", sagt: "Kuchen geht auch immer. Ich merke es mir." } ] },
    { ab: 0, sagt: "Gestern habe ich Salz und Zucker verwechselt. Der Kuchen war … besonders.", antworten: [
      { text: "Das kann jedem passieren.", sagt: "Lieb von dir. Heute probiere ich vorher." },
      { text: "Hat ihn jemand gegessen?", sagt: "Nur ich. Einen einzigen Bissen!" } ] },
    { ab: 1, sagt: "Ich möchte ein neues Brötchen erfinden. Was soll hinein?", antworten: [
      { text: "Karotten und Kräuter", sagt: "Bunt und gesund. Das wird ein Sonnenbrötchen!" },
      { text: "Dunkle Schokolade", sagt: "Oh ja. Davon backe ich gleich zwei Bleche." } ] },
    { ab: 2, sagt: "Weißt du, warum ich Zimt heiße? Weil ich als Kind immer danach geduftet habe.", antworten: [
      { text: "Das passt perfekt zu dir.", sagt: "Danke! Das erzähle ich nur guten Freunden." },
      { text: "Dann heiße ich wohl Popcorn.", sagt: "Ha! Ab heute nenne ich dich so." } ] }
  ],
  tipps: [
    { ab: 0, text: "Selbst gekocht gibt mehr Energie als ein Snack. Rezepte findest du im Handy." },
    { ab: 0, text: "In der Schule gibt es Kurse. Danach bekommst du besser bezahlte Jobs." },
    { ab: 1, text: "Ein Bett in deinem Haus füllt deine Energie wieder auf." }
  ],
  mag: ["aepfel", "erdbeeren", "schokolade"],
  aufgaben: [
    { id: "kuchen", titel: "Äpfel für den Kuchen", ab: 0, sagt: "Mir fehlen zwei Portionen Äpfel für meinen Apfelkuchen. Der Supermarkt hat welche. Hilfst du mir?",
      schritte: [ { art: "bringe", was: "aepfel", anzahl: 2, text: "Bring Bäckerin Zimt zwei Portionen Äpfel" } ],
      fertig: "Wunderbar! Der Kuchen kommt sofort in den Ofen.", lohn: { geld: 10, freundschaft: 3 } },
    { id: "kostprobe", titel: "Kostprobe für den Kapitän", ab: 1, sagt: "Der Kuchen ist fertig! Bringst du Kapitän Brise ein Stück und sagst mir, wie er ihn findet?",
      schritte: [ { art: "rede", mit: "brise", text: "Bring Kapitän Brise ein Stück Kuchen", sagt: "Apfelkuchen? Bei allen Leuchttürmen, der schmeckt nach Sonntag! Sag ihr, er ist großartig." },
        { art: "rede", mit: "zimt", text: "Erzähl Bäckerin Zimt, wie es geschmeckt hat", sagt: "Nach Sonntag? Das hat er gesagt? Jetzt bin ich aber gerührt!" } ],
      fertig: "Du bist der beste Bote der Stadt.", lohn: { geld: 12, freundschaft: 4 } }
  ]
});
