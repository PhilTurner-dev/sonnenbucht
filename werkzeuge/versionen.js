// Hängt an jede Datei in index.html eine Kennung aus ihrem Inhalt (?v=…), damit der Browser nach einer Veröffentlichung
// nie alte und neue Dateien mischt. Nach jeder Änderung an assets/ ausführen: node werkzeuge/versionen.js
// Mit --pruefe wird nichts geändert, sondern nur gemeldet, was nicht stimmt.
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const wurzel = path.join(__dirname, ".."), seite = path.join(wurzel, "index.html");
const alt = fs.readFileSync(seite, "utf8"), fehler = [], veraltet = [];

const neu = alt.replace(/((?:src|href)=")\.\/([^"?#]+)(?:\?v=[^"]*)?"/g, (ganz, vorne, datei) => {
  const ziel = path.join(wurzel, datei);
  if (!fs.existsSync(ziel)) { fehler.push(datei + ": steht in index.html, fehlt aber im Ordner"); return ganz; }
  const kennung = crypto.createHash("sha256").update(fs.readFileSync(ziel)).digest("hex").slice(0, 8);
  const soll = vorne + "./" + datei + "?v=" + kennung + '"';
  if (soll !== ganz) veraltet.push(datei);
  return soll;
});

if (process.argv.includes("--pruefe")) {
  if (veraltet.length) fehler.push("Kennung veraltet: " + veraltet.join(", ") + "\n  Bitte ausführen: node werkzeuge/versionen.js");
} else if (neu !== alt) fs.writeFileSync(seite, neu);
if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }
console.log(veraltet.length ? "Neue Kennung für: " + veraltet.join(", ") : "Alle Kennungen stimmen.");
