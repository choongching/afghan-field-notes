// What lies on the table round the country (the 3D map's floor, js/map3d/paper-map.js): the empty land the slab sits on.
// Six things that can lie there, each with its knobs, mixed by the options below — tuned on spike/map-surround.html, where
// the user picked; SURROUND_DEFAULTS is what the site shows (js/site-3d.js mounts it, window.__surround).
//   water   — water-lining: lines echoing the border outward, wider apart as they go (old engraved coasts; the user's sketch)
//   halo    — coastal hatching: short parallel engraved strokes in a band round the border, ragged at their outer ends
//   shade   — diffusion: a soft shadow hugging the slab, heavier on the side away from the sun
//   nb      — the neighbours, ghosted: their borders and names faintly on the table, fading out with distance
//   grat    — a survey graticule: faint lines of longitude and latitude (no numbers), fading out
//   tone    — the table: darker away from the land (a lamp over the map), a hint of warmth, paper tooth
// Everything is drawn by the floor's own shader from distance fields (world units), so lines stay crisp at every zoom and
// every knob is a uniform. Built once (~0.4 s of work), in slices of ~10 ms (pm.slice) so the overture on top keeps its frames.
//
// mountSurround(pm, settings) → { S, set(patch), before(on), dispose() } — pm = createPaperMap()'s API (uses pm.floor, pm.edge()).

export const SURROUND_DEFAULTS = { // the user's pick, 2026-12-11 (pasted from the spike): hatching, diffusion, neighbours, graticule, the table's tone; no water-lining
  water: 0, wN: 5, wFirst: 0.2, wGap: 0.11, wGrow: 1.18, wW: 0.3, wInk: 0.5, wFade: 0.25, wWobble: 0.35, wLift: 0, wSmooth: 2, wCol: 'sepia',
  halo: 1, hBand: 1.11, hGap: 0.068, hAngle: 0, hW: 0.45, hInk: 0.26, hRag: 0.14, hCol: 'ink',
  shade: 1, sK: 0.14, sSpread: 0.6, sOff: 0.3,
  nb: 1, nbInk: 0.5, nbW: 1.4, nbDash: 0.08, nbReach: 8, nbNames: 1, nbNameInk: 0.97, nbSize: 0.2, nbCol: 'grey',
  grat: 1, gStep: 1.5, gInk: 0.47, gW: 1.45, gReach: 7.7,
  tone: 1, tVig: 0.23, tR0: 1.2, tR1: 8, tWarm: 0.23, tGrain: 0.46,
};
// the inks the lines may take (the map's own: ink #37332e, a sepia, the turquoise is the photos' only)
export const SURROUND_COLS = { ink: ['Ink', '#37332e'], sepia: ['Sepia', '#7a5a3c'], grey: ['Pencil grey', '#6f6a63'], green: ['Faded green', '#5b7360'] };

