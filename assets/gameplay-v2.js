/*
 * Sonnenbucht – Gameplay v2: Gut oder Böse, Bankraub, Polizei-Jagd und Sonnenbucht-Gefängnis
 * Eigenständiges Modul. Ändert keine anderen Dateien.
 * Zugriff nur über window.__SB_GAME (Spielinstanz) und __THREE_DEVTOOLS__ (nur ergänzt, nie ersetzt).
 * Umschlossene Instanz-Methoden (Original wird immer weiter aufgerufen):
 *   sim, interact, nearestCar, die, deliver, hud.update, hud.drawMinimap
 * Bank: nutzt automatisch city.places "sb-bank" (Bank-Modul), sonst einen temporären Bank-Schalter bei x -10 / z 10.5.
 * Altersgerecht: Arcade-Stil, keine realistische Gewalt; Verhaftung = Teleport ins Gefängnis.
 */
(function () {
  "use strict";

  // ---------- three.js-Hook (vorhandene Handler bleiben erhalten) ----------
  var hookedScene = null;
  (function hookDevtools() {
    var prev = window.__THREE_DEVTOOLS__;
    var target = prev && typeof prev.addEventListener === "function" ? prev : new EventTarget();
    target.addEventListener("observe", function (ev) {
      var d = ev && ev.detail;
      if (d && d.isScene && !hookedScene) hookedScene = d;
    });
    if (target !== prev) window.__THREE_DEVTOOLS__ = target;
  })();

  // ---------- Konstanten ----------
  var GROUND = 0.225;
  var LS_ALIGN = "sb_alignment", LS_SIREN = "sb_siren";
  var TEMP_BANK = { x: -10, z: 10.5 };
  var ROB_LOOT = 500, ROB_TIME = 3, ROB_COOLDOWN = 40;
  var ESCAPE_DIST = 85, ESCAPE_TIME = 19, ARREST_DIST = 7, ARREST_TIME = 2.5, ARREST_FINE = 100;
  // Zeiten (Sekunden Spielzeit); für die automatische Prüfung im Headless-Browser verkürzbar
  var CFG = { robTime: ROB_TIME, escapeTime: ESCAPE_TIME, arrestTime: ARREST_TIME };
  // Gefängnis am nördlichen Rand des Hafens (freie Betonfläche, kein Verkehr, steht vollständig auf Land)
  var PR = { x0: 588, x1: 640, z0: -127, z1: -81 };
  var CELL = { x0: 610.2, x1: 617.8, z0: -126.5, z1: -116 };
  var VENT = { x: 614, z: -125.7 };
  var VENT_OUT = { x: 606, z: -113.2 };
  var CARD = { x: 628, z: -104 };
  var TUNNEL = { x: 593.2, z: -100 };
  var TUNNEL_OUT = { x: 583.6, z: -100 };
  var GATE = { x0: 610, x1: 618, z: -81 };
  var ESC_CARS = [
    { x: 575, z: -104, yaw: 0, color: 0xffb21a },
    { x: 626, z: -72.5, yaw: Math.PI / 2, color: 0x23c4a8 }
  ];

  var S = {
    game: null, installed: false,
    alignment: readLS(LS_ALIGN) === "boese" ? "boese" : (readLS(LS_ALIGN) === "gut" ? "gut" : "gut"),
    sirenOn: readLS(LS_SIREN) !== "off",
    wanted: 0, escapeT: 0, arrestT: 0, policeLostT: 0,
    robCount: 0, robCd: 0, robbing: null,
    police: [], policeRespawnT: 0,
    inPrison: false, grateOpen: false, cardTaken: false, gateOpen: false, gateAnim: 0, tunnelUsed: false,
    escapes: 0, arrests: 0, lastEscapeRoute: "",
    bank: { x: TEMP_BANK.x, z: TEMP_BANK.z, source: "temp" },
    blinkT: 0, myPrompt: "", log: []
  };
  window.__SB_GP2 = S;

  function readLS(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function writeLS(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function toast(t) { try { S.game.hud.toast(t); } catch (e) {} }
  function note(t) { S.log.push(t); if (S.log.length > 40) S.log.shift(); }
  function focusOf(g) { return g.player.car ? g.player.car : g.player; }
  function playing(g) { return g && g.started && g.mode === "play"; }

  // ---------- Audio (WebAudio, erst nach einer Nutzer-Geste) ----------
  var AC = null, sirenNodes = null;
  function ensureAudio() {
    if (AC) { if (AC.state === "suspended") { try { AC.resume(); } catch (e) {} } return AC; }
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { AC = new C(); } catch (e) { AC = null; }
    return AC;
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    window.addEventListener(ev, function () { ensureAudio(); }, { passive: true });
  });
  function beep(freq, t0, dur, type, vol) {
    var ac = AC; if (!ac) return;
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "square"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function alarmSound() {
    var ac = ensureAudio(); if (!ac) return;
    var t = ac.currentTime + 0.02;
    for (var i = 0; i < 10; i++) beep(i % 2 ? 660 : 880, t + i * 0.16, 0.14, "square", 0.045);
  }
  function chime(up) {
    var ac = ensureAudio(); if (!ac) return;
    var t = ac.currentTime + 0.02, f = up ? [523, 659, 784, 1047] : [440, 330, 262];
    f.forEach(function (fr, i) { beep(fr, t + i * 0.11, 0.18, "triangle", 0.06); });
  }
  function setSiren(active) {
    var want = active && S.sirenOn && !document.hidden;
    if (want && !sirenNodes) {
      var ac = ensureAudio(); if (!ac) return;
      var o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
      o.type = "triangle"; o.frequency.value = 720;
      lfo.type = "sine"; lfo.frequency.value = 0.55; lg.gain.value = 170;
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.value = 0.0001; g.gain.setTargetAtTime(0.022, ac.currentTime, 0.3);
      o.connect(g); g.connect(ac.destination);
      o.start(); lfo.start();
      sirenNodes = { o: o, lfo: lfo, g: g };
    } else if (!want && sirenNodes) {
      var n = sirenNodes; sirenNodes = null;
      try {
        n.g.gain.setTargetAtTime(0.0001, AC.currentTime, 0.15);
        n.o.stop(AC.currentTime + 0.6); n.lfo.stop(AC.currentTime + 0.6);
      } catch (e) {}
    }
  }

  // ---------- 3D-Bausteine (geklont aus der Szene, kein eigener three.js-Import) ----------
  function findProtos(scene) {
    var p = {};
    scene.traverse(function (o) {
      if (o.type === "Group" && !p.group) p.group = o;
      if (!o.geometry || o.isInstancedMesh) return;
      var t = o.geometry.type, m = o.material;
      if (!m || Array.isArray(m)) return;
      if (t === "BoxGeometry" && m.type === "MeshLambertMaterial" && !p.box) p.box = o;
      if (t === "CylinderGeometry" && !p.cyl) p.cyl = o;
      if (t === "PlaneGeometry" && m.map && m.map.isCanvasTexture && !p.plane) p.plane = o;
    });
    return p;
  }
  function Builder(protos) { this.p = protos; this.mats = {}; }
  Builder.prototype.mat = function (color, emissive, ei) {
    var key = color + "|" + (emissive || 0) + "|" + (ei || 0);
    if (!this.mats[key]) {
      var m = this.p.box.material.clone();
      m.map = null; m.color.setHex(color);
      if (m.emissive) { m.emissive.setHex(emissive || 0); m.emissiveIntensity = emissive ? (ei || 1) : 1; }
      m.transparent = false; m.opacity = 1;
      this.mats[key] = m;
    }
    return this.mats[key];
  };
  Builder.prototype.ownMat = function (color, emissive, ei) {
    var m = this.p.box.material.clone();
    m.map = null; m.color.setHex(color);
    if (m.emissive) { m.emissive.setHex(emissive || 0); m.emissiveIntensity = ei || 1; }
    m.transparent = false; m.opacity = 1;
    return m;
  };
  Builder.prototype.group = function (parent, x, y, z, ry) {
    var g = new this.p.group.constructor();
    g.position.set(x || 0, y || 0, z || 0); g.rotation.y = ry || 0;
    if (parent) parent.add(g);
    return g;
  };
  Builder.prototype.box = function (parent, w, h, d, x, y, z, mat, shadow) {
    var o = this.p.box.clone(false);
    o.geometry = this.p.box.geometry; o.material = mat;
    o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(w, h, d);
    o.castShadow = shadow !== false; o.receiveShadow = true; o.name = "";
    parent.add(o);
    return o;
  };
  Builder.prototype.cyl = function (parent, r, h, x, y, z, mat) {
    var src = this.p.cyl || this.p.box;
    var o = src.clone(false);
    o.material = mat; o.position.set(x, y, z); o.rotation.set(0, 0, 0);
    if (src.geometry.type === "CylinderGeometry") {
      var pr = src.geometry.parameters || { radiusTop: 1, height: 1 };
      o.scale.set(r / (pr.radiusTop || 1), h / (pr.height || 1), r / (pr.radiusTop || 1));
    } else o.scale.set(r * 2, h, r * 2);
    o.castShadow = true; o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  Builder.prototype.texture = function (w, h, draw) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    var proto = this.p.plane.material.map;
    var t = new proto.constructor(c);
    t.colorSpace = proto.colorSpace; t.wrapS = proto.wrapS; t.wrapT = proto.wrapT;
    t.minFilter = proto.minFilter; t.magFilter = proto.magFilter; t.anisotropy = 4;
    t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };
  // Schild-Ebene; Front zeigt in lokales +Z
  Builder.prototype.sign = function (parent, w, h, x, y, z, tex, ry) {
    var o = this.p.plane.clone(false);
    var m = this.p.plane.material.clone();
    m.map = tex; m.color.setHex(0xffffff); m.transparent = false; m.opacity = 1;
    m.toneMapped = false; m.fog = false;
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
    o.material = m; o.position.set(x, y, z); o.rotation.set(0, ry || 0, 0);
    var pp = this.p.plane.geometry.parameters || { width: 1, height: 1 };
    o.scale.set(w / (pp.width || 1), h / (pp.height || 1), 1);
    o.castShadow = false; o.receiveShadow = false; o.renderOrder = 2;
    parent.add(o);
    return o;
  };

  var FONT = "'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
  function fitFont(ctx, text, weight, px, maxW) {
    var size = px;
    do { ctx.font = weight + " " + size + "px " + FONT; if (ctx.measureText(text).width <= maxW) break; size -= 2; } while (size > 10);
    return size;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---------- Kollision ----------
  function rebuildGrid(g) {
    if (g.grid && typeof g.grid.constructor === "function") {
      try { g.grid = new g.grid.constructor(g.world.city.boxes); } catch (e) { console.warn("Sonnenbucht Gameplay v2: Kollision", e); }
    }
  }
  function addSolids(g, list) { list.forEach(function (s) { g.world.city.boxes.push(s); }); rebuildGrid(g); }
  function removeSolid(g, s) {
    var b = g.world.city.boxes, i = b.indexOf(s);
    if (i >= 0) { b.splice(i, 1); rebuildGrid(g); }
  }

  // ---------- Gefängnis ----------
  var PRISON = { root: null, grate: null, card: null, cardGlow: null, gate: null, gateSolid: null, crates: [], tunnelHole: null, spot: null, ventOut: null };

  function buildPrison(B, g, scene) {
    var root = B.group(null, 0, 0, 0, 0); root.name = "sb-gp2-prison";
    var concrete = B.mat(0xcfc6b6), concreteDark = B.mat(0xa79d8d), trim = B.mat(0xf2ede4);
    var floor = B.mat(0x8f949a), steel = B.mat(0x4b5563), wire = B.mat(0x2b2f36), dark = B.mat(0x1c2028);
    var orange = B.mat(0xff8a1f, 0xff6a00, 0.25);
    var H = 4.6, solids = [];
    var cx = (PR.x0 + PR.x1) / 2, cz = (PR.z0 + PR.z1) / 2, W = PR.x1 - PR.x0, D = PR.z1 - PR.z0;
    // Hofboden
    B.box(root, W - 1, 0.06, D - 1, cx, GROUND + 0.03, cz, floor, false);
    // Basketball-Linien im Hof (helle Streifen)
    B.box(root, 14, 0.07, 0.18, 624, GROUND + 0.04, -96, trim, false);
    B.box(root, 0.18, 0.07, 10, 624, GROUND + 0.04, -96, trim, false);
    function wall(x0, x1, z0, z1, h) {
      var w = x1 - x0, d = z1 - z0;
      B.box(root, w, h, d, (x0 + x1) / 2, GROUND + h / 2, (z0 + z1) / 2, concrete);
      B.box(root, w + 0.2, 0.25, d + 0.2, (x0 + x1) / 2, GROUND + h + 0.12, (z0 + z1) / 2, concreteDark);
      solids.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h: h });
      // Stacheldraht: Pfosten + Spirale (Zickzack) obenauf
      var len = Math.max(w, d), along = w >= d, n = Math.max(2, Math.round(len / 2.6));
      for (var i = 0; i <= n; i++) {
        var t = i / n, px = along ? x0 + w * t : (x0 + x1) / 2, pz = along ? (z0 + z1) / 2 : z0 + d * t;
        B.box(root, 0.08, 0.9, 0.08, px, GROUND + h + 0.65, pz, wire, false);
        if (i < n) {
          var nx = along ? x0 + w * (i + 0.5) / n : px, nz = along ? pz : z0 + d * (i + 0.5) / n;
          var seg = len / n;
          var a = B.box(root, along ? seg * 1.05 : 0.05, 0.05, along ? 0.05 : seg * 1.05, nx, GROUND + h + 0.95, nz, wire, false);
          if (along) a.rotation.z = (i % 2 ? 0.35 : -0.35); else a.rotation.x = (i % 2 ? 0.35 : -0.35);
          var b2 = B.box(root, along ? seg * 1.05 : 0.05, 0.05, along ? 0.05 : seg * 1.05, nx, GROUND + h + 0.55, nz, wire, false);
          if (along) b2.rotation.z = (i % 2 ? -0.35 : 0.35); else b2.rotation.x = (i % 2 ? -0.35 : 0.35);
        }
      }
    }
    // Außenmauern
    wall(PR.x0 - 0.5, PR.x1 + 0.5, PR.z0 - 0.5, PR.z0 + 0.5, H);           // Nord
    wall(PR.x0 - 0.5, PR.x0 + 0.5, PR.z0 + 0.5, PR.z1 - 0.5, H);           // West
    wall(PR.x1 - 0.5, PR.x1 + 0.5, PR.z0 + 0.5, PR.z1 - 0.5, H);           // Ost
    wall(PR.x0 - 0.5, GATE.x0, PR.z1 - 0.5, PR.z1 + 0.5, H);               // Süd links
    wall(GATE.x1, PR.x1 + 0.5, PR.z1 - 0.5, PR.z1 + 0.5, H);               // Süd rechts
    // Warnstreifen an der Außenseite der Südmauer
    for (var s = 0; s < 8; s++) {
      B.box(root, 0.9, 0.5, 0.06, PR.x0 + 2 + s * 2.6, GROUND + 0.6, PR.z1 + 0.54, s % 2 ? dark : B.mat(0xffd21a), false);
      B.box(root, 0.9, 0.5, 0.06, GATE.x1 + 2 + s * 2.6, GROUND + 0.6, PR.z1 + 0.54, s % 2 ? dark : B.mat(0xffd21a), false);
    }
    // Torpfeiler + Torbalken
    B.box(root, 1.2, H + 1.4, 1.4, GATE.x0 - 0.6, GROUND + (H + 1.4) / 2, PR.z1, concreteDark);
    B.box(root, 1.2, H + 1.4, 1.4, GATE.x1 + 0.6, GROUND + (H + 1.4) / 2, PR.z1, concreteDark);
    B.box(root, GATE.x1 - GATE.x0 + 2.4, 1.0, 1.2, (GATE.x0 + GATE.x1) / 2, GROUND + H + 0.9, PR.z1, concreteDark);
    // Schild „SONNENBUCHT GEFÄNGNIS“ (außen über dem Tor und innen)
    var tex = B.texture(1024, 200, function (ctx, w, h) {
      ctx.fillStyle = "#1d2430"; rr(ctx, 0, 0, w, h, 18); ctx.fill();
      ctx.strokeStyle = "#ffb21a"; ctx.lineWidth = 10; rr(ctx, 10, 10, w - 20, h - 20, 14); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      fitFont(ctx, "SONNENBUCHT GEFÄNGNIS", "900", 96, w - 80);
      ctx.fillText("SONNENBUCHT GEFÄNGNIS", w / 2, h / 2 + 4);
    });
    B.sign(root, 11, 2.15, (GATE.x0 + GATE.x1) / 2, GROUND + H + 2.55, PR.z1 + 0.62, tex, 0);
    B.box(root, 11.3, 2.4, 0.2, (GATE.x0 + GATE.x1) / 2, GROUND + H + 2.55, PR.z1 + 0.5, dark, false);
    B.box(root, 0.2, 1.4, 0.2, GATE.x0 + 0.4, GROUND + H + 1.2, PR.z1 + 0.5, steel, false);
    B.box(root, 0.2, 1.4, 0.2, GATE.x1 - 0.4, GROUND + H + 1.2, PR.z1 + 0.5, steel, false);
    B.sign(root, 9, 1.75, (GATE.x0 + GATE.x1) / 2, GROUND + H + 2.55, PR.z1 + 0.38, tex, Math.PI);
    // Haupttor (Gitter, schiebt sich beim Öffnen zur Seite)
    var gate = B.group(root, (GATE.x0 + GATE.x1) / 2, GROUND, PR.z1, 0);
    var gw = GATE.x1 - GATE.x0;
    B.box(gate, gw, 0.22, 0.24, 0, 0.3, 0, steel);
    B.box(gate, gw, 0.22, 0.24, 0, H - 0.3, 0, steel);
    B.box(gate, gw, 0.18, 0.2, 0, H / 2, 0, steel);
    for (var gi = 0; gi <= 14; gi++) B.box(gate, 0.1, H - 0.2, 0.1, -gw / 2 + gi * gw / 14, H / 2, 0, steel);
    PRISON.gate = gate;
    PRISON.gateSolid = { minX: GATE.x0, maxX: GATE.x1, minZ: PR.z1 - 0.4, maxZ: PR.z1 + 0.4, h: H };
    solids.push(PRISON.gateSolid);

    // Zellentrakt an der Nordmauer
    var ch = 4.2;
    var cellTex = B.texture(512, 256, function (ctx, w, h) {
      ctx.fillStyle = "#2a2f38"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#3a414c"; ctx.fillRect(18, 30, w - 36, h - 30);
      ctx.fillStyle = "#8b96a6";
      for (var i = 0; i < 13; i++) ctx.fillRect(22 + i * ((w - 44) / 12) - 4, 26, 8, h - 26);
      ctx.fillRect(14, 22, w - 28, 10); ctx.fillRect(14, h / 2, w - 28, 8);
      ctx.fillStyle = "#ffb21a"; ctx.font = "800 26px " + FONT; ctx.textAlign = "left"; ctx.fillText("", 24, 20);
    });
    function block(x0, x1) {
      B.box(root, x1 - x0, ch, CELL.z1 - (PR.z0 + 0.5), (x0 + x1) / 2, GROUND + ch / 2, (PR.z0 + 0.5 + CELL.z1) / 2, B.mat(0xe7ddd0));
      B.box(root, x1 - x0 + 0.3, 0.3, CELL.z1 - PR.z0 + 0.2, (x0 + x1) / 2, GROUND + ch + 0.15, (PR.z0 + CELL.z1) / 2, B.mat(0x7a8592));
      solids.push({ minX: x0, maxX: x1, minZ: PR.z0 + 0.5, maxZ: CELL.z1, h: ch });
      // Zellen-Fronten mit Gittern (Bild auf der Fassade)
      var n = Math.floor((x1 - x0) / 4.4);
      for (var i = 0; i < n; i++) {
        var fx = x0 + (x1 - x0) * (i + 0.5) / n;
        B.sign(root, 3.4, 2.9, fx, GROUND + 1.6, CELL.z1 + 0.03, cellTex, 0);
        B.box(root, 0.5, 0.35, 0.06, fx, GROUND + 3.4, CELL.z1 + 0.03, orange, false);
      }
    }
    block(592, CELL.x0);
    block(CELL.x1, 636);
    // Spielerzelle: Seitenwände sind die Blockkanten, Rückwand = Nordmauer; vorne echte Gitterstäbe
    B.box(root, CELL.x1 - CELL.x0, 0.06, CELL.z1 - CELL.z0, (CELL.x0 + CELL.x1) / 2, GROUND + 0.07, (CELL.z0 + CELL.z1) / 2, B.mat(0xb9b2a6), false);
    B.box(root, CELL.x1 - CELL.x0 + 0.2, 0.18, 0.2, (CELL.x0 + CELL.x1) / 2, GROUND + 3.5, CELL.z1, steel);
    B.box(root, CELL.x1 - CELL.x0 + 0.2, 0.14, 0.18, (CELL.x0 + CELL.x1) / 2, GROUND + 1.7, CELL.z1, steel);
    for (var bi = 0; bi <= 16; bi++) B.box(root, 0.08, 3.5, 0.08, CELL.x0 + bi * (CELL.x1 - CELL.x0) / 16, GROUND + 1.75, CELL.z1, steel);
    solids.push({ minX: CELL.x0, maxX: CELL.x1, minZ: CELL.z1 - 0.3, maxZ: CELL.z1 + 0.3, h: 3.6 });
    // Pritsche + Klo-Würfel in der Zelle (ohne Kollision, nur Deko)
    B.box(root, 2.2, 0.45, 0.9, CELL.x0 + 1.4, GROUND + 0.3, CELL.z0 + 1.2, B.mat(0x5b6574));
    B.box(root, 2.0, 0.12, 0.8, CELL.x0 + 1.4, GROUND + 0.58, CELL.z0 + 1.2, B.mat(0xff8a65));
    // Lüftungsgitter an der Rückwand (lockeres Gitter, leuchtet dezent)
    var ventTex = B.texture(256, 256, function (ctx, w, h) {
      ctx.fillStyle = "#c2c9d2"; rr(ctx, 0, 0, w, h, 20); ctx.fill();
      ctx.fillStyle = "#2a2f38"; for (var i = 0; i < 7; i++) ctx.fillRect(28, 30 + i * 30, w - 56, 14);
      ctx.fillStyle = "#8a939f"; [[18, 18], [w - 30, 18], [18, h - 30], [w - 30, h - 30]].forEach(function (p) { ctx.beginPath(); ctx.arc(p[0] + 6, p[1] + 6, 8, 0, 7); ctx.fill(); });
    });
    var ventHole = B.box(root, 1.5, 1.2, 0.05, VENT.x, GROUND + 0.75, PR.z0 + 0.53, dark, false);
    var grate = B.group(root, VENT.x, GROUND + 0.75, PR.z0 + 0.6, 0);
    B.sign(grate, 1.5, 1.2, 0, 0, 0.02, ventTex, 0);
    PRISON.grate = grate; PRISON.ventHole = ventHole;
    // Ausgang des Lüftungsschachts im Hof (Gitter liegt daneben, sobald benutzt)
    var outHole = B.box(root, 1.4, 1.1, 0.05, VENT_OUT.x, GROUND + 0.6, CELL.z1 + 0.06, dark, false);
    var outGrate = B.group(root, VENT_OUT.x + 1.4, GROUND + 0.05, CELL.z1 + 0.9, 0);
    B.sign(outGrate, 1.4, 1.1, 0, 0, 0, ventTex, 0).rotation.x = -Math.PI / 2;
    outGrate.visible = false; PRISON.ventOut = outGrate;

    // Wachturm (Südost-Ecke innen)
    var tx = 636.5, tz = -84.5;
    [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(function (o) { B.box(root, 0.35, 7.5, 0.35, tx + o[0], GROUND + 3.75, tz + o[1], steel); });
    B.box(root, 4.2, 0.3, 4.2, tx, GROUND + 7.5, tz, concreteDark);
    B.box(root, 4.2, 1.1, 0.15, tx, GROUND + 8.2, tz - 2.05, concrete);
    B.box(root, 4.2, 1.1, 0.15, tx, GROUND + 8.2, tz + 2.05, concrete);
    B.box(root, 0.15, 1.1, 4.2, tx - 2.05, GROUND + 8.2, tz, concrete);
    B.box(root, 0.15, 1.1, 4.2, tx + 2.05, GROUND + 8.2, tz, concrete);
    B.box(root, 4.8, 0.3, 4.8, tx, GROUND + 9.9, tz, B.mat(0xd5402b));
    [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]].forEach(function (o) { B.box(root, 0.16, 1.6, 0.16, tx + o[0], GROUND + 9.0, tz + o[1], steel, false); });
    var spot = B.box(root, 0.7, 0.45, 0.45, tx - 1.5, GROUND + 9.2, tz - 1.5, B.ownMat(0xfff2b0, 0xffe27a, 2.2), false);
    PRISON.spot = spot;
    solids.push({ minX: tx - 2.1, maxX: tx + 2.1, minZ: tz - 2.1, maxZ: tz + 2.1, h: 7.5 });

    // Schlüsselkarte (golden, leuchtet, schwebt) auf einem kleinen Tisch
    B.box(root, 1.3, 0.8, 0.8, CARD.x, GROUND + 0.4, CARD.z, B.mat(0x6b4f35));
    var card = B.group(root, CARD.x, GROUND + 1.35, CARD.z, 0);
    var cardTex = B.texture(256, 160, function (ctx, w, h) {
      var gr = ctx.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#fff3a6"); gr.addColorStop(1, "#ffb300");
      ctx.fillStyle = gr; rr(ctx, 0, 0, w, h, 18); ctx.fill();
      ctx.fillStyle = "#6b4300"; ctx.fillRect(22, 26, 64, 46);
      ctx.font = "900 34px " + FONT; ctx.textAlign = "right"; ctx.fillText("KEY", w - 22, 62);
      ctx.fillRect(22, h - 40, w - 44, 10);
    });
    B.box(card, 0.9, 0.56, 0.05, 0, 0, 0, B.ownMat(0xffc531, 0xffb000, 1.6), false);
    B.sign(card, 0.86, 0.54, 0, 0, 0.03, cardTex, 0);
    B.sign(card, 0.86, 0.54, 0, 0, -0.03, cardTex, Math.PI);
    PRISON.card = card;
    // Lichtsäule über der Karte
    var glow = B.box(root, 0.12, 3.0, 0.12, CARD.x, GROUND + 2.6, CARD.z, B.ownMat(0xffe27a, 0xffd23a, 2.4), false);
    PRISON.cardGlow = glow;

    // Kisten vor dem geheimen Tunnel an der Westmauer (innen)
    var crateMat = B.mat(0xb07a45), crateDark = B.mat(0x7d5330);
    var crates = [[589.9, -102.2, 1.6], [589.9, -97.8, 1.6], [589.9, -100, 1.4], [591.6, -102.1, 1.2]];
    crates.forEach(function (c, i) {
      var cg = B.group(root, c[0], GROUND, c[1], i * 0.2);
      B.box(cg, c[2], c[2], c[2], 0, c[2] / 2, 0, crateMat);
      B.box(cg, c[2] + 0.04, 0.14, c[2] + 0.04, 0, c[2] * 0.2, 0, crateDark, false);
      B.box(cg, c[2] + 0.04, 0.14, c[2] + 0.04, 0, c[2] * 0.8, 0, crateDark, false);
      PRISON.crates.push(cg);
    });
    var stacked = B.group(root, 589.9, GROUND + 1.6, -100, 0.4);
    B.box(stacked, 1.2, 1.2, 1.2, 0, 0.6, 0, crateMat);
    PRISON.crates.push(stacked);
    // Tunnelöffnung innen (versteckt hinter Kisten) und außen
    B.box(root, 0.06, 1.3, 1.5, PR.x0 + 0.54, GROUND + 0.65, -100, dark, false);
    var holeOut = B.box(root, 0.06, 1.3, 1.6, PR.x0 - 0.54, GROUND + 0.65, -100, dark, false);
    B.box(root, 0.5, 0.4, 2.4, PR.x0 - 1.0, GROUND + 0.2, -100, B.mat(0x7b6248), false);
    PRISON.tunnelHole = holeOut;
    // Hinweisschilder (Gelb, klein) – Tunnel außen „Fluchtweg?“ ist nicht beschriftet, damit es geheim bleibt

    // Bewegliche Gefängnis-Teile (Tor, Gitter, Kisten, Schlüsselkarte) nicht vom Performance-Modul
    // in statische Instanz-Batches übernehmen, sonst bleiben sie optisch an ihrem alten Platz.
    (function skipPerf() {
      var movers = [PRISON.gate, PRISON.grate, PRISON.ventOut, PRISON.card, PRISON.cardGlow].concat(PRISON.crates || []);
      movers.forEach(function (o) {
        if (!o) return;
        o.traverse(function (m) { m.userData.sbPerfSkip = true; });
      });
    })();
    scene.add(root);
    PRISON.root = root;
    return solids;
  }

  function resetPrison(g) {
    S.grateOpen = false; S.cardTaken = false; S.tunnelUsed = false;
    if (PRISON.grate) { PRISON.grate.position.set(VENT.x, GROUND + 0.75, PR.z0 + 0.6); PRISON.grate.rotation.set(0, 0, 0); }
    if (PRISON.ventOut) PRISON.ventOut.visible = false;
    if (PRISON.card) PRISON.card.visible = true;
    if (PRISON.cardGlow) PRISON.cardGlow.visible = true;
    PRISON.crates.forEach(function (c) { if (c.userData.home) c.position.copy(c.userData.home); else c.userData.home = c.position.clone(); });
    closeGate(g);
  }
  function closeGate(g) {
    S.gateOpen = false; S.gateAnim = 0;
    if (PRISON.gate) PRISON.gate.position.x = (GATE.x0 + GATE.x1) / 2;
    if (PRISON.gateSolid && g.world.city.boxes.indexOf(PRISON.gateSolid) < 0) addSolids(g, [PRISON.gateSolid]);
  }
  function openGate(g) {
    if (S.gateOpen) return;
    S.gateOpen = true; S.gateAnim = 0.0001;
    if (PRISON.gateSolid) removeSolid(g, PRISON.gateSolid);
  }
  function inPrisonRect(x, z, pad) {
    pad = pad || 0;
    return x > PR.x0 - pad && x < PR.x1 + pad && z > PR.z0 - pad && z < PR.z1 + pad;
  }
  function inCell(x, z) { return x > CELL.x0 && x < CELL.x1 && z > CELL.z0 && z < CELL.z1 + 0.3; }

  // ---------- Fluchtautos ----------
  var escCars = [];
  function spawnEscapeCars(g) {
    ESC_CARS.forEach(function (c) {
      var car = g.makeCar("sport", c.color, c.x, c.z, c.yaw, "parked", 1, 0xffffff);
      car.sbEscape = true;
      g.cars.push(car); g.world.scene.add(car.visual.group);
      escCars.push(car);
    });
  }
  function resetEscapeCars(g) {
    escCars.forEach(function (car) {
      if (car === g.player.car) return;
      var h = car.home || { x: car.x, z: car.z, yaw: car.yaw };
      car.alive = true; car.hp = car.maxHp; car.burn = -1; car.speed = 0; car.respawn = 0;
      car.x = h.x; car.z = h.z; car.yaw = h.yaw; car.role = "parked";
      car.visual.group.visible = true;
    });
  }

  // ---------- Bank ----------
  var bankTemp = { group: null, solid: null };
  function buildTempBank(B, g, scene) {
    var root = B.group(null, TEMP_BANK.x, GROUND, TEMP_BANK.z, Math.PI); // Front zeigt zur Straße (−z)
    root.name = "sb-gp2-bank-temp";
    var wall = B.mat(0xf4efe6), gold = B.mat(0xd9a520, 0xb07a00, 0.35), dark = B.mat(0x26303a), glass = B.mat(0x7fd6e8, 0x7fd6e8, 0.2);
    // Pavillon: lokal z −0.2 … −3.4 (hinter der Front)
    B.box(root, 5.6, 0.2, 3.6, 0, 0.1, -1.8, B.mat(0xe2d6c2));
    B.box(root, 5.2, 3.4, 3.2, 0, 1.9, -1.8, wall);
    // Säulen
    [-2.2, -0.75, 0.75, 2.2].forEach(function (x) { B.box(root, 0.36, 3.2, 0.36, x, 1.8, 0.05, B.mat(0xe4dccd)); });
    B.box(root, 5.8, 0.4, 3.8, 0, 3.75, -1.8, gold);
    B.box(root, 4.4, 0.35, 3.0, 0, 4.1, -1.8, wall);
    // Tresortür (rund) + Glas
    B.box(root, 1.5, 1.5, 0.12, -1.2, 1.5, -0.12, B.mat(0x9aa3ad));
    B.box(root, 0.5, 0.5, 0.16, -1.2, 1.5, -0.08, gold);
    B.box(root, 1.6, 1.6, 0.06, 1.3, 1.5, -0.16, glass, false);
    var tex = B.texture(1024, 220, function (ctx, w, h) {
      ctx.fillStyle = "#14311f"; rr(ctx, 0, 0, w, h, 24); ctx.fill();
      ctx.strokeStyle = "#ffd36b"; ctx.lineWidth = 10; rr(ctx, 10, 10, w - 20, h - 20, 18); ctx.stroke();
      ctx.fillStyle = "#ffd36b"; ctx.beginPath(); ctx.arc(110, h / 2, 62, 0, 7); ctx.fill();
      ctx.fillStyle = "#14311f"; ctx.font = "900 92px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", 110, h / 2 + 4);
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "left";
      fitFont(ctx, "SCHWABINGER BANK", "900", 88, w - 230); ctx.fillText("SCHWABINGER BANK", 200, h / 2 + 4);
    });
    B.sign(root, 5.4, 1.16, 0, 3.12, 0.1, tex, 0);
    scene.add(root);
    bankTemp.group = root;
    // Grundfläche in Weltkoordinaten (Gruppe um 180° gedreht → hinter der Front liegt +z)
    bankTemp.solid = { minX: TEMP_BANK.x - 2.6, maxX: TEMP_BANK.x + 2.6, minZ: TEMP_BANK.z + 0.25, maxZ: TEMP_BANK.z + 3.4, h: 3.8 };
    addSolids(g, [bankTemp.solid]);
  }
  function syncBank(g) {
    var p = null;
    var places = g.world.city.places;
    for (var i = 0; i < places.length; i++) if (places[i].id === "sb-bank") { p = places[i]; break; }
    if (p && S.bank.source !== "sb-bank") {
      S.bank = { x: p.x, z: p.z, source: "sb-bank", name: p.name || "Bank" };
      if (bankTemp.group) bankTemp.group.visible = false;
      if (bankTemp.solid) removeSolid(g, bankTemp.solid);
      note("bank: sb-bank gefunden");
    }
  }

  // ---------- Polizei ----------
  var B0 = null;
  function decoratePolice(B, car) {
    var grp = car.visual.group;
    // Maße des Autos (lokal) über die Bounding-Boxen der Teile bestimmen
    var px = grp.position.x, py = grp.position.y, pz = grp.position.z, ry = grp.rotation.y;
    grp.position.set(0, 0, 0); grp.rotation.set(0, 0, 0); grp.updateMatrixWorld(true);
    var box = null;
    grp.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      var bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      box = box ? box.union(bb) : bb;
    });
    grp.position.set(px, py, pz); grp.rotation.y = ry;
    var top = box ? box.max.y : 1.5, hw = box ? Math.max(Math.abs(box.min.x), Math.abs(box.max.x)) : 1.0;
    var len = box ? box.max.z - box.min.z : 4.2;
    // Lichtbalken: schwarzer Sockel + rote und blaue Leuchte
    var bar = B.group(grp, 0, top, -0.15, 0);
    B.box(bar, 1.5, 0.12, 0.42, 0, 0.06, 0, B.mat(0x15181d), false);
    var red = B.ownMat(0xff2a2a, 0xff1a1a, 3.2), blue = B.ownMat(0x2a6bff, 0x1a55ff, 3.2);
    B.box(bar, 0.66, 0.2, 0.36, -0.38, 0.2, 0, red, false);
    B.box(bar, 0.66, 0.2, 0.36, 0.38, 0.2, 0, blue, false);
    // Seitliche Beschriftung „POLIZEI“ + blauer Streifen
    var tex = B.texture(512, 128, function (ctx, w, h) {
      ctx.fillStyle = "#1f4fd8"; rr(ctx, 0, 0, w, h, 16); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      fitFont(ctx, "POLIZEI", "900", 92, w - 40); ctx.fillText("POLIZEI", w / 2, h / 2 + 4);
    });
    var sy = Math.max(0.55, (box ? box.min.y : 0) + (top - (box ? box.min.y : 0)) * 0.42);
    B.sign(grp, Math.min(2.4, len * 0.55), 0.5, hw + 0.03, sy, 0, tex, Math.PI / 2);
    B.sign(grp, Math.min(2.4, len * 0.55), 0.5, -hw - 0.03, sy, 0, tex, -Math.PI / 2);
    car.sbLights = { red: red, blue: blue, bar: bar };
  }
  function pickSpawn(g, minD, maxD) {
    var f = focusOf(g), best = null, bestScore = 1e9;
    g.world.city.paths.forEach(function (path) {
      for (var i = 0; i < path.pts.length; i++) {
        var q = path.pts[i], d = Math.hypot(q.x - f.x, q.z - f.z);
        if (inPrisonRect(q.x, q.z, 3)) continue;
        var score = d >= minD && d <= maxD ? Math.abs(d - (minD + maxD) / 2) : 1000 + Math.abs(d - minD);
        // nicht direkt neben einem anderen Streifenwagen
        for (var k = 0; k < S.police.length; k++) { var c = S.police[k]; if (c.alive && Math.hypot(c.x - q.x, c.z - q.z) < 8) score += 500; }
        if (score < bestScore) { bestScore = score; var n = path.pts[(i + 1) % path.pts.length]; best = { x: q.x, z: q.z, yaw: Math.atan2(f.x - q.x, f.z - q.z), nx: n.x, nz: n.z }; }
      }
    });
    return best;
  }
  function spawnPolice(g, minD, maxD) {
    var s = pickSpawn(g, minD || 38, maxD || 75);
    if (!s) return null;
    var car = null;
    for (var i = 0; i < S.police.length; i++) if (!S.police[i].alive) { car = S.police[i]; break; }
    if (!car) {
      car = g.makeCar("sedan", 0xf3f6fb, s.x, s.z, s.yaw, "police", 1, 0x1f4fd8);
      decoratePolice(B0, car);
      g.cars.push(car); g.world.scene.add(car.visual.group);
      S.police.push(car);
    }
    car.alive = true; car.maxHp = 160; car.hp = 160; car.burn = -1; car.speed = 6; car.respawn = 0;
    car.x = s.x; car.z = s.z; car.yaw = s.yaw; car.role = "police"; car.home = null; car.sbPolice = true; car.sbAge = 0;
    car.visual.group.visible = true;
    return car;
  }
  function activePolice() { return S.police.filter(function (c) { return c.alive; }); }
  function despawnPolice() {
    S.police.forEach(function (c) { c.alive = false; c.speed = 0; c.respawn = 0; c.visual.group.visible = false; });
  }
  function setWanted(g, n, why) {
    n = Math.max(0, Math.min(3, n | 0));
    var before = S.wanted;
    S.wanted = n; S.escapeT = 0;
    if (n === 0) { despawnPolice(); S.arrestT = 0; }
    else ensurePolice(g);
    note("wanted " + before + "→" + n + (why ? " (" + why + ")" : ""));
    updateHudEls(g, true);
  }
  function ensurePolice(g) {
    var want = S.wanted >= 2 ? 2 : (S.wanted > 0 ? 1 : 0);
    var have = activePolice().length;
    for (var i = have; i < want; i++) spawnPolice(g);
  }

  function preSim(g, dt) {
    var f = focusOf(g);
    var base = S.wanted >= 3 ? 29 : 25;
    activePolice().forEach(function (car) {
      if (car === g.player.car) return;
      car.sbAge += dt;
      try { g.driveViper(car, dt); } catch (e) {}
      var d = Math.hypot(f.x - car.x, f.z - car.z);
      var target = d < 4.5 ? 0 : d < 10 ? 4 : d < 22 ? 14 : base;
      car.speed += (target - car.speed) * (1 - Math.exp(-2.6 * dt));
      car.speed /= Math.exp(-2.4 * dt); // gleicht die Dämpfung im Spiel-Loop für eigene Rollen aus
    });
  }

  function postSim(g, dt) {
    S.blinkT += dt;
    // Blaulicht blinken
    var phase = Math.floor(S.blinkT * 5) % 2;
    activePolice().forEach(function (car) {
      var L = car.sbLights; if (!L) return;
      L.red.emissiveIntensity = phase ? 4.2 : 0.25;
      L.blue.emissiveIntensity = phase ? 0.25 : 4.2;
    });
    if (PRISON.spot) PRISON.spot.material.emissiveIntensity = 1.6 + Math.sin(S.blinkT * 2.4) * 0.8;
    if (PRISON.card && PRISON.card.visible) { PRISON.card.rotation.y += dt * 1.6; PRISON.card.position.y = GROUND + 1.35 + Math.sin(S.blinkT * 2.6) * 0.12; }
    if (S.gateOpen && S.gateAnim > 0 && S.gateAnim < 1) {
      S.gateAnim = Math.min(1, S.gateAnim + dt / 1.2);
      var e = S.gateAnim * S.gateAnim * (3 - 2 * S.gateAnim);
      PRISON.gate.position.x = (GATE.x0 + GATE.x1) / 2 + e * (GATE.x1 - GATE.x0 + 0.4);
    }
    S.robCd = Math.max(0, S.robCd - dt);
    var p = g.player;

    // Bankraub-Fortschritt
    if (S.robbing) {
      var dd = Math.hypot(p.x - S.bank.x, p.z - S.bank.z);
      if (p.car || dd > 6) { S.robbing = null; showBar(null); toast("Bankraub abgebrochen."); }
      else {
        S.robbing.t += dt;
        showBar("Tresor wird geknackt …", S.robbing.t / CFG.robTime, "gold");
        if (S.robbing.t >= CFG.robTime) finishRobbery(g);
      }
    }

    // Polizei & Fahndung
    if (S.wanted > 0) {
      // zerstörte Streifenwagen ersetzen (mit kurzer Pause)
      var act = activePolice();
      S.police.forEach(function (c) { if (!c.alive) c.respawn = 0; });
      var want = S.wanted >= 2 ? 2 : 1;
      if (act.length < want) { S.policeRespawnT += dt; if (S.policeRespawnT > 6) { S.policeRespawnT = 0; spawnPolice(g, 45, 90); } }
      else S.policeRespawnT = 0;
      var f = focusOf(g), minD = 1e9, near = null;
      act.forEach(function (c) { var d = Math.hypot(c.x - f.x, c.z - f.z); if (d < minD) { minD = d; near = c; } });
      // Entkommen
      if (minD > ESCAPE_DIST) S.escapeT += dt; else S.escapeT = Math.max(0, S.escapeT - dt * 2);
      if (S.escapeT >= CFG.escapeTime) {
        setWanted(g, 0, "abgehängt");
        toast("Polizei abgehängt!"); chime(true);
        banner("Polizei abgehängt!", "Die Fahndung ist vorbei.", "good");
      } else {
        // Verhaftung
        var slow = !p.car || Math.abs(p.car.speed) < 5;
        var grace = near && near.sbAge > 2.5;
        if (minD < ARREST_DIST && slow && grace && !S.inPrison) {
          S.arrestT += dt;
          showBar("Polizei stellt dich – weg hier!", S.arrestT / CFG.arrestTime, "red");
          if (S.arrestT >= CFG.arrestTime) arrest(g);
        } else if (S.arrestT > 0) {
          S.arrestT = Math.max(0, S.arrestT - dt * 1.5);
          if (S.arrestT === 0 && !S.robbing) showBar(null);
          else if (!S.robbing) showBar("Polizei stellt dich – weg hier!", S.arrestT / CFG.arrestTime, "red");
        }
      }
    }
    setSiren(S.wanted > 0 && activePolice().length > 0 && g.mode === "play");

    // Ausbruch erkannt?
    if (S.inPrison && !inPrisonRect(p.car ? p.car.x : p.x, p.car ? p.car.z : p.z, 0.3)) {
      S.inPrison = false; S.escapes++;
      var route = S.tunnelUsed ? "tunnel" : (S.gateOpen ? "tor" : "sonst");
      S.lastEscapeRoute = route;
      toast("AUSGEBROCHEN! Schnapp dir das Fluchtauto und häng die Polizei ab!");
      banner("AUSGEBROCHEN!", "Schnapp dir das Fluchtauto und häng die Polizei ab!", "gold");
      chime(true);
      setWanted(g, 2, "Ausbruch " + route);
    }
    updateHudEls(g, false);
  }

  function finishRobbery(g) {
    S.robbing = null; showBar(null);
    S.robCount++; S.robCd = ROB_COOLDOWN;
    g.save.money += ROB_LOOT;
    try { g.writeNow(); } catch (e) {}
    try { g.audio.cash(); } catch (e) {}
    alarmSound();
    toast("Tresor geknackt! +$" + ROB_LOOT + " – Polizei alarmiert!");
    banner("Tresor geknackt! +$" + ROB_LOOT, "Polizei alarmiert – häng sie ab!", "red");
    g.flash = Math.max(g.flash || 0, 0.25);
    setWanted(g, Math.max(S.wanted, S.robCount > 1 ? 3 : 2), "Bankraub");
  }

  function arrest(g) {
    S.arrestT = 0; showBar(null);
    S.arrests++;
    var fine = Math.min(ARREST_FINE, g.save.money);
    g.save.money -= fine;
    if (g.player.car) g.exitCar();
    setWanted(g, 0, "verhaftet");
    if (S.robbing) S.robbing = null;
    resetPrison(g);
    resetEscapeCars(g);
    var p = g.player;
    p.x = (CELL.x0 + CELL.x1) / 2; p.z = CELL.z0 + 3.2; p.yaw = 0; g.viewYaw = 0; g.viewPitch = 0.12;
    if (window.__SWIM && window.__SWIM.state !== "land") { window.__SWIM.state = "land"; }
    p.invuln = 2; g.snapCam = true; g.flash = 0.6;
    S.inPrison = true;
    try { g.writeNow(); } catch (e) {}
    toast("VERHAFTET! Ab ins Sonnenbucht-Gefängnis!");
    banner("VERHAFTET!", "Ab ins Sonnenbucht-Gefängnis!" + (fine ? " Strafe: −$" + fine : "") + " Tipp: Das Gitter in der Zelle ist locker …", "red");
    chime(false);
  }

  // ---------- Aktionen (E / Touch „Aktion“) ----------
  function currentAction(g) {
    if (!playing(g) || g.player.car) return null;
    var p = g.player;
    if (window.__SWIM && (window.__SWIM.state === "swim" || window.__SWIM.state === "wade")) return null;
    if (S.robbing) return { label: "Bleib am Tresor …", busy: true };
    // Gefängnis
    if (!S.grateOpen && inCell(p.x, p.z) && Math.hypot(p.x - VENT.x, p.z - VENT.z) < 2.6) return { id: "vent", label: "E  Lockeres Gitter aufhebeln" };
    if (!S.cardTaken && Math.hypot(p.x - CARD.x, p.z - CARD.z) < 2.3) return { id: "card", label: "E  Schlüsselkarte nehmen" };
    if (inPrisonRect(p.x, p.z) && Math.hypot(p.x - TUNNEL.x, p.z - TUNNEL.z) < 2.8) return { id: "tunnel", label: "E  Kisten weg – durch den Fluchttunnel kriechen" };
    if (!S.gateOpen && S.cardTaken && Math.abs(p.z - GATE.z) < 3 && p.x > GATE.x0 - 1 && p.x < GATE.x1 + 1) return { id: "gate", label: "E  Haupttor öffnen" };
    if (S.inPrison && inCell(p.x, p.z) && S.grateOpen === false && Math.hypot(p.x - VENT.x, p.z - VENT.z) >= 2.6) return { label: "Tipp: Das Gitter an der Rückwand ist locker", hint: true };
    // Bank
    var bd = Math.hypot(p.x - S.bank.x, p.z - S.bank.z);
    if (bd < 4.4) {
      if (S.robCd > 0) return { label: "Tresor leer – wieder voll in " + Math.ceil(S.robCd) + " s", hint: true };
      return { id: "rob", label: "E  Bank ausrauben" };
    }
    return null;
  }
  function doAction(g, a) {
    var p = g.player;
    if (a.id === "rob") {
      S.robbing = { t: 0 };
      showBar("Tresor wird geknackt …", 0, "gold");
      toast(S.alignment === "boese" ? "Bankraub läuft – 3 Sekunden!" : "Huch, die Seiten gewechselt? Bankraub läuft – 3 Sekunden!");
      return true;
    }
    if (a.id === "vent") {
      S.grateOpen = true;
      PRISON.grate.position.set(VENT.x + 1.2, GROUND + 0.05, PR.z0 + 1.4);
      PRISON.grate.rotation.set(-Math.PI / 2, 0, 0.4);
      if (PRISON.ventOut) PRISON.ventOut.visible = true;
      g.flash = 0.7;
      p.x = VENT_OUT.x; p.z = VENT_OUT.z; p.yaw = 0; g.viewYaw = 0; g.snapCam = true;
      try { g.audio.pickup(); } catch (e) {}
      toast("Durch den Lüftungsschacht in den Innenhof! Hol die Schlüsselkarte oder such den Tunnel hinter den Kisten.");
      note("vent");
      return true;
    }
    if (a.id === "card") {
      S.cardTaken = true;
      PRISON.card.visible = false; PRISON.cardGlow.visible = false;
      try { g.audio.pickup(); } catch (e) {}
      openGate(g);
      toast("Schlüsselkarte! Das Haupttor geht auf – raus hier!");
      note("card");
      return true;
    }
    if (a.id === "gate") { openGate(g); toast("Haupttor offen!"); return true; }
    if (a.id === "tunnel") {
      S.tunnelUsed = true;
      PRISON.crates.forEach(function (c, i) { if (!c.userData.home) c.userData.home = c.position.clone(); c.position.z = c.userData.home.z + (i % 2 ? 2.6 : -2.6); });
      g.flash = 0.8;
      p.x = TUNNEL_OUT.x; p.z = TUNNEL_OUT.z; p.yaw = -Math.PI / 2; g.viewYaw = -Math.PI / 2; g.snapCam = true;
      try { g.audio.pickup(); } catch (e) {}
      note("tunnel");
      return true;
    }
    return false;
  }

  // ---------- DOM: Startmenü, HUD-Badge, Sterne, Fortschritt, Banner ----------
  var UI = {};
  function addStyle() {
    var s = document.createElement("style");
    s.id = "sb-gp2-style";
    s.textContent = [
      ":root{--gp2-good-1:#19c39a;--gp2-good-2:#2fd6e6;--gp2-bad-1:#e8344a;--gp2-bad-2:#ffc23a;--gp2-ink:#0f1320;--gp2-paper:#fff8ef;--gp2-r:14px;--gp2-gap:10px;--gp2-ease:cubic-bezier(.2,.8,.2,1)}",
      "#sb-gp2-choose{margin:14px 0 6px}",
      "#sb-gp2-choose .gp2-q{margin:0 0 8px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#ffd0bf;font-weight:800}",
      "#sb-gp2-choose .gp2-cards{display:grid;grid-template-columns:1fr 1fr;gap:var(--gp2-gap)}",
      ".gp2-card{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:64px;padding:10px 12px 10px 46px;border-radius:var(--gp2-r);border:2px solid transparent;cursor:pointer;text-align:left;font:inherit;color:var(--gp2-paper);background:#151a2bcc;box-shadow:0 6px 18px #0006;opacity:.78;transition:transform .18s var(--gp2-ease),opacity .18s,box-shadow .18s,border-color .18s;-webkit-tap-highlight-color:transparent}",
      ".gp2-card:hover{opacity:1;transform:translateY(-1px)}",
      ".gp2-card:active{transform:scale(.97)}",
      ".gp2-card:focus-visible{outline:3px solid #fff;outline-offset:3px}",
      ".gp2-card b{font-size:17px;line-height:1.15;font-weight:900}",
      ".gp2-card span{font-size:13px;line-height:1.3;color:#f3e4dc}",
      ".gp2-card i{position:absolute;left:10px;top:50%;width:28px;height:28px;margin-top:-14px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:900;font-size:16px;color:var(--gp2-ink)}",
      ".gp2-card.good{background:linear-gradient(135deg,#0f3b37e6,#123a4ae6)}",
      ".gp2-card.good i{background:linear-gradient(135deg,var(--gp2-good-1),var(--gp2-good-2))}",
      ".gp2-card.bad{background:linear-gradient(135deg,#4a1220e6,#4a3410e6)}",
      ".gp2-card.bad i{background:linear-gradient(135deg,var(--gp2-bad-1),var(--gp2-bad-2))}",
      ".gp2-card[aria-pressed=true]{opacity:1}",
      ".gp2-card.good[aria-pressed=true]{border-color:var(--gp2-good-2);box-shadow:0 0 0 3px #2fd6e640,0 10px 26px #19c39a55}",
      ".gp2-card.bad[aria-pressed=true]{border-color:var(--gp2-bad-2);box-shadow:0 0 0 3px #ffc23a40,0 10px 26px #e8344a55}",
      ".gp2-card .gp2-tick{position:absolute;right:10px;top:-10px;font-size:11px;font-weight:900;letter-spacing:.08em;padding:2px 7px;border-radius:999px;background:#fff;color:var(--gp2-ink);opacity:0;transform:scale(.8);transition:opacity .18s,transform .18s var(--gp2-ease)}",
      ".gp2-card[aria-pressed=true] .gp2-tick{opacity:1;transform:none}",
      "#sb-gp2-hud{position:fixed;z-index:4;display:none;flex-direction:column;align-items:flex-end;gap:6px;pointer-events:none}",
      "#sb-gp2-hud.on{display:flex}",
      "#sb-gp2-hud .gp2-row{display:flex;gap:6px;align-items:center}",
      "#sb-gp2-role{pointer-events:auto;min-height:30px;min-width:44px;padding:4px 10px;border-radius:999px;border:1.5px solid #ffffff55;font:inherit;font-size:12px;font-weight:900;letter-spacing:.1em;color:var(--gp2-ink);cursor:pointer;box-shadow:0 4px 12px #0005;position:relative}",
      "#sb-gp2-role::after{content:'';position:absolute;inset:-8px -2px}",
      "#sb-gp2-role.good{background:linear-gradient(135deg,var(--gp2-good-1),var(--gp2-good-2))}",
      "#sb-gp2-role.bad{background:linear-gradient(135deg,var(--gp2-bad-1),var(--gp2-bad-2))}",
      "#sb-gp2-role:focus-visible{outline:3px solid #fff;outline-offset:2px}",
      "#sb-gp2-stars{display:none;gap:3px;align-items:center;padding:3px 9px;border-radius:999px;background:#101424d9;box-shadow:0 4px 12px #0005}",
      "#sb-gp2-stars.on{display:flex}",
      "#sb-gp2-stars s{text-decoration:none;font-size:20px;line-height:1;color:#ffffff33;font-weight:900}",
      "#sb-gp2-stars s.lit{background:linear-gradient(180deg,#ffe066,#ff3b30);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 4px #ff6a3d99)}",
      "#sb-gp2-stars.fading s.lit{animation:gp2blink .5s steps(2,end) infinite}",
      "@keyframes gp2blink{50%{opacity:.25}}",
      "#sb-gp2-siren{pointer-events:auto;display:none;width:30px;height:30px;border-radius:50%;border:1.5px solid #ffffff55;background:#101424d9;color:#fff;cursor:pointer;padding:0;place-items:center;position:relative}",
      "#sb-gp2-siren::after{content:'';position:absolute;inset:-7px}",
      "#sb-gp2-siren.on{display:grid}",
      "#sb-gp2-siren.muted svg .w{display:none}",
      "#sb-gp2-siren:focus-visible{outline:3px solid #fff;outline-offset:2px}",
      "#sb-gp2-bar{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:5;min-width:240px;padding:10px 16px 12px;border-radius:14px;background:#101424e6;color:#fff;font-weight:800;font-size:16px;text-align:center;display:none;pointer-events:none;box-shadow:0 10px 26px #0007}",
      "#sb-gp2-bar.on{display:block}",
      "#sb-gp2-bar .t{height:10px;border-radius:999px;background:#ffffff26;margin-top:8px;overflow:hidden}",
      "#sb-gp2-bar .f{height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#ffe066,#ffb300)}",
      "#sb-gp2-bar.red .f{background:linear-gradient(90deg,#ff6a3d,#ff2d55)}",
      "#sb-gp2-banner{position:fixed;left:50%;top:24%;transform:translate(-50%,-50%) scale(.9);z-index:5;max-width:min(560px,86vw);padding:12px 22px;border-radius:18px;text-align:center;color:#fff;pointer-events:none;opacity:0;transition:opacity .22s,transform .22s var(--gp2-ease);background:#101424eb;box-shadow:0 14px 34px #0008}",
      "#sb-gp2-banner.on{opacity:1;transform:translate(-50%,-50%) scale(1)}",
      "#sb-gp2-banner b{display:block;font-size:30px;font-weight:900;letter-spacing:.02em;line-height:1.1}",
      "#sb-gp2-banner span{display:block;font-size:16px;line-height:1.4;margin-top:4px;color:#f3e4dc}",
      "#sb-gp2-banner.red b{color:#ff5a5f}#sb-gp2-banner.gold b{color:#ffd23a}#sb-gp2-banner.good b{color:#2fd6e6}",
      "@media (max-height:480px){#sb-gp2-choose{margin:8px 0 4px}.gp2-card{min-height:52px;padding:7px 10px 7px 42px}.gp2-card b{font-size:15px}.gp2-card span{font-size:12px}#sb-gp2-banner b{font-size:22px}#sb-gp2-banner span{font-size:14px}#sb-gp2-bar{top:30%;font-size:14px}#sb-gp2-stars s{font-size:16px}}",
      "@media (prefers-reduced-motion:reduce){.gp2-card,#sb-gp2-banner{transition:none}#sb-gp2-stars.fading s.lit{animation:none;opacity:.55}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function buildMenu() {
    var card = document.querySelector("#start .card");
    if (!card || document.getElementById("sb-gp2-choose")) return;
    var wrap = document.createElement("div");
    wrap.id = "sb-gp2-choose";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-labelledby", "sb-gp2-q");
    var q = document.createElement("p"); q.className = "gp2-q"; q.id = "sb-gp2-q"; q.textContent = "Wer willst du sein?";
    var grid = document.createElement("div"); grid.className = "gp2-cards";
    function mk(id, cls, icon, title, sub) {
      var b = document.createElement("button");
      b.type = "button"; b.id = id; b.className = "gp2-card " + cls;
      var i = document.createElement("i"); i.setAttribute("aria-hidden", "true"); i.textContent = icon;
      var t = document.createElement("b"); t.textContent = title;
      var s = document.createElement("span"); s.textContent = sub;
      var k = document.createElement("em"); k.className = "gp2-tick"; k.textContent = "GEWÄHLT"; k.style.fontStyle = "normal";
      b.append(i, t, s, k);
      return b;
    }
    var good = mk("sb-gp2-good", "good", "✓", "Gut – Kurier & Helfer", "Pakete liefern, Stadt retten");
    var bad = mk("sb-gp2-bad", "bad", "$", "Böse – Bankräuber & Outlaw", "Bank knacken, Polizei abhängen");
    good.addEventListener("click", function () { setAlignment("gut", false); });
    bad.addEventListener("click", function () { setAlignment("boese", false); });
    grid.append(good, bad);
    wrap.append(q, grid);
    var lead = card.querySelector(".lead");
    if (lead && lead.nextSibling) card.insertBefore(wrap, lead.nextSibling); else card.appendChild(wrap);
    UI.good = good; UI.bad = bad;
    // Steuerungsliste ergänzen (Start + Hilfe)
    document.querySelectorAll(".controls").forEach(function (ul) {
      if (ul.querySelector(".gp2-ctl")) return;
      var li = document.createElement("li"); li.className = "gp2-ctl";
      var k = document.createElement("kbd"); k.textContent = "N";
      li.append(k, document.createTextNode(" Sirene an/aus · Rollen-Badge tippen = Gut/Böse wechseln"));
      ul.appendChild(li);
    });
    syncMenu();
  }
  function syncMenu() {
    if (UI.good) UI.good.setAttribute("aria-pressed", String(S.alignment === "gut"));
    if (UI.bad) UI.bad.setAttribute("aria-pressed", String(S.alignment === "boese"));
  }
  function setAlignment(a, fromHud) {
    S.alignment = a === "boese" ? "boese" : "gut";
    writeLS(LS_ALIGN, S.alignment);
    syncMenu(); updateHudEls(S.game, true);
    if (fromHud) toast(S.alignment === "boese" ? "Rolle: BÖSE – die Bank wartet ($ auf der Karte)." : "Rolle: GUT – liefere Pakete und hilf der Stadt.");
  }

  function buildHud() {
    var h = document.createElement("div"); h.id = "sb-gp2-hud";
    var row = document.createElement("div"); row.className = "gp2-row";
    var siren = document.createElement("button"); siren.type = "button"; siren.id = "sb-gp2-siren";
    siren.setAttribute("aria-label", "Sirene an oder aus");
    siren.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/><path class="w" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>';
    siren.addEventListener("click", function (e) { e.stopPropagation(); toggleSiren(); });
    var stars = document.createElement("div"); stars.id = "sb-gp2-stars"; stars.setAttribute("role", "status");
    for (var i = 0; i < 3; i++) { var st = document.createElement("s"); st.textContent = "★"; stars.appendChild(st); }
    var role = document.createElement("button"); role.type = "button"; role.id = "sb-gp2-role";
    role.addEventListener("click", function (e) { e.stopPropagation(); setAlignment(S.alignment === "gut" ? "boese" : "gut", true); });
    row.append(siren, stars, role);
    h.append(row);
    document.body.appendChild(h);
    var bar = document.createElement("div"); bar.id = "sb-gp2-bar"; bar.setAttribute("aria-live", "polite");
    var bt = document.createElement("div"); bt.className = "l";
    var tr = document.createElement("div"); tr.className = "t"; var fi = document.createElement("div"); fi.className = "f"; tr.appendChild(fi);
    bar.append(bt, tr); document.body.appendChild(bar);
    var ban = document.createElement("div"); ban.id = "sb-gp2-banner"; ban.setAttribute("aria-live", "assertive");
    document.body.appendChild(ban);
    UI.hud = h; UI.siren = siren; UI.stars = stars; UI.role = role; UI.bar = bar; UI.barL = bt; UI.barF = fi; UI.banner = ban;
  }
  function toggleSiren() {
    S.sirenOn = !S.sirenOn; writeLS(LS_SIREN, S.sirenOn ? "on" : "off");
    if (!S.sirenOn) setSiren(false);
    toast(S.sirenOn ? "Sirene an" : "Sirene aus");
    updateHudEls(S.game, true);
  }
  var lastBar = "";
  function showBar(label, frac, kind) {
    if (!UI.bar) return;
    if (!label) { UI.bar.classList.remove("on"); lastBar = ""; return; }
    if (lastBar !== label) { UI.barL.textContent = label; lastBar = label; }
    UI.bar.classList.add("on"); UI.bar.classList.toggle("red", kind === "red");
    UI.barF.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%";
  }
  var bannerTimer = 0;
  function banner(title, sub, kind) {
    if (!UI.banner) return;
    UI.banner.textContent = "";
    var b = document.createElement("b"); b.textContent = title;
    var s = document.createElement("span"); s.textContent = sub || "";
    UI.banner.append(b, s);
    UI.banner.className = "on " + (kind || "");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { UI.banner.classList.remove("on"); }, 3200);
  }
  var lastHud = "";
  function updateHudEls(g, force) {
    if (!UI.hud || !g) return;
    var vis = g.started && !document.getElementById("hud").classList.contains("hidden");
    UI.hud.classList.toggle("on", !!vis);
    var fading = S.wanted > 0 && S.escapeT > 4;
    var key = [S.wanted, S.alignment, S.sirenOn, fading].join("|");
    if (force || key !== lastHud) {
      lastHud = key;
      var ss = UI.stars.children;
      for (var i = 0; i < ss.length; i++) ss[i].classList.toggle("lit", i < S.wanted);
      UI.stars.classList.toggle("on", S.wanted > 0);
      UI.stars.classList.toggle("fading", fading);
      UI.stars.setAttribute("aria-label", S.wanted > 0 ? "Fahndung: " + S.wanted + " von 3 Sternen" : "Keine Fahndung");
      UI.role.className = S.alignment === "boese" ? "bad" : "good";
      UI.role.textContent = S.alignment === "boese" ? "BÖSE" : "GUT";
      UI.role.setAttribute("aria-label", "Rolle " + UI.role.textContent + " – tippen zum Wechseln");
      UI.siren.classList.toggle("on", S.wanted > 0);
      UI.siren.classList.toggle("muted", !S.sirenOn);
    }
    // unter dem Geld/HP-Bereich ausrichten
    var st = document.getElementById("status");
    if (st && vis) {
      var r = st.getBoundingClientRect();
      UI.hud.style.top = Math.round(r.bottom + 6) + "px";
      UI.hud.style.right = Math.round(window.innerWidth - r.right) + "px";
    }
  }

  // ---------- Minimap ----------
  function setupMinimap(g) {
    var hud = g.hud;
    var orig = hud.drawMinimap;
    hud.drawMinimap = function (e, t, n, s, r, a, o) {
      orig.apply(this, arguments);
      var c = hud.ctx; if (!c) return;
      var h = 168, f = h / 2 / 125;
      c.save();
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.beginPath(); c.arc(h / 2, h / 2, h / 2 - 1, 0, Math.PI * 2); c.clip();
      c.translate(h / 2, h / 2); c.rotate(-n); c.scale(f, f); c.scale(1, -1); c.translate(-e, -t);
      function icon(x, z, draw) {
        var dx = (x - e) * f, dz = (z - t) * f;
        var dist = Math.hypot(dx, dz), lim = h / 2 - 7;
        if (dist > lim) { x = e + (x - e) * lim / dist; z = t + (z - t) * lim / dist; }
        c.save(); c.translate(x, z); c.scale(1, -1); c.rotate(n); c.scale(-1, 1); draw(1 / f, dist > lim); c.restore();
      }
      // Gefängnis
      icon((PR.x0 + PR.x1) / 2, (PR.z0 + PR.z1) / 2, function (u, edge) {
        var r2 = (edge ? 3.4 : 4.2) * u;
        c.fillStyle = "#4b5563"; c.fillRect(-r2, -r2, r2 * 2, r2 * 2);
        c.strokeStyle = "#ffb21a"; c.lineWidth = 1 * u; c.strokeRect(-r2, -r2, r2 * 2, r2 * 2);
        c.fillStyle = "#fff"; for (var i = -1; i <= 1; i++) c.fillRect(i * 1.6 * u - 0.35 * u, -r2 * 0.7, 0.7 * u, r2 * 1.4);
      });
      // Bank
      var pulse = S.alignment === "boese" ? 1 + Math.sin((o || 0) * 5) * 0.15 : 1;
      icon(S.bank.x, S.bank.z, function (u) {
        var r2 = 3.6 * u * pulse;
        c.fillStyle = "#ffd36b"; c.beginPath(); c.arc(0, 0, r2, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "#14311f"; c.lineWidth = 0.8 * u; c.stroke();
        c.fillStyle = "#14311f"; c.font = "900 " + (5.2 * u) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("$", 0, 0.3 * u);
      });
      // Streifenwagen
      var blink = Math.floor((o || 0) * 5) % 2;
      activePolice().forEach(function (car) {
        icon(car.x, car.z, function (u) {
          c.fillStyle = blink ? "#ff2d55" : "#2a6bff"; c.beginPath(); c.arc(0, 0, 2.6 * u, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "#fff"; c.lineWidth = 0.8 * u; c.stroke();
        });
      });
      c.restore();
    };
  }

  // ---------- Installation ----------
  function install(g) {
    if (g.__gp2) return;
    g.__gp2 = true;
    S.game = g;
    var scene = g.world.scene || hookedScene;
    var protos = findProtos(scene);
    if (!protos.box || !protos.plane || !protos.group) { console.warn("Sonnenbucht Gameplay v2: Vorlagen fehlen"); return; }
    var B = new Builder(protos);
    B0 = B;
    addSolids(g, buildPrison(B, g, scene));
    buildTempBank(B, g, scene);
    spawnEscapeCars(g);
    resetPrison(g);
    syncBank(g);
    setInterval(function () { syncBank(g); }, 1000);

    var oSim = g.sim, oInteract = g.interact, oNear = g.nearestCar, oDie = g.die, oDeliver = g.deliver;
    var hud = g.hud, oUpdate = hud.update;

    g.sim = function (dt) {
      try { preSim(this, dt); } catch (e) { console.warn("Sonnenbucht Gameplay v2:", e); }
      var r = oSim.call(this, dt);
      try { postSim(this, dt); } catch (e) { console.warn("Sonnenbucht Gameplay v2:", e); }
      return r;
    };
    g.interact = function () {
      if (this.mode === "play" && !this.player.car) {
        var a = currentAction(this);
        if (a && a.id && doAction(this, a)) return;
        if (a && a.busy) return;
      }
      return oInteract.apply(this, arguments);
    };
    g.nearestCar = function (rad) {
      var c = oNear.apply(this, arguments);
      if (!c || !c.sbPolice) return c;
      var best = null, bd = rad;
      for (var i = 0; i < this.cars.length; i++) {
        var k = this.cars[i];
        if (!k.alive || k.burn >= 0 || k.sbPolice) continue;
        var d = Math.hypot(k.x - this.player.x, k.z - this.player.z);
        if (d < bd) { bd = d; best = k; }
      }
      return best;
    };
    g.die = function () {
      var r = oDie.apply(this, arguments);
      if (S.wanted > 0) setWanted(this, 0, "Klinik");
      S.robbing = null; S.arrestT = 0; showBar(null);
      return r;
    };
    g.deliver = function () {
      var r = oDeliver.apply(this, arguments);
      if (S.alignment === "gut" && S.wanted > 0) { setWanted(this, S.wanted - 1, "gute Tat"); toast("Gute Tat! Ein Fahndungsstern weniger."); }
      return r;
    };
    hud.update = function (e) {
      try {
        var a = currentAction(g);
        S.myPrompt = a ? a.label : "";
        if (a && e) {
          var base = e.prompt || "";
          if (a.id || a.busy || base === "" || base === "E  Einsteigen") e.prompt = a.label;
        }
      } catch (err) {}
      return oUpdate.apply(this, arguments);
    };
    setupMinimap(g);
    addStyle();
    buildMenu();
    buildHud();
    window.addEventListener("keydown", function (ev) {
      if (ev.repeat) return;
      if (ev.code === "KeyN" && g.started) toggleSiren();
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) setSiren(false); });
    // iPhone-Touch: langer Tunnel-Text passt nicht in den runden Aktions-Knopf -> dort kurz „Fluchttunnel“.
    // Der Hinweis-Balken (#prompt) behält den vollen Text.
    setInterval(function () {
      var lab = document.querySelector("#tc-action .tc-label");
      if (lab && /Fluchttunnel kriechen/.test(lab.textContent || "")) lab.textContent = "Fluchttunnel";
    }, 120);
    var startBtn = document.getElementById("start-btn");
    if (startBtn) startBtn.addEventListener("click", function () {
      ensureAudio();
      setTimeout(function () {
        toast(S.alignment === "boese" ? "Rolle: BÖSE – die Schwabinger Bank wartet ($ auf der Karte)." : "Rolle: GUT – Kurier & Helfer. Liefere Pakete!");
      }, 300);
    });
    (function uiLoop() { try { updateHudEls(g, false); } catch (e) {} requestAnimationFrame(uiLoop); })();

    // Test-/Debug-Helfer (nur lesend bzw. für die Prüfung)
    S.api = {
      cfg: CFG, prison: PR, cell: CELL, vent: VENT, card: CARD, tunnel: TUNNEL, gate: GATE,
      setWanted: function (n) { setWanted(g, n, "debug"); },
      arrest: function () { arrest(g); },
      police: function () { return activePolice().map(function (c) { return { x: +c.x.toFixed(1), z: +c.z.toFixed(1), speed: +c.speed.toFixed(1), red: c.sbLights.red.emissiveIntensity, blue: c.sbLights.blue.emissiveIntensity }; }); },
      action: function () { var a = currentAction(g); return a ? a.label : ""; }
    };
    S.installed = true;
  }

  function waitForGame() {
    var tries = 0;
    (function tick() {
      var g = window.__SB_GAME;
      if (g && g.world && g.world.scene) { try { install(g); } catch (e) { console.warn("Sonnenbucht Gameplay v2:", e); } return; }
      if (++tries < 600) setTimeout(tick, 50);
    })();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", waitForGame); else waitForGame();
})();
