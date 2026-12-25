/* Sonnenbucht – Grafik-Upgrade Stufe 2 (GTA-6-/Vice-City-Look)
   Baut auf gta6-stufe1.js auf (window.__GTA6.state: scene, renderer, ready).
   Eigenständig, keine externen Requests, keine Post-Processing-Pässe.
   Zusätzliche Draw Calls: 4 (Scheinwerfer-Glow, Lichtkegel, Neon-Akzente, Bordsteine) + 1 Rinnstein.
   Wasserhöhe bleibt unverändert (y = 0.02), nur der Shader bekommt mehr Sonnenglanz.  */
(function () {
  "use strict";

  var CFG = Object.assign({
    paint: true, glass: true, lights: true, windows: true, neon: true, curbs: true, palms: true, water: true,
    lightRange: 140
  }, window.__GTA6S2 || {});
  var S = { applied: false, frames: 0, stats: {}, objects: [], cfg: CFG, wind: { value: 0 } };
  window.__GTA6S2 = S;

  function st() { return window.__GTA6 && window.__GTA6.state; }

  /* ---------- Konstruktoren aus der laufenden Szene ---------- */
  var T = {};
  function grabCtors(scene, g) {
    scene.traverse(function (o) {
      if (o.isInstancedMesh && !T.Inst) T.Inst = o.constructor;
      if (o.isMesh && !o.isInstancedMesh && !T.Mesh) T.Mesh = o.constructor;
      if (o.geometry && o.geometry.type === "BoxGeometry" && !T.Box) T.Box = o.geometry.constructor;
      if (o.geometry && o.geometry.type === "PlaneGeometry" && !T.Plane) T.Plane = o.geometry.constructor;
      var m = o.material;
      if (m && !Array.isArray(m)) {
        if (m.type === "MeshStandardMaterial" && !T.Std) T.Std = m.constructor;
        if (m.type === "MeshBasicMaterial" && !T.Basic) T.Basic = m.constructor;
        if (m.type === "ShaderMaterial" && !T.Shader) T.Shader = m.constructor;
      }
    });
    T.V3 = g.camera.position.constructor;
    T.Q = g.camera.quaternion.constructor;
    T.M4 = g.camera.matrix.constructor;
    T.Color = scene.fog ? scene.fog.color.constructor : null;
    return T.Inst && T.Box && T.Plane && T.Std && T.Shader && T.V3;
  }

  function setIf(m, k, v) { if (m[k] !== v) { m[k] = v; return true; } return false; }

  /* ---------- 1. Lack, Glas, Fenster (idempotent, wird regelmäßig nachgezogen) ---------- */
  function tuneMaterials(scene) {
    var seen = new Set(), n = { paint: 0, glass: 0, windows: 0, decoGlass: 0 };
    scene.traverse(function (o) {
      if (!o.isMesh) return;
      var m = o.material;
      if (!m || Array.isArray(m) || seen.has(m)) return;
      seen.add(m);
      var name = m.name || "", ch = false;
      if (CFG.paint && name === "Paint") {
        ch = setIf(m, "metalness", 0.42) | ch;
        ch = setIf(m, "roughness", 0.2) | ch;
        ch = setIf(m, "envMapIntensity", 1.95) | ch;
        if ("clearcoat" in m) { ch = setIf(m, "clearcoat", 1) | ch; ch = setIf(m, "clearcoatRoughness", 0.035) | ch; }
        n.paint++;
      } else if (CFG.glass && (name === "GlassTint" || name === "Glass")) {
        if (!m.userData.s2) { m.color.multiplyScalar(0.55); m.userData.s2 = 1; ch = true; }
        ch = setIf(m, "metalness", 0.55) | ch;
        ch = setIf(m, "roughness", 0.025) | ch;
        ch = setIf(m, "envMapIntensity", 3.0) | ch;
        n.glass++;
      } else if (CFG.windows && name === "DecoWindowLit") {
        if (!m.userData.s2 && m.emissive) { m.emissive.setRGB(1.0, 0.68, 0.38); m.userData.s2 = 1; ch = true; }
        ch = setIf(m, "emissiveIntensity", 2.3) | ch;
        n.windows++;
      } else if (CFG.windows && name === "DecoGlass") {
        if (!m.userData.s2) { m.color.lerp(new T.Color(0.18, 0.42, 0.5), 0.35); m.userData.s2 = 1; ch = true; }
        ch = setIf(m, "roughness", 0.045) | ch;
        ch = setIf(m, "metalness", 0.6) | ch;
        ch = setIf(m, "envMapIntensity", 2.7) | ch;
        n.decoGlass++;
      }
      if (ch) m.needsUpdate = true;
    });
    S.stats.materials = n;
  }

  /* ---------- 2. Scheinwerfer: Glow-Billboards + Lichtkegel (2 Draw Calls) ---------- */
  var L = null;
  var MAX_CARS = 48;
  function buildLights(scene) {
    var quad = new T.Plane(1, 1);
    var glowMat = new T.Shader({
      transparent: true, depthWrite: false, blending: 2, toneMapped: false,
      vertexShader: [
        "varying vec2 vUv; varying vec3 vCol;",
        "void main(){",
        "  vUv = uv;",
        "  vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0);",
        "  float s = length(instanceMatrix[0].xyz);",
        "  c.xy += position.xy * s; c.z += 0.25;",
        "  #ifdef USE_INSTANCING_COLOR",
        "  vCol = instanceColor;",
        "  #else",
        "  vCol = vec3(1.0);",
        "  #endif",
        "  gl_Position = projectionMatrix * c;",
        "}"].join("\n"),
      fragmentShader: [
        "varying vec2 vUv; varying vec3 vCol;",
        "void main(){",
        "  float d = length(vUv - 0.5) * 2.0;",
        "  float core = pow(max(1.0 - d, 0.0), 6.0) * 2.2;",
        "  float halo = pow(max(1.0 - d, 0.0), 2.0) * 0.55;",
        "  float a = core + halo;",
        "  if (a < 0.003) discard;",
        "  gl_FragColor = vec4(vCol * a, 1.0);",
        "}"].join("\n")
    });
    var glow = new T.Inst(quad, glowMat, MAX_CARS * 4);
    glow.name = "s2-headlight-glow"; glow.frustumCulled = false; glow.renderOrder = 6; glow.count = 0;

    var flat = new T.Plane(1, 1); flat.rotateX(-Math.PI / 2);
    var poolMat = new T.Shader({
      transparent: true, depthWrite: false, blending: 2, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: [
        "varying vec2 vUv; varying vec3 vCol;",
        "void main(){ vUv = uv;",
        "  #ifdef USE_INSTANCING_COLOR",
        "  vCol = instanceColor;",
        "  #else",
        "  vCol = vec3(1.0);",
        "  #endif",
        "  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.0); }"].join("\n"),
      fragmentShader: [
        "varying vec2 vUv; varying vec3 vCol;",
        "void main(){",
        "  float v = vUv.y;",
        "  float w = 0.32 + 0.68 * v;",
        "  float lat = clamp(abs(vUv.x - 0.5) * 2.0 / w, 0.0, 1.0);",
        "  float a = pow(1.0 - v, 1.4) * smoothstep(0.0, 0.07, v) * (1.0 - lat * lat);",
        "  if (a < 0.003) discard;",
        "  gl_FragColor = vec4(vCol * a, 1.0);",
        "}"].join("\n")
    });
    var pool = new T.Inst(flat, poolMat, MAX_CARS);
    pool.name = "s2-headlight-pool"; pool.frustumCulled = false; pool.renderOrder = 5; pool.count = 0;
    // Instanzfarben anlegen
    var c = new T.Color(1, 1, 1);
    for (var i = 0; i < MAX_CARS * 4; i++) glow.setColorAt(i, c);
    for (var j = 0; j < MAX_CARS; j++) pool.setColorAt(j, c);
    scene.add(glow); scene.add(pool);
    S.objects.push(glow, pool);
    L = { glow: glow, pool: pool, cache: new WeakMap(), m: new T.M4(), q: new T.Q(), v: new T.V3(), s: new T.V3(),
      up: new T.V3(0, 1, 0), hc: new T.V3(), tc: new T.V3(), fwd: new T.V3(), p: new T.V3(),
      cHead: new T.Color(2.6, 2.25, 1.75), cTail: new T.Color(2.4, 0.16, 0.1), cPool: new T.Color(0.42, 0.34, 0.24) };
  }

  function lampInfo(group) {
    var info = L.cache.get(group);
    if (info !== undefined) return info;
    var head = null, tail = null;
    group.traverse(function (o) {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
      var n = o.material.name;
      if (n === "HeadLight" && !head) head = o; else if (n === "TailLight" && !tail) tail = o;
    });
    info = null;
    if (head && tail) {
      head.geometry.computeBoundingBox(); tail.geometry.computeBoundingBox();
      var hb = head.geometry.boundingBox, tb = tail.geometry.boundingBox;
      var hy = (hb.min.y + hb.max.y) / 2, hz = hb.max.z, hw = (hb.max.x - hb.min.x) * 0.36, hx = (hb.max.x + hb.min.x) / 2;
      var ty = (tb.min.y + tb.max.y) / 2, tz = tb.min.z, tw = (tb.max.x - tb.min.x) * 0.38, tx = (tb.max.x + tb.min.x) / 2;
      info = { head: head, tail: tail,
        hp: [new T.V3(hx - hw, hy, hz), new T.V3(hx + hw, hy, hz)],
        tp: [new T.V3(tx - tw, ty, tz), new T.V3(tx + tw, ty, tz)] };
    }
    L.cache.set(group, info);
    return info;
  }

  function updateLights(g) {
    if (!L) return;
    var cam = g.camera.position, range2 = CFG.lightRange * CFG.lightRange;
    var gi = 0, pi = 0;
    var cars = g.cars || [];
    for (var k = 0; k < cars.length && pi < MAX_CARS; k++) {
      var car = cars[k];
      if (!car || !car.alive || !car.visual || !car.visual.group) continue;
      var grp = car.visual.group;
      if (!grp.visible || !grp.parent) continue;
      var dx = grp.position.x - cam.x, dz = grp.position.z - cam.z;
      if (dx * dx + dz * dz > range2) continue;
      var info = lampInfo(grp);
      if (!info) continue;
      // Weltpositionen
      L.hc.set(0, 0, 0); L.tc.set(0, 0, 0);
      for (var a = 0; a < 2; a++) {
        L.p.copy(info.hp[a]); info.head.localToWorld(L.p); L.hc.add(L.p);
        L.s.setScalar(0.95);
        L.m.compose(L.p, L.q.identity(), L.s); L.glow.setMatrixAt(gi, L.m); L.glow.setColorAt(gi, L.cHead); gi++;
        L.p.copy(info.tp[a]); info.tail.localToWorld(L.p); L.tc.add(L.p);
        L.s.setScalar(0.62);
        L.m.compose(L.p, L.q.identity(), L.s); L.glow.setMatrixAt(gi, L.m); L.glow.setColorAt(gi, L.cTail); gi++;
      }
      L.hc.multiplyScalar(0.5); L.tc.multiplyScalar(0.5);
      L.fwd.subVectors(L.hc, L.tc); L.fwd.y = 0;
      var len = L.fwd.length(); if (len < 0.01) continue;
      L.fwd.multiplyScalar(1 / len);
      var PL = 9.5, PW = 4.2;
      L.p.set(L.hc.x + L.fwd.x * (PL / 2 + 0.2), grp.position.y + 0.03, L.hc.z + L.fwd.z * (PL / 2 + 0.2));
      L.q.setFromAxisAngle(L.up, Math.atan2(-L.fwd.x, -L.fwd.z));
      L.s.set(PW, 1, PL);
      L.m.compose(L.p, L.q, L.s); L.pool.setMatrixAt(pi, L.m); L.pool.setColorAt(pi, L.cPool); pi++;
    }
    L.glow.count = gi; L.pool.count = pi;
    L.glow.instanceMatrix.needsUpdate = true; L.pool.instanceMatrix.needsUpdate = true;
    if (L.glow.instanceColor) L.glow.instanceColor.needsUpdate = true;
    if (L.pool.instanceColor) L.pool.instanceColor.needsUpdate = true;
    S.stats.litCars = pi;
  }

  /* ---------- 3. Art-Deco-Neon-Akzente (1 Draw Call) ---------- */
  function buildNeon(scene) {
    var deco = scene.getObjectByName("sb-artdeco");
    if (!deco) return;
    var spots = (window.__SCHWABING && window.__SCHWABING.spots) || [];
    var box = new T.Box(1, 1, 1);
    var mat = new T.Basic({ color: 0xffffff, toneMapped: false });
    var palette = [new T.Color(0.25, 2.3, 2.1), new T.Color(2.5, 0.55, 0.85), new T.Color(2.4, 1.55, 0.35)]; // Türkis, Korallpink, Gold
    var items = [];
    var bb = null;
    deco.updateMatrixWorld(true);
    deco.children.forEach(function (b, idx) {
      if (idx % 2 === 1) return;                               // ausgewählte Gebäude, nicht alle
      if (!bb) { box.computeBoundingBox(); bb = box.boundingBox.clone(); }
      bb.makeEmpty(); bb.expandByObject(b);
      if (bb.isEmpty()) return;
      var cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
      for (var s = 0; s < spots.length; s++) {                 // Schwabing-Schilder frei lassen
        if (Math.abs(spots[s].x - cx) < (bb.max.x - bb.min.x) / 2 + 14 && Math.abs(spots[s].z - cz) < (bb.max.z - bb.min.z) / 2 + 14) return;
      }
      var h = bb.max.y, col = palette[idx % 3];
      var y1 = Math.max(2.4, h * 0.985), y2 = Math.max(3.2, Math.min(h * 0.55, 18));
      var t = 0.16, o = 0.09;
      var sx = bb.max.x - bb.min.x, sz = bb.max.z - bb.min.z;
      // Dachkante rundum
      items.push([cx, y1, bb.min.z - o, sx, t, t, col], [cx, y1, bb.max.z + o, sx, t, t, col],
        [bb.min.x - o, y1, cz, t, t, sz, col], [bb.max.x + o, y1, cz, t, t, sz, col]);
      // Gesims-Band etwa auf halber Höhe in der Zweitfarbe
      var col2 = palette[(idx + 1) % 3];
      items.push([cx, y2, bb.min.z - o, sx * 0.86, t * 0.8, t * 0.8, col2], [cx, y2, bb.max.z + o, sx * 0.86, t * 0.8, t * 0.8, col2]);
      // senkrechte Eckstreifen
      var vh = Math.max(1, y1 - y2);
      items.push([bb.min.x - o, (y1 + y2) / 2, bb.min.z - o, t, vh, t, col], [bb.max.x + o, (y1 + y2) / 2, bb.max.z + o, t, vh, t, col]);
    });
    if (!items.length) return;
    var mesh = new T.Inst(box, mat, items.length);
    var m = new T.M4(), p = new T.V3(), q = new T.Q(), s = new T.V3();
    items.forEach(function (it, i) {
      p.set(it[0], it[1], it[2]); s.set(it[3], it[4], it[5]);
      m.compose(p, q, s); mesh.setMatrixAt(i, m); mesh.setColorAt(i, it[6]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = "s2-neon"; mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.computeBoundingSphere && mesh.computeBoundingSphere();
    scene.add(mesh); S.objects.push(mesh);
    S.stats.neonStrips = items.length;
  }

  /* ---------- 4. Bordsteine + Rinnstein (2 Draw Calls) ---------- */
  function buildCurbs(scene, city) {
    var roads = city.roads || [], bridges = city.bridges || [];
    var segs = [];
    function cuts(axis, line, lo, hi, self) {
      var iv = [];
      roads.forEach(function (r) {
        if (r === self) return;
        var hw = r.w / 2 + 1.6;
        if (axis === "x") { // Kante entlang x bei z=line
          var minZ = Math.min(r.z1, r.z2) - hw, maxZ = Math.max(r.z1, r.z2) + hw;
          if (line < minZ || line > maxZ) return;
          iv.push([Math.min(r.x1, r.x2) - hw, Math.max(r.x1, r.x2) + hw]);
        } else {
          var minX = Math.min(r.x1, r.x2) - hw, maxX = Math.max(r.x1, r.x2) + hw;
          if (line < minX || line > maxX) return;
          iv.push([Math.min(r.z1, r.z2) - hw, Math.max(r.z1, r.z2) + hw]);
        }
      });
      if (axis === "x") bridges.forEach(function (b) {
        if (Math.abs(line - b.z) <= b.half + 2) iv.push([Math.min(b.x0, b.x1) - 4, Math.max(b.x0, b.x1) + 4]);
      });
      iv.sort(function (a, b) { return a[0] - b[0]; });
      var out = [], cur = lo;
      iv.forEach(function (c) {
        if (c[1] <= cur || c[0] >= hi) return;
        if (c[0] > cur + 1.5) out.push([cur, c[0]]);
        cur = Math.max(cur, c[1]);
      });
      if (hi > cur + 1.5) out.push([cur, hi]);
      return out;
    }
    roads.forEach(function (r) {
      var horiz = Math.abs(r.z1 - r.z2) < 0.01;
      var vert = Math.abs(r.x1 - r.x2) < 0.01;
      if (!horiz && !vert) return;
      var hw = r.w / 2;
      [-1, 1].forEach(function (side) {
        if (horiz) {
          var z = r.z1 + side * hw;
          cuts("x", z, Math.min(r.x1, r.x2), Math.max(r.x1, r.x2), r).forEach(function (iv) { segs.push({ h: true, a: iv[0], b: iv[1], line: z, side: side }); });
        } else {
          var x = r.x1 + side * hw;
          cuts("z", x, Math.min(r.z1, r.z2), Math.max(r.z1, r.z2), r).forEach(function (iv) { segs.push({ h: false, a: iv[0], b: iv[1], line: x, side: side }); });
        }
      });
    });
    if (!segs.length) return;
    var box = new T.Box(1, 1, 1);
    var curbMat = new T.Std({ color: 0xd9d4c8, roughness: 0.82, metalness: 0 });
    var gutMat = new T.Std({ color: 0x1b1c22, roughness: 0.55, metalness: 0 });
    var curb = new T.Inst(box, curbMat, segs.length), gut = new T.Inst(box, gutMat, segs.length);
    var m = new T.M4(), p = new T.V3(), q = new T.Q(), s = new T.V3();
    var Y = 0.27, CH = 0.16, CW = 0.28, GW = 0.42;
    segs.forEach(function (sg, i) {
      var len = sg.b - sg.a, mid = (sg.a + sg.b) / 2;
      var inward = -sg.side; // Richtung zur Fahrbahnmitte
      if (sg.h) {
        p.set(mid, Y - 0.02, sg.line - inward * 0.02); s.set(len, CH, CW);
        m.compose(p, q, s); curb.setMatrixAt(i, m);
        p.set(mid, Y - 0.085, sg.line + inward * (CW / 2 + GW / 2)); s.set(len, 0.02, GW);
        m.compose(p, q, s); gut.setMatrixAt(i, m);
      } else {
        p.set(sg.line - inward * 0.02, Y - 0.02, mid); s.set(CW, CH, len);
        m.compose(p, q, s); curb.setMatrixAt(i, m);
        p.set(sg.line + inward * (CW / 2 + GW / 2), Y - 0.085, mid); s.set(GW, 0.02, len);
        m.compose(p, q, s); gut.setMatrixAt(i, m);
      }
    });
    [curb, gut].forEach(function (o, i) {
      o.name = i ? "s2-gutter" : "s2-curbs"; o.castShadow = false; o.receiveShadow = true;
      o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere && o.computeBoundingSphere();
      scene.add(o); S.objects.push(o);
    });
    S.stats.curbSegments = segs.length;
  }

  /* ---------- 5. Palmen im Wind (Vertex-Shader, 0 extra Draw Calls) ---------- */
  var WIND_VERT = [
    "vec4 mvPosition = vec4( transformed, 1.0 );",
    "#ifdef USE_INSTANCING",
    "  mvPosition = instanceMatrix * mvPosition;",
    "  vec2 wPh = instanceMatrix[3].xz;",
    "#else",
    "  vec2 wPh = vec2(0.0);",
    "#endif",
    "float wH = clamp((mvPosition.y - 0.6) / 6.5, 0.0, 1.4);",
    "float wP = dot(floor(wPh * 0.5), vec2(0.37, 0.71));",
    "float wB = wH * wH;",
    // Krone wiegt sich sichtbar: langsamer Schwung + schnelleres Wippen der Blätter
    "float wS = sin(uWind * 1.05 + wP) * 0.34 + sin(uWind * 2.3 + wP * 1.7) * 0.10;",
    "mvPosition.x += wS * wB;",
    "mvPosition.z += (cos(uWind * 0.83 + wP * 1.3) * 0.26 + cos(uWind * 1.9 + wP) * 0.07) * wB;",
    "float wF = clamp((mvPosition.y - 4.2) / 2.5, 0.0, 1.0);",   // nur im Kronenbereich
    "mvPosition.y += sin(uWind * 3.4 + position.x * 5.0 + position.z * 4.0 + wP) * 0.07 * wH;",
    "mvPosition.x += sin(uWind * 3.1 + position.x * 6.0 + position.z * 5.0 + wP * 2.0) * 0.16 * wF;",
    "mvPosition.z += cos(uWind * 2.7 + position.z * 6.0 - position.x * 4.0 + wP) * 0.14 * wF;",
    "mvPosition = modelViewMatrix * mvPosition;",
    "gl_Position = projectionMatrix * mvPosition;"
  ].join("\n");

  function windMat(m, leaf) {
    var prevOBC = m.onBeforeCompile;
    m.onBeforeCompile = function (sh, r) {
      if (typeof prevOBC === "function") prevOBC.call(this, sh, r);
      sh.uniforms.uWind = S.wind;
      sh.vertexShader = "uniform float uWind;\n" + sh.vertexShader.replace("#include <project_vertex>", WIND_VERT);
    };
    var prevKey = m.customProgramCacheKey;
    m.customProgramCacheKey = function () { return (prevKey ? prevKey.call(this) : "") + "|s2wind2" + leaf; };
    m.needsUpdate = true;
  }

  function windPalms(scene) {
    var n = 0, done = new Set(), meshes = [];
    scene.traverse(function (o) {
      if (!o.isInstancedMesh || !o.material || Array.isArray(o.material)) return;
      var m = o.material, name = m.name || "";
      if (!/^(PalmBark|PalmLeaf|PalmLeafDry|Coconut)$/.test(name)) return;
      meshes.push(o);
      if (done.has(m) || m.userData.s2Wind) return;
      done.add(m); m.userData.s2Wind = 1; n++;
      windMat(m, /Leaf/.test(name) ? 1 : 0);
    });
    // Zusätzliche, hellere Blätter an den Palmen (gleiche Blattform, geteilte Geometrie)
    var extra = meshes.filter(function (o) { return o.material.name === "PalmLeaf" && !o.userData.s2Extra; });
    if (extra.length) {
      var Inst = extra[0].constructor;
      var mat = new T.Std({ color: 0x9be84e, emissive: 0x6ab832, emissiveIntensity: 0.5, roughness: 0.45, metalness: 0, side: 2 });
      mat.name = "PalmLeafBright"; mat.userData.s2Wind = 1;
      windMat(mat, 1);
      var arr = null;
      extra.forEach(function (o) {
        var src = o.instanceMatrix.array, n = o.count;
        arr = new Float32Array(n * 16 * 2);
        for (var i = 0; i < n; i++) {
          var b = i * 16;
          // Basis: Rotation um y (Spalten 0 und 2), Größe = Länge der x-Achse
          var ax = Math.hypot(src[b], src[b + 2]) || 1;
          for (var k = 0; k < 2; k++) {
            var a = (i * 2.39996) + k * 2.4 + (src[b + 12] + src[b + 14]) * 0.37;
            var ca = Math.cos(a), sa = Math.sin(a);
            var tilt = (k ? 0.14 : 0.42) + (i % 3) * 0.06;   // leicht angehoben, schaut aus der Krone heraus
            var ct = Math.cos(tilt), stt = Math.sin(tilt);
            var es = ax * (k ? 1.15 : 1.0);
            // Matrix = Drehung um y, danach Neigung nach außen (Ry * Rz), Spalten ordentlich
            var o2 = (i * 2 + k) * 16;
            arr[o2] = es * ca * ct; arr[o2 + 1] = es * stt; arr[o2 + 2] = -es * sa * ct; arr[o2 + 3] = 0;
            arr[o2 + 4] = -es * ca * stt; arr[o2 + 5] = es * ct; arr[o2 + 6] = es * sa * stt; arr[o2 + 7] = 0;
            arr[o2 + 8] = es * sa; arr[o2 + 9] = 0; arr[o2 + 10] = es * ca; arr[o2 + 11] = 0;
            arr[o2 + 12] = src[b + 12]; arr[o2 + 13] = src[b + 13] + (k ? 0.2 : 0.4) * ax; arr[o2 + 14] = src[b + 14]; arr[o2 + 15] = 1;
          }
        }
        var r = new Inst(o.geometry, mat, n * 2);
        r.instanceMatrix.array.set(arr);
        r.instanceMatrix.needsUpdate = true;
        r.castShadow = false; r.receiveShadow = false;
        r.frustumCulled = false; r.userData.sbPerfSkip = true;
        o.userData.s2Extra = 1;
        scene.add(r); S.objects.push(r);
      });
    }
    S.stats.windMaterials = n;
    S.stats.extraLeaf = extra.length;
  }

  /* ---------- 6. Meer: wärmerer Sonnenpfad (Shader-Ergänzung, Höhe unverändert) ---------- */
  function waterGlint(scene) {
    var n = 0;
    scene.traverse(function (o) {
      var m = o.material;
      if (!m || !m.isShaderMaterial || !m.uniforms || !m.uniforms.uShallow) return;
      if (!o.userData.g6Water || o.userData.s2Water) return;
      var fs = m.fragmentShader, key = "gl_FragColor = vec4(col, 1.0);";
      if (fs.indexOf(key) < 0 || fs.indexOf("pathAlign") < 0) return;
      m.fragmentShader = fs.replace(key, [
        "// Stufe 2: breiterer goldener Sonnenpfad + warmer Glanz",
        "col += pow(pathAlign, 3.0) * (0.12 + 0.3 * detail) * vec3(1.3, 0.74, 0.36);",
        "col += pow(pathAlign, 0.9) * 0.035 * vec3(1.0, 0.55, 0.42);",
        "col *= vec3(1.025, 1.0, 0.975);",
        key].join("\n  "));
      m.needsUpdate = true;
      o.userData.s2Water = true; n++;
      S.stats.waterY = o.position.y;
    });
    S.stats.water = (S.stats.water || 0) + n;
  }

  /* ---------- Ablauf ---------- */
  function apply() {
    var s = st(), g = window.__SB_GAME;
    if (!s || !s.scene || !g || !g.world) return false;
    if (!grabCtors(s.scene, g)) return false;
    var scene = s.scene;
    var steps = [
      ["materials", function () { tuneMaterials(scene); }],
      ["lights", function () { if (CFG.lights) buildLights(scene); }],
      ["neon", function () { if (CFG.neon) buildNeon(scene); }],
      ["curbs", function () { if (CFG.curbs) buildCurbs(scene, g.world.city); }],
      ["palms", function () { if (CFG.palms) windPalms(scene); }],
      ["water", function () { if (CFG.water) waterGlint(scene); }]
    ];
    steps.forEach(function (st2) { try { st2[1](); } catch (e) { console.warn("GTA6 Stufe2 " + st2[0], e); } });
    S.applied = true;
    return true;
  }

  var last = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    var s = st(), g = window.__SB_GAME;
    if (!S.applied) {
      if (s && s.applied && s.ready && g && g.started !== undefined) apply();
      return;
    }
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t;
    S.wind.value += dt;
    S.frames++;
    try { updateLights(g); } catch (e) {}
    if (S.frames % 90 === 0) {
      try { tuneMaterials(s.scene); windPalms(s.scene); if (CFG.water) waterGlint(s.scene); } catch (e) {}
    }
  }
  requestAnimationFrame(loop);
})();
