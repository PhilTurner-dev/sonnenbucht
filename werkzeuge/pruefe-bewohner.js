// Prüft alle Bewohner in assets/bewohner/ und ob index.html sie lädt: node werkzeuge/pruefe-bewohner.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const wurzel = path.join(__dirname, ".."), ordner = path.join(wurzel, "assets/bewohner"), dateien = fs.readdirSync(ordner).filter((f) => f.endsWith(".js"));

// Die Spieldateien laufen hier ohne Spiel: nur ihre Listen werden gebraucht
const window = { addEventListener() {}, __SB_HOUSES: {} };
const welt = vm.createContext({ window, document: { getElementById: () => null }, localStorage: { getItem: () => null }, setTimeout() {}, console, CustomEvent: function () {} });
const lade = (f) => vm.runInContext(fs.readFileSync(f, "utf8"), welt, { filename: f });
["life-mode.js", "figur.js"].forEach((f) => lade(path.join(wurzel, "assets", f)));
dateien.forEach((f) => lade(path.join(ordner, f)));
lade(path.join(wurzel, "assets/bewohner.js"));

const d = window.__SB_LIFE.daten, aussehen = { stil: ["rund", "klotz", "anime"] };
window.__SB_FIGUR.auswahl().forEach(([k, werte]) => { aussehen[k] = typeof werte[0] === "number" ? null : werte.map((w) => w[0]); });
const fehler = window.SB_BEWOHNER_PRUEFE(window.SB_BEWOHNER_DATEN, { essen: d.ESSEN.map((e) => e.id), orte: Object.keys(d.ORTE), ereignisse: window.SB_BEWOHNER_EREIGNISSE, aussehen });
const html = fs.readFileSync(path.join(wurzel, "index.html"), "utf8");
dateien.forEach((f) => { if (!html.includes("./assets/bewohner/" + f)) fehler.push(f + ": fehlt in index.html"); });
if (fehler.length) { console.error(fehler.join("\n")); process.exit(1); }
console.log(window.SB_BEWOHNER_DATEN.length + " Bewohner geprüft, alles in Ordnung.");