const OFF = { water: 0, halo: 0, shade: 0, nb: 0, grat: 0, tone: 0 };
export const SURROUND_OPTIONS = { // [label, what it is, settings over SURROUND_DEFAULTS]
  pick:    ['Your pick', 'What the site shows: coastal hatching, a soft shadow, the neighbours and a graticule, the table darker further out.', {}],
  none:    ['As now', 'The bare table, as the site shows it today.', { ...OFF }],
  sketch:  ['Your sketch', 'Three loose lines echoing the border, wide apart and rounder as they go out — the lines drawn on the screenshot.',
    { ...OFF, water: 1, wN: 3, wFirst: 0.26, wGap: 0.3, wGrow: 1.12, wW: 1.8, wInk: 0.7, wFade: 0.35, wWobble: 0.45, wLift: 0, wSmooth: 14, wCol: 'ink' }],
  lining:  ['Engraved water-lining', 'Many hairlines close to the border, opening out and fading, as round the coasts of old engraved maps.',
    { ...OFF, water: 1, wN: 11, wFirst: 0.07, wGap: 0.06, wGrow: 1.22, wW: 0.8, wInk: 0.55, wFade: 0.9, wWobble: 0.2, wLift: 0, wSmooth: 4, wCol: 'sepia' }],
  diffuse: ['Soft diffusion', 'No lines: a soft shadow hugging the slab, and the table falling slightly darker away from the land.',
    { ...OFF, shade: 1, sK: 0.32, sSpread: 0.9, sOff: 0.4, tone: 1, tVig: 0.16, tR0: 1, tR1: 7, tWarm: 0.25, tGrain: 0.35 }],
  hatch:   ['Coastal hatching', 'A band of short engraved strokes round the border, ragged at the outer edge — shading, not outlines.',
    { ...OFF, halo: 1, hBand: 0.55, hGap: 0.045, hAngle: 90, hW: 0.9, hInk: 0.45, hRag: 0.6, hCol: 'ink', shade: 1, sK: 0.12, sSpread: 0.5, sOff: 0.25 }],
  nbours:  ['Neighbours, ghosted', 'The countries round it drawn faintly on the table, with their names, fading into the paper further out.',
    { ...OFF, nb: 1, nbInk: 0.5, nbW: 1.3, nbDash: 0, nbReach: 5, nbNames: 1, nbNameInk: 0.42, nbSize: 0.2, nbCol: 'grey', shade: 1, sK: 0.14, sSpread: 0.6, sOff: 0.3 }],
  survey:  ['Survey sheet', 'A few water-lines, a faint graticule and the neighbours: the slab lifted out of a printed sheet.',
    { ...OFF, water: 1, wN: 4, wFirst: 0.1, wGap: 0.11, wGrow: 1.3, wW: 1, wInk: 0.55, wFade: 0.6, wWobble: 0.2, wLift: 0, wSmooth: 6, wCol: 'sepia',
      grat: 1, gStep: 2, gInk: 0.3, gW: 0.9, gReach: 8, nb: 1, nbInk: 0.38, nbW: 1.1, nbDash: 0, nbReach: 6, nbNames: 1, nbNameInk: 0.34, nbSize: 0.18, nbCol: 'sepia',
      tone: 1, tVig: 0.1, tR0: 2, tR1: 9, tWarm: 0.3, tGrain: 0.25 }],
};

// the neighbours' names, lettered on the table [name, lon, lat, tracking] (set back from the border so they read as the margin)
const NB_NAMES = [['Iran', 58.7, 33.1, 0.7], ['Turkmenistan', 61.6, 37.75, 0.55], ['Uzbekistan', 66.4, 38.35, 0.55], ['Tajikistan', 70.2, 38.4, 0.55],
  ['China', 76.6, 37.6, 0.7], ['Pakistan', 72.3, 33.9, 0.6], ['Pakistan', 66.0, 28.9, 0.6]];

