// Startet das Spiel in einem unsichtbaren Browser und prüft alle drei Modi: node werkzeuge/pruefe-spiel.js
// Nur ein Teil: node werkzeuge/pruefe-spiel.js Leben. Braucht Playwright. Geprüft wird in Handygröße, der Leben-Modus zusätzlich am Computer.
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), os = require("os");
const { chromium } = require("playwright");
const wurzel = path.join(__dirname, "..");

// Zeichenaufrufe an der Startstelle (samt Schatten). Wird eine Grenze gerissen, zuerst sparen: gleiche Teile bündeln,
// Fernes ausblenden. Die Grenze nur bewusst anheben, denn jeder Aufruf kostet auf dem iPhone Tempo.
const GRENZE = { gut: 1000, boese: 1000, leben: 650 };
const KARTE = { gut: "#sb-gp2-good", boese: "#sb-gp2-bad", leben: "#sb-life-card" };
const HANDY = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, COMPUTER = { viewport: { width: 1280, height: 720 } };
const MENSCH = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const BEISPIEL = JSON.parse(fs.readFileSync(path.join(__dirname, "spielstand-leben.json"), "utf8"));
const TYP = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp" };

const server = http.createServer((q, a) => {
  const datei = path.join(wurzel, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!datei.startsWith(path.resolve(wurzel) + path.sep) || !fs.existsSync(datei) || !fs.statSync(datei).isFile()) { a.writeHead(404); a.end(); return; }
  a.writeHead(200, { "Content-Type": TYP[path.extname(datei)] || "application/octet-stream" });
  fs.createReadStream(datei).pipe(a);
});

// Nur auf den Beginn des Ladens warten: Das Spiel baut die Welt manchmal schon vor dem load-Ereignis auf, und das dauert
// auf langsamen Rechnern länger als die 30 Sekunden von Playwright. Ob alles fertig ist, prüft starte() mit eigener Frist.
const LADEN = { waitUntil: "commit" };

async function oeffne(browser, adresse, geraet, stand) {
  const kontext = await browser.newContext(geraet), seite = await kontext.newPage(), fehler = [];
  seite.on("pageerror", (e) => fehler.push("Fehler im Code: " + e.message));
  // Die Spielteile fangen eigene Fehler ab und melden sie als Warnung mit "Sonnenbucht"
  seite.on("console", (m) => { if (m.type() === "error" || (m.type() === "warning" && m.text().startsWith("Sonnenbucht"))) fehler.push("Konsole: " + m.text()); });
  seite.on("request", (r) => { if (!r.url().startsWith(adresse) && !/^(data|blob):/.test(r.url())) fehler.push("Zugriff nach außen: " + new URL(r.url()).host); });
  seite.on("response", (r) => { if (r.status() >= 400) fehler.push("Datei fehlt: " + new URL(r.url()).pathname); });
  if (stand) await kontext.addInitScript((s) => { if (!sessionStorage.getItem("gesetzt")) { sessionStorage.setItem("gesetzt", "1"); Object.keys(s).forEach((k) => localStorage.setItem(k, s[k])); } }, stand);
  await seite.goto(adresse, LADEN);
  return { seite, fehler, kontext };
}

async function starte(seite, modus) {
  await seite.waitForFunction((k) => window.__SB_GAME && window.__PERF && window.__PERF.installed && document.querySelector(k), KARTE[modus], { timeout: 90000 });
  await seite.evaluate((k) => {
    document.querySelector(k).click();
    document.getElementById("start-btn").click();
    const los = document.getElementById("sb-figur-los");
    if (los) los.click();
  }, KARTE[modus]);
  await seite.waitForFunction(() => window.__SB_GAME.mode === "play", null, { timeout: 30000 });
}

