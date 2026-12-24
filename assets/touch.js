/* Sonnenbucht – Touch-Steuerung mit automatischer Erkennung Touch/Tastatur.
   Übersetzt Berührungen in dieselben Tastatur-/Maus-Ereignisse, die das Spiel ohnehin nutzt. */
(function () {
  "use strict";

  var KEYS = {
    KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d",
    ShiftLeft: "Shift", Space: " ", KeyE: "e", KeyF: "f", KeyQ: "q", KeyM: "m"
  };
  var coarse = window.matchMedia("(pointer: coarse)");
  var fineHover = window.matchMedia("(hover: hover) and (pointer: fine)");

  function prefersTouch() {
    return coarse.matches || ((navigator.maxTouchPoints || 0) > 0 && !fineHover.matches);
  }

  var mode = prefersTouch() ? "touch" : "keys";
  var held = Object.create(null);     // code -> Anzahl Quellen, die die Taste halten
  var joyHeld = [];                   // aktuell vom Joystick gehaltene Richtungstasten
  var el = {};
  var inCar = false;
  var lastPrompt = null;

  function key(type, code) {
    window.dispatchEvent(new KeyboardEvent(type, {
      code: code, key: KEYS[code] || code, bubbles: true, cancelable: true
    }));
  }
  function press(code) {
    held[code] = (held[code] || 0) + 1;
    if (held[code] === 1) key("keydown", code);
  }
  function release(code) {
    if (!held[code]) return;
    held[code] -= 1;
    if (held[code] === 0) { delete held[code]; key("keyup", code); }
  }
  function tap(code) { key("keydown", code); key("keyup", code); }
  function releaseAll() {
    Object.keys(held).forEach(function (c) { key("keyup", c); });
    held = Object.create(null);
    joyHeld = [];
    joyReset();
    document.querySelectorAll(".tc-btn.is-down").forEach(function (b) { b.classList.remove("is-down"); });
  }

  function playing() {
    var hud = document.getElementById("hud");
    var shop = document.getElementById("shop");
    var help = document.getElementById("help");
    return hud && !hud.classList.contains("hidden") &&
      shop.classList.contains("hidden") && help.classList.contains("hidden") &&
      document.getElementById("start").classList.contains("hidden");
  }

  /* ---------- Anzeige ---------- */
  function applyMode() {
    var root = document.documentElement;
    root.classList.toggle("sb-touch", mode === "touch");
    root.classList.toggle("sb-keys", mode === "keys");
    if (el.toggle) {
      var toTouch = mode !== "touch";
      el.toggle.textContent = toTouch ? "Touch" : "Tastatur";
      el.toggle.setAttribute("aria-label", toTouch ? "Auf Touch-Steuerung umschalten" : "Auf Tastatur-Steuerung umschalten");
      el.toggle.setAttribute("aria-pressed", mode === "touch" ? "true" : "false");
    }
    if (mode !== "touch") releaseAll();
    refreshContext(true);
  }
  function setMode(m) { if (m !== mode) { mode = m; applyMode(); } }

  function controlsVisible() { return mode === "touch" && playing(); }

  function refreshContext(force) {
    var vis = controlsVisible();
    if (el.touch) {
      el.touch.classList.toggle("hidden", !vis);
      el.touch.setAttribute("aria-hidden", vis ? "false" : "true");
    }
    if (el.toggle) {
      var hud = document.getElementById("hud");
      el.toggle.classList.toggle("hidden", !(hud && !hud.classList.contains("hidden")));
    }
    if (!vis) { if (Object.keys(held).length) releaseAll(); return; }

    var sun = window.__SUN;
    var car = false;
    try { car = !!(sun && sun.pos && sun.pos().car); } catch (e) {}
    if (car !== inCar || force) {
      inCar = car;
      el.touch.classList.toggle("in-car", car);
      el.touch.classList.toggle("on-foot", !car);
      el.joy.setAttribute("aria-label", car ? "Lenken, Gas und Bremsen" : "Laufen");
      el.sprint.querySelector(".tc-label").textContent = car ? "Boost" : "Sprint";
    }
    var p = document.getElementById("prompt");
    var txt = p ? (p.getAttribute("data-sb-raw") || p.textContent || "") : "";
    if (txt !== lastPrompt || force) {
      lastPrompt = txt;
      var label = "Aktion";
      if (car) label = "Aussteigen";
      else if (/^E\s/.test(txt)) label = txt.replace(/^E\s+/, "").split("·")[0].trim();
      el.action.querySelector(".tc-label").textContent = label;
      el.action.classList.toggle("is-ready", car || /^E\s/.test(txt));
    }
    adaptPrompt();
  }

  /* Tastatur-Hinweise („E  Einsteigen“) im Touch-Modus ohne Taste anzeigen */
  var rewriting = false;
  function adaptPrompt() {
    var p = document.getElementById("prompt");
    if (!p || rewriting) return;
    var t = p.textContent || "";
    if (/^E\s+/.test(t)) p.setAttribute("data-sb-raw", t);
    if (mode === "touch" && /^E\s+/.test(t)) {
      rewriting = true;
      p.textContent = t.replace(/^E\s+/, "");
      rewriting = false;
    }
  }

  /* ---------- Joystick ---------- */
  var joy = { id: null, cx: 0, cy: 0, r: 48 };
  function joyReset() {
    joy.id = null;
    if (el.knob) el.knob.style.transform = "translate(0px, 0px)";
    if (el.joy) el.joy.classList.remove("is-active");
  }
  function joyMove(x, y) {
    var dx = x - joy.cx, dy = y - joy.cy;
    var len = Math.hypot(dx, dy);
    var max = joy.r;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    el.knob.style.transform = "translate(" + dx.toFixed(1) + "px, " + dy.toFixed(1) + "px)";
    var nx = dx / max, ny = dy / max;
    var want = [];
    var dead = 0.24, diag = 0.38;
    var ax = Math.abs(nx), ay = Math.abs(ny);
    if (Math.hypot(nx, ny) > dead) {
      if (ay >= ax * diag * 0.6 && ay > dead * 0.8) want.push(ny < 0 ? "KeyW" : "KeyS");
      if (ax >= ay * diag * 0.6 && ax > dead * 0.8) want.push(nx < 0 ? "KeyA" : "KeyD");
      // Bei fast gerader Bewegung die Nebenachse unterdrücken
      if (ay > ax * 2.2) want = want.filter(function (c) { return c === "KeyW" || c === "KeyS"; });
      if (ax > ay * 2.2) want = want.filter(function (c) { return c === "KeyA" || c === "KeyD"; });
    }
    joyHeld.forEach(function (c) { if (want.indexOf(c) < 0) release(c); });
    want.forEach(function (c) { if (joyHeld.indexOf(c) < 0) press(c); });
    joyHeld = want;
  }
  function joyEnd() {
    joyHeld.forEach(release);
    joyHeld = [];
    joyReset();
  }

  /* ---------- Kamera per Wischen ---------- */
  var look = { id: null, x: 0, y: 0 };
  function lookMove(x, y) {
    var canvas = document.getElementById("view");
    var mx = x - look.x, my = y - look.y;
    look.x = x; look.y = y;
    if (!mx && !my) return;
    var ev = new MouseEvent("mousemove", { bubbles: true, cancelable: true, buttons: 1 });
    try {
      Object.defineProperty(ev, "movementX", { value: mx * 1.6 });
      Object.defineProperty(ev, "movementY", { value: my * 1.6 });
    } catch (e) { return; }
    window.dispatchEvent(ev);
  }

  /* ---------- Aufbau ---------- */
  function button(id, label, cls, aria) {
    var b = document.createElement("button");
    b.type = "button";
    b.id = id;
    b.className = "tc-btn " + cls;
    b.setAttribute("aria-label", aria || label);
    var s = document.createElement("span");
    s.className = "tc-label";
    s.textContent = label;
    b.appendChild(s);
    return b;
  }

  function bindHold(b, code) {
    var ids = new Set();
    b.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      ids.add(e.pointerId);
      try { b.setPointerCapture(e.pointerId); } catch (x) {}
      b.classList.add("is-down");
      press(code);
    });
    function up(e) {
      if (!ids.has(e.pointerId)) return;
      ids.delete(e.pointerId);
      release(code);
      if (!ids.size) b.classList.remove("is-down");
    }
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("lostpointercapture", up);
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  function bindTap(b, fn) {
    b.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      b.classList.add("is-down");
      fn();
    });
    function up() { b.classList.remove("is-down"); }
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
    b.addEventListener("pointerleave", up);
    b.addEventListener("click", function (e) { if (e.detail === 0) fn(); }); // Tastatur-Aktivierung
  }

  function build() {
    var hud = document.getElementById("hud");
    if (!hud || document.getElementById("touch-controls")) return;

    var t = document.createElement("div");
    t.id = "touch-controls";
    t.className = "touch-controls hidden on-foot";
    t.setAttribute("aria-hidden", "true");

    var zone = document.createElement("div");
    zone.id = "tc-look";
    zone.className = "tc-look";
    zone.setAttribute("aria-hidden", "true");
    t.appendChild(zone);

    var j = document.createElement("div");
    j.id = "tc-joy";
    j.className = "tc-joy";
    j.setAttribute("role", "application");
    j.setAttribute("aria-label", "Laufen");
    var knob = document.createElement("div");
    knob.className = "tc-knob";
    j.appendChild(knob);
    t.appendChild(j);

    var pad = document.createElement("div");
    pad.className = "tc-pad";
    var fire = button("tc-fire", "Schießen", "tc-primary tc-foot");
    var gas = button("tc-gas", "Gas", "tc-primary tc-car");
    var brake = button("tc-brake", "Bremse", "tc-mid tc-car", "Bremsen oder rückwärts");
    var sprint = button("tc-sprint", "Sprint", "tc-mid", "Sprint oder Boost");
    var action = button("tc-action", "Aktion", "tc-mid tc-action");
    var weapon = button("tc-weapon", "Waffe", "tc-small tc-foot", "Waffe wechseln");
    var medkit = button("tc-medkit", "Medikit", "tc-small tc-foot");
    [fire, gas, brake, sprint, action, weapon, medkit].forEach(function (b) { pad.appendChild(b); });
    t.appendChild(pad);
    document.body.appendChild(t);

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.id = "input-toggle";
    toggle.className = "hidden";
    hud.appendChild(toggle);

    el = { touch: t, look: zone, joy: j, knob: knob, fire: fire, gas: gas, brake: brake,
      sprint: sprint, action: action, weapon: weapon, medkit: medkit, toggle: toggle };

    bindHold(fire, "Space");
    bindHold(gas, "KeyW");
    bindHold(brake, "KeyS");
    bindHold(sprint, "ShiftLeft");
    bindTap(action, function () { tap("KeyE"); });
    bindTap(weapon, function () { tap("KeyQ"); });
    bindTap(medkit, function () { tap("KeyF"); });

    /* Joystick: an Pointer-ID gebunden, mehrere Finger gleichzeitig möglich */
    j.addEventListener("pointerdown", function (e) {
      if (joy.id !== null) return;
      e.preventDefault();
      var r = j.getBoundingClientRect();
      joy.cx = r.left + r.width / 2;
      joy.cy = r.top + r.height / 2;
      joy.r = r.width * 0.36;
      joy.id = e.pointerId;
      try { j.setPointerCapture(e.pointerId); } catch (x) {}
      j.classList.add("is-active");
      joyMove(e.clientX, e.clientY);
    });
    j.addEventListener("pointermove", function (e) {
      if (e.pointerId === joy.id) { e.preventDefault(); joyMove(e.clientX, e.clientY); }
    });
    function jup(e) { if (e.pointerId === joy.id) joyEnd(); }
    j.addEventListener("pointerup", jup);
    j.addEventListener("pointercancel", jup);
    j.addEventListener("lostpointercapture", jup);
    j.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    /* Wischen auf freier Fläche dreht die Kamera */
    zone.addEventListener("pointerdown", function (e) {
      if (look.id !== null) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      look.id = e.pointerId;
      look.x = e.clientX; look.y = e.clientY;
      try { zone.setPointerCapture(e.pointerId); } catch (x) {}
    });
    zone.addEventListener("pointermove", function (e) {
      if (e.pointerId === look.id) { e.preventDefault(); lookMove(e.clientX, e.clientY); }
    });
    function lup(e) { if (e.pointerId === look.id) look.id = null; }
    zone.addEventListener("pointerup", lup);
    zone.addEventListener("pointercancel", lup);
    zone.addEventListener("lostpointercapture", lup);
    zone.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    toggle.addEventListener("click", function () {
      setMode(mode === "touch" ? "keys" : "touch");
      toggle.blur();
    });

    /* Menü-Hinweise im Touch-Modus */
    document.querySelectorAll(".controls").forEach(function (ul) {
      var items = [
        ["Joystick", "Laufen und lenken"],
        ["Wischen", "Umsehen und zielen"],
        ["Sprint", "Sprint und Boost"],
        ["Aktion", "Einsteigen, aussteigen, Paket, Laden"],
        ["Schießen", "Schießen, nur zu Fuß"],
        ["Waffe", "Waffe wählen"],
        ["Medikit", "Heilen"]
      ];
      items.forEach(function (it) {
        var li = document.createElement("li");
        li.className = "touch-only";
        var k = document.createElement("kbd");
        k.textContent = it[0];
        li.appendChild(k);
        li.appendChild(document.createTextNode(" " + it[1]));
        ul.appendChild(li);
      });
      Array.prototype.forEach.call(ul.children, function (li) {
        if (!li.classList.contains("touch-only")) li.classList.add("keys-only");
      });
    });

    /* Erkennung */
    window.addEventListener("touchstart", function (e) {
      if (e.isTrusted) setMode("touch");
    }, { passive: true, capture: true });
    var ARROWS = { ArrowUp: "KeyW", ArrowDown: "KeyS", ArrowLeft: "KeyA", ArrowRight: "KeyD" };
    var arrowDown = {};
    window.addEventListener("keydown", function (e) {
      if (!e.isTrusted) return;
      setMode("keys");
      if (ARROWS[e.code] && !arrowDown[e.code]) { arrowDown[e.code] = true; press(ARROWS[e.code]); }
      if (ARROWS[e.code]) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["Shift", "Control", "Alt", "Meta", "CapsLock"].indexOf(e.key) >= 0) return;
      setMode("keys");
    }, true);
    window.addEventListener("keyup", function (e) {
      if (!e.isTrusted || !ARROWS[e.code]) return;
      if (arrowDown[e.code]) { arrowDown[e.code] = false; release(ARROWS[e.code]); }
    }, true);
    window.addEventListener("blur", function () { arrowDown = {}; releaseAll(); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) releaseAll(); });
    window.addEventListener("resize", function () { releaseAll(); });

    var p = document.getElementById("prompt");
    if (p) new MutationObserver(adaptPrompt).observe(p, { childList: true, characterData: true, subtree: true });

    applyMode();
    setInterval(refreshContext, 120);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
