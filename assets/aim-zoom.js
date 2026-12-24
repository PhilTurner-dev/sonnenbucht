/* Sonnenbucht – Zieleinstellung / Waffen-Blick (ADS, Over-the-Shoulder)
   Eigenständiges Modul. Ändert game.js, touch.js, swim.js usw. nicht.
   Hängt sich nur an Instanz-Methoden von window.__SB_GAME (updateCamera, syncActors, tryFire),
   ruft die Originale immer auf und setzt eigene Werte danach.
   Desktop: rechte Maustaste halten oder Taste V umschalten (Q bleibt Waffe wechseln).
   Touch:   Knopf „Zielen“ links neben „Schießen“ (im Auto und beim Schwimmen ausgeblendet). */
(function () {
  "use strict";

  var ADS_FOV = 40;
  var A = {
    want: false,        // Spieler möchte zielen (Toggle oder Rechtsklick)
    rmb: false,         // rechte Maustaste gehalten
    k: 0,               // 0..1 Überblendung
    natFov: null,       // FOV, das das Spiel ohne Zielen hätte
    recoil: 0,
    installed: false,
    active: false,
    blocked: ""
  };
  window.__AIM = A;

  /* ---------- Overlay & Stil ---------- */
  var css = [
    "#aim-overlay{position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity 120ms linear;z-index:4}",
    "#aim-overlay.on{opacity:1}",
    "#aim-vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 52%,rgba(8,6,18,.18) 70%,rgba(8,6,18,.62) 100%)}",
    "#aim-reticle{position:absolute;left:50%;top:50%;width:64px;height:64px;transform:translate(-50%,-50%) scale(1.25);transition:transform 140ms ease-out}",
    "#aim-overlay.on #aim-reticle{transform:translate(-50%,-50%) scale(1)}",
    "#aim-reticle i{position:absolute;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.55),0 0 6px rgba(255,93,69,.55)}",
    "#aim-reticle .t{left:31px;top:8px;width:2px;height:15px}",
    "#aim-reticle .b{left:31px;bottom:8px;width:2px;height:15px}",
    "#aim-reticle .l{top:31px;left:8px;height:2px;width:15px}",
    "#aim-reticle .r{top:31px;right:8px;height:2px;width:15px}",
    "#aim-reticle .d{left:30px;top:30px;width:4px;height:4px;border-radius:50%;background:#ff5d45}",
    "#aim-reticle .ring{left:4px;top:4px;width:56px;height:56px;border-radius:50%;background:transparent;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55),0 0 0 1px rgba(0,0,0,.25)}",
    "#aim-reticle.kick{transform:translate(-50%,-50%) scale(1.12)!important;transition:none}",
    "#aim-badge{position:absolute;left:50%;top:calc(50% + 52px);transform:translate(-50%,0);padding:4px 10px;border-radius:999px;background:#101424d9;color:#fff;font:800 12px/1.2 Avenir Next,Segoe UI,Helvetica Neue,Arial,sans-serif;letter-spacing:.14em;white-space:nowrap;box-shadow:inset 0 0 0 1.5px #ff5d45}",
    "#aim-badge small{font-weight:600;letter-spacing:.02em;opacity:.82;margin-left:6px}",
    "html.sb-aiming #crosshair{opacity:0}",
    "#tc-aim{right:96px;bottom:6px}",
    "#tc-aim.is-on{background:#ffe14a;color:#1b140c;box-shadow:inset 0 0 0 3px #fff,0 8px 20px #00000059}",
    ".sb-aim-off #tc-aim{display:none}",
    "@media (max-width:900px),(max-height:500px){#aim-badge{top:auto;bottom:calc(50% + 40px);font-size:11px}#aim-reticle{width:56px;height:56px}#aim-reticle .t,#aim-reticle .b{left:27px;height:13px}#aim-reticle .l,#aim-reticle .r{top:27px;width:13px}#aim-reticle .d{left:26px;top:26px}#aim-reticle .ring{width:48px;height:48px}}"
  ].join("\n");

  var ui = { overlay: null, reticle: null, badgeHint: null, btn: null };

  function buildOverlay() {
    if (ui.overlay) return;
    var st = document.createElement("style");
    st.id = "aim-zoom-style";
    st.textContent = css;
    document.head.appendChild(st);
    var o = document.createElement("div");
    o.id = "aim-overlay";
    o.setAttribute("aria-hidden", "true");
    var v = document.createElement("div"); v.id = "aim-vig"; o.appendChild(v);
    var r = document.createElement("div"); r.id = "aim-reticle";
    ["ring", "t", "b", "l", "r", "d"].forEach(function (c) { var i = document.createElement("i"); i.className = c; r.appendChild(i); });
    o.appendChild(r);
    var b = document.createElement("div"); b.id = "aim-badge";
    b.appendChild(document.createTextNode("ZIELEN"));
    var s = document.createElement("small"); b.appendChild(s);
    o.appendChild(b);
    document.body.appendChild(o);
    ui.overlay = o; ui.reticle = r; ui.badgeHint = s;
  }

  function isTouchMode() { return document.documentElement.classList.contains("sb-touch"); }

  /* ---------- Touch-Knopf ---------- */
  function buildButton() {
    if (ui.btn) return true;
    var pad = document.querySelector("#touch-controls .tc-pad");
    if (!pad) return false;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "tc-aim";
    b.className = "tc-btn tc-mid tc-foot";
    b.setAttribute("aria-label", "Zielen ein- oder ausschalten");
    b.setAttribute("aria-pressed", "false");
    var s = document.createElement("span"); s.className = "tc-label"; s.textContent = "Zielen";
    b.appendChild(s);
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); setWant(!A.want); });
    b.addEventListener("click", function (e) { if (e.detail === 0) setWant(!A.want); });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    pad.appendChild(b);
    ui.btn = b;
    return true;
  }

  function setWant(v) {
    A.want = !!v;
    if (ui.btn) {
      ui.btn.classList.toggle("is-on", A.want);
      ui.btn.setAttribute("aria-pressed", A.want ? "true" : "false");
    }
  }

  /* ---------- Zustand ---------- */
  function game() { return window.__SB_GAME || null; }
  function blockedReason(g) {
    if (!g || g.mode !== "play") return "menu";
    if (g.player && g.player.car) return "car";
    var s = window.__SWIM;
    if (s && (s.state === "swim" || s.state === "fall" || s.state === "climb")) return "swim";
    return "";
  }

  /* ---------- Eingaben ---------- */
  function bindInput() {
    window.addEventListener("keydown", function (e) {
      var g = game();
      if (e.repeat || !g || g.mode !== "play") return;
      if (e.code === "KeyV") setWant(!A.want);
    });
    window.addEventListener("mousedown", function (e) {
      var g = game();
      if (!g || g.mode !== "play" || e.button !== 2) return;
      if (e.target !== g.canvas && document.pointerLockElement !== g.canvas) return;
      e.preventDefault();
      A.rmb = true;
      if (document.pointerLockElement !== g.canvas) { try { g.canvas.requestPointerLock(); } catch (x) {} }
    });
    window.addEventListener("mouseup", function (e) { if (e.button === 2) A.rmb = false; });
    window.addEventListener("blur", function () { A.rmb = false; });
    // Kontextmenü während des Spiels unterdrücken (Canvas tut das Spiel schon, hier fürs ganze Spielfeld)
    window.addEventListener("contextmenu", function (e) {
      var g = game();
      if (g && g.mode === "play" && !(e.target && e.target.closest && e.target.closest(".panel"))) e.preventDefault();
    });
    // Feinere Maus beim Zielen: nach dem Spiel-Listener einen Teil der Bewegung zurücknehmen
    window.addEventListener("mousemove", function (e) {
      var g = game();
      if (!g || A.k < 0.05 || g.mode !== "play") return;
      if (!(document.pointerLockElement === g.canvas || e.buttons === 1)) return;
      var f = 0.42 * A.k;
      g.mouseX -= (e.movementX || 0) * f;
      g.mouseY -= (e.movementY || 0) * f;
    });
  }

  /* ---------- Kamera ---------- */
  function install(g) {
    if (A.installed) return;
    A.installed = true;
    var V3 = g.camera.position.constructor;
    var tmpPos = new V3(), tmpLook = new V3(), adsPos = new V3(), adsLook = new V3();

    var origCam = g.updateCamera;
    g.updateCamera = function (dt) {
      var cam = this.camera;
      if (A.natFov != null && this.mode !== "menu") cam.fov = A.natFov;
      var r = origCam.apply(this, arguments);
      if (this.mode === "menu") { A.natFov = null; A.k = 0; return r; }
      A.natFov = cam.fov;

      var why = blockedReason(this);
      A.blocked = why;
      if (why) { if (A.want) setWant(false); A.rmb = false; }
      var target = (!why && (A.want || A.rmb)) ? 1 : 0;
      var d = Math.min(0.05, dt || 0.016);
      A.k += (target - A.k) * (1 - Math.exp(-(target ? 11 : 13) * d));
      if (Math.abs(target - A.k) < 0.002) A.k = target;
      A.recoil *= Math.exp(-14 * d);
      var on = A.k > 0.001;
      A.active = A.k > 0.5;
      document.documentElement.classList.toggle("sb-aiming", A.k > 0.35);
      if (ui.overlay) {
        ui.overlay.classList.toggle("on", A.k > 0.35);
        ui.badgeHint.textContent = isTouchMode() ? "Zielen tippen zum Beenden" : (A.rmb ? "Rechtsklick loslassen" : "V zum Beenden");
      }
      if (!on) return r;

      var e = A.k * A.k * (3 - 2 * A.k); // smoothstep
      var p = this.player, yaw = this.viewYaw, pitch = this.viewPitch;
      var fx = Math.sin(yaw), fz = Math.cos(yaw);       // vorwärts
      var rx = -Math.cos(yaw), rz = Math.sin(yaw);      // rechts aus Kamerasicht
      var swimY = (window.__SWIM && window.__SWIM.y != null) ? window.__SWIM.y - 0.27 : 0;
      var baseY = 1.72 - pitch * 0.55 + swimY;
      adsPos.set(p.x - fx * 2.35 + rx * 0.74, baseY, p.z - fz * 2.35 + rz * 0.74);
      try {
        var c = this.clipCamera(p.x + rx * 0.3, 1.5 + swimY, p.z + rz * 0.3, adsPos.x, adsPos.y, adsPos.z);
        if (c) adsPos.set(c.x, Math.max(0.75, c.y), c.z);
      } catch (x) {}
      // gleiche Blickneigung wie die Normalkamera (Treffer bleiben konsistent)
      var dy = (-0.75 + pitch * 3.3) / 8.85;
      adsLook.set(adsPos.x + fx * 10, adsPos.y + dy * 10 + A.recoil * 0.55, adsPos.z + fz * 10);

      tmpPos.copy(this.camPos).lerp(adsPos, e);
      tmpLook.copy(this.look).lerp(adsLook, e);
      cam.position.copy(tmpPos);
      cam.lookAt(tmpLook);
      cam.fov = A.natFov + (ADS_FOV - A.natFov) * e;
      cam.updateProjectionMatrix();
      return r;
    };

    // Figur schaut beim Zielen in Blickrichtung (GTA-Strafe-Gefühl)
    var origSync = g.syncActors;
    g.syncActors = function () {
      if (A.k > 0.3 && this.player && !this.player.car && !A.blocked) this.player.yaw = this.viewYaw;
      return origSync.apply(this, arguments);
    };

    // Rückstoß + hellerer Mündungsblitz im Ziel-Modus
    var origFire = g.tryFire;
    if (typeof origFire === "function") {
      g.tryFire = function () {
        var before = this.cool;
        var r = origFire.apply(this, arguments);
        if (A.k > 0.5 && this.cool > before && this.cool > 0.05 && !this.player.car) {
          A.recoil = Math.min(1, A.recoil + 0.55);
          this.viewPitch = Math.min(0.78, this.viewPitch + 0.006);
          var mf = this.muzzleFlash;
          if (mf && mf.scale) {
            mf.scale.setScalar(1.8);
            setTimeout(function () { mf.scale.setScalar(1); }, 45);
          }
          if (ui.reticle) {
            ui.reticle.classList.add("kick");
            setTimeout(function () { ui.reticle.classList.remove("kick"); }, 70);
          }
        }
        return r;
      };
    }
  }

  /* ---------- Touch-Sichtbarkeit (Auto/Wasser) ---------- */
  function refresh() {
    var tc = document.getElementById("touch-controls");
    if (tc) {
      buildButton();
      var why = blockedReason(game());
      tc.classList.toggle("sb-aim-off", why === "swim" || why === "car");
    }
  }

  function addHelp() {
    document.querySelectorAll(".controls").forEach(function (ul) {
      if (ul.querySelector(".aim-touch-help")) return;
      var li = document.createElement("li");
      li.className = "touch-only aim-touch-help";
      var k = document.createElement("kbd"); k.textContent = "Zielen";
      li.appendChild(k); li.appendChild(document.createTextNode(" Waffen-Blick an und aus, nur zu Fuß"));
      ul.appendChild(li);
    });
  }

  function boot() {
    buildOverlay();
    setTimeout(addHelp, 0);
    bindInput();
    var tries = 0;
    (function wait() {
      var g = game();
      // nach swim.js installieren, damit dessen Hooks schon sitzen
      if (g && (window.__SWIM ? window.__SWIM.installed : true) || tries > 200) { if (g) install(g); }
      else { tries++; setTimeout(wait, 100); return; }
      if (!g) setTimeout(wait, 250);
    })();
    setInterval(refresh, 150);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
