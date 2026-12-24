/* Sonnenbucht – Wasserfall & Schwimmen (COS-63)
   Eigenständiges Modul. Einzige Änderung in game.js: in expose() wird die Spielinstanz
   als window.__SB_GAME bereitgestellt. Das Modul hängt sich danach an einzelne
   Instanz-Methoden (driveFoot, moveCircle, syncActors, fireControl, interact, exitCar,
   relocateCar, refreshHud, updateCamera, die) und ändert keine Prototypen dauerhaft. */
(function () {
  "use strict";

  // ---------- Szene abgreifen (Three.js meldet Szenen über __THREE_DEVTOOLS__) ----------
  let scene = null;
  (function hookDevtools() {
    const prev = window.__THREE_DEVTOOLS__;
    const target = prev && typeof prev.addEventListener === "function" ? prev : new EventTarget();
    target.addEventListener("observe", function (ev) {
      const d = ev && ev.detail;
      if (d && d.isScene && !scene) scene = d;
    });
    if (target !== prev) window.__THREE_DEVTOOLS__ = target;
  })();

  const WATER_Y = 0.02;      // Wasser-Plane
  const LAND_Y = 0.27;       // dt: Standhöhe der Figuren auf Land
  const SEA = { minX: -720, maxX: 980, minZ: -440, maxZ: 440 }; // Bojen-/Horizontgrenze
  const SHALLOW = 7.0;       // Breite der Wat-Zone vor dem Strand
  const SEA_ID = "__swim_sea";

  const S = {
    game: null,
    installed: false,
    state: "land",           // land | wade | fall | swim | climb
    fallT: 0, fallFrom: LAND_Y, fallDur: 0.5,
    climbT: 0, climbFrom: null, climbTo: null,
    phase: 0, moveSpeed: 0, sprint: false,
    depth: 0, nearLand: null,
    submerged: 0,            // 0..1 wie weit die Schwimmhaltung angenommen ist
    boundaryCd: 0, strokeT: 0, rippleT: 0,
    prevOnLand: true, prevZone: null,
    carWaterT: 0, carSplashed: false,
    hintShown: false,
    y: LAND_Y,
  };
  window.__SWIM = S;

  // ---------- Geometrie-Helfer ----------
  function zoneAt(city, x, z) {
    const zones = city.zones;
    for (let pass = 0; pass < 2; pass++)
      for (const zn of zones) {
        if (zn.id === SEA_ID) continue;
        if (!!zn.bridge !== (pass === 0)) continue;
        for (const r of zn.rects)
          if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return zn;
      }
    return null;
  }
  function distRect(x, z, r) {
    const dx = x < r.minX ? r.minX - x : x > r.maxX ? x - r.maxX : 0;
    const dz = z < r.minZ ? r.minZ - z : z > r.maxZ ? z - r.maxZ : 0;
    return Math.hypot(dx, dz);
  }
  // Nächstes Land: {d, zone, px, pz}
  function nearestLand(city, x, z) {
    let best = null;
    for (const zn of city.zones) {
      if (zn.id === SEA_ID) continue;
      for (const r of zn.rects) {
        const d = distRect(x, z, r);
        if (!best || d < best.d) {
          best = { d, zone: zn, px: Math.min(Math.max(x, r.minX), r.maxX), pz: Math.min(Math.max(z, r.minZ), r.maxZ) };
        }
      }
    }
    return best;
  }
  function inSea(x, z) { return x >= SEA.minX && x <= SEA.maxX && z >= SEA.minZ && z <= SEA.maxZ; }
  function isShallowZone(zn) { return zn && zn.id === "beach"; }

  function withSea(city, fn) {
    const zones = city.zones;
    const sea = { id: SEA_ID, bridge: false, rects: [SEA] };
    zones.push(sea);
    try { return fn(); } finally { const i = zones.indexOf(sea); if (i >= 0) zones.splice(i, 1); }
  }

  // ---------- Effekte: Ringe & Gischt ----------
  const fx = { rings: [], drops: [], ready: false };
  function findMesh(pred) { let f = null; scene.traverse((o) => { if (!f && o.isMesh && pred(o)) f = o; }); return f; }
  function initFx() {
    if (fx.ready || !scene) return;
    const plane = scene.children.find((c) => c.isMesh && c.geometry && c.geometry.type === "PlaneGeometry");
    const basic = findMesh((o) => o.material && !Array.isArray(o.material) && o.material.type === "MeshBasicMaterial" && o.material.transparent);
    const sphere = findMesh((o) => o.geometry && o.geometry.type === "SphereGeometry" && o.material && o.material.type === "MeshBasicMaterial");
    if (!plane || !basic) return;
    const Attr = plane.geometry.attributes.position.constructor;
    const seg = 26, inner = 0.78, outer = 1.0, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
    }
    for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = plane.geometry.clone();
    geo.setAttribute("position", new Attr(new Float32Array(pos), 3));
    geo.setIndex(idx);
    if (geo.attributes.normal) geo.deleteAttribute("normal");
    if (geo.attributes.uv) geo.deleteAttribute("uv");
    geo.boundingSphere = null;
    for (let i = 0; i < 10; i++) {
      const m = basic.material.clone();
      m.color.setHex(0xe8fbff); m.transparent = true; m.opacity = 0; m.depthWrite = false; m.side = 2;
      const mesh = new basic.constructor(geo, m);
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 2;
      scene.add(mesh);
      fx.rings.push({ mesh, life: 0, max: 1, r0: 0.4, r1: 2 });
    }
    if (sphere) {
      for (let i = 0; i < 40; i++) {
        const m = sphere.material.clone();
        m.color.setHex(0xeafcff); m.transparent = true; m.opacity = 0.85; m.depthWrite = false;
        const mesh = new sphere.constructor(sphere.geometry, m);
        mesh.visible = false; mesh.frustumCulled = false;
        scene.add(mesh);
        fx.drops.push({ mesh, life: 0, max: 1, vx: 0, vy: 0, vz: 0, s: 0.3 });
      }
    }
    fx.ready = true;
  }
  function ring(x, z, r0, r1, life, strength) {
    if (!fx.ready) return;
    const r = fx.rings.find((q) => q.life <= 0);
    if (!r) return;
    r.life = r.max = life; r.r0 = r0; r.r1 = r1; r.strength = strength == null ? 0.7 : strength;
    r.mesh.position.set(x, WATER_Y + 0.035, z);
    r.mesh.visible = true;
  }
  function splash(x, z, n, power) {
    if (!fx.ready) return;
    let k = n;
    for (const d of fx.drops) {
      if (k <= 0) break;
      if (d.life > 0) continue;
      const a = Math.random() * Math.PI * 2, sp = (0.6 + Math.random() * 1.4) * power;
      d.vx = Math.cos(a) * sp; d.vz = Math.sin(a) * sp; d.vy = (2.2 + Math.random() * 2.2) * power;
      d.life = d.max = 0.45 + Math.random() * 0.3; d.s = 0.18 + Math.random() * 0.22 * power;
      d.mesh.position.set(x + (Math.random() - 0.5) * 0.5, WATER_Y + 0.1, z + (Math.random() - 0.5) * 0.5);
      d.mesh.visible = true;
      k--;
    }
  }
  function tickFx(dt) {
    if (!fx.ready) return;
    for (const r of fx.rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) { r.mesh.visible = false; continue; }
      const t = 1 - r.life / r.max;
      const s = r.r0 + (r.r1 - r.r0) * t;
      r.mesh.scale.set(s, 1, s);
      r.mesh.material.opacity = (1 - t) * r.strength;
    }
    for (const d of fx.drops) {
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) { d.mesh.visible = false; continue; }
      d.vy -= 9 * dt;
      d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
      if (d.mesh.position.y < WATER_Y) d.life = 0, (d.mesh.visible = false);
      d.mesh.scale.setScalar(d.s * Math.max(0.2, d.life / d.max));
    }
  }
  function splashSound(big) {
    const a = S.game && S.game.audio;
    if (!a || typeof a.burst !== "function") return;
    try {
      if (big) { a.burst(0.55, 1100, "lowpass", 0.42, 150); a.burst(0.3, 2600, "bandpass", 0.18); }
      else a.burst(0.22, 1800, "bandpass", 0.08);
    } catch (e) {}
  }

  // ---------- Zustand ----------
  function inWater() { return S.state === "wade" || S.state === "fall" || S.state === "swim"; }
  function toast(t) { try { S.game.hud.toast(t); } catch (e) {} }

  function enterWater(game, fromZone, x, z) {
    const nl = nearestLand(game.world.city, x, z);
    S.nearLand = nl;
    const shallow = isShallowZone(fromZone) && isShallowZone(nl && nl.zone);
    if (shallow) {
      S.state = "wade";
      splash(x, z, 3, 0.5);
    } else {
      S.state = "fall";
      S.fallT = 0; S.fallFrom = LAND_Y; S.fallDur = 0.48;
      S.splashed = false;
    }
    if (!S.hintShown) {
      S.hintShown = true;
      toast("Im Wasser: Laufen = schwimmen, Shift = schnelles Kraulen. Schießen geht im Wasser nicht.");
    }
  }

  function startClimb(game, target) {
    S.state = "climb";
    S.climbT = 0;
    S.climbFrom = { x: game.player.x, z: game.player.z, y: S.y };
    S.climbTo = target;
    splash(game.player.x, game.player.z, 5, 0.7);
    splashSound(false);
  }

  function findClimbTarget(game) {
    const city = game.world.city, p = game.player;
    const nl = nearestLand(city, p.x, p.z);
    if (!nl || nl.d > 3.2) return null;
    let dx = nl.px - p.x, dz = nl.pz - p.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    for (const inward of [0.9, 1.4, 2.0]) {
      const tx = nl.px + dx * inward, tz = nl.pz + dz * inward;
      if (!zoneAt(city, tx, tz)) continue;
      // Kollision mit Hindernissen prüfen
      const res = game.moveCircle(tx, tz, 0, 0, 0.42);
      if (Math.hypot(res.x - tx, res.z - tz) < 0.05) return { x: tx, z: tz };
    }
    return null;
  }

  // ---------- Installation ----------
  function install(game) {
    S.game = game;
    const city = game.world.city;
    const oMove = game.moveCircle, oFoot = game.driveFoot, oSync = game.syncActors,
      oFire = game.fireControl, oInteract = game.interact, oExit = game.exitCar,
      oReloc = game.relocateCar, oHud = game.refreshHud, oCam = game.updateCamera, oDie = game.die;

    let footCall = false;

    game.moveCircle = function (x, z, dx, dz, r) {
      if (!footCall) return oMove.call(this, x, z, dx, dz, r);
      return withSea(city, () => oMove.call(this, x, z, dx, dz, r));
    };

    game.relocateCar = function (car, x, z) {
      if (car !== this.player.car) return oReloc.call(this, car, x, z);
      return withSea(city, () => oReloc.call(this, car, x, z));
    };

    game.driveFoot = function (dt) {
      const p = this.player;
      if (S.state === "climb") { // während des Hochkletterns keine Steuerung
        S.climbT += dt;
        const t = Math.min(1, S.climbT / 0.55), e = t * t * (3 - 2 * t);
        p.x = S.climbFrom.x + (S.climbTo.x - S.climbFrom.x) * e;
        p.z = S.climbFrom.z + (S.climbTo.z - S.climbFrom.z) * e;
        S.y = S.climbFrom.y + (LAND_Y - S.climbFrom.y) * e + Math.sin(t * Math.PI) * 0.35;
        if (t >= 1) { S.state = "land"; S.y = LAND_Y; S.prevOnLand = true; }
        S.moveSpeed = 0;
        return;
      }
      // Eingabe lesen
      let ix = 0, iz = 0;
      this.keys.has("KeyW") && (iz += 1);
      this.keys.has("KeyS") && (iz -= 1);
      this.keys.has("KeyD") && (ix += 1);
      this.keys.has("KeyA") && (ix -= 1);
      const moving = ix !== 0 || iz !== 0;
      const sprint = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
      S.sprint = sprint;

      const px = p.x, pz = p.z;
      const wasLand = !!zoneAt(city, px, pz);

      if (wasLand && S.state !== "land" && S.state !== "climb") S.state = "land";

      if (S.state === "land") {
        footCall = true;
        try { oFoot.call(this, dt); } finally { footCall = false; }
      } else {
        // Wasser-Bewegung
        const n = Math.hypot(ix, iz) || 1; ix /= n; iz /= n;
        let sp;
        if (S.state === "wade") {
          const deep = Math.min(1, S.depth / SHALLOW);
          sp = (sprint ? 6.4 : 4.4) * (1 - 0.25 * deep);
        } else sp = sprint ? 5.0 : 3.2;
        if (S.state === "fall") sp *= 0.6;
        const sy = Math.sin(this.viewYaw), cy = Math.cos(this.viewYaw);
        const dx = (sy * iz - cy * ix) * sp * dt, dz = (cy * iz + sy * ix) * sp * dt;
        footCall = true;
        let res;
        try { res = this.moveCircle(px, pz, dx, dz, 0.42); } finally { footCall = false; }
        // Außengrenze
        if (!inSea(px + dx, pz + dz) || (Math.abs(dx) + Math.abs(dz) > 1e-5 && Math.hypot(res.x - px, res.z - pz) < 1e-6 && !inSea(res.x + Math.sign(dx) * 0.5, res.z + Math.sign(dz) * 0.5))) {
          if (S.boundaryCd <= 0) { toast("Zu weit draußen – hier geht es zurück zur Bucht."); S.boundaryCd = 4; }
        }
        p.x = res.x; p.z = res.z;
      }

      const moved = Math.hypot(p.x - px, p.z - pz);
      S.moveSpeed = dt > 0 ? moved / dt : 0;
      S.boundaryCd = Math.max(0, S.boundaryCd - dt);

      const zn = zoneAt(city, p.x, p.z);
      if (zn) {
        // an Land
        if (S.state !== "land") {
          const steep = !(S.state === "wade");
          if (steep && S.state === "swim") {
            // Auf eine steile Kante gelaufen: zurück ins Wasser setzen und hochklettern
            const target = { x: p.x, z: p.z };
            p.x = px; p.z = pz;
            // Ziel etwas weiter landeinwärts
            const nl = nearestLand(city, px, pz);
            if (nl) {
              let ddx = target.x - px, ddz = target.z - pz; const l = Math.hypot(ddx, ddz) || 1;
              const tx = target.x + (ddx / l) * 0.6, tz = target.z + (ddz / l) * 0.6;
              if (zoneAt(city, tx, tz)) { target.x = tx; target.z = tz; }
            }
            S.state = "swim";
            startClimb(this, target);
            return;
          }
          S.state = "land"; S.y = LAND_Y;
        }
        S.prevZone = zn;
      } else {
        const nl = nearestLand(city, p.x, p.z);
        S.nearLand = nl; S.depth = nl ? nl.d : 99;
        if (S.state === "land") enterWater(this, S.prevZone, p.x, p.z);
        if (S.state === "fall") {
          S.fallT += dt;
          const t = Math.min(1, S.fallT / S.fallDur);
          S.y = S.fallFrom + (swimY() - S.fallFrom) * (t * t) - Math.sin(t * Math.PI) * 0.25;
          if (!S.splashed && t > 0.55) {
            S.splashed = true;
            splash(p.x, p.z, 16, 1.3);
            ring(p.x, p.z, 0.4, 2.4, 1.1, 0.6);
            ring(p.x, p.z, 0.2, 1.5, 0.8, 0.45);
            splashSound(true);
          }
          if (t >= 1) { S.state = "swim"; S.y = swimY(); }
        } else if (S.state === "wade") {
          const shallowHere = isShallowZone(nl && nl.zone) && S.depth < SHALLOW;
          if (!shallowHere) { S.state = "swim"; }
        } else if (S.state === "swim") {
          if (isShallowZone(nl && nl.zone) && S.depth < SHALLOW * 0.8) S.state = "wade";
        }
      }

      // Animationstempo
      if (S.state === "swim" || S.state === "wade") {
        const rate = S.state === "swim" ? (sprint && moving ? 9.5 : 6.2) : 7;
        S.phase += dt * (moving ? rate : 2.2);
        if (moving && S.state === "swim") {
          S.rippleT -= dt;
          if (S.rippleT <= 0) {
            S.rippleT = sprint ? 0.22 : 0.38;
            const bx = p.x - Math.sin(p.yaw) * 0.9, bz = p.z - Math.cos(p.yaw) * 0.9;
            ring(bx, bz, 0.25, sprint ? 1.1 : 0.8, 0.9, 0.32);
            splash(bx, bz, sprint ? 3 : 2, sprint ? 0.7 : 0.45);
          }
        }
        if (moving && S.state === "wade") {
          S.rippleT -= dt;
          if (S.rippleT <= 0) { S.rippleT = 0.32; ring(p.x, p.z, 0.25, 0.8, 0.7, 0.3); splash(p.x, p.z, 1, 0.4); }
        }
      }
    };

    function swimY() { return WATER_Y - 0.12; }

    game.syncActors = function (dt) {
      oSync.call(this, dt);
      initFx();
      tickFx(dt);
      const v = this.playerVis;
      if (!v || !v.group) return;
      const p = this.player;
      // Auto im Wasser
      updateCarWater(this, dt);

      if (this.player.car || S.state === "land") {
        if (v.group.rotation.order !== "XYZ") v.group.rotation.order = "XYZ";
        if (v.group.rotation.x !== 0) v.group.rotation.x = 0;
        S.submerged += (0 - S.submerged) * Math.min(1, dt * 8);
        if (S.state === "land") S.y = LAND_Y;
        return;
      }
      const g = v.group;
      g.rotation.order = "YXZ";
      g.rotation.y = p.yaw;
      const bob = Math.sin(this.visTime * 2.2) * 0.035;
      if (S.state === "climb") {
        g.rotation.x = 0.35 * Math.sin(Math.min(1, S.climbT / 0.55) * Math.PI);
        g.position.y = S.y;
        return;
      }
      if (S.state === "wade") {
        const deep = Math.min(1, S.depth / SHALLOW);
        const target = LAND_Y - 0.05 - deep * 0.62; // sinkt bis zur Brust
        S.y += (target - S.y) * Math.min(1, dt * 6);
        g.position.y = S.y + bob * deep;
        g.rotation.x = 0.12 * deep;
        S.submerged += (0 - S.submerged) * Math.min(1, dt * 6);
        // Arme beim Waten leicht seitlich ausbalancieren
        v.armL.rotation.z = 0.35 * deep; v.armR.rotation.z = -0.35 * deep;
        return;
      }
      // fall & swim
      const want = S.state === "swim" ? 1 : Math.min(1, S.fallT / S.fallDur * 1.2);
      S.submerged += (want - S.submerged) * Math.min(1, dt * (S.state === "fall" ? 5 : 4));
      if (S.state === "swim") S.y += (swimY() - S.y) * Math.min(1, dt * 5);
      g.position.y = S.y + bob * S.submerged;
      const fast = S.sprint && S.moveSpeed > 3.6;
      g.rotation.x = (S.state === "fall" && S.fallT < 0.25 ? 0.2 : 1.36) * Math.max(S.submerged, 0.3) + Math.sin(S.phase) * 0.04;
      const k = S.submerged;
      // Kraulen: Arme kreisen abwechselnd, Beine flattern
      const ph = S.phase;
      v.armL.rotation.x = lerp(v.armL.rotation.x, -Math.PI + Math.sin(ph) * 1.35, k);
      v.armR.rotation.x = lerp(v.armR.rotation.x, -Math.PI + Math.sin(ph + Math.PI) * 1.35, k);
      v.armL.rotation.z = lerp(v.armL.rotation.z || 0, 0.25 + Math.cos(ph) * 0.25, k);
      v.armR.rotation.z = lerp(v.armR.rotation.z || 0, -0.25 - Math.cos(ph + Math.PI) * 0.25, k);
      const kick = fast ? 16 : 11;
      v.legL.rotation.x = lerp(v.legL.rotation.x, Math.sin(this.visTime * kick) * 0.38, k);
      v.legR.rotation.x = lerp(v.legR.rotation.x, -Math.sin(this.visTime * kick) * 0.38, k);
      if (S.moveSpeed < 0.3) { // Wassertreten
        v.armL.rotation.x = lerp(-Math.PI * 0.55, Math.sin(this.visTime * 3) * 0.4 - Math.PI * 0.5, 0.5);
        v.armR.rotation.x = lerp(-Math.PI * 0.55, -Math.sin(this.visTime * 3) * 0.4 - Math.PI * 0.5, 0.5);
      }
    };
    function lerp(a, b, t) { return a + (b - a) * t; }

    function carInWater(car) {
      if (!car || !car.alive) return false;
      return !zoneAt(city, car.x, car.z);
    }
    function updateCarWater(game, dt) {
      const car = game.player.car;
      // abgesunkene, verlassene Autos darstellen
      for (const c of game.cars) {
        if (c.alive && c !== car && carInWater(c)) {
          c.speed = 0;
          c.visual.group.position.y = WATER_Y - 0.55;
        }
      }
      if (!car) { S.carWaterT = 0; S.carSplashed = false; return; }
      if (!carInWater(car)) { S.carWaterT = 0; S.carSplashed = false; return; }
      if (!S.carSplashed) {
        S.carSplashed = true;
        splash(car.x, car.z, 18, 1.4);
        ring(car.x, car.z, 0.8, 3.0, 1.2, 0.6);
        splashSound(true);
        toast("Das Auto ist im Wasser! Du steigst aus und schwimmst.");
      }
      S.carWaterT += dt;
      car.speed *= Math.exp(-3.2 * dt);
      if (Math.abs(car.speed) < 0.3) car.speed = 0;
      car.visual.group.position.y = LAND_Y - Math.min(1, S.carWaterT / 1.2) * 0.85;
      if (S.carWaterT > 0.9 || Math.abs(car.speed) === 0 && S.carWaterT > 0.5) exitCarToWater(game);
    }
    function exitCarToWater(game) {
      const car = game.player.car;
      if (!car) return;
      game.exitCar();
    }

    game.exitCar = function () {
      const car = this.player.car;
      const wet = carInWater(car);
      oExit.call(this);
      if (!this.player.car && wet) {
        const p = this.player;
        // neben das Auto ins Wasser setzen, falls der Ausstiegspunkt nicht passt
        // Im Wasser hinter dem Heck aussteigen, damit man nicht im Auto steckt
        let placed = false;
        for (const side of [1, -1]) {
          const bx = car.x + Math.cos(car.yaw) * 2.8 * side, bz = car.z - Math.sin(car.yaw) * 2.8 * side;
          if (!zoneAt(city, bx, bz) && inSea(bx, bz)) { p.x = bx; p.z = bz; placed = true; break; }
        }
        if (!placed) {
          const bx = car.x - Math.sin(car.yaw) * 3.6, bz = car.z - Math.cos(car.yaw) * 3.6;
          if (!zoneAt(city, bx, bz) && inSea(bx, bz)) p.x = bx, (p.z = bz);
        }
        else if (zoneAt(city, p.x, p.z)) { p.x = car.x + Math.cos(car.yaw) * 2.4; p.z = car.z - Math.sin(car.yaw) * 2.4; }
        if (!zoneAt(city, p.x, p.z)) {
          S.state = "swim"; S.y = swimY(); S.submerged = 0.6;
          splash(p.x, p.z, 8, 0.9); ring(p.x, p.z, 0.4, 1.6, 0.9, 0.5);
        }
        this.snapCam = true;
      }
    };

    game.fireControl = function (dt) {
      if (!this.player.car && inWater()) { this.triggerWas = true; return; }
      return oFire.call(this, dt);
    };

    const oNear = game.nearestCar;
    game.nearestCar = function (rad) {
      // Abgesoffene Autos im Wasser kann man nicht besteigen
      const c = oNear.call(this, rad);
      if (c && carInWater(c)) {
        let best = null, bd = rad;
        for (const k of this.cars) {
          if (!k.alive || k.burn >= 0 || carInWater(k)) continue;
          const d = Math.hypot(k.x - this.player.x, k.z - this.player.z);
          if (d < bd) { bd = d; best = k; }
        }
        return best;
      }
      return c;
    };

    game.interact = function () {
      if (this.mode === "play" && !this.player.car && (S.state === "swim" || S.state === "wade")) {
        const t = findClimbTarget(this);
        if (t && S.nearLand && S.nearLand.d < 3.2) { startClimb(this, t); return; }
      }
      if (this.mode === "play" && this.player.car && carInWater(this.player.car)) { this.exitCar(); return; }
      return oInteract.call(this);
    };

    game.refreshHud = function () {
      oHud.call(this);
      const prompt = document.getElementById("prompt");
      const water = !this.player.car && inWater();
      document.documentElement.classList.toggle("sb-in-water", water);
      if (!prompt || this.player.car) return;
      if ((S.state === "swim" || S.state === "wade") && S.nearLand && S.nearLand.d < 3.2 && !isShallowZone(S.nearLand.zone)) {
        prompt.textContent = "E  An Land klettern";
        prompt.classList.remove("hidden");
        S.promptOverride = true;
      } else {
        if (S.promptOverride) {
          S.promptOverride = false;
          const raw = this.hud.lastPrompt || "";
          prompt.textContent = raw;
          prompt.classList.toggle("hidden", raw === "");
          if (!/^E\s/.test(raw)) prompt.removeAttribute("data-sb-raw");
          else prompt.setAttribute("data-sb-raw", raw);
        }
      }
    };

    game.updateCamera = function (dt) {
      oCam.call(this, dt);
      if (this.mode !== "menu" && this.camera.position.y < WATER_Y + 0.6) this.camera.position.y = WATER_Y + 0.6;
    };

    game.die = function () {
      oDie.call(this);
      S.state = "land"; S.y = LAND_Y; S.submerged = 0;
    };

    S.installed = true;
    injectStyle();
  }

  function injectStyle() {
    if (document.getElementById("swim-style")) return;
    const st = document.createElement("style");
    st.id = "swim-style";
    st.textContent = "html.sb-in-water #tc-fire{opacity:.32;filter:grayscale(1);pointer-events:none}" +
      "html.sb-in-water #tc-fire .tc-label::after{content:' aus';font-size:.7em}" +
      "html.sb-in-water #crosshair{opacity:.15}";
    document.head.appendChild(st);
  }

  function wait() {
    const g = window.__SB_GAME;
    if (g && g.world && g.playerVis) { try { install(g); } catch (e) { console.warn("Sonnenbucht Schwimmen:", e); } return; }
    setTimeout(wait, 60);
  }
  wait();
})();