export async function mountSurround(pm, settings = {}) {
  const { THREE, floor, geo, toWorld } = pm;
  if (!floor || !pm.edge) throw new Error('surround: this engine does not expose its table (pm.floor, pm.edge)');
  const doc = pm.canvas.ownerDocument;
  const S = { ...SURROUND_DEFAULTS, ...settings };
  const tick = pm.slice || (async () => {}); // lets a frame through every ~10 ms of work
  const each = async (fn) => { for (let j = 0; j < NZ; j++) { const o = j * NX; for (let i = 0; i < NX; i++) fn(o + i); if (j % 24 === 23) await tick(); } }; // every texel, row by row
  const dpr = () => Math.min(2, doc.defaultView.devicePixelRatio || 1);

  // ---------- the fields: R = signed distance to the slab's cut (+ outside), G = to the neighbours' borders,
  // B = to the graticule, A = along the neighbours' borders (for dashes), all in world units ----------
  const EDGE = pm.edge();
  const ex = EDGE.map((p) => p[0]), ez = EDGE.map((p) => p[1]), M = 7.5;
  const X0 = Math.min(...ex) - M, X1 = Math.max(...ex) + M, Z0 = Math.min(...ez) - M, Z1 = Math.max(...ez) + M;
  const NX = 1536, NZ = Math.round((NX * (Z1 - Z0)) / (X1 - X0)), TX = (X1 - X0) / NX; // texel size (world)
  const N = NX * NZ;
  const data = new Uint16Array(N * 4);
  const tex = new THREE.DataTexture(data, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(tex, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  const H = THREE.DataUtils.toHalfFloat;
  const toTex = ([x, z]) => [(x - X0) / TX, (z - Z0) / TX]; // world → texel coords (texel centres at i + .5)

  // R: exact Euclidean distance transform (Felzenszwalb & Huttenlocher) both ways, from the cut rasterised at this size
  let sdf = null;
  async function edt(feature) { // feature[n] = 1 → distance 0; returns squared distances in texels
    const INF = 1e20, f = new Float64Array(Math.max(NX, NZ)), d = new Float64Array(Math.max(NX, NZ)), v = new Int32Array(Math.max(NX, NZ)), z = new Float64Array(Math.max(NX, NZ) + 1);
    const out = new Float64Array(N);
    const pass = (n) => {
      let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let q = 1; q < n; q++) {
        let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
    };
    for (let i = 0; i < NX; i++) { for (let j = 0; j < NZ; j++) f[j] = feature[j * NX + i] ? 0 : INF; pass(NZ); for (let j = 0; j < NZ; j++) out[j * NX + i] = d[j]; if (i % 64 === 63) await tick(); }
    for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) f[i] = out[j * NX + i]; pass(NX); for (let i = 0; i < NX; i++) out[j * NX + i] = d[i]; if (j % 64 === 63) await tick(); }
    return out;
  }
  async function buildSDF() {
    const c = doc.createElement('canvas'); c.width = NX; c.height = NZ;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.beginPath(); EDGE.forEach((p, i) => { const [x, y] = toTex(p); g[i ? 'lineTo' : 'moveTo'](x, y); }); g.fill();
    const px = g.getImageData(0, 0, NX, NZ).data, inside = new Uint8Array(N), outside = new Uint8Array(N);
    await each((n) => { const a = px[n * 4] >= 128; inside[n] = a ? 1 : 0; outside[n] = a ? 0 : 1; });
    const dOut = await edt(inside), dIn = await edt(outside);
    sdf = new Float32Array(N);
    await each((n) => { sdf[n] = (inside[n] ? -(Math.sqrt(dIn[n]) - 0.5) : Math.sqrt(dOut[n]) - 0.5) * TX; });
  }
  async function writeR() { // the cut's field, rounded off by S.wSmooth (texels): the farther lines lose the border's kinks
    let a = sdf;
    const r = Math.round(S.wSmooth);
    if (r > 0) {
      a = Float32Array.from(sdf); const b = new Float32Array(N);
      for (let it = 0; it < 3; it++) { // three box passes ≈ a gaussian
        for (let j = 0; j < NZ; j++) { const o = j * NX; let acc = 0; for (let i = -r; i <= r; i++) acc += a[o + Math.min(NX - 1, Math.max(0, i))];
          for (let i = 0; i < NX; i++) { b[o + i] = acc / (2 * r + 1); acc += a[o + Math.min(NX - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; } if (j % 128 === 127) await tick(); }
        for (let i = 0; i < NX; i++) { let acc = 0; for (let j = -r; j <= r; j++) acc += b[Math.min(NZ - 1, Math.max(0, j)) * NX + i];
          for (let j = 0; j < NZ; j++) { a[j * NX + i] = acc / (2 * r + 1); acc += b[Math.min(NZ - 1, j + r + 1) * NX + i] - b[Math.max(0, j - r) * NX + i]; } if (i % 128 === 127) await tick(); }
      }
    }
    await each((n) => { data[n * 4] = H(a[n]); });
  }
  // G/B (+A): exact distance to polylines, worked out only near them (R texels round each segment)
  async function lineField(lines, ch, arcCh = -1) {
    const R = 7, far = R * TX, best = new Float32Array(N).fill(far), arc = arcCh >= 0 ? new Float32Array(N) : null;
    for (const pts of lines) {
      let run = 0;
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, az] = toTex(pts[k]), [bx, bz] = toTex(pts[k + 1]), vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1e-9, len = Math.sqrt(l2) * TX;
        const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - R)), i1 = Math.min(NX - 1, Math.ceil(Math.max(ax, bx) + R));
        const j0 = Math.max(0, Math.floor(Math.min(az, bz) - R)), j1 = Math.min(NZ - 1, Math.ceil(Math.max(az, bz) + R));
        if (i0 <= i1 && j0 <= j1) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = i + 0.5, z = j + 0.5; let t = ((x - ax) * vx + (z - az) * vz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const q = Math.hypot(x - ax - t * vx, z - az - t * vz) * TX, n = j * NX + i;
          if (q < best[n]) { best[n] = q; if (arc) arc[n] = (run + t * len) % 4; }
        }
        run += len;
        if (k % 32 === 31) await tick();
      }
    }
    await each((n) => { data[n * 4 + ch] = H(best[n]); if (arc) data[n * 4 + arcCh] = H(arc[n]); });
  }
  const W = ([lon, lat]) => toWorld(...geo.toMap([lon, lat]));
  const inRegion = ([x, z]) => x > X0 - 1 && x < X1 + 1 && z > Z0 - 1 && z < Z1 + 1;
  async function loadNeighbours() {
    const base = new URL('../../', import.meta.url); // the site root, as seen from this module
    const d = await fetch(new URL('data/afghanistan.json', base)).then((r) => r.json());
    const lines = [];
    for (const ring of d.neighbours || []) { // keep the stretches that lie on the table round the slab
      let cur = [];
      for (const ll of ring) { const p = W(ll); if (inRegion(p)) cur.push(p); else { if (cur.length > 1) lines.push(cur); cur = []; } }
      if (cur.length > 1) lines.push(cur);
    }
    return lines;
  }
  function graticule() {
    const step = Math.max(0.5, S.gStep), lines = [];
    for (let lon = Math.ceil(50 / step) * step; lon <= 84; lon += step) { const l = []; for (let lat = 22; lat <= 46; lat += 0.2) l.push(W([lon, lat])); lines.push(l); }
    for (let lat = Math.ceil(22 / step) * step; lat <= 46; lat += step) { const l = []; for (let lon = 50; lon <= 84; lon += 0.2) l.push(W([lon, lat])); lines.push(l); }
    return lines.map((l) => l.filter(inRegion)).filter((l) => l.length > 1);
  }

  await buildSDF(); await tick(); await writeR(); await tick();
  const nbLines = await loadNeighbours().catch(() => []);
  await lineField(nbLines, 1, 3);
  let gratStep = S.gStep; await lineField(graticule(), 2);
  tex.needsUpdate = true;

  // ---------- the neighbours' names: lettered on the table, as faint as the lines ----------
  const NAMES = new THREE.Group(); pm.scene.add(NAMES);
  await doc.fonts?.load('40px "IM Fell English"').catch(() => {});
  for (const [name, lon, lat, tr] of NB_NAMES) {
    const c = doc.createElement('canvas'), g = c.getContext('2d'), fs = 64, label = name.toUpperCase();
    g.font = `${fs}px "IM Fell English", Georgia, serif`;
    const sp = fs * tr, w = [...label].reduce((a, ch) => a + g.measureText(ch).width, 0) + sp * (label.length - 1);
    c.width = Math.ceil(w + 24); c.height = Math.ceil(fs * 1.4);
    g.font = `${fs}px "IM Fell English", Georgia, serif`; g.fillStyle = '#fff'; g.textBaseline = 'middle';
    let x = 12; for (const ch of label) { g.fillText(ch, x, c.height / 2); x += g.measureText(ch).width + sp; }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ color: 0x37332e, alphaMap: t, transparent: true, depthWrite: false, roughness: 0.95, opacity: 0.3 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(c.width / c.height, 1), mat);
    m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.receiveShadow = true;
    const [wx, wz] = W([lon, lat]); m.position.set(wx, 0, wz);
    NAMES.add(m);
  }

  // ---------- the floor's shader ----------
  const col = (k) => new THREE.Color((SURROUND_COLS[k] || SURROUND_COLS.ink)[1]);
  const U = {
    uSF: { value: tex }, uSRect: { value: new THREE.Vector4(X0, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0)) }, uSAll: { value: 1 },
    uW0: { value: new THREE.Vector4() }, uW1: { value: new THREE.Vector4() }, uW2: { value: new THREE.Vector4() }, uWCol: { value: new THREE.Color() },
    uH0: { value: new THREE.Vector4() }, uH1: { value: new THREE.Vector4() }, uHCol: { value: new THREE.Color() },
    uS0: { value: new THREE.Vector4() }, uSun: { value: new THREE.Vector2() },
    uN0: { value: new THREE.Vector4() }, uNCol: { value: new THREE.Color() },
    uG0: { value: new THREE.Vector4() },
    uT0: { value: new THREE.Vector4() }, uT1: { value: new THREE.Vector4() },
  };
  const mat = floor.material, was = { onBeforeCompile: mat.onBeforeCompile, key: mat.customProgramCacheKey, uniforms: mat.uniforms };
  mat.uniforms = U; // (the engine's at-rest check sums a material's .uniforms: a knob moved is a new frame)
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSurWP;
      uniform sampler2D uSF; uniform vec4 uSRect; uniform float uSAll;
      uniform vec4 uW0, uW1, uW2; uniform vec3 uWCol;
      uniform vec4 uH0, uH1; uniform vec3 uHCol;
      uniform vec4 uS0; uniform vec2 uSun;
      uniform vec4 uN0; uniform vec3 uNCol;
      uniform vec4 uG0; uniform vec4 uT0, uT1;
      float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float sNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x), f.y); }
      vec4 sField(vec2 xz) { vec2 uv = (xz - uSRect.xy) * uSRect.zw;
        if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(9.0, 9.0, 9.0, 0.0);
        return texture2D(uSF, uv); }
      float sLine(float distPx, float wPx) { float h = max(wPx, 1.0) * 0.5; return min(wPx, 1.0) * (1.0 - smoothstep(h - 0.5, h + 0.5, distPx)); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (uSAll > 0.5) {
        vec2 xz = vSurWP.xz; vec4 F = sField(xz); float d = F.r; vec3 c = diffuseColor.rgb;
        // the table: darker away from the land, a hint of warmth, paper tooth (fades out where it would shimmer)
        if (uT0.x > 0.5) {
          c *= 1.0 - uT0.y * smoothstep(uT0.z, uT0.w, max(d, 0.0));
          c *= mix(vec3(1.0), vec3(1.025, 1.0, 0.95), uT1.x);
          float gw = fwidth(xz.x) * 60.0, gn = sNoise(xz * 60.0) * 0.6 + sNoise(xz * 150.0) * 0.4;
          c *= 1.0 + uT1.y * 0.09 * (gn - 0.5) * (1.0 - smoothstep(0.4, 1.2, gw));
        }
        // diffusion: a soft shadow round the slab, longer on the side away from the sun
        if (uS0.x > 0.5) {
          float dS = sField(xz + uSun * uS0.w).r;
          float s = 0.6 * exp(-max(dS, 0.0) / max(uS0.z, 0.01)) + 0.4 * exp(-max(d, 0.0) / max(uS0.z * 0.45, 0.01));
          c *= 1.0 - uS0.y * s;
        }
        // the graticule
        if (uG0.x > 0.5) {
          float fw = max(fwidth(F.b), 1e-5), a = sLine(F.b / fw, uG0.z) * uG0.y;
          a *= smoothstep(0.03, 0.12, d) * (1.0 - smoothstep(uG0.w * 0.35, uG0.w, d));
          c = mix(c, uNCol, a);
        }
        // the neighbours' borders
        if (uN0.x > 0.5) {
          float fw = max(fwidth(F.g), 1e-5), a = sLine(F.g / fw, uN0.z) * uN0.y;
          if (uN0.w > 0.001) a *= step(fract(F.a / uN0.w), 0.62);
          a *= smoothstep(0.03, 0.1, d) * (1.0 - smoothstep(uT1.z * 0.3, uT1.z, d));
          c = mix(c, uNCol, a);
        }
        // coastal hatching: parallel strokes in a band, each ending at its own distance
        if (uH0.x > 0.5 && d > 0.0) {
          vec2 nrm = vec2(cos(uH0.w), sin(uH0.w)); float u = dot(xz, nrm) / uH0.z, id = floor(u), fu = max(fwidth(u), 1e-5);
          float reach = uH0.y * (1.0 - uH1.z * sHash(vec2(id, 3.7))) * (0.85 + 0.3 * sNoise(xz * 2.0));
          float k = clamp(d / max(reach, 1e-3), 0.0, 1.0);
          float a = sLine(abs(fract(u) - 0.5) / fu, uH1.x * (1.25 - 0.6 * k)) * uH1.y * (1.0 - smoothstep(0.75, 1.0, k)) * step(d, reach);
          c = mix(c, uHCol, a);
        }
        // water-lining: lines echoing the border outward, a little hand in them
        if (uW0.x > 0.5 && d > 0.0) {
          float dw = d + uW2.x * 0.07 * (sNoise(xz * 1.6) + 0.5 * sNoise(xz * 4.3 + 11.0) - 0.75);
          float fw = max(fwidth(dw), 1e-5), pos = uW0.z, gap = uW0.w, best = 0.0;
          for (int k = 0; k < 24; k++) {
            if (float(k) >= uW0.y) break;
            float fk = float(k), wpx = uW1.y * (0.7 + 0.6 * sNoise(xz * 2.6 + fk * 7.1));
            float a = sLine(abs(dw - pos) / fw, wpx) * uW1.z * mix(1.0, 1.0 - uW1.w, fk / max(1.0, uW0.y - 1.0));
            if (uW2.y > 0.001) a *= smoothstep(uW2.y - 0.06, uW2.y + 0.06, sNoise(xz * 1.9 + fk * 3.7));
            best = max(best, a); pos += gap; gap *= uW1.x;
          }
          c = mix(c, uWCol, best);
        }
        diffuseColor.rgb = c;
      }`);
  };
  mat.customProgramCacheKey = () => 'surround-1';
  mat.needsUpdate = true;

  function style() {
    const px = dpr(), a = (S.hAngle * Math.PI) / 180, az = (pm.P.az * Math.PI) / 180;
    U.uW0.value.set(S.water ? 1 : 0, S.wN, S.wFirst, S.wGap); U.uW1.value.set(S.wGrow, S.wW * px, S.wInk, S.wFade); U.uW2.value.set(S.wWobble, S.wLift, 0, 0); U.uWCol.value.copy(col(S.wCol));
    U.uH0.value.set(S.halo ? 1 : 0, S.hBand, S.hGap, a); U.uH1.value.set(S.hW * px, S.hInk, S.hRag, 0); U.uHCol.value.copy(col(S.hCol));
    U.uS0.value.set(S.shade ? 1 : 0, S.sK, S.sSpread, S.sOff); U.uSun.value.set(Math.sin(az), -Math.cos(az));
    U.uN0.value.set(S.nb ? 1 : 0, S.nbInk, S.nbW * px, S.nbDash); U.uNCol.value.copy(col(S.nbCol));
    U.uG0.value.set(S.grat ? 1 : 0, S.gInk, S.gW * px, S.gReach);
    U.uT0.value.set(S.tone ? 1 : 0, S.tVig, S.tR0, S.tR1); U.uT1.value.set(S.tWarm, S.tGrain, S.nbReach, 0);
    NAMES.visible = !!(S.nb && S.nbNames) && U.uSAll.value > 0.5;
    for (const m of NAMES.children) {
      m.material.opacity = S.nbNameInk; m.material.color.copy(col(S.nbCol));
      m.scale.setScalar(S.nbSize); m.position.y = floor.position.y + 0.003;
    }
  }
  let smoothT = 0;
  function set(patch = {}) {
    const old = { ...S }; Object.assign(S, patch);
    if (S.wSmooth !== old.wSmooth) { clearTimeout(smoothT); smoothT = setTimeout(() => writeR().then(() => { tex.needsUpdate = true; }), 60); }
    if (S.gStep !== gratStep) { gratStep = S.gStep; lineField(graticule(), 2).then(() => { tex.needsUpdate = true; }); }
    style();
  }
  style();
  return {
    S, set, field: { data, NX, NZ, X0, Z0, TX, nbLines: nbLines.length }, // (for testing)
    before(on) { U.uSAll.value = on ? 0 : 1; style(); }, // hold "before": the bare table
    dispose() { Object.assign(mat, { onBeforeCompile: was.onBeforeCompile, customProgramCacheKey: was.key, uniforms: was.uniforms }); mat.needsUpdate = true; pm.scene.remove(NAMES); tex.dispose(); },
  };
}