const FAELLE = {
  async modus(browser, adresse, modus, geraet) {
    const { seite, fehler, kontext } = await oeffne(browser, adresse, geraet);
    await starte(seite, modus);
    const e = await seite.evaluate(async () => {
      const g = window.__SB_GAME, bilder = g.frames, info = g.renderer.info;
      const ende = Date.now() + 60000;
      while (g.frames < bilder + 5 && Date.now() < ende) await new Promise((r) => setTimeout(r, 50));
      const laeuft = g.frames >= bilder + 5, vorher = info.autoReset;
      info.autoReset = false; info.reset(); g.composer.render();
      const aufrufe = info.render.calls; info.autoReset = vorher;
      const x = g.player.x, z = g.player.z;
      let weg = 0;
      // Eine Richtung kann verbaut sein, deshalb alle vier versuchen
      for (const taste of ["KeyW", "KeyS", "KeyA", "KeyD"]) {
        g.keys.add(taste); for (let i = 0; i < 10; i++) g.sim(0.05); g.keys.delete(taste);
        weg = Math.max(weg, Math.hypot(g.player.x - x, g.player.z - z));
      }
      return { laeuft, aufrufe, weg, leben: !!(window.__SB_LIFE && window.__SB_LIFE.aktiv()), bildfehler: g.renderError };
    });
    if (!e.laeuft) fehler.push("Das Bild bleibt stehen");
    if (e.bildfehler) fehler.push("Fehler beim Zeichnen: " + e.bildfehler);
    if (e.weg < 0.5) fehler.push("Die Figur kann nicht laufen");
    if (e.leben !== (modus === "leben")) fehler.push("Es läuft der falsche Modus");
    if (e.aufrufe > GRENZE[modus]) fehler.push("Zu viele Zeichenaufrufe: " + e.aufrufe + ", erlaubt sind " + GRENZE[modus]);
    await kontext.close();
    return { fehler, info: e.aufrufe + " von " + GRENZE[modus] + " Zeichenaufrufen" };
  },

  // Ein gespeichertes Leben muss vollständig wiederkommen, auch nach dem Neuladen
  async standLeben(browser, adresse) {
    const { seite, fehler, kontext } = await oeffne(browser, adresse, HANDY, { sb_life_v1: JSON.stringify(BEISPIEL) });
    for (const mal of ["beim Laden", "nach dem Neuladen"]) {
      await starte(seite, "leben");
      const stand = await seite.evaluate(() => window.__SB_LIFE.stand());
      Object.keys(BEISPIEL).forEach((k) => { if (!gleich(BEISPIEL[k], stand[k])) fehler.push("Spielstand verliert „" + k + "“ " + mal); });
      Object.keys(stand).forEach((k) => { if (!(k in BEISPIEL)) fehler.push("„" + k + "“ ist neu im Spielstand. Bitte ein Beispiel in werkzeuge/spielstand-leben.json ergänzen"); });
      if (mal === "beim Laden") await seite.reload(LADEN);
    }
    await kontext.close();
    return { fehler };
  },

  async standGut(browser, adresse) {
    const { seite, fehler, kontext } = await oeffne(browser, adresse, HANDY);
    await starte(seite, "gut");
    const geld = await seite.evaluate(() => { window.__SUN.money(1234); return window.__SB_GAME.save.money; });
    await seite.reload(LADEN);
    await starte(seite, "gut");
    if (await seite.evaluate(() => window.__SB_GAME.save.money) !== geld) fehler.push("Das Geld ist nach dem Neuladen weg");
    await kontext.close();
    return { fehler };
  },

  // Unter einer erfundenen Adresse gibt sich die Seite als veröffentlicht aus. Das Ziel der Messung ist nachgestellt, es geht nichts hinaus.
  async messung(browser, adresse) {
    const fehler = [], online = "https://pruefung.github.io/";
    // Der Prüfbrowser gibt sich als Handy eines Menschen aus, sonst zählt die Messung ihn als Programm
    const besuche = async (kennung, mensch) => {
      const kontext = await browser.newContext({ ...HANDY, userAgent: kennung }), seite = await kontext.newPage(), pakete = [];
      if (mensch) await kontext.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
      seite.on("pageerror", (e) => fehler.push("Fehler im Code: " + e.message));
      await kontext.route("**/*", async (r) => {
        const url = r.request().url();
        if (url === "https://eu.i.posthog.com/batch/") { pakete.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 200, body: "{}" }); }
        if (!url.startsWith(online)) { fehler.push("Zugriff nach außen: " + new URL(url).host); return r.abort(); }
        const a = await r.fetch({ url: adresse + url.slice(online.length) });
        if (!url.includes("assets/messung.js")) return r.fulfill({ response: a });
        return r.fulfill({ response: a, body: (await a.text()).replace(/SCHLUESSEL = "[^"]*"/, 'SCHLUESSEL = "phc_pruefung"') });
      });
      await seite.goto(online, LADEN);
      await seite.waitForSelector("#sb-messung", { state: "attached" });
      return { kontext, seite, pakete, verlasse: () => seite.evaluate(() => window.dispatchEvent(new Event("pagehide"))) };
    };

    // Abrufe durch Programme zählen genau einmal und nie als Spieler, auch wenn das Programm ins Spiel geht
    for (const [art, kennung, mensch] of [["erkannt", "Mozilla/5.0 (compatible; Googlebot/2.1)", true], ["erkannt", MENSCH, false], ["ohne Eingabe", MENSCH, true]]) {
      const b = await besuche(kennung, mensch);
      if (art === "erkannt") { await starte(b.seite, "gut"); await b.seite.mouse.click(400, 100); await b.seite.waitForTimeout(3000); }
      await b.verlasse(); await b.verlasse(); await b.seite.waitForTimeout(500);
      const gesendet = b.pakete.flatMap((p) => p.batch).map((e) => e.event + " " + e.properties.art).join(", ");
      if (gesendet !== "abruf " + art) fehler.push("Abruf „" + art + "“ falsch gezählt: " + (gesendet || "nichts"));
      if (await b.seite.evaluate(() => localStorage.getItem("sb_messung_nr"))) fehler.push("Ein Abruf bekommt eine bleibende Zufallsnummer");
      await b.kontext.close();
    }

    const { kontext, seite, pakete, verlasse } = await besuche(MENSCH, true);
    await starte(seite, "leben");
    await seite.mouse.click(400, 100);
    await seite.waitForTimeout(6000);
    await verlasse(); await seite.waitForTimeout(1000);
    const ereignisse = pakete.flatMap((p) => p.batch);
    if (ereignisse.some((e) => e.event === "abruf")) fehler.push("Ein Spieler zählt als Abruf");
    if (!ereignisse.some((e) => e.event === "spielstart" && e.properties.modus === "Leben")) fehler.push("Der Spielstart wird nicht gezählt");
    if (!ereignisse.some((e) => e.event === "spielzeit" && e.properties.ort && e.properties.sekunden > 0)) fehler.push("Die Spielzeit wird nicht gezählt");
    const erlaubt = ["$process_person_profile", "$geoip_disable", "modus", "ort", "tun", "sekunden"];
    ereignisse.forEach((e) => Object.keys(e.properties).forEach((k) => { if (!erlaubt.includes(k)) fehler.push("Die Messung sendet zu viel: " + k); }));
    const nummern = new Set(ereignisse.map((e) => e.distinct_id)), gemerkt = () => seite.evaluate(() => localStorage.getItem("sb_messung_nr"));
    if (nummern.size !== 1 || !(await gemerkt() || "").startsWith([...nummern][0] + "|")) fehler.push("Die Zufallsnummer bleibt nicht gleich");
    const vorher = pakete.length;
    await seite.evaluate(() => document.querySelector("#sb-messung button").click());
    await seite.mouse.click(400, 100);
    await seite.waitForTimeout(3000);
    await verlasse(); await seite.waitForTimeout(500);
    if (pakete.length !== vorher) fehler.push("Nach dem Ausschalten wird weiter gesendet");
    if (await gemerkt()) fehler.push("Nach dem Ausschalten bleibt die Zufallsnummer gespeichert");
    await kontext.close();
    return { fehler, info: ereignisse.length + " Ereignisse" };
  },

  // Unlesbare Spielstände dürfen den Start nicht verhindern
  async standKaputt(browser, adresse) {
    const { seite, fehler, kontext } = await oeffne(browser, adresse, HANDY, { sb_life_v1: "{kaputt", "sonnenbucht-save-v1": "[1", sb_figur_v1: "null" });
    await starte(seite, "leben");
    await kontext.close();
    return { fehler };
  }
};

