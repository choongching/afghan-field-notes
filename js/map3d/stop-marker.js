// The stop marker on the 3D map: the turquoise diamond, made as a real thing on the paper model
// (spike/photo-stacks-3d, round 5). The user, 2026-12-11: the flat turquoise diamond is "lazy and half baked".
// What was wrong with it: one flat plane with a single flat colour. From a 30° camera a lozenge lying on the land is
// squashed to half its height, so it reads as a squat rhombus. It has no edge or thickness, so it reads as a sticker
// pasted on the screen. And it is level at one height, so on a slope half of it sinks into the land (Mayda Shahr).
// Each option keeps the user's plain diamond (an ornate star and 3D cairns were rejected before), made properly:
//   tile    — a glazed turquoise tile set into the paper: thickness, a bevel catching the sun, a glaze
//             (darker where it pools at the edge), tilted with the slope, an optional gilt rim. Herat / Mazar tilework.
//   painted — painted onto the paper itself: a watercolour wash pooling darker at its edge, a pencilled outline,
//             draped over the land so it never floats or sinks. The flat map's diamond, on the 3D sheet.
//   stone   — a turquoise stone cut as a diamond (an octahedron), standing on its point above the place: a diamond
//             from every side, facets lit by the sun, a soft shadow on the land under it. Hover: a quarter turn.
//   pin     — a map pin stuck into the paper: a diamond-cut enamel head on a short brass needle, a little lean, its
//             shadow on the land. A traveller pinning the place.
// "Drawn for the eye" (anamorphic): lying markers are stretched toward the camera by 1/sin(elevation), as pavement
// artists do, so they read as the intended lozenge on screen, not a squashed one.
export const MARKER_STYLES = {
  'glazed tile': 'A glazed turquoise tile set into the paper: thickness, a bevel catching the sun, a glaze that pools darker at the edge, tilted with the slope. Optional gilt rim (Herat / Mazar tilework).',
  'painted on': 'Painted onto the paper: a watercolour wash that pools darker at its edge and a pencilled outline, draped over the land so it never floats or sinks. The flat map\'s diamond, on the 3D sheet.',
  'stone': 'A turquoise stone cut as a diamond, standing on its point over the place: a diamond from every side, facets lit by the sun, a soft shadow on the land. Hover: a quarter turn.',
  'map pin': 'A map pin stuck into the paper: a diamond-cut enamel head on a short brass needle, leaning a little, its shadow on the land.',
};
export const MARKER_COLOURS = { turquoise: '#1aa0b4', 'old tile': '#2b9c98', deep: '#0d7f92', pale: '#5ec3c8' };

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const clamp01 = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function createMarkers({ THREE, heightAt, camera }) {
  const INK = 0x37332e;
  // a lozenge, unit height (y −1 … 1), width ratio wr, corners placed by hand (jitter)
  const lozenge = (seed, wr, hand) => { const r = rnd(seed), j = () => (r() - 0.5) * 0.12 * hand; return [[j(), 1 + j() * 0.5], [wr + j() * 0.6, j()], [j(), -1 + j() * 0.5], [-wr + j() * 0.6, j()]]; };
  const shapeOf = (pts, k = 1) => { const s = new THREE.Shape(); s.moveTo(pts[0][0] * k, pts[0][1] * k); for (const p of pts.slice(1)) s.lineTo(p[0] * k, p[1] * k); s.closePath(); return s; };
  const hex = (c) => new THREE.Color(c);
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const shade = (c, k) => { const o = hex(c); o.offsetHSL(0, 0, k); return `#${o.getHexString()}`; };

  // the soft shadow on the land under a marker (a draped decal)
  const shadowTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(30,24,18,.55)'); gr.addColorStop(0.45, 'rgba(30,24,18,.28)'); gr.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  shadowTex.colorSpace = THREE.NoColorSpace;

  // a decal draped over the land: a grid whose vertices follow the ground (world coordinates, rebuilt when it moves)
  function decal(tex, { lit = true, opacity = 1, N = 10 } = {}) {
    const geo = new THREE.PlaneGeometry(2, 2, N, N); geo.rotateX(-Math.PI / 2);
    const base = Float32Array.from(geo.attributes.position.array);
    const mat = lit ? new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.92, opacity, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
      : new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.receiveShadow = lit;
    let key = '';
    mesh.drape = (x, z, yaw, sx, sz, lift = 0.0025) => { // sx across, sz along the view (toward the eye = +)
      const k = `${x.toFixed(4)},${z.toFixed(4)},${yaw.toFixed(3)},${sx.toFixed(4)},${sz.toFixed(4)}`; if (k === key) return; key = k;
      const a = geo.attributes.position, c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i < a.count; i++) {
        const u = base[i * 3] * sx, v = base[i * 3 + 2] * sz, wx = x + u * c + v * s, wz = z - u * s + v * c;
        a.setXYZ(i, wx, heightAt(wx, wz) + lift, wz);
      }
      a.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
    };
    return mesh;
  }

  // the ground's tilt at a spot, as a quaternion turning +y up to the land's normal
  const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), qN = new THREE.Quaternion(), qY = new THREE.Quaternion();
  function groundTilt(x, z, e) { nrm.set(-(heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), 1, -(heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e)).normalize(); return qN.setFromUnitVectors(up, nrm); }

  function make(style, { seed, n, stack, K }) {
    const col = MARKER_COLOURS[K.mkColour] || MARKER_COLOURS.turquoise, wr = K.mkWidth, hand = K.mkHand;
    const pts = lozenge(seed, wr, hand);
    const obj = new THREE.Group(), meshes = [], mats = [], lines = [];
    const tag = (m) => { m.userData.stack = stack; meshes.push(m); return m; };
    const lineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: K.mkLine }); lines.push(lineMat);
    const shadow = decal(shadowTex, { lit: false, opacity: K.mkShadow }); obj.add(shadow);
    const out = { obj, meshes, style, mats, lines };

    if (style === 'glazed tile') {
      // the glaze: lighter on the raised middle, pooling darker toward the edge, a few specks
      const glaze = canvasTex(128, 128, (g, w, h) => {
        const gr = g.createRadialGradient(w * 0.45, h * 0.4, 0, w / 2, h / 2, w * 0.62);
        gr.addColorStop(0, shade(col, 0.1)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, -0.13)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        const r = rnd(seed + 3); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '10,40,45'},${0.05 + r() * 0.08})`; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 1.6, 0, 7); g.fill(); }
      });
      const th = K.mkThick, bv = K.mkBevel;
      const geo = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: th, bevelEnabled: bv > 0.001, bevelThickness: bv, bevelSize: bv, bevelSegments: 1, curveSegments: 1 });
      geo.rotateX(-Math.PI / 2); geo.translate(0, bv, 0); // lying, its underside on the land
      { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * (wr + bv)) + 0.5, -p.getZ(i) / (2 + 2 * bv) + 0.5); uv.needsUpdate = true; }
      const mat = new THREE.MeshPhysicalMaterial({ map: glaze, roughness: lerp(0.7, 0.18, K.mkGloss), clearcoat: K.mkGloss, clearcoatRoughness: 0.12 }); mats.push(mat);
      const tile = tag(new THREE.Mesh(geo, mat)); tile.castShadow = tile.receiveShadow = true;
      const body = new THREE.Group(); body.add(tile);
      if (K.mkRim > 0.001) { // a gilt rim, a little lower, round the tile
        const rg = new THREE.ExtrudeGeometry(shapeOf(pts, 1 + K.mkRim), { depth: th * 0.55, bevelEnabled: true, bevelThickness: bv * 0.6, bevelSize: bv * 0.6, bevelSegments: 2, curveSegments: 1 });
        rg.rotateX(-Math.PI / 2); rg.translate(0, bv * 0.6 - 0.002, 0);
        const rim = tag(new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0xb48d3e, metalness: 0.85, roughness: 0.38 }))); rim.castShadow = rim.receiveShadow = true; body.add(rim);
      }
      const top = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, th + bv * 2 + 0.002, -y))), lineMat); body.add(top);
      obj.add(body); out.body = body; out.lying = true;
    } else if (style === 'painted on') {
      const ink = canvasTex(256, 256, (g, w) => {
        const r = rnd(seed + 5), P = (p, k = 1) => [w / 2 + p[0] * w * 0.42 * k, w / 2 - p[1] * w * 0.42 * k];
        const path = (k, wob) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p, k); const jx = (r() - 0.5) * wob, jy = (r() - 0.5) * wob; i ? g.lineTo(x + jx, y + jy) : g.moveTo(x + jx, y + jy); }); g.closePath(); };
        g.globalAlpha = 0.6 + 0.4 * K.mkWash; g.fillStyle = shade(col, -0.06); path(1, 2); g.fill(); // the wash
        g.globalAlpha = 0.7 * K.mkWash; g.strokeStyle = shade(col, -0.2); g.lineWidth = w * 0.06; g.lineJoin = 'round'; g.filter = 'blur(1.5px)'; path(0.97, 3); g.stroke(); g.filter = 'none'; // pigment pooled at the edge
        for (let i = 0; i < 60; i++) { g.globalAlpha = 0.05 + r() * 0.08; g.fillStyle = r() < 0.5 ? '#ffffff' : shade(col, -0.2); g.beginPath(); g.arc(w * (0.3 + r() * 0.4), w * (0.2 + r() * 0.6), 1 + r() * 4, 0, 7); g.fill(); } // granulation
        g.save(); path(1.02, 0); g.globalCompositeOperation = 'destination-in'; g.globalAlpha = 1; g.fill(); g.restore(); // keep the specks inside
        g.globalAlpha = Math.min(1, K.mkLine * 1.8); g.strokeStyle = '#37332e'; g.lineWidth = 6; g.lineJoin = 'round'; // the pencilled outline, twice, not quite on top of itself
        for (let k = 0; k < 2; k++) { path(1.03, 3.5); g.stroke(); g.globalAlpha *= 0.55; }
      });
      const m = tag(decal(ink, { lit: true, opacity: 1, N: 8 })); m.material.roughness = 1; m.material.color.setScalar(0.74); // matte paint, as dark as the paper's own ink
      mats.push(m.material); obj.add(m); out.paint = m;
    } else if (style === 'stone') {
      const geo = new THREE.OctahedronGeometry(1, 0); geo.scale(wr, K.mkTall * 0.62, wr * 0.82);
      const mat = new THREE.MeshPhysicalMaterial({ color: col, flatShading: true, roughness: lerp(0.65, 0.22, K.mkGloss), clearcoat: K.mkGloss * 0.7, clearcoatRoughness: 0.2 }); mats.push(mat);
      const gem = tag(new THREE.Mesh(geo, mat)); gem.castShadow = true;
      gem.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), lineMat));
      const body = new THREE.Group(); body.add(gem); obj.add(body); out.body = body; out.gem = gem; out.h = K.mkTall * 0.62;
    } else { // map pin
      const headGeo = new THREE.OctahedronGeometry(1, 0); headGeo.scale(wr, 1, 0.34); // a flat lozenge bead, facets front and back
      const mat = new THREE.MeshPhysicalMaterial({ color: col, flatShading: true, roughness: lerp(0.6, 0.15, K.mkGloss), clearcoat: K.mkGloss, clearcoatRoughness: 0.08 }); mats.push(mat);
      const head = tag(new THREE.Mesh(headGeo, mat)); head.castShadow = true; head.add(new THREE.LineSegments(new THREE.EdgesGeometry(headGeo), lineMat));
      const needle = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.03, 1, 8).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xc9b98a, metalness: 0.45, roughness: 0.35 }))); needle.castShadow = true;
      const body = new THREE.Group(); body.add(needle, head); obj.add(body); out.body = body; out.head = head; out.needle = needle;
    }

    // every frame: where it is, how big, how it reacts
    let spin = 0;
    out.update = ({ fit = 1, x, z, hv = 0, open = false, dist = 10, dt = 0.016, visible = true, dim = 1, yaw: fixYaw, elev: fixElev }) => { // yaw/elev given = fixed (the stacks stay put)
      obj.visible = visible; if (!visible) return;
      const cp = camera.position, g0 = heightAt(x, z), hd = Math.hypot(cp.x - x, cp.z - z), yaw = fixYaw ?? Math.atan2(cp.x - x, cp.z - z);
      const elev = fixElev ?? Math.max(0.12, Math.atan2(cp.y - g0, hd));
      const s = fit * K.markerSize * (1 + K.mkCount * 0.45 * Math.min(n, 7) / 7) * lerp(1, clamp(dist / 9.8, 0.5, 2.4), K.mkScreen) * lerp(1, K.mkHover, clamp01(hv)) * (open ? 1.15 : 1);
      const stretch = lerp(1, 1 / Math.sin(elev), K.mkAnamorph); // drawn for the eye: longer toward the camera
      for (const m of mats) { if (!m.userData.c0) m.userData.c0 = m.color.clone(); m.color.copy(m.userData.c0).multiplyScalar(dim); }
      let sh = 1.25, shY = 1;
      if (out.lying && out.body) { // the tile: on the land, tilted with its slope, long axis toward the eye
        groundTilt(x, z, s * 0.8); qY.setFromAxisAngle(up, yaw);
        out.body.position.set(x, g0 - s * 0.03, z); out.body.quaternion.copy(qN).multiply(qY); out.body.scale.set(s, s, s * stretch);
        shY = stretch;
      } else if (out.paint) {
        out.paint.drape(x, z, yaw, s * 0.84, s * 0.84 * stretch); sh = 0; // the paint is on the paper: no shadow
      } else if (out.gem) { // the stone: on its point, a little above the land, turning a quarter on hover
        spin += dt * (K.mkSpin * Math.PI / 180);
        const lift = K.mkFloat * s + hv * s * 0.4, hh = out.h * s;
        out.body.position.set(x, g0 + hh + lift, z); out.body.rotation.set(0, yaw + spin + (Math.PI / 2) * clamp01(hv), 0); out.body.scale.setScalar(s);
        sh = lerp(1.1, 0.7, clamp01(lift / (hh * 2 + 1e-6))); shadow.material.opacity = K.mkShadow * lerp(1, 0.5, clamp01(lift / (hh * 3 + 1e-6)));
      } else if (out.head) { // the pin: the needle into the paper, leaning, the head turned to you
        const L = K.mkPinH * lerp(1, clamp(dist / 9.8, 0.5, 2.4), K.mkScreen), lean = (K.mkLean * Math.PI) / 180 * (seed % 2 ? 1 : -1);
        out.body.position.set(x, g0 - L * 0.06, z); out.body.rotation.set(0, yaw, lean, 'YXZ');
        out.needle.scale.set(s * 0.5, L, s * 0.5); out.head.position.set(0, L + s * 0.62, 0); out.head.scale.setScalar(s * 0.7); out.head.rotation.set(0, 0, -lean * 0.6);
        sh = 0.8;
      }
      if (sh > 0) { if (!out.gem) shadow.material.opacity = K.mkShadow * (out.lying ? 0.55 : 1); shadow.visible = K.mkShadow > 0.01; shadow.drape(x, z, yaw, s * sh, s * sh * shY); } else shadow.visible = false;
      for (const l of lines) l.opacity = K.mkLine;
    };
    out.dispose = () => obj.traverse((o) => { o.geometry?.dispose(); if (o.material) { if (o.material.map !== shadowTex) o.material.map?.dispose(); o.material.dispose(); } });
    return out;
  }
  return { make };
}
