/*
 * Sonnenbucht – Ton für alle Spielmodi: Musik, Umgebung, Schritte, Motor und kleine Geräusche
 * Die Aufnahmen liegen in assets/ton/ und stehen in assets/ton/liste.js. Fehlt eine, bleibt der bisherige Ton aus game.js.
 * Alles läuft über den vorhandenen Lautstärke-Knoten des Spiels. Taste M schaltet wie bisher nur die Musik.
 * Geladen wird erst nach dem Start und nur, was gerade gebraucht wird.
 */
(function () {
  "use strict";

  var L = window.__SB_TON_LISTE || {}, S = { puffer: {}, laeuft: {}, musik: null, wunsch: "", seit: 0, uhr: 0, px: 0, pz: 0, tempo: 0, auto: false, wasser: 99, fehler: [] };
  var g = null, A = null, C = null;

  function hat(n) { return Object.prototype.hasOwnProperty.call(L, n); }

  // Aufnahme holen und entpacken; liefert null, solange sie noch unterwegs ist
  function holen(n) {
    var p = S.puffer[n];
    if (p) return p.ton || null;
    if (!hat(n)) return null;
    p = S.puffer[n] = { ton: null };
    fetch("./assets/ton/" + L[n].datei).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (ja, nein) { C.decodeAudioData(b, ja, nein); }); })
      .then(function (t) { p.ton = t; }).catch(function (e) { S.fehler.push(n + ": " + e); });
    return null;
  }

  function quelle(n, ton, ziel) {
    var q = C.createBufferSource(), v = C.createGain();
    q.buffer = ton; v.gain.value = 0; q.connect(v); v.connect(ziel);
    if (L[n].schleife) { q.loop = true; q.loopStart = L[n].schleife[0]; q.loopEnd = L[n].schleife[1]; q.start(0, q.loopStart); }
    return { q: q, v: v };
  }

  // Schleife mit Zielpegel 0 bis 1; bei 0 wird sie ausgeblendet und beendet
  function schleife(n, pegel, rate) {
    var s = S.laeuft[n], jetzt = C.currentTime;
    if (pegel < 0.02) {
      if (s) { s.v.gain.setTargetAtTime(0, jetzt, 0.25); s.q.stop(jetzt + 1.6); delete S.laeuft[n]; }
      return;
    }
    if (!s) { var t = holen(n); if (!t) return; s = S.laeuft[n] = quelle(n, t, A.master); }
    s.v.gain.setTargetAtTime(pegel * L[n].pegel, jetzt, L[n].traege || 0.5);
    if (rate) s.q.playbackRate.setTargetAtTime(rate, jetzt, 0.1);
  }

  function einmal(n, laut) {
    if (!C || C.state !== "running") return false;
    var t = holen(n); if (!t) return false;
    var s = quelle(n, t, A.master);
    s.v.gain.value = L[n].pegel * (laut || 1); s.q.playbackRate.value = 0.96 + Math.random() * 0.08; s.q.start();
    return true;
  }

  // ---------- Ort ----------
  function land(x, z) {
    var best = null;
    g.world.city.zones.forEach(function (zn) {
      if (zn.id === "sea") return;
      for (var i = 0; i < zn.rects.length; i++) { var r = zn.rects[i]; if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ && (!best || zn.bridge)) best = zn; }
    });
    return best;
  }
  function wasserNah(x, z) {
    var R = [0, 6, 14, 28, 50];
    for (var i = 0; i < R.length; i++) for (var k = 0; k < 8; k++) if (!land(x + Math.cos(k * 0.785) * R[i], z + Math.sin(k * 0.785) * R[i])) return R[i];
    return 99;
  }

  function umgebung(x, z, nacht) {
    var o = land(x, z), id = o ? o.id : "wasser", wald = z > 262 && x > -250 && x < -50;
    var innen = id === "mainland" && !wald ? Math.max(0.35, 1 - Math.max(0, Math.abs(z) - 150) / 90) : 0;
    schleife("meer", S.wasser > 50 ? 0 : 1 - S.wasser / 62);
    schleife("stadt", (innen || (o && !wald ? 0.25 : 0)) * (1 - 0.55 * nacht));
    schleife("voegel", wald || !o ? 0 : (1 - nacht) * (id === "mainland" || id === "beach" ? 0.6 : 0.2));
    schleife("wald", wald ? 1 - 0.6 * nacht : 0);
    schleife("grillen", o ? nacht * (wald ? 1 : 0.7) : 0);
  }

  // ---------- Musik ----------
  function musik(dt, x, z, nacht) {
    var w = nacht > 0.5 && hat("musik-nacht") ? "musik-nacht" : x > 262 && x < 510 && hat("musik-strand") ? "musik-strand" : hat("musik-tag") ? "musik-tag" : "";
    if (w !== S.wunsch) { S.wunsch = w; S.seit = 0; }
    S.seit += dt;
    if (!w || (S.musik && (S.musik.n === w || S.seit < 8))) return;
    var t = holen(w); if (!t) return;
    var jetzt = C.currentTime, alt = S.musik;
    if (alt) { alt.v.gain.setTargetAtTime(0, jetzt, 1); alt.q.stop(jetzt + 6); delete S.puffer[alt.n]; }
    else { // die Rechen-Melodie aus game.js ablösen; an/aus bleibt bei toggleMusic()
      A.musicGain.disconnect(); A.musicGain = C.createGain(); A.musicGain.gain.value = A.musicOn ? 0.07 : 0; A.musicGain.connect(A.master);
    }
    S.musik = quelle(w, t, A.musicGain); S.musik.n = w;
    S.musik.v.gain.setTargetAtTime(L[w].pegel / 0.07, jetzt, 1.2);
  }

  // ---------- Schritte und Motor ----------
  function bewegung(dt, p, spielt) {
    var v = Math.hypot(p.x - S.px, p.z - S.pz) / dt; S.px = p.x; S.pz = p.z;
    if (v > 60) v = 0; // Ortswechsel, zum Beispiel ins Hotel
    S.tempo += (v - S.tempo) * 0.5;
    var o = land(p.x, p.z), geht = spielt && !p.car && S.tempo > 0.8, boden = !o ? "schwimmen" : o.id === "beach" ? "schritte-sand" : p.z > 262 ? "schritte-gras" : "schritte-stein";
    var rate = Math.max(0.85, Math.min(1.4, 0.85 + S.tempo * 0.045));
    ["schritte-stein", "schritte-sand", "schritte-gras", "schwimmen"].forEach(function (n) { schleife(n, geht && n === boden ? 1 : 0, rate); });
    if (!!p.car !== S.auto) { S.auto = !!p.car; if (spielt) einmal("autotuer"); }
  }
  // Jede Fahrzeugart hat ihren eigenen Motor; fehlt er, klingt der normale. drehen = wie stark die Tonhöhe mit dem Tempo steigt
  var MOTOREN = { motor: 0.022, "motor-sport": 0.03, "motor-van": 0.014 };
  function motor(tempo, an) {
    var t = Math.abs(tempo || 0), c = g.player.car, art = !c ? "" : c.style === "sport" || c.style === "hyper" ? "motor-sport" : c.style === "van" ? "motor-van" : "motor";
    if (art && !hat(art)) art = "motor";
    Object.keys(MOTOREN).forEach(function (n) { schleife(n, an && n === art ? Math.min(1, 0.45 + t * 0.014) : 0, Math.min(1.9, 0.85 + t * MOTOREN[n])); });
    return !!S.laeuft[art];
  }

  function anschliessen() {
    function statt(name, n) { var alt = A[name]; A[name] = function () { if (!einmal(n)) alt.apply(A, arguments); }; }
    statt("cash", "kasse"); statt("pickup", "aufheben"); statt("ui", "klick");
    var burst = A.burst, setEngine = A.setEngine;
    // swim.js macht den Platscher aus zwei Rausch-Stößen (1100 und 2600 Hz); die Aufnahme ersetzt beide
    A.burst = function (d, f) {
      if (d === 0.55 && f === 1100) S.platsch = einmal("platsch");
      if (S.platsch && ((d === 0.55 && f === 1100) || (d === 0.3 && f === 2600))) return;
      burst.apply(A, arguments);
    };
    A.setEngine = function (tempo, an) { setEngine.call(A, tempo, motor(tempo, an) ? false : an); };
    ["kasse", "aufheben", "klick", "platsch", "autotuer"].forEach(holen);
  }

  function takt() {
    if (!A) {
      g = window.__SB_GAME;
      if (!g || !g.started || !g.audio || !g.audio.ctx || !g.audio.master || !g.world) return;
      A = g.audio; C = A.ctx; S.px = g.player.x; S.pz = g.player.z; S.auto = !!g.player.car; S.uhr = C.currentTime; anschliessen();
    }
    if (C.state !== "running") return;
    var dt = C.currentTime - S.uhr; if (dt < 0.05) return;
    S.uhr = C.currentTime;
    var p = g.player, D = window.__SB_DAYNIGHT, nacht = D ? D.getNightFactor() : 0, q = p.car || p;
    bewegung(dt, { x: q.x, z: q.z, car: p.car }, g.mode === "play");
    S.nr = (S.nr || 0) + 1;
    if (S.nr % 4 === 1) { S.wasser = wasserNah(q.x, q.z); umgebung(q.x, q.z, nacht); musik(dt * 4, q.x, q.z, nacht); }
  }

  if (!Object.keys(L).length) return;
  setInterval(takt, 100);
  // Im Hintergrund still sein; nach der Rückkehr spätestens beim nächsten Tippen weiter
  function weiter() { if (C && !document.hidden && C.state !== "running") C.resume().catch(function () {}); }
  document.addEventListener("visibilitychange", function () { if (C && document.hidden) C.suspend().catch(function () {}); else weiter(); });
  window.addEventListener("pointerdown", weiter, { passive: true });
  window.addEventListener("keydown", weiter);
  window.__SB_TON = { stand: S, einmal: einmal, holen: holen };
})();
