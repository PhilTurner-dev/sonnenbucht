// Sucht in Dateien und neuen Commits nach persönlichen Daten: node werkzeuge/pruefe-daten.js [Vergleichsstand]
// Gefunden werden E-Mail-Adressen, Benutzerordner und Links auf private Arbeitsbereiche. Namen erkennt das Skript nicht,
// darauf muss weiterhin ein Mensch oder Claude achten.
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const wurzel = path.join(__dirname, ".."), git = (...a) => execFileSync("git", a, { cwd: wurzel, encoding: "utf8", maxBuffer: 1 << 26 });
const MAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
const ERLAUBT = /@users\.noreply\.github\.com$|^noreply@(github|anthropic)\.com$/i;
const PRIVAT = [[/(?:\/Users\/|\/home\/|C:\\Users\\)[\w.-]+/i, "Benutzerordner"], [/claude\.ai\/(?:code\/)?(?:project|session|chat)/i, "Link auf einen privaten Arbeitsbereich"]];
const fehler = [];

// Die Fundstelle wird genannt, der Fund selbst nicht: Das Protokoll ist öffentlich.
function pruefe(wo, text) {
  if ((text.match(MAIL) || []).some((m) => !ERLAUBT.test(m))) fehler.push(wo + ": E-Mail-Adresse");
  PRIVAT.forEach(([muster, was]) => { if (muster.test(text)) fehler.push(wo + ": " + was); });
}

git("ls-files", "-z", "--cached", "--others", "--exclude-standard").split("\0").filter(Boolean).forEach((f) => {
  const voll = path.join(wurzel, f);
  if (f === "werkzeuge/pruefe-daten.js" || !fs.existsSync(voll)) return;
  pruefe(f, f);
  const inhalt = fs.readFileSync(voll);
  if (!inhalt.includes(0)) pruefe(f, inhalt.toString("utf8"));
});

const basis = process.argv[2];
if (basis) git("log", "--no-merges", "--format=%h%x1f%ae %ce%x1f%B%x1e", basis + "..HEAD").split("\x1e").map((c) => c.trim()).filter(Boolean).forEach((c) => {
  const [id, adressen, text] = c.split("\x1f");
  if (adressen.split(" ").some((a) => !ERLAUBT.test(a))) fehler.push("Commit " + id + ": private E-Mail-Adresse als Autor");
  pruefe("Commit " + id, text);
});

if (fehler.length) { console.error("Persönliche Daten gefunden:\n" + [...new Set(fehler)].join("\n")); process.exit(1); }
console.log("Keine persönlichen Daten gefunden.");
