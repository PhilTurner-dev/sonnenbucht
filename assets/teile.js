/*
 * Sonnenbucht – Helfer für fertige Teile aus assets/teile/ (3D-Formen aus Blender, gemalte Oberflächen).
 * SB_TEILE.modell(g, "name", plaetze) stellt ein Teil beliebig oft auf und braucht dafür nur einen Zeichenaufruf.
 * SB_TEILE.textur(g, "name", wiederholungen) liefert eine kachelbare Oberfläche für material.map.
 */
(function () {
  "use strict";
  var D = window.SB_TEIL_DATEN = window.SB_TEIL_DATEN || {}, geos = {}, mats = {}, K = null;
  function klassen(g) {
    if (K && K.I && K.M && K.G && K.A && K.X) return K;
    K = {};
    g.world.scene.traverse(function (o) {
      if (o.isGroup && !K.H) K.H = o.constructor;
      if (o.isInstancedMesh && !K.I) K.I = o.constructor;
      if (!o.isMesh || Array.isArray(o.material)) return;
      if (o.geometry.type === "BufferGeometry" && !K.G) K.G = o.geometry.constructor;
      if (o.geometry.attributes.position.isBufferAttribute && !o.geometry.attributes.position.isInstancedBufferAttribute && !K.A)
        K.A = Object.getPrototypeOf(o.geometry.attributes.position.constructor) === Object.getPrototypeOf(Object)
          ? o.geometry.attributes.position.constructor : Object.getPrototypeOf(o.geometry.attributes.position.constructor);
      if (o.material.type === "MeshStandardMaterial" && !K.M) K.M = o.material.constructor;
      if (o.material.map && o.material.map.isTexture && o.material.map.image && !K.X) { K.X = o.material.map.constructor; K.raum = o.material.map.colorSpace; }
    });
    return K;
  }
  function bytes(t, Art) {
    var s = atob(t.join("")), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return new Art(a.buffer);
  }
  function geometrie(k, name) {
    if (geos[name]) return geos[name];
    var d = D[name], pos = bytes(d.pos, Int16Array), nor = bytes(d.nor, Int8Array), far = bytes(d.far, Uint8Array);
    var p = new Float32Array(pos.length), n = new Float32Array(nor.length), c = new Float32Array(far.length);
    for (var i = 0; i < pos.length; i++) { p[i] = pos[i] * d.mass; n[i] = nor[i] / 127; c[i] = far[i] / 255; }
    var geo = new k.G();
    geo.setAttribute("position", new k.A(p, 3)); geo.setAttribute("normal", new k.A(n, 3)); geo.setAttribute("color", new k.A(c, 3));
    geo.setIndex(new k.A(bytes(d.idx, Uint16Array), 1));
    geo.computeBoundingSphere();
    return (geos[name] = geo);
  }
  window.SB_TEILE = {
    namen: function () { return Object.keys(D); },
    // plaetze: [{x, y, z, s (Größe), ry (Drehung)}, ...]; Rückgabe: InstancedMesh, liegt schon in der Szene
    modell: function (g, name, plaetze, wahl) {
      if (!D[name] || !D[name].pos) throw new Error("Teil fehlt: " + name);
      wahl = wahl || {};
      var k = klassen(g), art = wahl.leuchten ? "l" + wahl.leuchten : "n";
      var m = mats[art] || (mats[art] = new k.M({ color: 0xffffff, vertexColors: true, roughness: 0.75, metalness: 0 }));
      if (wahl.leuchten) { m.emissive.setHex(0xffffff); m.emissiveIntensity = wahl.leuchten; }
      var r = new k.I(geometrie(k, name), m, plaetze.length), h = new k.H();
      plaetze.forEach(function (p, i) {
        h.position.set(p.x, p.y || 0, p.z); h.rotation.set(0, p.ry || 0, 0); h.scale.setScalar(p.s || 1);
        h.updateMatrix(); r.setMatrixAt(i, h.matrix);
      });
      r.castShadow = wahl.schatten !== false; r.receiveShadow = true; r.frustumCulled = false; r.userData.sbPerfSkip = true;
      g.world.scene.add(r);
      return r;
    },
    textur: function (g, name, wiederholungen) {
      if (!D[name] || !D[name].bild) throw new Error("Oberfläche fehlt: " + name);
      var k = klassen(g), bild = new Image(), t = new k.X(bild);
      t.wrapS = t.wrapT = 1000; t.repeat.set(wiederholungen || 1, wiederholungen || 1);
      if (k.raum) t.colorSpace = k.raum;
      bild.onload = function () { t.needsUpdate = true; };
      bild.src = "data:image/webp;base64," + D[name].bild.join("");
      return t;
    }
  };
})();
