/*
 * Sonnenbucht – Schwabing-Orte rund um den Bonner Platz (COS-62)
 * Eigenständiges Modul: baut U-Bahn-Eingänge, Gymnasien, Plätze/Parks und Läden
 * im Florida-Look in die bestehende Szene ein und ergänzt city.places + Liefermissionen.
 * Einziger Hook im Spielcode: window.__SB_GAME (eine Zeile in game.js).
 * Three.js wird nicht importiert, sondern über vorhandene Objekte der Szene geklont.
 */
(function () {
  "use strict";

  // ---------- Orte ----------
  // kind: ubahn | schule | platz | park | laden
  // echt: true = echter Name, false = GTA-Stil-Anspielung
  var SPOTS = [
    // U-Bahn
    { id: "u-bonner", kind: "ubahn", name: "U Bonner Platz", lines: "U3", echt: true, x: -63, z: 10.3, face: "N", sx: -63, sz: 11.6 },
    { id: "u-scheid", kind: "ubahn", name: "U Scheidplatz", lines: "U2 · U3", echt: true, x: -150, z: 10.3, face: "N", sx: -150, sz: 11.6 },
    { id: "u-freiheit", kind: "ubahn", name: "U Münchner Freiheit", lines: "U3 · U6", echt: true, x: 338, z: 10.3, face: "N", sx: 338, sz: 11.6 },
    { id: "u-hohenzollern", kind: "ubahn", name: "U Hohenzollernplatz", lines: "U2", echt: true, x: -64, z: -131.8, face: "S", sx: -64, sz: -133.2 },
    { id: "u-gisela", kind: "ubahn", name: "U Giselastraße", lines: "U3 · U6", echt: true, x: 352, z: -10.3, face: "S", sx: 352, sz: -11.6 },
    { id: "u-petuel", kind: "ubahn", name: "U Petuelring", lines: "U3", echt: true, x: -176, z: -78.3, face: "N", sx: -176, sz: -77.0 },
    // Gymnasien (bestehende Art-Deco-Gebäude bekommen Schul-Schild, Vordach und Fahnen)
    { id: "max", kind: "schule", name: "Maximiliansgymnasium", echt: true, b: [-70, -37.1], face: "N", sx: -70, sz: -51 },
    { id: "ovm", kind: "schule", name: "Oskar-von-Miller-Gymnasium", short: "Oskar-von-Miller-Gymn.", echt: true, b: [-70, 37.1], face: "S", sx: -70, sz: 51 },
    { id: "gisela", kind: "schule", name: "Gisela-Gymnasium", echt: true, b: [327.7, -33.1], face: "S", sx: 327.7, sz: -17.5 },
    { id: "sophie", kind: "schule", name: "Sophie-Scholl-Gymnasium", echt: true, b: [327.9, 24.7], face: "N", sx: 327.9, sz: 12.5 },
    { id: "willi", kind: "schule", name: "Willi-Graf-Gymnasium", echt: true, b: [-189.4, -26.5], face: "S", sx: -189.4, sz: -15.5 },
    // Plätze & Parks
    { id: "bonner-platz", kind: "platz", name: "Bonner Platz", echt: true, x: -88, z: 10.5, face: "N", sx: -88, sz: 12.5 },
    { id: "freiheit-platz", kind: "platz", name: "Münchner Freiheit", echt: true, x: 366, z: 10.5, face: "N", sx: 366, sz: 12.5 },
    { id: "kurfuerst", kind: "platz", name: "Kurfürstenplatz", echt: true, x: -150, z: -78.3, face: "N", sx: -150, sz: -77.0 },
    { id: "hohenz-str", kind: "platz", name: "Hohenzollernstraße", echt: true, x: -100, z: -131.8, face: "S", sx: -100, sz: -133.2 },
    { id: "luitpold", kind: "park", name: "Luitpoldpark", sub: "Luitpoldhügel", echt: true, x: 46, z: -131.5, face: "S", sx: 46, sz: -133.2 },
    // Läden & Treffpunkte (GTA-Stil-Anspielungen, keine echten Marken)
    { id: "eis", kind: "laden", name: "Eisdiele Isar-Eis", label: "EISDIELE ISAR-EIS", sub: "EIS · MILCHSHAKES", echt: false, x: 46, z: 61.2, face: "S", sx: 46, sz: 62.6, neon: "#ff4fd0", wall: 0xf7c6d9 },
    { id: "doener", kind: "laden", name: "Türkitch", label: "TÜRKITCH", sub: "DÖNER · MÜNCHNER FREIHEIT", echt: true, x: 352, z: 10.5, face: "N", sx: 352, sz: 12.4, neon: "#ffb02e", wall: 0xffd9a8 },
    { id: "pizza", kind: "laden", name: "Pizzeria Bella Schwabing", label: "PIZZA BELLA SCHWABING", sub: "PIZZA · PASTA", echt: false, x: -124, z: 78.3, face: "N", sx: -124, sz: 77.0, neon: "#7dff6a", wall: 0xf3e3b8 },
    { id: "kiosk", kind: "laden", name: "Kiosk Bonner Eck", label: "KIOSK BONNER ECK", sub: "ZEITUNGEN · GETRÄNKE", echt: false, x: -36, z: 10.5, face: "N", sx: -36, sz: 12.4, neon: "#39e7ff", wall: 0xbfe6f2 },
    { id: "skate", kind: "laden", name: "Skateshop Halfpipe", label: "SKATESHOP HALFPIPE", sub: "BOARDS · SNEAKER", echt: false, x: 46, z: -61.6, face: "N", sx: 46, sz: -63.0, neon: "#ffe14a", wall: 0xd8c8f0 },
    // Bank (fiktiver Name, keine echte Bankmarke)
    { id: "bank", kind: "bank", name: "Schwabinger Bank", label: "SCHWABINGER BANK", sub: "TRESOR · GOLD", echt: false, x: -54, z: -11.6, face: "S", sx: -54, sz: -12.4 },
    { id: "comic", kind: "laden", name: "Comicladen Panel & Heft", label: "COMICS PANEL & HEFT", sub: "COMICS · MANGA", echt: false, x: -176, z: 131.7, face: "S", sx: -176, sz: 133.0, neon: "#ff6f61", wall: 0xf6c1b5 }
  ];

  // ---------- Liefermissionen mit Schwabing-Bezug ----------
  var RUNS = [
    ["u-bonner", "luitpold", "Ersatzteile für die Rolltreppe"],
    ["freiheit-platz", "gisela", "Eis-Lieferung für die große Pause"],
    // Bank-Missionen
    ["bank", "airport", "Goldbarren-Transport zum Tresor-Flug"],
    ["u-freiheit", "bank", "Geheimer Tresor-Code für die Filiale"],
    ["kiosk", "max", "Pausenbrote fürs Lehrerzimmer"],
    ["skate", "u-scheid", "Neue Skateboards für den Pausenhof"],
    ["u-scheid", "sophie", "Schulbücher für die Bibliothek"],
    ["comic", "willi", "Comic-Hefte für die Schülerbücherei"],
    ["doener", "bonner-platz", "Döner-Boxen von der Freiheit zum Bonner Platz"],
    ["pizza", "hohenz-str", "Pizza für das Straßenfest"],
    ["airport", "bonner-platz", "Palmen-Setzlinge für den Bonner Platz"],
    ["beach", "u-gisela", "Sonnenschirme für den U-Bahn-Vorplatz"],
    ["eis", "kurfuerst", "Eine Kugel Eis für jeden am Kurfürstenplatz"],
    ["port", "u-hohenzollern", "Ersatzteile für ein Fischerboot"],
    ["u-petuel", "ovm", "Sporttaschen für den Sportunterricht"],
    ["luitpold", "kiosk", "Picknickkörbe vom Luitpoldhügel"]
  ];

  var GROUND = 0.225;
  var NORMAL = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

  function waitForGame() {
    var tries = 0;
    (function tick() {
      var g = window.__SB_GAME;
      if (g && g.world && g.world.scene) { try { init(g); } catch (e) { console.warn("Sonnenbucht Schwabing:", e); } return; }
      if (++tries < 600) setTimeout(tick, 50);
    })();
  }

  // ---------- Prototypen aus der Szene ----------
  function findProtos(scene) {
    var p = {};
    scene.traverse(function (o) {
      if (!o.geometry || o.isInstancedMesh) return;
      var t = o.geometry.type, m = o.material;
      if (!m || Array.isArray(m)) return;
      if (t === "BoxGeometry" && m.type === "MeshLambertMaterial" && !p.box) p.box = o;
      if (t === "BoxGeometry" && m.type === "MeshStandardMaterial" && !p.stdbox) p.stdbox = o;
      if (t === "CylinderGeometry" && !p.cyl) p.cyl = o;
      if (t === "PlaneGeometry" && m.map && m.map.isCanvasTexture && !p.plane) p.plane = o;
      if (t === "SphereGeometry" && m.type === "MeshBasicMaterial" && !p.sphere) p.sphere = o;
    });
    return p;
  }

  function Builder(protos, maxAniso) {
    this.p = protos;
    this.maxAniso = maxAniso || 4;
    this.mats = {};
  }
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
  Builder.prototype.basic = function (color) {
    var key = "basic|" + color;
    if (!this.mats[key]) {
      var m = (this.p.sphere || this.p.plane).material.clone();
      m.map = null; m.color.setHex(color); m.transparent = false; m.opacity = 1; m.fog = true;
      this.mats[key] = m;
    }
    return this.mats[key];
  };
  // Quader mit Weltmaßen (BoxGeometry 1x1x1, über Mesh-Skalierung)
  Builder.prototype.box = function (parent, w, h, d, x, y, z, mat, shadow) {
    var o = this.p.box.clone(false);
    o.geometry = this.p.box.geometry;
    o.material = mat;
    o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(w, h, d);
    o.castShadow = shadow !== false; o.receiveShadow = true;
    o.name = "";
    parent.add(o);
    return o;
  };
  Builder.prototype.cyl = function (parent, r, h, x, y, z, mat) {
    var src = this.p.cyl || this.p.box;
    var o = src.clone(false);
    o.material = mat;
    o.position.set(x, y, z); o.rotation.set(0, 0, 0);
    if (src.geometry.type === "CylinderGeometry") {
      var pr = src.geometry.parameters || { radiusTop: 1, height: 1 };
      o.scale.set(r / (pr.radiusTop || 1), h / (pr.height || 1), r / (pr.radiusTop || 1));
    } else o.scale.set(r * 2, h, r * 2);
    o.castShadow = true; o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  Builder.prototype.texture = function (w, h, draw) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    draw(ctx, w, h);
    var proto = this.p.plane.material.map;
    var t = new proto.constructor(c);
    t.colorSpace = proto.colorSpace;
    t.wrapS = proto.wrapS; t.wrapT = proto.wrapT;
    t.minFilter = proto.minFilter; t.magFilter = proto.magFilter;
    t.anisotropy = Math.min(8, this.maxAniso);
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  // Schild-Ebene; Front zeigt in lokales +Z
  Builder.prototype.sign = function (parent, w, h, x, y, z, tex, glow) {
    var o = this.p.plane.clone(false);
    var m = this.p.plane.material.clone();
    m.map = tex; m.color.setHex(0xffffff);
    m.transparent = false; m.opacity = 1;
    m.toneMapped = false; m.fog = false;
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4;
    if (glow && m.emissive !== undefined) { /* basic material */ }
    o.material = m;
    o.position.set(x, y, z); o.rotation.set(0, 0, 0);
    var pp = this.p.plane.geometry.parameters || { width: 1, height: 1 };
    o.scale.set(w / (pp.width || 1), h / (pp.height || 1), 1);
    o.castShadow = false; o.receiveShadow = false;
    o.renderOrder = 2;
    parent.add(o);
    return o;
  };

  // ---------- Canvas-Zeichnungen ----------
  function fitFont(ctx, text, weight, px, maxW, family) {
    var size = px;
    do {
      ctx.font = weight + " " + size + "px " + (family || "'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif");
      if (ctx.measureText(text).width <= maxW) break;
      size -= 2;
    } while (size > 10);
    return size;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawU(ctx, x, y, s) {
    // blaues Quadrat mit weißem U
    ctx.fillStyle = "#ffffff"; rr(ctx, x - 6, y - 6, s + 12, s + 12, s * 0.12); ctx.fill();
    ctx.fillStyle = "#0a4ea2"; rr(ctx, x, y, s, s, s * 0.08); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 " + Math.round(s * 0.82) + "px 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("U", x + s / 2, y + s * 0.55);
  }
  function drawBankSign(ctx, w, h) {
    var grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "#1b1f33"); grd.addColorStop(1, "#0b0d18");
    ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 12; ctx.shadowColor = "#ffcf5a"; ctx.shadowBlur = 28;
    ctx.strokeRect(16, 16, w - 32, h - 32);
    ctx.lineWidth = 3; ctx.strokeRect(34, 34, w - 68, h - 68);
    var gold = ctx.createLinearGradient(0, h * 0.15, 0, h * 0.62);
    gold.addColorStop(0, "#fff3b0"); gold.addColorStop(0.5, "#ffd35c"); gold.addColorStop(1, "#d99a1e");
    ctx.fillStyle = gold; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    fitFont(ctx, "SCHWABINGER BANK", "900", 104, w - 110);
    ctx.fillText("SCHWABINGER BANK", w / 2, h * 0.40);
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#fff6dc";
    ctx.font = "800 50px 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
    ctx.fillText("TRESOR  ·  GOLD", w / 2, h * 0.76);
    ctx.shadowBlur = 0;
  }
  function drawAtm(ctx, w, h) {
    ctx.fillStyle = "#10162a"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#f2c14e"; ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = "#10162a"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = "900 30px 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
    ctx.fillText("BANKOMAT", w / 2, 24);
    ctx.fillStyle = "#39e7ff"; ctx.shadowColor = "#39e7ff"; ctx.shadowBlur = 16;
    ctx.fillRect(28, 70, w - 56, 90);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#0b0d18"; ctx.font = "800 34px sans-serif";
    ctx.fillText("GOLD $", w / 2, 116);
    ctx.fillStyle = "#d8dde3";
    for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) ctx.fillRect(60 + c * 48, 185 + r * 30, 30, 18);
  }

  var DRAW = {
    ubahnCube: function (spot) {
      return function (ctx, w, h) {
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#0a4ea2"; ctx.fillRect(10, 10, w - 20, h - 20);
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "800 " + Math.round(h * 0.78) + "px 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
        ctx.fillText("U", w / 2, h * 0.54);
      };
    },
    ubahnName: function (spot) {
      return function (ctx, w, h) {
        ctx.fillStyle = "#0a4ea2"; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, 8); ctx.fillRect(0, h - 8, w, 8);
        var u = h - 40; drawU(ctx, 22, 20, u);
        var left = 22 + u + 30;
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
        var name = spot.name.replace(/^U /, "");
        fitFont(ctx, name, "800", 92, w - left - 30);
        ctx.fillText(name, left, spot.lines ? h * 0.40 : h * 0.52);
        if (spot.lines) {
          ctx.fillStyle = "#bcd6ff";
          ctx.font = "700 50px 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
          ctx.fillText(spot.lines, left, h * 0.76);
        }
      };
    },
    schule: function (spot) {
      return function (ctx, w, h) {
        ctx.fillStyle = "#f4ecdc"; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#1f6f6a"; ctx.lineWidth = 14; ctx.strokeRect(12, 12, w - 24, h - 24);
        ctx.strokeStyle = "#e0a23a"; ctx.lineWidth = 4; ctx.strokeRect(28, 28, w - 56, h - 56);
        ctx.fillStyle = "#0b2a2a"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        var two = false;
        if (two) {
          var parts = spot.name.split("-");
          var l1 = parts.slice(0, -1).join("-") + "-", l2 = parts[parts.length - 1];
          if (spot.name.indexOf("-") < 0) { l1 = spot.name; l2 = ""; }
          fitFont(ctx, l1, "800", 96, w - 90); var s1 = ctx.font;
          ctx.fillText(l1, w / 2, h * 0.36);
          fitFont(ctx, l2, "800", 96, w - 90);
          ctx.fillText(l2, w / 2, h * 0.70);
        } else {
          fitFont(ctx, spot.name, "800", 110, w - 90);
          ctx.fillText(spot.name, w / 2, h * 0.52);
        }
      };
    },
    platz: function (spot) {
      return function (ctx, w, h) {
        // Münchner Straßenschild-Anmutung, im Sonnenuntergangslicht
        ctx.fillStyle = "#f7f3ea"; rr(ctx, 0, 0, w, h, 26); ctx.fill();
        ctx.strokeStyle = "#1c2430"; ctx.lineWidth = 12; rr(ctx, 8, 8, w - 16, h - 16, 20); ctx.stroke();
        ctx.fillStyle = "#1c2430"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        fitFont(ctx, spot.name, "800", spot.sub ? 92 : 104, w - 70);
        ctx.fillText(spot.name, w / 2, spot.sub ? h * 0.38 : h * 0.52);
        if (spot.sub) {
          ctx.fillStyle = "#0b2f17";
          ctx.font = "800 76px 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
          ctx.fillText(spot.sub, w / 2, h * 0.74);
        }
      };
    },
    laden: function (spot) {
      return function (ctx, w, h) {
        ctx.fillStyle = "#1a0f24"; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = spot.neon; ctx.lineWidth = 10; ctx.shadowColor = spot.neon; ctx.shadowBlur = 26;
        rr(ctx, 16, 16, w - 32, h - 32, 22); ctx.stroke();
        ctx.fillStyle = spot.neon; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        fitFont(ctx, spot.label, "800", 92, w - 90);
        ctx.fillText(spot.label, w / 2, h * 0.40);
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#fff3d6";
        ctx.font = "700 46px 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif";
        ctx.fillText(spot.sub, w / 2, h * 0.74);
        ctx.shadowBlur = 0;
      };
    }
  };

  // ---------- Bauwerke ----------
  function makeGroup(spot) {
    var g = new spot.__groupProto.constructor();
    g.name = "sb-schwabing-" + spot.id;
    var n = NORMAL[spot.face];
    g.position.set(spot.x, GROUND, spot.z);
    // lokale +Z-Achse zeigt zur Straße
    g.rotation.y = Math.atan2(n[0], n[1]);
    return g;
  }

  function buildUbahn(B, g, spot) {
    var concrete = B.mat(0xd9d2c4), dark = B.mat(0x1d2330), rail = B.mat(0xb8c0c8), blue = B.mat(0x0a4ea2, 0x0a4ea2, 0.35);
    // Treppenabgang mit Umrandung
    B.box(g, 4.6, 0.9, 2.6, 0, 0.45, -1.6, concrete);
    B.box(g, 3.8, 0.92, 1.9, 0, 0.47, -1.6, dark, false);
    for (var i = 0; i < 4; i++) B.box(g, 3.6, 0.08, 0.32, 0, 0.93, -2.3 + i * 0.42, B.mat(0x8d8a84), false);
    // Geländer
    B.box(g, 0.08, 0.9, 2.6, -2.25, 1.35, -1.6, rail, false);
    B.box(g, 0.08, 0.9, 2.6, 2.25, 1.35, -1.6, rail, false);
    // Pfosten + blauer U-Würfel
    B.cyl(g, 0.09, 5.2, 3.1, 2.6, -0.4, rail);
    B.box(g, 1.5, 1.5, 1.5, 3.1, 5.0, -0.4, blue);
    var cubeTex = B.texture(256, 256, DRAW.ubahnCube(spot));
    [[0, 0.761, 0], [0, -0.761, Math.PI], [0.761, 0, Math.PI / 2], [-0.761, 0, -Math.PI / 2]].forEach(function (f) {
      var s = B.sign(g, 1.42, 1.42, 3.1 + f[0], 5.0, -0.4 + f[1], cubeTex);
      s.rotation.y = f[2];
    });
    // Stationsschild
    var nameTex = B.texture(1024, 256, DRAW.ubahnName(spot));
    B.box(g, 5.4, 1.45, 0.18, 0, 3.55, -0.45, blue);
    var s1 = B.sign(g, 5.3, 1.36, 0, 3.55, -0.35, nameTex);
    var s2 = B.sign(g, 5.3, 1.36, 0, 3.55, -0.55, nameTex); s2.rotation.y = Math.PI;
    B.cyl(g, 0.07, 2.9, -2.3, 1.45, -0.45, rail);
    B.cyl(g, 0.07, 2.9, 2.3, 1.45, -0.45, rail);
  }

  function buildSchool(B, g, spot, bld) {
    var cream = B.mat(0xf1e6cf), teal = B.mat(0x2a8c86), gold = B.mat(0xe0a23a, 0xe0a23a, 0.25), dark = B.mat(0x2b3340);
    var n = NORMAL[spot.face];
    var half = (n[1] !== 0 ? bld.d : bld.w) / 2;
    var front = half + 0.02; // lokale z der Fassade (Gruppe sitzt an der Fassade)
    var long = spot.name.length > 20;
    var sw = Math.min(long ? 12.5 : 10.5, (n[1] !== 0 ? bld.w : bld.d) - 1.0);
    var sh = long ? 3.4 : 2.4;
    var y = Math.min(Math.max(5.6, bld.h * 0.3), 7.6);
    // Art-Deco-Rahmen
    B.box(g, sw + 0.9, sh + 0.9, 0.22, 0, y, 0.14, teal, false);
    B.box(g, sw + 0.4, sh + 0.4, 0.26, 0, y, 0.2, cream, false);
    B.box(g, 0.5, sh + 1.9, 0.3, 0, y + 0.5, 0.18, gold, false); // Mittelstab über dem Schild
    B.box(g, sw * 0.55, 0.28, 0.3, 0, y + sh / 2 + 0.75, 0.2, gold, false);
    var tex = B.texture(long ? 1024 : 1024, long ? 320 : 256, DRAW.schule(spot));
    B.sign(g, sw, sh, 0, y, 0.35, tex);
    // Vordach über dem Eingang
    var cy = 3.6;
    B.box(g, 6.2, 0.28, 2.4, 0, cy, 1.2, teal);
    B.box(g, 6.4, 0.1, 2.5, 0, cy + 0.18, 1.2, gold, false);
    B.cyl(g, 0.09, cy, -2.8, cy / 2, 2.2, cream);
    B.cyl(g, 0.09, cy, 2.8, cy / 2, 2.2, cream);
    B.box(g, 2.6, 3.0, 0.12, 0, 1.5, 0.08, dark, false); // Tür
    // Fahnenmasten mit pastellfarbenen Wimpeln (ohne Hoheitszeichen)
    var cols = [0xff4fd0, 0x39e7ff];
    var fo = sw / 2 + 1.1;
    [-fo, fo].forEach(function (fx, i) {
      B.cyl(g, 0.06, 7.2, fx, 3.6, 1.4, B.mat(0xd8dde3));
      B.box(g, 0.04, 0.9, 1.5, fx, 6.5, 2.15, B.mat(cols[i]), false);
    });
  }

  function buildPlatz(B, g, spot) {
    var post = B.mat(0x6d747d), frame = B.mat(0x2f3640);
    var park = spot.kind === "park";
    B.cyl(g, 0.09, 3.8, -2.7, 1.9, 0, post);
    B.cyl(g, 0.09, 3.8, 2.7, 1.9, 0, post);
    var h = spot.sub ? 1.9 : 1.6;
    B.box(g, 6.5, h + 0.12, 0.12, 0, 3.1, 0, park ? B.mat(0x2f6b3c) : frame, false);
    var tex = B.texture(1024, spot.sub ? 320 : 256, DRAW.platz(spot));
    B.sign(g, 6.4, h, 0, 3.1, 0.07, tex);
    var back = B.sign(g, 6.4, h, 0, 3.1, -0.07, tex); back.rotation.y = Math.PI;
    if (spot.id === "bonner-platz") {
      // kleiner Brunnen mit Palmen-Duo als Florida-Anklang
      B.cyl(g, 1.7, 0.5, 0, 0.25, -3.2, B.mat(0xe8dcc4));
      B.cyl(g, 1.45, 0.52, 0, 0.27, -3.2, B.mat(0x2fb6c9, 0x2fb6c9, 0.2), false);
      B.cyl(g, 0.25, 1.6, 0, 0.9, -3.2, B.mat(0xe8dcc4));
    }
    if (park) {
      // Parkbank
      B.box(g, 2.2, 0.12, 0.6, 0, 0.55, -1.6, B.mat(0xb5784a));
      B.box(g, 2.2, 0.6, 0.1, 0, 0.9, -1.88, B.mat(0xb5784a));
    }
  }

  function buildBank(B, g, spot) {
    var stone = B.mat(0xf3e7cf), trim = B.mat(0xfff8ec), teal = B.mat(0x1f6f6a), dark = B.mat(0x1a1f2b);
    var gold = B.mat(0xe8b43a, 0xe8b43a, 0.35), glass = B.mat(0x2a4a66, 0x3f7fa8, 0.3), step = B.mat(0xd8cbb2);
    // Vorplatz + Stufen
    B.box(g, 12.6, 0.08, 3.4, 0, 0.04, 1.7, B.mat(0xcfc3aa), false);
    B.box(g, 11.6, 0.16, 3.0, 0, 0.08, 1.5, step, false);
    B.box(g, 11.2, 0.16, 2.4, 0, 0.24, 1.2, step, false);
    B.box(g, 10.8, 0.16, 1.8, 0, 0.40, 0.9, step, false);
    // Baukörper 11 x 7.2, Art-Deco
    B.box(g, 11.2, 0.5, 7.4, 0, 0.25, -3.6, trim);
    B.box(g, 11.0, 6.4, 7.2, 0, 3.2, -3.6, stone);
    // Gesimse + Stufenkrone
    B.box(g, 11.4, 0.22, 7.6, 0, 5.55, -3.6, gold, false);
    B.box(g, 11.6, 0.45, 7.8, 0, 6.6, -3.6, trim);
    B.box(g, 8.6, 0.55, 5.8, 0, 7.1, -3.6, stone);
    B.box(g, 5.6, 0.55, 3.8, 0, 7.65, -3.6, stone);
    B.box(g, 0.5, 1.3, 0.5, 0, 8.55, -3.6, gold, false);
    // seitliche Art-Deco-Lisenen
    [-5.1, 5.1].forEach(function (x) { B.box(g, 0.5, 6.0, 0.2, x, 3.2, 0.02, teal, false); });
    // Glasfront links/rechts + Tresortür in der Mitte
    [-3.3, 3.3].forEach(function (x) {
      B.box(g, 2.9, 3.3, 0.1, x, 2.35, 0.04, gold, false);
      B.box(g, 2.6, 3.0, 0.12, x, 2.35, 0.07, glass, false);
      B.box(g, 0.08, 3.0, 0.14, x, 2.35, 0.08, gold, false);
    });
    B.box(g, 3.0, 4.0, 0.12, 0, 2.5, 0.04, gold, false);
    // Tresortür (achteckig aus gedrehten Quadern, da die einzige Zylinder-Vorlage ein Palmenstamm-Kegel ist)
    var steel = B.mat(0x3a4252);
    function oct(r, d, y, z, mat) {
      var w = 2 * r * Math.tan(Math.PI / 8) + 0.02;
      for (var k = 0; k < 4; k++) { var o = B.box(g, 2 * r, w, d, 0, y, z, mat, false); o.rotation.z = k * Math.PI / 4; }
    }
    oct(1.3, 0.16, 2.45, 0.14, dark);
    oct(1.08, 0.18, 2.45, 0.17, steel);
    B.box(g, 0.42, 0.42, 0.2, 0, 2.45, 0.27, gold, false).rotation.z = Math.PI / 4;
    B.box(g, 1.5, 0.09, 0.12, 0, 2.45, 0.3, gold, false);
    B.box(g, 0.09, 1.5, 0.12, 0, 2.45, 0.3, gold, false);
    [[-0.62, 0], [0.62, 0], [0, -0.62], [0, 0.62]].forEach(function (o) {
      B.box(g, 0.16, 0.16, 0.2, o[0], 2.45 + o[1], 0.27, gold, false);
    });
    // 4 Säulen mit Kapitell
    // 4 eckige Art-Deco-Säulen mit Sockel und goldenem Kapitell
    [-4.2, -1.5, 1.5, 4.2].forEach(function (x) {
      B.box(g, 0.95, 0.3, 0.95, x, 0.62, 1.75, trim);
      B.box(g, 0.72, 4.2, 0.72, x, 2.85, 1.75, trim);
      [-0.18, 0, 0.18].forEach(function (o) { B.box(g, 0.05, 4.0, 0.03, x + o, 2.85, 2.12, B.mat(0xd9ccb2), false); });
      B.box(g, 0.98, 0.26, 0.98, x, 5.05, 1.75, gold);
    });
    // Portikus-Dach
    B.box(g, 10.6, 0.5, 2.9, 0, 5.45, 1.0, trim);
    B.box(g, 10.8, 0.14, 3.0, 0, 5.75, 1.0, gold, false);
    // Leuchtendes Gold-Schild über dem Eingang
    // Schild vor der Dachkante des Portikus (lokal z 2.45), damit die Unterzeile nicht verdeckt wird
    B.box(g, 8.8, 2.2, 0.3, 0, 6.95, 2.5, B.mat(0x0b0d18, 0xf2c14e, 0.12), false);
    B.box(g, 0.18, 0.18, 2.4, -3.6, 7.75, 1.3, gold, false);
    B.box(g, 0.18, 0.18, 2.4, 3.6, 7.75, 1.3, gold, false);
    var tex = B.texture(1024, 288, drawBankSign);
    B.sign(g, 8.6, 2.05, 0, 6.95, 2.67, tex);
    // Goldbarren-Deko neben dem Eingang
    [[-5.9, 1.3], [5.9, 1.3]].forEach(function (q) {
      B.box(g, 0.9, 0.32, 0.5, q[0], 0.24, q[1], gold);
      B.box(g, 0.7, 0.3, 0.42, q[0], 0.55, q[1], gold);
    });
    // Bankomat vor der Bank (nur Deko, keine Interaktion)
    B.box(g, 1.1, 1.9, 0.7, 4.3, 0.95, 2.55, B.mat(0x1c2436));
    B.box(g, 1.2, 0.12, 0.8, 4.3, 1.95, 2.55, gold, false);
    var atm = B.texture(256, 320, drawAtm);
    B.sign(g, 0.95, 1.25, 4.3, 1.2, 2.92, atm);
  }

  function buildLaden(B, g, spot) {
    var wall = B.mat(spot.wall), trim = B.mat(0xfff6ea), dark = B.mat(0x26303a), roof = B.mat(0xf4f0e6);
    // Pavillon 5.2 x 3.2 x 3.4
    B.box(g, 5.4, 0.18, 3.6, 0, 0.09, -1.8, trim);
    B.box(g, 5.2, 3.2, 3.2, 0, 1.78, -1.8, wall);
    // Art-Deco-Stufenkrone
    B.box(g, 5.6, 0.3, 3.6, 0, 3.5, -1.8, roof);
    B.box(g, 4.2, 0.3, 2.8, 0, 3.8, -1.8, roof);
    B.box(g, 2.6, 0.3, 2.0, 0, 4.1, -1.8, roof);
    // Schaufenster + Tür
    B.box(g, 2.4, 1.6, 0.08, -1.1, 1.6, -0.17, B.mat(0x6fd3e6, 0x6fd3e6, 0.25), false);
    B.box(g, 1.1, 2.3, 0.08, 1.7, 1.33, -0.17, dark, false);
    // Markise in Streifen
    for (var i = 0; i < 6; i++) {
      var st = B.box(g, 0.86, 0.08, 1.3, -2.15 + i * 0.86, 2.75, 0.45, B.mat(i % 2 ? 0xfff6ee : 0xff5d4a), false);
      st.rotation.x = 0.22;
    }
    // Neon-Schild auf dem Dach
    var neon = parseInt(spot.neon.slice(1), 16);
    B.box(g, 5.0, 1.55, 0.22, 0, 5.05, -0.7, B.mat(0x1a0f24, neon, 0.15));
    var tex = B.texture(1024, 320, DRAW.laden(spot));
    B.sign(g, 4.9, 1.48, 0, 5.05, -0.58, tex);
    var back = B.sign(g, 4.9, 1.48, 0, 5.05, -0.82, tex); back.rotation.y = Math.PI;
    B.cyl(g, 0.06, 0.9, -1.8, 4.45, -0.7, dark);
    B.cyl(g, 0.06, 0.9, 1.8, 4.45, -0.7, dark);
  }

  // ---------- Missionen ----------
  function hash(n) { var x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }

  function setupMissions(game) {
    var city = game.world.city;
    var protoGroup = null;
    SPOTS.forEach(function (s) {
      if (!city.places.some(function (p) { return p.id === "sb-" + s.id; })) {
        city.places.push({ id: "sb-" + s.id, name: s.name, x: s.sx, z: s.sz, sbSchwabing: s.kind });
      }
    });
    var counter = 0;
    function pick() {
      var d = game.save.deliveries;
      var idx = Math.floor(hash(d * 7 + 3 + counter * 0.37) * RUNS.length) % RUNS.length;
      counter++;
      var r = RUNS[idx];
      var pid = function (id) { return city.places.some(function (p) { return p.id === id; }) ? id : "sb-" + id; };
      return { fromId: pid(r[0]), toId: pid(r[1]), cargo: r[2], phase: "pickup", ambushA: false, ambushB: false, sbSchwabing: true };
    }
    function fix(m) {
      if (!m) return m;
      var bankM = function (a, b, c) { var pid = function (id) { return city.places.some(function (p) { return p.id === id; }) ? id : "sb-" + id; }; return { fromId: pid(a), toId: pid(b), cargo: c, phase: "pickup", ambushA: false, ambushB: false, sbSchwabing: true, sbBank: true }; };
      if (game.save.deliveries === 1) return bankM("u-freiheit", "bank", "Geheimer Tresor-Code für die Filiale");
      if (game.save.deliveries === 2) return bankM("bank", "airport", "Goldbarren-Transport zum Tresor-Flug");
      if (game.save.deliveries === 0) return { fromId: "airport", toId: "sb-bonner-platz", cargo: "Palmen-Setzlinge für den Bonner Platz", phase: "pickup", ambushA: false, ambushB: false, sbSchwabing: true };
      if (m.sbSchwabing) return m;
      var sb = function (id) { return String(id).indexOf("sb-") === 0; };
      if (sb(m.fromId) || sb(m.toId) || hash(game.save.deliveries * 3 + 1) < 0.7) return pick();
      return m;
    }
    var orig = game.makeMission.bind(game);
    game.makeMission = function () { return fix(orig()); };
    game.mission = fix(game.mission);
  }

  // ---------- Minimap ----------
  function setupMinimap(game) {
    var hud = game.hud;
    var orig = hud.drawMinimap.bind(hud);
    var colors = { bank: "#ffc21a", ubahn: "#2f7dff", schule: "#ffffff", platz: "#ffd36b", park: "#7dff6a", laden: "#ff4fd0" };
    hud.drawMinimap = function (e, t, n, s, r, a, o) {
      orig(e, t, n, s, r, a, o);
      var c = hud.ctx, city = hud.city;
      if (!c || !city) return;
      var h = 168, f = h / 2 / 125;
      c.save();
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.beginPath(); c.arc(h / 2, h / 2, h / 2 - 1, 0, Math.PI * 2); c.clip();
      c.translate(h / 2, h / 2); c.rotate(-n); c.scale(f, f); c.scale(1, -1); c.translate(-e, -t);
      var R = 3.2 / f; // konstante Bildschirmgröße
      city.places.forEach(function (p) {
        if (!p.sbSchwabing) return;
        var dx = (p.x - e) * f, dz = (p.z - t) * f;
        if (Math.hypot(dx, dz) > h / 2 - 4) return;
        c.save();
        c.translate(p.x, p.z); c.scale(1, -1); c.rotate(n); c.scale(-1, 1);
        var rr2 = 3.0 / f;
        if (p.sbSchwabing === "ubahn") {
          c.fillStyle = "#0a4ea2"; c.fillRect(-rr2, -rr2, rr2 * 2, rr2 * 2);
          c.strokeStyle = "#ffffff"; c.lineWidth = 0.9 / f; c.strokeRect(-rr2, -rr2, rr2 * 2, rr2 * 2);
          c.fillStyle = "#ffffff"; c.font = "800 " + (4.6 / f) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
          c.fillText("U", 0, 0.3 / f);
        } else {
          c.fillStyle = colors[p.sbSchwabing] || "#fff";
          c.beginPath(); c.arc(0, 0, (p.sbSchwabing === "bank" ? 3.4 : 2.3) / f, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "rgba(10,16,30,.85)"; c.lineWidth = 0.8 / f; c.stroke();
        }
        c.restore();
      });
      c.restore();
    };
  }

  // ---------- Ortsanzeige ----------
  function setupLocator(game) {
    var el = document.createElement("div");
    el.id = "sb-schwabing-loc";
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
    var cur = null, shownAt = 0;
    function update() {
      var f = game.player.car ? game.player.car : game.player;
      var best = null, bd = 1e9;
      game.world.city.places.forEach(function (p) {
        if (!p.sbSchwabing) return;
        var d = Math.hypot(f.x - p.x, f.z - p.z);
        if (d < bd) { bd = d; best = p; }
      });
      var playing = game.started && !document.getElementById("hud").classList.contains("hidden");
      if (best && bd < 34 && playing) {
        if (cur !== best.id) {
          cur = best.id;
          el.textContent = "";
          var tag = document.createElement("span");
          tag.className = "sb-loc-kind sb-loc-" + best.sbSchwabing;
          tag.textContent = { ubahn: "U-Bahn", schule: "Gymnasium", platz: "Platz", park: "Park", laden: "Treffpunkt", bank: "Bank" }[best.sbSchwabing];
          var nm = document.createElement("b"); nm.textContent = best.name;
          el.appendChild(tag); el.appendChild(nm);
        }
        el.classList.add("on");
      } else { el.classList.remove("on"); if (bd >= 40) cur = null; }
      requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }

  function addStyle() {
    var s = document.createElement("style");
    s.textContent = "#sb-schwabing-loc{position:fixed;left:50%;bottom:150px;transform:translate(-50%,-8px);display:flex;gap:8px;align-items:center;padding:6px 14px 6px 6px;border-radius:999px;background:#101424d1;color:#f6f1ea;font-weight:750;font-size:15px;pointer-events:none;opacity:0;transition:opacity .25s,transform .25s;z-index:5;max-width:70vw;white-space:nowrap}" +
      "#sb-schwabing-loc.on{opacity:1;transform:translate(-50%,0)}" +
      "#sb-schwabing-loc .sb-loc-kind{font-size:11px;letter-spacing:.06em;text-transform:uppercase;border-radius:999px;padding:3px 8px;background:#2f7dff;color:#fff}" +
      "#sb-schwabing-loc .sb-loc-schule{background:#2a8c86}#sb-schwabing-loc .sb-loc-platz{background:#c98a1b}#sb-schwabing-loc .sb-loc-park{background:#3c8a3a}#sb-schwabing-loc .sb-loc-laden{background:#d6339a}" +
      "#sb-schwabing-loc .sb-loc-bank{background:linear-gradient(180deg,#ffe08a,#d99a1e);color:#1a1206}"+
      "@media (max-height:480px){#sb-schwabing-loc{bottom:128px;font-size:13px;padding:4px 12px 4px 5px}}" +
      "@media (max-width:520px){#sb-schwabing-loc{bottom:150px;font-size:13px}}";
    document.head.appendChild(s);
  }

  // ---------- Kollision ----------
  function addCollision(game, solids) {
    var boxes = game.world.city.boxes;
    solids.forEach(function (s) { boxes.push(s); });
    if (game.grid && typeof game.grid.constructor === "function") {
      try { game.grid = new game.grid.constructor(boxes); } catch (e) { console.warn("Sonnenbucht Schwabing: Kollision", e); }
    }
  }

  function init(game) {
    if (game.__schwabing) return;
    game.__schwabing = true;
    var scene = game.world.scene;
    var protos = findProtos(scene);
    if (!protos.box || !protos.plane) { console.warn("Sonnenbucht Schwabing: Vorlagen fehlen"); return; }
    var maxAniso = 4;
    try { maxAniso = game.renderer.capabilities.getMaxAnisotropy(); } catch (e) {}
    var B = new Builder(protos, maxAniso);
    var groupProto = scene.children.find(function (o) { return o.type === "Group"; }) || game.world.beacon;
    var root = new groupProto.constructor();
    root.name = "sb-schwabing";
    var solids = [];
    var byId = {};
    game.world.city.buildings.forEach(function (b) { byId[b.x + "," + b.z] = b; });

    SPOTS.forEach(function (spot) {
      spot.__groupProto = groupProto;
      var g;
      if (spot.kind === "schule") {
        var bld = game.world.city.buildings.find(function (b) { return Math.abs(b.x - spot.b[0]) < 0.2 && Math.abs(b.z - spot.b[1]) < 0.2; });
        if (!bld) return;
        var n = NORMAL[spot.face];
        var half = n[1] !== 0 ? bld.d / 2 : bld.w / 2;
        g = new groupProto.constructor();
        g.name = "sb-schwabing-" + spot.id;
        g.position.set(bld.x + n[0] * half, GROUND, bld.z + n[1] * half);
        g.rotation.y = Math.atan2(n[0], n[1]);
        buildSchool(B, g, spot, bld);
      } else {
        g = makeGroup(spot);
        if (spot.kind === "ubahn") buildUbahn(B, g, spot);
        else if (spot.kind === "bank") {
          buildBank(B, g, spot);
          var bn = NORMAL[spot.face];
          // Gebäude inkl. Säulen (lokal z +2.2 .. -7.2), Goldbarren seitlich
          var bx = spot.x - bn[0] * 2.5, bz = spot.z - bn[1] * 2.5;
          var bhw = bn[0] !== 0 ? 4.7 : 5.6, bhd = bn[0] !== 0 ? 5.6 : 4.7;
          solids.push({ minX: bx - bhw, maxX: bx + bhw, minZ: bz - bhd, maxZ: bz + bhd, h: 8 });
          solids.push({ minX: spot.x + 3.7, maxX: spot.x + 4.9, minZ: spot.z + 2.15, maxZ: spot.z + 2.95, h: 2 });
        } else if (spot.kind === "laden") {
          buildLaden(B, g, spot);
          var nn = NORMAL[spot.face];
          // Grundfläche des Pavillons (lokal z -0.2 .. -3.4) in Weltkoordinaten
          var cx = spot.x - nn[0] * 1.8, cz = spot.z - nn[1] * 1.8;
          var hw = nn[0] !== 0 ? 1.6 : 2.6, hd = nn[0] !== 0 ? 2.6 : 1.6;
          solids.push({ minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd, h: 3.6 });
        } else buildPlatz(B, g, spot);
      }
      root.add(g);
    });
    scene.add(root);
    addCollision(game, solids);
    setupMissions(game);
    setupMinimap(game);
    addStyle();
    setupLocator(game);
    window.__SCHWABING = { spots: SPOTS.map(function (s) { return { id: s.id, kind: s.kind, name: s.name, echt: s.echt, x: s.sx, z: s.sz }; }), runs: RUNS, root: root };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", waitForGame); else waitForGame();
})();
