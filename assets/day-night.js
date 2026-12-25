/* Sonnenbucht – Tag-Nacht-Zyklus & Sicht-Mechanik (day-night.js)
   Eigenständiges Modul. Ändert keine anderen Dateien. Hängt sich an:
   - window.__SB_GAME (Instanz-Methoden updateEnemy, driveViper, tryFire, hitscan, animateWorld)
   - window.__GTA6.state (Sonne, Bloom, Grading) und die Szene (Licht, Nebel, Himmel, Wasser)
   - __THREE_DEVTOOLS__ wird nur erweitert (addEventListener), nie ersetzt.
   API: window.__SB_DAYNIGHT = { getHour, setHour, isNight, getNightFactor, getVisibilityFactor, getAimBonus, ... } */
(function () {
  "use strict";

  // ---------- Szene über __THREE_DEVTOOLS__ (nur erweitern) ----------
  let devScene = null;
  (function hookDevtools() {
    const prev = window.__THREE_DEVTOOLS__;
    const target = prev && typeof prev.addEventListener === "function" ? prev : new EventTarget();
    target.addEventListener("observe", function (ev) {
      const d = ev && ev.detail;
      if (d && d.isScene && !devScene) devScene = d;
    });
    if (target !== prev) window.__THREE_DEVTOOLS__ = target;
  })();

  const DAY_SECONDS = 270;          // 4,5 Minuten Echtzeit = 24 Spielstunden
  const START_HOUR = 10;            // Start am Vormittag
  const SKIP_SECONDS = 2.4;         // weicher Sprung zur nächsten Tageszeit
  const PHASES = [                  // T / Tipp aufs Badge: Tag -> Abend -> Nacht -> Morgen -> Tag
    { id: "tag", name: "Tag", from: 9, to: 17, jump: 13 },
    { id: "abend", name: "Abend", from: 17, to: 20.5, jump: 18.75 },
    { id: "nacht", name: "Nacht", from: 20.5, to: 30, jump: 23 },
    { id: "morgen", name: "Morgen", from: 6, to: 9, jump: 7 },
  ];

  const S = {
    hour: START_HOUR, n: 0, gold: 0, elev: 0, ready: false, game: null,
    skip: null, hintState: "day", hintArmed: false,
    firing: false, base: null,
  };

  // ---------- Mathe ----------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const wrap24 = (h) => ((h % 24) + 24) % 24;
  function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * clamp(t, 0, 1); }

  // Sonnenbahn: Aufgang ca. 06:00 im Osten (+x), Untergang ca. 19:15 im Westen (-x), Süden ~ -z
  function sunDirAt(h) {
    const th = ((h - 6) / 13.25) * Math.PI;
    const x = Math.cos(th), s = Math.sin(th);
    const v = [x, s * 0.9, -0.42 * Math.max(s, 0) - 0.12];
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  }
  function sunElevDeg(h) { return Math.sin(((h - 6) / 13.25) * Math.PI) * 62; }
  // Mond: geht ca. 19:30 im Osten auf, ca. 07:30 im Westen unter
  function moonDirAt(h) {
    const th = ((wrap24(h - 19.5)) / 12) * Math.PI;
    const s = Math.sin(th);
    const v = [Math.cos(th) * 0.85, Math.max(0.18, s * 0.75), -0.35];
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function phaseOf(h) {
    h = wrap24(h);
    if (h >= 6 && h < 9) return PHASES[3];
    if (h >= 9 && h < 17) return PHASES[0];
    if (h >= 17 && h < 20.5) return PHASES[1];
    return PHASES[2];
  }

  // ---------- Öffentliche Kennzahlen ----------
  function computeFactors(h) {
    const e = sunElevDeg(h);
    const n = smooth(2, -12, e);                                   // 0 Tag … 1 Nacht
    const gold = smooth(-7, 1, e) * (1 - smooth(12, 28, e));         // Morgen-/Abendgold
    return { e, n, gold };
  }
  function getVisibilityFactor() { return 1 - 0.45 * S.n; }       // Tag 1.0, Nacht 0.55
  function getAimBonus() { return lerp(1.25, 0.8, S.n); }         // >1 präziser, <1 ungenauer

  // ---------- Paletten (linear, vor Tonemapping) ----------
  const PAL = {
    day:   { top: [0.07, 0.27, 0.82], hor: [0.52, 0.74, 0.96], glow: [1.0, 0.9, 0.7],
             fog: [0.66, 0.77, 0.9], sun: [1.0, 0.95, 0.86], hemiSky: [0.66, 0.76, 1.0], hemiGround: [0.5, 0.44, 0.36],
             shallow: [0.05, 0.5, 0.55], deep: [0.02, 0.26, 0.42] },
    gold:  { top: [0.2, 0.15, 0.46], hor: [1.0, 0.46, 0.18], glow: [1.0, 0.52, 0.22],
             fog: [0.95, 0.52, 0.32], sun: [1.0, 0.56, 0.26], hemiSky: [0.85, 0.58, 0.48], hemiGround: [0.5, 0.32, 0.22],
             shallow: [0.04, 0.42, 0.48], deep: [0.02, 0.22, 0.36] },
    night: { top: [0.006, 0.012, 0.04], hor: [0.035, 0.055, 0.12], glow: [0.4, 0.5, 0.8],
             fog: [0.03, 0.045, 0.09], sun: [0.6, 0.7, 1.0], hemiSky: [0.32, 0.4, 0.7], hemiGround: [0.07, 0.07, 0.1],
             shallow: [0.01, 0.05, 0.08], deep: [0.004, 0.02, 0.05] },
  };
  function pal(key) {
    const d = PAL.day[key], g = PAL.gold[key], nn = PAL.night[key];
    const dg = mix3(d, g, S.gold);
    return mix3(dg, nn, S.n);
  }

  // ---------- Szenen-Referenzen ----------
  const R = { scene: null, hemi: null, amb: null, sunLight: null, sky: null, water: null, windows: [], neon: [], glowMats: [],
    V3: null, Color: null, Mesh: null, IMesh: null, Basic: null, Plane: null, Cyl: null, Tex: null, M4: null,
    halo: null, pool: null, lampPos: [], haloTex: null, poolTex: null, coneMat: null, headPoolMat: null, cars: new WeakSet() };

  function setRGB(c, a) { if (c) c.setRGB(a[0], a[1], a[2]); }

  // ---------- Himmel mit Sonnenverlauf, Sternen und Mond ----------
  const SKY_FRAG = [
    "varying vec3 vDir;",
    "uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uGlow;",
    "uniform float uNight; uniform float uSunVis; uniform float uTime; uniform float uGold;",
    "float dnHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }",
    // weiches Rauschen aus 4 Oktaven (für Wolken)
    "float dnNoise(vec3 p){",
    "  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);",
    "  float a = dnHash(i), b = dnHash(i + vec3(1.0, 0.0, 0.0)), c = dnHash(i + vec3(0.0, 1.0, 0.0)), d = dnHash(i + vec3(1.0, 1.0, 0.0));",
    "  float e = dnHash(i + vec3(0.0, 0.0, 1.0)), f2 = dnHash(i + vec3(1.0, 0.0, 1.0)), g = dnHash(i + vec3(0.0, 1.0, 1.0)), h = dnHash(i + vec3(1.0, 1.0, 1.0));",
    "  return mix(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(mix(e, f2, f.x), mix(g, h, f.x), f.y), f.z);",
    "}",
    "float dnFbm(vec3 p){",
    "  float s = 0.0, a = 0.5;",
    "  for (int i = 0; i < 4; i++) { s += a * dnNoise(p); p = p * 2.03 + vec3(1.7, 9.2, 4.1); a *= 0.5; }",
    "  return s;",
    "}",
    "void main(){",
    "  vec3 d = normalize(vDir);",
    "  float h = clamp(d.y, 0.0, 1.0);",
    "  float t = pow(h, 0.6);",
    "  vec3 col = mix(uHor, uTop, smoothstep(0.0, 0.5, t));",
    "  col = mix(col, uTop, smoothstep(0.5, 1.0, t) * 0.5);",
    "  col += uHor * 0.12 * (1.0 - smoothstep(0.0, 0.18, h));",
    "  if (d.y < 0.0) col = uHor * (1.0 + d.y * 0.7);",
    "  float sd = max(dot(d, uSun), 0.0);",
    "  col += uGlow * (pow(sd, 5.0) * 0.3 + pow(sd, 48.0) * 0.45) * uSunVis;",
    "  col += vec3(1.25, 1.1, 0.9) * smoothstep(0.99925, 0.9997, sd) * 1.5 * uSunVis;",
    // Wolken: über der Kuppel gestapelt, langsam ziehend, in zwei Größen
    "  if (d.y > 0.015) {",
    "    vec2 uv = d.xz / (d.y + 0.12);",
    "    vec2 wind = vec2(uTime * 0.012, uTime * 0.005);",
    "    vec2 q = uv * 0.55 + wind;",
    "    float n1 = dnFbm(vec3(q, uTime * 0.01));",
    "    vec2 q2 = uv * 1.6 + wind * 1.7 + vec2(7.3, 2.1);",
    "    float n2 = dnFbm(vec3(q2, uTime * 0.015 + 3.0));",
    "    float cover = 0.62 - 0.16 * uGold;",
    "    float c1 = smoothstep(cover, cover + 0.2, n1);",
    "    float c2 = smoothstep(cover + 0.06, cover + 0.3, n2) * 0.7;",
    "    float cl = clamp(c1 + c2 * (1.0 - c1), 0.0, 1.0);",
    "    cl *= smoothstep(0.015, 0.2, d.y);",
    "    float lit = clamp((n1 - 0.45) * 3.0 + 0.55, 0.0, 1.0);",
    "    vec3 shade = mix(vec3(0.62, 0.68, 0.82), vec3(0.55, 0.42, 0.55), uGold);",
    "    shade = mix(shade, vec3(0.1, 0.12, 0.2), uNight);",
    "    vec3 bright = mix(vec3(1.0, 1.0, 1.0), vec3(1.0, 0.7, 0.46), uGold);",
    "    bright = mix(bright, vec3(0.16, 0.18, 0.28), uNight);",
    "    bright += uGlow * sd * 0.35 * uSunVis;",
    "    vec3 cc = mix(shade, bright, lit);",
    "    col = mix(col, cc, cl * mix(0.85, 0.35, uNight));",
    "  }",
    "  if (uNight > 0.01) {",
    "    vec3 p = d * 230.0; vec3 c = floor(p); float r = dnHash(c);",
    "    vec3 f = fract(p) - 0.5;",
    "    float star = step(0.982, r) * smoothstep(0.36, 0.05, length(f));",
    "    float tw = 0.65 + 0.35 * sin(uTime * 2.3 + r * 91.0);",
    "    col += vec3(0.85, 0.9, 1.0) * star * tw * uNight * smoothstep(0.03, 0.3, d.y) * (0.9 + 1.6 * fract(r * 37.0));",
    "    float md = dot(d, uMoon);",
    "    col += vec3(1.0, 0.98, 0.9) * smoothstep(0.99935, 0.9997, md) * 2.2 * uNight;",
    "    col += vec3(0.35, 0.45, 0.7) * pow(max(md, 0.0), 28.0) * 0.18 * uNight;",
    "  }",
    "  gl_FragColor = vec4(col, 1.0);",
    "}",
  ].join("\n");

  function initSky(game) {
    const sky = game.world.sky;
    const m = sky && sky.material;
    if (!m || !m.uniforms || !m.uniforms.uSun) return;
    const C = R.Color, V = m.uniforms.uSun.value.constructor;
    m.uniforms.uMoon = { value: new V(0, 1, 0) };
    m.uniforms.uTop = { value: new C() }; m.uniforms.uHor = { value: new C() }; m.uniforms.uGlow = { value: new C() };
    m.uniforms.uNight = { value: 0 }; m.uniforms.uSunVis = { value: 1 }; m.uniforms.uTime = { value: 0 }; m.uniforms.uGold = { value: 0 };
    m.fragmentShader = SKY_FRAG;
    m.needsUpdate = true;
    // Der sichtbare Himmel ist oft eine eigene Kuppel (z. B. vom Grafik-Modul): dort denselben Shader holen.
    // Sucht laufend, denn das Grafik-Modul kann den Himmel später austauschen.
    R.skyDomes = [];
    function findDomes() {
      let added = 0;
      R.scene.traverse((o) => {
        const mm = o.material;
        if (!o.isMesh || o === sky || !mm || !mm.isShaderMaterial || !mm.uniforms || !mm.fragmentShader) return;
        if (mm.fragmentShader.indexOf("dnFbm") >= 0) return;
        if (mm.uniforms.uTop && mm.uniforms.uHor && mm.uniforms.uNight) {
          mm.uniforms.uGold = { value: 0 };
          mm.fragmentShader = SKY_FRAG;
          mm.needsUpdate = true;
          R.skyDomes.push(mm); added++;
        }
      });
      return added;
    }
    findDomes();
    setInterval(findDomes, 1000);
    R.sky = m;
  }

  // ---------- Wasser: Glanz an Tageszeit koppeln ----------
  function patchWater(game) {
    const w = game.world.water;
    if (!w || !w.uniforms || !w.uniforms.uSun) return false;
    const mats = [];
    R.scene.traverse((o) => { if (o.material && o.material.uniforms === w.uniforms) mats.push(o.material); });
    const mat = mats[0];
    if (!mat) return false;
    if (!mat.userData || !mat.userData.g6Water) return false; // warten, bis das Grafik-Upgrade sein Wasser gesetzt hat
    if (mat.userData.dnPatched) return true;
    const V = w.uniforms.uSun.value.constructor;
    w.uniforms.uDNGlint = { value: 1 };
    w.uniforms.uDNWarm = { value: 1 };
    w.uniforms.uDNSpec = { value: new V(1.6, 1.05, 0.55) };
    let fs = mat.fragmentShader;
    fs = "uniform float uDNGlint;\nuniform float uDNWarm;\nuniform vec3 uDNSpec;\n" + fs;
    fs = fs.replace("vec3(1.6, 1.05, 0.55) * 1.4;", "uDNSpec * 1.4 * uDNGlint;");
    fs = fs.replace("sky += vec3(1.0, 0.55, 0.3) * pow(rs, 8.0) * 0.5;", "sky += vec3(1.0, 0.55, 0.3) * pow(rs, 8.0) * 0.5 * uDNWarm;");
    fs = fs.replace("sunSide * 0.55);", "sunSide * 0.55 * uDNWarm);");
    fs = fs.replace("detail * vec3(1.0, 0.85, 0.65);", "detail * uDNSpec * 0.6 * uDNGlint;");
    mat.fragmentShader = fs;
    mat.needsUpdate = true;
    mat.userData.dnPatched = true;
    R.water = w;
    return true;
  }

  // ---------- Texturen (Canvas) ----------
  function radialTex(inner, outer, warm) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const c = cv.getContext("2d");
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(" + warm + "," + inner + ")");
    g.addColorStop(0.35, "rgba(" + warm + "," + (inner * 0.45) + ")");
    g.addColorStop(1, "rgba(" + warm + "," + outer + ")");
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const t = new R.Tex(cv);
    t.needsUpdate = true;
    if (R.texColorSpace) t.colorSpace = R.texColorSpace;
    return t;
  }

  function findCtor(pred, pick) { let f = null; R.scene.traverse((o) => { if (!f && pred(o)) f = pick(o); }); return f; }

  function initClasses(game) {
    R.V3 = game.camera.position.constructor;
    R.M4 = game.camera.matrixWorld.constructor;
    R.Color = R.scene.fog ? R.scene.fog.color.constructor : null;
    R.Mesh = findCtor((o) => o.isMesh && !o.isInstancedMesh && o.material && o.material.type === "MeshBasicMaterial", (o) => o.constructor);
    R.Basic = findCtor((o) => o.isMesh && o.material && o.material.type === "MeshBasicMaterial", (o) => o.material.constructor);
    R.IMesh = findCtor((o) => o.isInstancedMesh, (o) => o.constructor);
    R.Plane = game.world.water.geometry ? null : null;
    R.scene.traverse((o) => { if (!R.Plane && o.geometry && o.geometry.type === "PlaneGeometry") R.Plane = o.geometry.constructor; });
    R.scene.traverse((o) => { if (!R.Cyl && o.geometry && o.geometry.type === "CylinderGeometry") R.Cyl = o.geometry.constructor; });
    R.scene.traverse((o) => {
      const m = o.material;
      if (!R.Tex && m && !Array.isArray(m) && m.map && m.map.image && m.map.image.getContext) { R.Tex = m.map.constructor; R.texColorSpace = m.map.colorSpace; }
    });
    return !!(R.V3 && R.M4 && R.Color && R.Mesh && R.Basic && R.IMesh && R.Plane && R.Tex);
  }

  function additive(map, opacity) {
    const m = new R.Basic({ map: map, transparent: true, opacity: opacity, depthWrite: false });
    m.blending = 2; // AdditiveBlending
    m.toneMapped = false;
    m.fog = false;
    return m;
  }

  // ---------- Straßenlaternen: Glow-Halos + Lichtinseln ----------
  function initLamps() {
    let glow = null;
    R.scene.traverse((o) => { if (!glow && o.isInstancedMesh && o.material && o.material.name === "LampGlow") glow = o; });
    const pts = [];
    if (glow) {
      glow.updateMatrixWorld(true);
      if (!glow.geometry.boundingBox) glow.geometry.computeBoundingBox();
      const c = new R.V3(); glow.geometry.boundingBox.getCenter(c);
      const m = new R.M4(), v = new R.V3();
      for (let i = 0; i < glow.count; i++) {
        glow.getMatrixAt(i, m);
        v.copy(c).applyMatrix4(m).applyMatrix4(glow.matrixWorld);
        pts.push({ x: v.x, y: v.y, z: v.z });
      }
    }
    // kleine Kugel-Lampen (Promenade) ebenfalls mit Halo
    R.scene.traverse((o) => {
      if (o.isInstancedMesh && o.geometry && o.geometry.type === "SphereGeometry" && o.material && o.material.emissiveIntensity > 1.5 && o.count <= 64) {
        o.updateMatrixWorld(true);
        const m = new R.M4(), v = new R.V3();
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.set(0, 0, 0).applyMatrix4(m).applyMatrix4(o.matrixWorld); pts.push({ x: v.x, y: v.y, z: v.z, small: true }); }
      }
    });
    if (!pts.length) return;
    R.lampPos = pts;
    R.haloTex = radialTex(1, 0, "255,214,150");
    R.poolTex = (() => {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 128;
      const c = cv.getContext("2d");
      const warm = "255,196,128";
      // weicher Rand: mehrere Stufen, dazu ein warm leuchtender Kern
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(" + warm + ",0.95)");
      g.addColorStop(0.18, "rgba(" + warm + ",0.78)");
      g.addColorStop(0.38, "rgba(" + warm + ",0.5)");
      g.addColorStop(0.58, "rgba(" + warm + ",0.26)");
      g.addColorStop(0.78, "rgba(" + warm + ",0.09)");
      g.addColorStop(1, "rgba(" + warm + ",0)");
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      const k = c.createRadialGradient(64, 64, 0, 64, 64, 34);
      k.addColorStop(0, "rgba(255,232,196,0.55)");
      k.addColorStop(1, "rgba(255,232,196,0)");
      c.fillStyle = k; c.fillRect(0, 0, 128, 128);
      const t = new R.Tex(cv);
      t.needsUpdate = true;
      if (R.texColorSpace) t.colorSpace = R.texColorSpace;
      return t;
    })();
    const hg = new R.Plane(1, 1);
    R.halo = new R.IMesh(hg, additive(R.haloTex, 0), pts.length);
    R.halo.frustumCulled = false; R.halo.renderOrder = 5; R.halo.visible = false;
    const pg = new R.Plane(1, 1); pg.rotateX(-Math.PI / 2);
    const poolMat = additive(R.poolTex, 0);
    poolMat.polygonOffset = true; poolMat.polygonOffsetFactor = -2; poolMat.polygonOffsetUnits = -2;
    R.pool = new R.IMesh(pg, poolMat, pts.length);
    R.pool.frustumCulled = false; R.pool.renderOrder = 4; R.pool.visible = false;
    const m = new R.M4();
    pts.forEach((p, i) => {
      const s = p.small ? 6.5 : 19;
      m.makeScale(s, 1, s); m.setPosition(p.x, 0.33, p.z);
      R.pool.setMatrixAt(i, m);
    });
    R.pool.instanceMatrix.needsUpdate = true;
    R.scene.add(R.halo, R.pool);
  }
  const _hm = { m: null, s: null, p: null };
  function updateHalos(cam, k) {
    if (!R.halo) return;
    const vis = k > 0.02;
    R.halo.visible = vis; R.pool.visible = vis;
    R.halo.material.opacity = 0.55 * k;
    R.pool.material.opacity = 0.95 * k;
    if (!vis) return;
    if (!_hm.m) { _hm.m = new R.M4(); _hm.s = new R.V3(); _hm.p = new R.V3(); }
    const m = _hm.m;
    R.lampPos.forEach((p, i) => {
      const s = p.small ? 1.0 : 2.2;
      _hm.p.set(p.x, p.y, p.z); _hm.s.set(s, s, s);
      m.compose(_hm.p, cam.quaternion, _hm.s);
      R.halo.setMatrixAt(i, m);
    });
    R.halo.instanceMatrix.needsUpdate = true;
  }

  // ---------- Fenster, Neon & Schilder ----------
  function collectEmissive() {
    const seen = new Set();
    R.windows = []; R.neon = []; R.glowMats = [];
    R.scene.traverse((o) => {
      const m = o.material;
      if (!m || Array.isArray(m) || seen.has(m)) return;
      if (!m.emissive) {
        // unbeleuchtete Schilder (Canvas-Text) der Schwabing-Orte: nachts heller, damit sie gut lesbar bleiben
        if (m.type === "MeshBasicMaterial" && m.map && !m.transparent && !m.userData.dnBasic) {
          let q = o.parent, sch2 = false;
          while (q) { if (q.name && q.name.indexOf("sb-schwabing") === 0) { sch2 = true; break; } q = q.parent; }
          if (sch2) { seen.add(m); m.userData.dnBasic = m.color.clone(); R.basicSigns = R.basicSigns || []; R.basicSigns.push(m); }
        }
        return;
      }
      seen.add(m);
      const nm = m.name || "";
      if (nm === "DecoWindowLit" || nm === "ClinicGlassBlock") {
        R.windows.push({ m, col: m.color.clone(), emi: m.emissive.clone(), ei: m.emissiveIntensity });
      } else if (nm.startsWith("DecoNeon")) {
        R.neon.push({ m, ei: m.emissiveIntensity });
      } else {
        // dezente leuchtende Akzente der Schwabing-Bauten (Fenster, Schilder, Bank)
        let p = o.parent, sch = false;
        while (p) { if (p.name && p.name.indexOf("sb-schwabing") === 0) { sch = true; break; } p = p.parent; }
        const e = m.emissive;
        if (sch && m.map && !m.userData.dnSign) {
          // Schilder (Canvas-Text) nachts selbst leuchten lassen, damit sie lesbar bleiben
          m.userData.dnSign = { ei: m.emissiveIntensity, emi: m.emissive.clone(), hadMap: !!m.emissiveMap };
          if (!m.emissiveMap) { m.emissiveMap = m.map; m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = 0; m.needsUpdate = true; }
          R.signs = R.signs || []; R.signs.push(m);
        } else if (sch && (e.r + e.g + e.b) > 0.05 && m.emissiveIntensity < 1 && !m.userData.dnSign) R.glowMats.push({ m, ei: m.emissiveIntensity });
      }
    });
  }
  function updateEmissive(k) {
    const dayWin = [0.34, 0.42, 0.5];
    for (const w of R.windows) {
      const c = mix3(dayWin, [w.col.r, w.col.g, w.col.b], k);
      w.m.color.setRGB(c[0], c[1], c[2]);
      w.m.emissive.setRGB(lerp(0.5, 1.0, k), lerp(0.55, 0.7, k), lerp(0.6, 0.34, k));
      w.m.emissiveIntensity = lerp(0.04, 2.2, k);
    }
    for (const nObj of R.neon) nObj.m.emissiveIntensity = lerp(1.1, nObj.ei, Math.min(1, k * 1.2 + 0.1));
    for (const g of R.glowMats) g.m.emissiveIntensity = g.ei * lerp(1, 3, k);
    if (R.basicSigns) for (const m of R.basicSigns) { const c0 = m.userData.dnBasic; const f = lerp(1, 1.75, k); m.color.setRGB(c0.r * f, c0.g * f, c0.b * f); }
    if (R.signs) for (const m of R.signs) { const sd = m.userData.dnSign; if (!sd.hadMap) m.emissiveIntensity = 0.95 * k; }
  }

  // ---------- Autoscheinwerfer ----------
  function initHeadTemplates() {
    if (!R.Cyl) return;
    const L = 15;
    const g = new R.Cyl(2.6, 0.22, L, 18, 1, true);
    g.rotateX(Math.PI / 2); g.translate(0, 0, L / 2);
    // Farbverlauf: vorne hell, hinten schwarz (additiv = ausgeblendet)
    const pos = g.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const t = clamp(pos.getZ(i) / L, 0, 1);
      const f = Math.pow(1 - t, 1.6);
      arr[i * 3] = 1.0 * f; arr[i * 3 + 1] = 0.92 * f; arr[i * 3 + 2] = 0.74 * f;
    }
    g.setAttribute("color", new pos.constructor(arr, 3));
    R.coneGeo = g;
    R.coneMat = new R.Basic({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: 2 });
    R.coneMat.blending = 2; R.coneMat.fog = false;
    const pg = new R.Plane(1, 1); pg.rotateX(-Math.PI / 2);
    R.headPoolGeo = pg;
    R.headPoolMat = additive(R.poolTex || radialTex(0.85, 0, "255,236,200"), 0);
    R.headPoolMat.polygonOffset = true; R.headPoolMat.polygonOffsetFactor = -2; R.headPoolMat.polygonOffsetUnits = -2;
  }
  function attachHeadlights(car) {
    const grp = car && car.visual && car.visual.group;
    if (!grp || grp.userData.dnHead || !R.coneGeo) return;
    let head = null;
    grp.traverse((o) => { if (!head && o.isMesh && o.material && o.material.name === "HeadLight") head = o; });
    grp.updateMatrixWorld(true);
    let cx = 0, cy = 0.75, cz = 2.1, half = 0.65;
    if (head) {
      if (!head.geometry.boundingBox) head.geometry.computeBoundingBox();
      const bb = head.geometry.boundingBox;
      const a = new R.V3(bb.min.x, bb.min.y, bb.min.z).applyMatrix4(head.matrixWorld);
      const b = new R.V3(bb.max.x, bb.max.y, bb.max.z).applyMatrix4(head.matrixWorld);
      grp.worldToLocal(a); grp.worldToLocal(b);
      cx = (a.x + b.x) / 2; cy = (a.y + b.y) / 2; cz = Math.abs(a.z) > Math.abs(b.z) ? a.z : b.z;
      half = Math.max(0.35, Math.abs(a.x - b.x) / 2 - 0.12);
    }
    const dir = cz >= 0 ? 1 : -1;
    const holder = new R.Mesh(R.coneGeo, R.coneMat); // Dummy-Container (unsichtbar gemacht)
    holder.visible = true;
    const kids = [];
    for (const sx of [-1, 1]) {
      const cone = new R.Mesh(R.coneGeo, R.coneMat);
      cone.position.set(cx + sx * half, cy, cz + dir * 0.05);
      cone.rotation.set(0.07 * dir, dir < 0 ? Math.PI : 0, 0);
      cone.renderOrder = 6; cone.frustumCulled = false; cone.visible = false;
      grp.add(cone); kids.push(cone);
    }
    const pool = new R.Mesh(R.headPoolGeo, R.headPoolMat);
    pool.position.set(cx, 0.06, cz + dir * 7.5);
    pool.scale.set(7, 1, 12);
    pool.renderOrder = 4; pool.frustumCulled = false; pool.visible = false;
    grp.add(pool); kids.push(pool);
    grp.userData.dnHead = kids;
  }
  function updateHeadlights(game, k) {
    const vis = k > 0.05;
    if (R.coneMat) R.coneMat.opacity = 0.22 * k;
    if (R.headPoolMat) R.headPoolMat.opacity = 0.4 * k;
    for (const c of game.cars) {
      if (!c.visual || !c.visual.group) continue;
      if (vis && !c.visual.group.userData.dnHead) attachHeadlights(c);
      const kids = c.visual.group.userData.dnHead;
      if (kids) { const on = vis && c.alive !== false; for (const k2 of kids) k2.visible = on; }
    }
  }

  // ---------- Licht & Stimmung pro Frame ----------
  function applyLighting(game, dt) {
    const B = window.__GTA6 && window.__GTA6.state;
    const sc = R.scene;
    const f = computeFactors(S.hour);
    S.n = f.n; S.gold = f.gold; S.elev = f.e;
    const n = S.n, gold = S.gold, day = 1 - n;
    const sd = sunDirAt(S.hour), md = moonDirAt(S.hour);
    const sunI = 2.35 * smooth(-3, 9, f.e) * lerp(1, 0.56, gold);
    const moonI = 0.5 * n;
    const useSun = sunI >= moonI;
    const ld = useSun ? sd : md;
    const ly = Math.max(ld[1], 0.14);
    if (B && B.sunD) B.sunD.set(ld[0], ly, ld[2]).normalize();
    const sl = (B && B.sun) || game.sun;
    if (sl) {
      sl.intensity = Math.max(sunI, moonI);
      setRGB(sl.color, useSun ? mix3(PAL.day.sun, PAL.gold.sun, gold) : PAL.night.sun);
    }
    if (R.hemi) { R.hemi.intensity = lerp(lerp(0.62, 0.5, gold), 0.34, n); setRGB(R.hemi.color, pal("hemiSky")); setRGB(R.hemi.groundColor, pal("hemiGround")); }
    if (R.amb) { R.amb.intensity = lerp(0.04, 0.09, n); R.amb.color.setRGB(lerp(1, 0.55, n), lerp(0.95, 0.65, n), lerp(0.9, 1, n)); }
    if (sc.environment) sc.environmentIntensity = lerp(lerp(0.55, 0.6, gold), 0.1, n);
    const fog = pal("fog");
    if (sc.fog) { setRGB(sc.fog.color, fog); sc.fog.density = lerp(lerp(0.00095, 0.0013, gold), 0.0026, n); }
    if (sc.background && sc.background.isColor) setRGB(sc.background, fog);
    if (game.renderer) game.renderer.toneMappingExposure = lerp(lerp(0.86, 0.82, gold), 0.96, n);
    if (B && B.grade && B.grade.uniforms) {
      const u = B.grade.uniforms;
      u.uSat.value = lerp(lerp(1.03, 1.14, gold), 0.94, n);
      u.uContrast.value = lerp(1.08, 1.1, n);
      u.uWarm.value = lerp(lerp(0.3, 1.6, gold), 0.0, n);
      u.uVignette.value = lerp(0.18, 0.34, n);
    }
    if (B && B.bloom) { B.bloom.strength = lerp(lerp(0.2, 0.26, gold), 0.48, n); B.bloom.threshold = lerp(1.35, 0.92, n); }
    if (R.sky) {
      const u = R.sky.uniforms;
      u.uSun.value.set(sd[0], sd[1], sd[2]);
      u.uMoon.value.set(md[0], md[1], md[2]);
      setRGB(u.uTop.value, pal("top")); setRGB(u.uHor.value, pal("hor")); setRGB(u.uGlow.value, mix3(PAL.day.glow, PAL.gold.glow, gold));
      u.uNight.value = smooth(0.35, 0.95, n);
      u.uSunVis.value = smooth(-4, 2, f.e);
      u.uTime.value = game.visTime || 0;
      u.uGold.value = gold;
      for (const mm of R.skyDomes || []) {
        const v = mm.uniforms;
        if (v.uSun) v.uSun.value.set(sd[0], sd[1], sd[2]);
        if (v.uMoon) v.uMoon.value.set(md[0], md[1], md[2]);
        if (v.uTop) setRGB(v.uTop.value, pal("top"));
        if (v.uHor) setRGB(v.uHor.value, pal("hor"));
        if (v.uGlow) setRGB(v.uGlow.value, mix3(PAL.day.glow, PAL.gold.glow, gold));
        if (v.uNight) v.uNight.value = smooth(0.35, 0.95, n);
        if (v.uSunVis) v.uSunVis.value = smooth(-4, 2, f.e);
        if (v.uTime) v.uTime.value = game.visTime || 0;
        if (v.uGold) v.uGold.value = gold;
      }
    }
    if (!R.water) patchWater(game);
    const w = game.world.water && game.world.water.uniforms;
    if (w) {
      if (w.uSun) w.uSun.value.set(ld[0], Math.max(ld[1], 0.05), ld[2]);
      if (w.uShallow) setRGB(w.uShallow.value, pal("shallow"));
      if (w.uDeep) setRGB(w.uDeep.value, pal("deep"));
      if (w.uSkyLow) setRGB(w.uSkyLow.value, pal("hor"));
      if (w.uSkyHigh) setRGB(w.uSkyHigh.value, pal("top"));
      if (w.uDNGlint) w.uDNGlint.value = useSun ? lerp(0.55, 1.0, gold) : 0.35 * n;
      if (w.uDNWarm) w.uDNWarm.value = lerp(lerp(0.25, 1.0, gold), 0.0, n);
      if (w.uDNSpec) { const c = useSun ? mix3([1.3, 1.2, 1.0], [1.6, 1.05, 0.55], gold) : [0.7, 0.8, 1.05]; w.uDNSpec.value.set(c[0], c[1], c[2]); }
    }
    // Alte, harte 3D-Wolken aus: der neue Himmel malt seine eigenen weichen Wolken
    if (!R.cloudMeshes) { R.cloudMeshes = []; R.scene.traverse((o) => { if (o.isInstancedMesh && o.geometry && o.geometry.type === "IcosahedronGeometry" && o.material && o.material.type === "MeshBasicMaterial") R.cloudMeshes.push(o); }); }
    for (const cm of R.cloudMeshes) cm.visible = false;
    // Nachtbeleuchtung (beginnt in der Dämmerung)
    const lampK = smooth(0.12, 0.7, n);
    updateEmissive(lampK);
    updateHalos(game.camera, lampK);
    updateHeadlights(game, lampK);
  }

  // ---------- HUD: Uhrzeit-Badge, Hinweise, Fadenkreuz ----------
  const SUN_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.6" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/></g></svg>';
  const MOON_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.2 14.6A8.5 8.5 0 0 1 9.4 3.8a8.5 8.5 0 1 0 10.8 10.8z"/></svg>';
  const DUSK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M6.5 16a5.5 5.5 0 0 1 11 0z"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 19.5h18M12 5v2.6M4.6 9.1l1.8 1.5M19.4 9.1l-1.8 1.5"/></g></svg>';
  let badge = null, badgeIcon = null, badgeTime = null, badgePhase = null, lastBadge = "";
  function injectCss() {
    const st = document.createElement("style");
    st.textContent =
      ":root{--dn-bg:#101424d1;--dn-ink:#f6f1ea;--dn-sun:#ffd35a;--dn-moon:#c9d6ff;--dn-dusk:#ff9a5a;--dn-r:999px;--dn-gap:8px}" +
      "#sb-dn-clock{position:fixed;top:126px;right:22px;z-index:6;display:inline-flex;align-items:center;gap:var(--dn-gap);min-height:44px;min-width:44px;padding:0 14px 0 12px;border:0;border-radius:var(--dn-r);background:var(--dn-bg);color:var(--dn-ink);font:700 16px/1 'Avenir Next','Segoe UI','Helvetica Neue',Arial,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:.01em;box-shadow:0 8px 24px #0000004d;cursor:pointer;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .15s ease-out,background-color .2s ease-out}" +
      "#sb-dn-clock:hover{background:#1a2036e6}#sb-dn-clock:active{transform:scale(.95)}" +
      "#sb-dn-clock:focus-visible{outline:3px solid var(--gold,#ffe14a);outline-offset:2px}" +
      "#sb-dn-clock .dn-ico{display:inline-flex;color:var(--dn-sun)}#sb-dn-clock.night .dn-ico{color:var(--dn-moon)}#sb-dn-clock.dusk .dn-ico{color:var(--dn-dusk)}" +
      "#sb-dn-clock .dn-phase{font-size:13px;font-weight:650;opacity:.82}" +
      "#hud.hidden #sb-dn-clock{display:none}" +
      "#crosshair{transition:scale .35s ease-out,opacity .35s ease-out}" +
      "@media (max-width:900px),(max-height:500px){#sb-dn-clock{top:12px;right:12px;font-size:15px;padding:0 12px 0 10px}#sb-dn-clock .dn-phase{display:none}}" +
      "@media (prefers-reduced-motion:reduce){#sb-dn-clock,#crosshair{transition:none}}";
    document.head.appendChild(st);
  }
  function makeBadge() {
    const hud = document.getElementById("hud");
    if (!hud || badge) return;
    badge = document.createElement("button");
    badge.type = "button"; badge.id = "sb-dn-clock";
    badge.setAttribute("aria-label", "Tageszeit: zur nächsten Tageszeit wechseln (Taste T)");
    badge.title = "Zur nächsten Tageszeit (Taste T)";
    badgeIcon = document.createElement("span"); badgeIcon.className = "dn-ico";
    badgeTime = document.createElement("span"); badgeTime.className = "dn-time";
    badgePhase = document.createElement("span"); badgePhase.className = "dn-phase";
    badge.append(badgeIcon, badgeTime, badgePhase);
    let lastTap = 0, lastTouch = -1e9;
    const act = (e) => { e.preventDefault(); e.stopPropagation(); const now = performance.now(); if (now - lastTap < 350) return; if (e.type === "click" && now - lastTouch < 1500) return; if (e.type === "pointerup") lastTouch = now; lastTap = now; skipToNext(e.type); badge.blur && e.pointerType && badge.blur(); };
    badge.addEventListener("click", act);
    badge.addEventListener("pointerup", (e) => { if (e.pointerType === "touch") act(e); });
    badge.addEventListener("pointerdown", (e) => e.stopPropagation());
    badge.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
    hud.appendChild(badge);
  }
  function fmt(h) { h = wrap24(h); const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return (hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm; }
  let placeT = 0;
  function placeBadge() {
    if (!badge) return;
    const st = document.getElementById("status");
    const r = st && st.getBoundingClientRect();
    if (r && r.height > 0 && r.top < window.innerHeight / 2) {
      // Status (Geld/HP) oben rechts: Badge direkt darunter, rechtsbündig …
      let top = Math.round(r.bottom + 8); const h = badge.offsetHeight || 44;
      // GUT/BÖSE-Abzeichen (Gameplay v2) sitzt direkt unter dem Status: Uhrzeit darunter setzen, damit nichts überlappt
      const gh = document.getElementById("sb-gp2-hud");
      if (gh && getComputedStyle(gh).display !== "none") {
        const gr = gh.getBoundingClientRect();
        if (gr.height > 0 && gr.top < top + h && gr.bottom + 6 > top && gr.right > r.left - 40) top = Math.round(gr.bottom + 6);
      }
      const mm = document.getElementById("minimap");
      const m = mm && mm.getBoundingClientRect();
      const hitsMap = m && m.width > 0 && m.top < top + h + 4 && m.bottom > top && m.right > r.left;
      if (!hitsMap) {
        badge.style.top = top + "px";
        badge.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + "px";
      } else {
        // … oder links neben dem Status, wenn dort die Minikarte sitzt (iPhone quer)
        badge.style.top = Math.max(8, Math.round(r.top + (r.height - h) / 2)) + "px";
        badge.style.right = Math.round(window.innerWidth - r.left + 10) + "px";
      }
    } else { badge.style.top = ""; badge.style.right = ""; }
  }
  function updateBadge() {
    if (!badge) return;
    const now = performance.now();
    if (now - placeT > 1000) { placeT = now; placeBadge(); }
    const ph = phaseOf(S.hour);
    const night = S.n > 0.5;
    const kind = night ? "night" : (ph.id === "abend" || ph.id === "morgen") ? "dusk" : "day";
    const t = fmt(S.hour);
    const key = kind + t + ph.id;
    if (key === lastBadge) return;
    lastBadge = key;
    badge.classList.toggle("night", kind === "night");
    badge.classList.toggle("dusk", kind === "dusk");
    badgeIcon.innerHTML = kind === "night" ? MOON_SVG : kind === "dusk" ? DUSK_SVG : SUN_SVG;
    badgeTime.textContent = t;
    badgePhase.textContent = ph.name;
  }
  function updateCrosshair(game) {
    const el = game.hud && game.hud.crosshair;
    if (!el) return;
    const sc = (1 / getAimBonus()).toFixed(2);
    if (el.dataset.dnScale !== sc) { el.dataset.dnScale = sc; el.style.scale = sc; el.style.opacity = String(lerp(1, 0.8, S.n).toFixed(2)); }
  }
  function updateHints(game) {
    if (!S.hintArmed) { S.hintState = S.n > 0.5 ? "night" : "day"; S.hintArmed = true; return; }
    if (S.hintState !== "night" && S.n > 0.5) {
      S.hintState = "night";
      if (game.hud && game.hud.toast) game.hud.toast("Nacht: Gegner sehen dich schlechter – du entkommst leichter!");
    } else if (S.hintState !== "day" && S.n < 0.3) {
      S.hintState = "day";
      if (game.hud && game.hud.toast) game.hud.toast("Tag: Klare Sicht – du siehst Gegner besser und zielst präziser!");
    }
  }

  // ---------- Zeitsteuerung ----------
  function skipToNext(src) {
    if (S.skip && performance.now() - S.skip.created < 600) return;   // Doppel-Auslösung (Tipp + Klick) ignorieren
    const cur = phaseOf(S.skip ? S.skip.to : S.hour);
    const order = ["tag", "abend", "nacht", "morgen"];
    const next = PHASES.find((p) => p.id === order[(order.indexOf(cur.id) + 1) % 4]);
    const from = S.hour;
    let to = next.jump;
    let delta = wrap24(to - from);
    if (delta < 0.05) delta += 24;
    S.skip = { from, delta, t: 0, to: wrap24(from + delta), created: performance.now() };
  }
  function setHour(h, opts) {
    h = Number(h);
    if (!isFinite(h)) return S.hour;
    if (opts && opts.smooth) { const d = wrap24(h - S.hour); S.skip = { from: S.hour, delta: d < 0.01 ? 0 : d, t: 0, to: wrap24(h) }; }
    else { S.skip = null; S.hour = wrap24(h); }
    if (S.game && R.scene) { applyLighting(S.game, 0); updateBadge(); updateCrosshair(S.game); }
    return S.hour;
  }
  function advance(game, dt) {
    if (S.skip) {
      const now = performance.now();
      if (!S.skip.t0) S.skip.t0 = now;
      S.skip.t = (now - S.skip.t0) / (SKIP_SECONDS * 1000);
      const k = smooth(0, 1, S.skip.t);
      S.hour = wrap24(S.skip.from + S.skip.delta * k);
      if (S.skip.t >= 1) { S.hour = S.skip.to; S.skip = null; }
    } else if (game.started && game.mode === "play" && !document.hidden && !S.frozen) {
      S.hour = wrap24(S.hour + (dt * 24) / DAY_SECONDS);
    }
  }

  // ---------- Spielmechanik: Sichtweite, Entkommen, Zielen ----------
  const SIGHT_FOOT = 70, SHOOT_FOOT = 34, SIGHT_CAR = 110;
  function lostLogic(game, e, d, sightR, dt) {
    const fx = game.focus();
    e.__dnCheck = (e.__dnCheck || 0) - dt;
    if (e.__dnCheck <= 0) {
      e.__dnCheck = 0.25;
      const close = d <= sightR * 0.35;
      e.__dnSees = d <= sightR && (close || game.clearLine(e.x, e.z, fx.x, fx.z));
    }
    if (e.__dnSees) { e.__dnLostT = 0; e.__dnLost = false; e.__dnLast = { x: fx.x, z: fx.z }; }
    else {
      e.__dnLostT = (e.__dnLostT || 0) + dt;
      const loseAfter = lerp(6, 1.8, S.n);
      if (e.__dnLostT > loseAfter && d > sightR * 0.5) e.__dnLost = true;
    }
    return e.__dnLost;
  }
  function installMechanics(game) {
    const vf = getVisibilityFactor;
    // Fußgänger-Gegner (Vipers, später Polizei zu Fuß)
    const origUE = game.updateEnemy;
    game.updateEnemy = function (e, t) {
      if (!e || !e.alive) return origUE.call(this, e, t);
      const fx = this.focus();
      const d = Math.hypot(fx.x - e.x, fx.z - e.z);
      const v = vf();
      if (lostLogic(this, e, d, SIGHT_FOOT * v, t)) {
        e.cool -= t; e.flash = Math.max(0, e.flash - t);
        const tgt = e.__dnLast || { x: e.x, z: e.z };
        const dx = tgt.x - e.x, dz = tgt.z - e.z, dd = Math.hypot(dx, dz);
        if (dd > 2.5) {
          e.yaw = angLerp(e.yaw, Math.atan2(dx, dz), 2.2 * t);
          const sp = 2.2 * t;
          const r = this.moveCircle(e.x, e.z, Math.sin(e.yaw) * sp, Math.cos(e.yaw) * sp, 0.42);
          e.x = r.x; e.z = r.z; e.phase += t * 5;
        } else { e.yaw += Math.sin((this.visTime || 0) * 0.7 + e.phase) * 0.6 * t; e.phase += t * 1.2; }
        return;
      }
      if (d > SHOOT_FOOT * v) e.cool = Math.max(e.cool, t + 0.05);  // nachts kürzere Schussdistanz
      return origUE.call(this, e, t);
    };
    // Viper-Autos (Verfolgungsjagd)
    if (typeof game.driveViper === "function") {
      const origDV = game.driveViper;
      game.driveViper = function (e, t) {
        const fx = this.focus();
        const d = Math.hypot(fx.x - e.x, fx.z - e.z);
        if (lostLogic(this, e, d, SIGHT_CAR * vf(), t)) {
          const tgt = e.__dnLast || { x: e.x, z: e.z };
          const dx = tgt.x - e.x, dz = tgt.z - e.z, dd = Math.hypot(dx, dz);
          if (dd > 8) e.yaw = angLerp(e.yaw, Math.atan2(dx, dz), 1.6 * t);
          const target = dd > 8 ? 9 : 0;
          e.speed += (target - e.speed) * (1 - Math.exp(-2 * t));
          return;
        }
        return origDV.call(this, e, t);
      };
    }
    // Zielen: Streuung tagsüber enger, nachts weiter; tagsüber leicht größerer Trefferradius
    const origTF = game.tryFire, origHS = game.hitscan;
    game.tryFire = function () {
      const b = new R.V3(); this.camera.getWorldDirection(b);
      S.firing = true; S.base = b;
      try { return origTF.apply(this, arguments); } finally { S.firing = false; S.base = null; }
    };
    game.hitscan = function (x, y, z, dx, dy, dz, range, ignoreCar, ignoreEnemy) {
      if (!S.firing || ignoreEnemy || ignoreCar || !S.base) return origHS.apply(this, arguments);
      const b = S.base, k = 1 / getAimBonus();
      let nx = b.x + (dx - b.x) * k, ny = b.y + (dy - b.y) * k, nz = b.z + (dz - b.z) * k;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      let res = origHS.call(this, x, y, z, nx, ny, nz, range, ignoreCar, ignoreEnemy);
      const assist = clamp((getAimBonus() - 1) / 0.25, 0, 1) * 0.2;   // bis +0,2 m Trefferradius am Tag
      if (assist > 0.02 && !(res && res.kind === "enemy")) {
        const lim = res ? Math.hypot(res.x - x, res.y - y, res.z - z) : range;
        let best = null, bestT = lim;
        for (const en of this.enemies) {
          if (!en.alive) continue;
          const ox = en.x - x, oy = 1.15 - y, oz = en.z - z;
          const tt = ox * nx + oy * ny + oz * nz;
          if (tt <= 0 || tt >= bestT) continue;
          const px = ox - nx * tt, py = oy - ny * tt, pz = oz - nz * tt;
          if (Math.hypot(px, py, pz) <= 0.55 + assist) { best = en; bestT = tt; }
        }
        if (best) res = { x: x + nx * bestT, y: y + ny * bestT, z: z + nz * bestT, kind: "enemy", enemy: best, car: undefined };
      }
      return res;
    };
  }

  // ---------- Start ----------
  function onKey(e) {
    if (e.code !== "KeyT" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const tg = e.target;
    if (tg && (tg.tagName === "INPUT" || tg.tagName === "TEXTAREA" || tg.isContentEditable)) return;
    const g = S.game; if (!g || !g.started) return;
    skipToNext();
  }

  function install(game) {
    R.scene = game.world.scene || devScene;
    if (!initClasses(game)) return false;
    R.scene.traverse((o) => {
      if (o.isHemisphereLight) R.hemi = o;
      if (o.isAmbientLight) R.amb = o;
      if (!R.clouds && o.isInstancedMesh && o.geometry && o.geometry.type === "IcosahedronGeometry" && o.material && o.material.type === "MeshBasicMaterial") R.clouds = o.material;
    });
    initSky(game);
    collectEmissive();
    initLamps();
    initHeadTemplates();
    installMechanics(game);
    injectCss();
    makeBadge();
    window.addEventListener("keydown", onKey);
    const origAW = game.animateWorld;
    game.animateWorld = function (dt) {
      const r = origAW.apply(this, arguments);
      try { tick(this, dt); } catch (err) { if (!S.warned) { S.warned = true; console.warn("Tag-Nacht:", err); } }
      return r;
    };
    S.ready = true;
    applyLighting(game, 0); updateBadge(); updateCrosshair(game);
    return true;
  }
  let emissiveRescan = 0;
  function tick(game, dt) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    advance(game, dt);
    emissiveRescan -= dt;
    if (emissiveRescan <= 0) { emissiveRescan = 4; collectEmissiveIfChanged(); }
    applyLighting(game, dt);
    updateBadge();
    updateCrosshair(game);
    if (game.started && game.mode === "play") updateHints(game);
  }
  let lastMatCount = 0;
  function collectEmissiveIfChanged() {
    let c = 0; R.scene.traverse((o) => { if (o.material) c++; });
    if (c !== lastMatCount) { lastMatCount = c; const keep = R.windows.concat(); const keepSigns = R.signs || []; collectEmissive(); R.signs = Array.from(new Set(keepSigns.concat(R.signs || []))); for (const w of keep) if (!R.windows.find((x) => x.m === w.m)) R.windows.push(w); }
  }

  function waitAndInstall() {
    let tries = 0;
    (function poll() {
      const g = window.__SB_GAME, B = window.__GTA6 && window.__GTA6.state;
      const gtaOk = !B || B.ready || tries > 300;  // ohne Grafik-Upgrade trotzdem starten
      if (g && g.world && g.camera && gtaOk) {
        S.game = g;
        // eine Frame warten, damit das Grafik-Upgrade Materialien/Wasser gesetzt hat
        requestAnimationFrame(() => { if (!install(g) && tries < 400) { tries++; setTimeout(poll, 100); } });
        return;
      }
      tries++;
      if (tries < 600) setTimeout(poll, 100);
    })();
  }

  window.__SB_DAYNIGHT = {
    version: 1,
    getHour: () => S.hour,
    setHour,
    isNight: () => S.n > 0.5,
    getNightFactor: () => S.n,
    getVisibilityFactor,
    getAimBonus,
    getPhase: () => phaseOf(S.hour).id,
    next: skipToNext,
    freeze: (on) => { S.frozen = on !== false; },
    dayLengthSeconds: DAY_SECONDS,
  };
  waitAndInstall();
})();