// Alles aus dem Beispiel muss da sein, zusätzliche Felder sind erlaubt
function gleich(soll, ist) {
  if (soll === null || typeof soll !== "object") return soll === ist;
  if (!ist || typeof ist !== "object" || Array.isArray(soll) !== Array.isArray(ist)) return false;
  if (Array.isArray(soll) && soll.length !== ist.length) return false;
  return Object.keys(soll).every((k) => gleich(soll[k], ist[k]));
}

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const adresse = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const liste = [
    ["Gut, Handy", "modus", "gut", HANDY], ["Böse, Handy", "modus", "boese", HANDY], ["Leben, Handy", "modus", "leben", HANDY], ["Leben, Computer", "modus", "leben", COMPUTER],
    ["Spielstand Leben", "standLeben"], ["Spielstand Gut", "standGut"], ["Kaputter Spielstand", "standKaputt"], ["Messung", "messung"]
  ].filter((f) => f[0].includes(process.argv[2] || ""));
  if (!liste.length) throw new Error("Keine Prüfung heißt so: " + process.argv[2]);
  let schlecht = 0;
  async function arbeite() {
    for (let f; (f = liste.shift());) {
      let e;
      try { e = await FAELLE[f[1]](browser, adresse, f[2], f[3]); } catch (x) { e = { fehler: ["Abbruch: " + x.message.split("\n")[0]] }; }
      const fehler = [...new Set(e.fehler)];
      if (fehler.length) schlecht++;
      console.log((fehler.length ? "✗ " : "✓ ") + f[0] + (e.info ? " (" + e.info + ")" : "") + fehler.map((x) => "\n    " + x).join(""));
    }
  }
  await Promise.all(Array.from({ length: Math.max(2, os.cpus().length - 1) }, arbeite));
  await browser.close(); server.close();
  if (schlecht) { console.error(schlecht + " Prüfungen nicht bestanden."); process.exit(1); }
  console.log("Alle Prüfungen bestanden.");
})().catch((e) => { console.error(e); process.exit(1); });
