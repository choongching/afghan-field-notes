// Part 1 of docs/3d-map-plan.md: the sketch map as a 3D object. Four objects (D1) — paper relief model, journal
// page, plaster relief, folded travel map — the whole sheet or only Afghanistan rising (D2), height/tilt (D3),
// light (D4) and how much of the drawn mountains stay (D5). Builds on spike/tilt-3d.js (drawing draped on the real
// terrain, pencil hatching from the light, live DOM labels, landmark pop-up cards).
//
// Height lives in the vertex shader (height texture + country mask + folds + gutter), so every knob is instant;
// the same formula runs in JS (zAt) for labels, cards and the cast shadows, which are worked out on the CPU and
// drawn as pencil hatching. Paper Terrain (MIT, alexanderchen/paper-terrain) suggested the paper-stack edge, the
// studio table and the tilt-shift pass.
import * as THREE from '../vendor/three-0.187.0/three.module.js';
import { createGeo, FRAME } from '../js/map/geo.js';
import { loadTerrain } from '../js/map/terrain.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const say = (t) => { $('status').textContent = t; };
if (q.has('bare')) document.documentElement.classList.add('bare');
const still = q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = FRAME.w, H = FRAME.h;

// ---------- settings ----------
const COMMON = {
  country: 1, feather: 28, outsideK: 0.3,                  // D2
  ve: 14, cap: 0, baseM: 0,                                // D3 height
  tilt: 50, persp: 1, peek: 20, dof: 0.5,                  // D3 camera
  az: 315, alt: 35, shadowK: 0.8, hatchK: 1, gapK: 1, edgesK: 0.8, // D4
  drawK: 1, reliefK: 0.35, cards: 1, labels: 1,            // D5
  riseSec: 3.2,
};
const PRESETS = {
  paper:   { name: 'Paper relief model', solid: 1, thick: 26, stripes: 18, sideCol: '#e6e0d6', paperCol: '#ebe7dd', drawK: 1, foldA: 0, foldN: 4, foldX: 0, creaseK: 0, gutX: 1000, gutD: 0, gutW: 150, coverM: 0, coverT: 0, coverCol: '#56594c', tableCol: '#b8b5af', vig: 0.35, tshadow: 0.45 },
  journal: { name: 'Journal page',       solid: 1, thick: 12, stripes: 30, sideCol: '#efe9dc', paperCol: '#ebe7dd', drawK: 1, foldA: 0, foldN: 4, foldX: 0, creaseK: 0, gutX: 1000, gutD: 9, gutW: 170, coverM: 22, coverT: 7, coverCol: '#56594c', tableCol: '#a99c87', vig: 0.4, tshadow: 0.5 },
  plaster: { name: 'Plaster relief',     solid: 1, thick: 60, stripes: 0, sideCol: '#e4e1da', paperCol: '#f2f0ea', drawK: 0.45, foldA: 0, foldN: 4, foldX: 0, creaseK: 0, gutX: 1000, gutD: 0, gutW: 150, coverM: 0, coverT: 0, coverCol: '#56594c', tableCol: '#8e8a83', vig: 0.45, tshadow: 0.55 },
  folded:  { name: 'Folded travel map',  solid: 0, thick: 1.5, stripes: 0, sideCol: '#e8e3d8', paperCol: '#ebe7dd', drawK: 1, foldA: 12, foldN: 4, foldX: 1, creaseK: 0.8, gutX: 1000, gutD: 0, gutW: 150, coverM: 0, coverT: 0, coverCol: '#56594c', tableCol: '#b8b5af', vig: 0.35, tshadow: 0.4 },
};
const KNOBS = [
  ['What rises (D2)', [['country', 'Only Afghanistan rises', 'check'], ['feather', 'Border ramp', 0, 120, 1, 'px'], ['outsideK', 'Hatch outside', 0, 1, 0.05]]],
  ['Height (D3)', [['ve', 'Exaggeration', 1, 30, 0.5, '×'], ['cap', 'Soft cap', 0, 200, 5, 'px'], ['baseM', 'Sea level at', 0, 1500, 25, 'm']]],
  ['Camera (D3)', [['tilt', 'Tilt', 0, 75, 1, '°'], ['persp', 'Perspective', 'check'], ['peek', 'Peek turn', 0, 90, 1, '°'], ['dof', 'Tilt-shift blur', 0, 1, 0.05]]],
  ['Light (D4)', [['az', 'Sun from', 0, 360, 5, '°'], ['alt', 'Sun height', 10, 80, 1, '°'], ['shadowK', 'Cast shadows', 0, 1, 0.05], ['hatchK', 'Slope hatching', 0, 1.5, 0.05], ['gapK', 'Hatch spacing', 0.5, 2.5, 0.05], ['edgesK', 'Ridge lines', 0, 1, 0.05]]],
  ['Drawing (D5)', [['drawK', 'Drawing', 0.1, 1, 0.05], ['reliefK', 'Drawn mountains', 0, 1, 0.05], ['cards', 'Landmarks stand up', 'check'], ['labels', 'Names', 'check']]],
  ['Object', [['thick', 'Thickness', 0, 90, 0.5, 'px'], ['stripes', 'Sheets in edge', 0, 50, 1], ['sideCol', 'Edge colour', 'color'], ['paperCol', 'Paper colour', 'color'],
    ['foldA', 'Fold height', 0, 40, 0.5, 'px'], ['foldN', 'Folds across', 2, 8, 1], ['foldX', 'Cross fold', 0, 1, 0.05], ['creaseK', 'Crease marks', 0, 1, 0.05],
    ['gutX', 'Gutter at', 0, 2000, 10, 'px'], ['gutD', 'Gutter dip', 0, 40, 0.5, 'px'], ['gutW', 'Gutter width', 20, 400, 5, 'px'],
    ['coverM', 'Cover margin', 0, 80, 1, 'px'], ['coverT', 'Cover board', 0, 24, 0.5, 'px'], ['coverCol', 'Cover colour', 'color']]],
  ['Table', [['tableCol', 'Table colour', 'color'], ['vig', 'Light falloff', 0, 1, 0.05], ['tshadow', 'Shadow', 0, 1, 0.05]]],
];
const KEY = 'fieldnotes-3d-sheet';
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let preset = q.get('preset') in PRESETS ? q.get('preset') : saved.preset in PRESETS ? saved.preset : 'paper';
const P = { ...COMMON, ...PRESETS[preset], ...(saved.P || {}), rise: still ? 1 : 0 };
if (q.get('preset') in PRESETS) Object.assign(P, PRESETS[preset]);
const save = () => { const { rise, name, ...rest } = P; localStorage.setItem(KEY, JSON.stringify({ preset, P: rest })); };

// ---------- renderer + data ----------
const canvas = $('gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { say('no WebGL here — the site would stay on the flat map'); throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const [terrain, map, country, LMraw, ...plates] = await Promise.all([
  loadTerrain('../data/afg-elevation.json'),
  fetch('../tiles/map.json').then((r) => r.json()),
  fetch('../data/afghanistan.json').then((r) => r.json()),
  fetch('../tiles/3d/landmarks.json').then((r) => r.json()).then((j) => Promise.all(j.landmarks.map(async (l) => ({ ...l,
    img: await loadImg(`../tiles/3d/${l.id}.png`), p1: await loadImg(`../tiles/3d/${l.id}-p1.png`) })))).catch(() => []),
  ...['outline', 'water', 'relief', 'marks'].map((p) => loadImg(`../tiles/intro/${p}.webp`)),
]);
const [plOutline, plWater, plRelief, plMarks] = plates;
const geo = createGeo({ frame: FRAME, seed: map.seed, flaws: true });
const height = terrain.smoothed(1);
const pxPerMetre = geo.k / 111320;
const BOX = (() => { const pts = country.afghanistan.flat().map((ll) => geo.toMap(ll)); return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]; })();

// elevation grid in map px (through the drawing's own warp), one texel per STEP px
const STEP = 4, nx = W / STEP + 1, ny = H / STEP + 1;
const E = new Float32Array(nx * ny);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) E[j * nx + i] = Math.max(0, height(...geo.fromMap([i * STEP, j * STEP])));
const hTex = new THREE.DataTexture(Uint16Array.from(E, (v) => THREE.DataUtils.toHalfFloat(v)), nx, ny, THREE.RedFormat, THREE.HalfFloatType);
Object.assign(hTex, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, unpackAlignment: 1, needsUpdate: true });

// country mask (1 inside Afghanistan), feathered: the ramp where the country rises out of flat paper
const MW = 1000, MH = 650, mc = document.createElement('canvas'); mc.width = MW; mc.height = MH;
const mx = mc.getContext('2d', { willReadFrequently: true });
let MASK = new Float32Array(MW * MH);
const mTex = new THREE.CanvasTexture(mc);
Object.assign(mTex, { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter });
function buildMask() {
  mx.filter = 'none'; mx.fillStyle = '#000'; mx.fillRect(0, 0, MW, MH);
  const shape = document.createElement('canvas'); shape.width = MW; shape.height = MH;
  const sx = shape.getContext('2d'); sx.fillStyle = '#fff'; sx.beginPath();
  for (const ring of country.afghanistan) ring.forEach((ll, i) => { const [x, y] = geo.toMap(ll); sx[i ? 'lineTo' : 'moveTo'](x * MW / W, y * MH / H); });
  sx.fill();
  mx.filter = `blur(${(P.feather * MW / W / 2).toFixed(2)}px)`; mx.drawImage(shape, 0, 0); mx.filter = 'none';
  const d = mx.getImageData(0, 0, MW, MH).data;
  for (let n = 0; n < MW * MH; n++) MASK[n] = d[n * 4] / 255;
  mTex.needsUpdate = true;
}
buildMask();

// ---------- the height formula, in JS (mirrors ZFN in GLSL) ----------
const bil = (arr, w, h, gx, gy) => {
  gx = Math.max(0, Math.min(w - 1.001, gx)); gy = Math.max(0, Math.min(h - 1.001, gy));
  const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, a = arr[j * w + i], b = arr[j * w + i + 1], c = arr[(j + 1) * w + i], d = arr[(j + 1) * w + i + 1];
  return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
};
const rawH = (x, y) => bil(E, nx, ny, x / STEP, y / STEP);
const maskAt = (x, y) => bil(MASK, MW, MH, (x / W) * MW - 0.5, (y / H) * MH - 0.5);
const tri = (t) => 1 - Math.abs((((t * 0.5) % 1) + 1) % 1 * 2 - 1);
function shapeZ(x, y) {
  let z = 0;
  if (P.foldA > 0) { z += P.foldA * tri(x / (W / P.foldN)); z += P.foldX * P.foldA * (1 - Math.abs((y / H) * 2 - 1)); }
  if (P.gutD > 0) { const g = 1 - smooth(0, P.gutW, Math.abs(x - P.gutX)); z -= P.gutD * g * g; }
  return z;
}
function smooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function terrZ(x, y, rise = P.rise) {
  let z = Math.max(0, rawH(x, y) - P.baseM) * pxPerMetre * P.ve;
  if (P.cap > 0) z = P.cap * Math.tanh(z / P.cap);
  return z * rise * (1 + (maskAt(x, y) - 1) * P.country);
}
const zAt = (x, y, rise) => terrZ(x, y, rise) + shapeZ(x, y);

// ---------- textures: the drawing ----------
const PS = plOutline.naturalWidth / W; // plate px per map px (1.5)
const maxAniso = renderer.capabilities.getMaxAnisotropy();
const baseC = document.createElement('canvas'); baseC.width = plOutline.naturalWidth; baseC.height = plOutline.naturalHeight;
const baseTex = new THREE.CanvasTexture(baseC);
Object.assign(baseTex, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: maxAniso });
function composeBase() {
  const g = baseC.getContext('2d');
  g.fillStyle = '#ebe7dd'; g.fillRect(0, 0, baseC.width, baseC.height);
  for (const p of [plWater, plOutline, plMarks]) g.drawImage(p, 0, 0);
  if (P.cards) for (const l of LMraw) g.drawImage(l.p1, l.patch[0] * PS, l.patch[1] * PS); // the flat vignettes go when the cards stand
  baseTex.needsUpdate = true;
}
composeBase();
const reliefTex = new THREE.Texture(plRelief);
Object.assign(reliefTex, { flipY: false, colorSpace: THREE.SRGBColorSpace, anisotropy: maxAniso, premultiplyAlpha: true, needsUpdate: true });

// cast shadows: march from every texel toward the sun over the full-height surface; soft at the penumbra
const SH = new Uint8Array(nx * ny);
const shTex = new THREE.DataTexture(SH, nx, ny, THREE.RedFormat, THREE.UnsignedByteType);
Object.assign(shTex, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, unpackAlignment: 1, needsUpdate: true });
function computeShadows() {
  const t0 = performance.now(), Z = new Float32Array(nx * ny);
  let zMax = -1e9;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const z = zAt(i * STEP, j * STEP, 1); Z[j * nx + i] = z; if (z > zMax) zMax = z; }
  const a = (P.az * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), tanAlt = Math.tan((P.alt * Math.PI) / 180), soft = 3 + 6 / tanAlt;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const z0 = Z[j * nx + i]; let occ = 0;
    for (let s = 1; ; s++) {
      const need = z0 + s * STEP * tanAlt; if (need > zMax) break;
      const ii = Math.round(i + dx * s), jj = Math.round(j + dy * s);
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) break;
      const over = Z[jj * nx + ii] - need; if (over > occ) occ = over;
    }
    SH[j * nx + i] = Math.round(255 * Math.min(1, occ / soft));
  }
  // a little blur so the shadow's hatching starts softly
  const T = Uint8Array.from(SH);
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const n = j * nx + i; SH[n] = (T[n] * 4 + T[n - 1] + T[n + 1] + T[n - nx] + T[n + nx]) / 8; }
  shTex.needsUpdate = true; dirty = true;
  return performance.now() - t0;
}

// ---------- shaders ----------
const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  // short hand strokes in rows: each row a little off, each stroke its own length, weight and taper, some lifted
  float strokes(vec2 p, float ang, float gap, float seed) {
    vec2 d = vec2(cos(ang), sin(ang)), n = vec2(-d.y, d.x);
    float t = dot(p, n) / gap, row = floor(t);
    float s = dot(p, d) / (gap * (3.0 + 2.5 * hash(vec2(row, seed)))) + hash(vec2(row, seed + 1.0)) * 9.0;
    float id = floor(s), u = fract(s);
    float lift = step(0.3, hash(vec2(row * 7.0 + id, seed + 2.0)));
    float taper = smoothstep(0.0, 0.2, u) * smoothstep(1.0, 0.65, u);
    float w = 0.16 * taper * (0.6 + 0.7 * hash(vec2(id, row + seed)));
    float dist = abs(fract(t) - 0.5 + (hash(vec2(id, row)) - 0.5) * 0.25);
    float aa = fwidth(t) * 0.8;
    return lift * (1.0 - smoothstep(w - aa, w + aa, dist)) * (0.55 + 0.45 * hash(vec2(id + 3.0, row)));
  }
  float toothAt(vec2 p) { return smoothstep(0.15, 0.85, noise(p * 0.9) * 0.6 + noise(p * 2.3) * 0.4); }`;
const ZFN = `
  uniform sampler2D hTex; uniform sampler2D mTex;
  uniform vec2 hSize; uniform vec2 WH; uniform float stepPx;
  uniform float kz, baseM, cap, rise, country;
  uniform float foldA, foldN, foldX, gutX, gutD, gutW;
  float rawH(vec2 m) { return texture2D(hTex, (m / stepPx + 0.5) / hSize).r; }
  float maskAt(vec2 m) { return texture2D(mTex, m / WH).r; }
  float shapeZ(vec2 m) {
    float z = 0.0;
    if (foldA > 0.0) {
      z += foldA * (1.0 - abs(fract(m.x / (WH.x / foldN) * 0.5) * 2.0 - 1.0));
      z += foldX * foldA * (1.0 - abs(m.y / WH.y * 2.0 - 1.0));
    }
    if (gutD > 0.0) { float g = 1.0 - smoothstep(0.0, gutW, abs(m.x - gutX)); z -= gutD * g * g; }
    return z;
  }
  float terrZ(vec2 m) {
    float z = max(0.0, rawH(m) - baseM) * kz;
    if (cap > 0.0) z = cap * tanh(z / cap);
    return z * rise * mix(1.0, maskAt(m), country);
  }
  float zAt(vec2 m) { return terrZ(m) + shapeZ(m); }`;
const U = { // shared uniforms (one object, so every material sees the same values)
  hTex: { value: hTex }, mTex: { value: mTex }, hSize: { value: new THREE.Vector2(nx, ny) }, WH: { value: new THREE.Vector2(W, H) }, stepPx: { value: STEP },
  kz: { value: 0 }, baseM: { value: 0 }, cap: { value: 0 }, rise: { value: 0 }, country: { value: 1 },
  foldA: { value: 0 }, foldN: { value: 4 }, foldX: { value: 0 }, gutX: { value: 1000 }, gutD: { value: 0 }, gutW: { value: 150 },
  light: { value: new THREE.Vector3() }, ink: { value: new THREE.Color('#37332e') }, gap: { value: 5 }, hatchK: { value: 1 },
};
const sheetMat = new THREE.ShaderMaterial({
  uniforms: { ...U, baseTex: { value: baseTex }, reliefTex: { value: reliefTex }, shTex: { value: shTex },
    reliefK: { value: 0.35 }, drawK: { value: 1 }, paperCol: { value: new THREE.Color() }, shadowK: { value: 0.8 }, edgesK: { value: 1 }, outsideK: { value: 0.3 }, creaseK: { value: 0 } },
  vertexShader: `${ZFN}
    varying vec2 vM; varying vec3 vN; varying vec3 vW;
    void main() {
      vec2 m = vec2(position.x, -position.y);
      float z = zAt(m), e = stepPx;
      float zx1 = zAt(m + vec2(e, 0.0)), zx0 = zAt(m - vec2(e, 0.0)), zy1 = zAt(m + vec2(0.0, e)), zy0 = zAt(m - vec2(0.0, e));
      vN = normalize(vec3(-(zx1 - zx0) / (2.0 * e), (zy1 - zy0) / (2.0 * e), 1.0));
      vM = m; vW = vec3(position.x, position.y, z);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vW, 1.0);
    }`,
  fragmentShader: `${ZFN}${NOISE}
    uniform sampler2D baseTex; uniform sampler2D reliefTex; uniform sampler2D shTex;
    uniform float reliefK, drawK, shadowK, edgesK, outsideK, creaseK, gap, hatchK;
    uniform vec3 paperCol, ink, light;
    varying vec2 vM; varying vec3 vN; varying vec3 vW;
    void main() {
      vec2 uv = vM / WH;
      vec3 c = texture2D(baseTex, uv).rgb;
      vec4 r = texture2D(reliefTex, uv); c = c * (1.0 - r.a * reliefK) + r.rgb * reliefK;  // premultiplied
      c = mix(paperCol, c, drawK);
      vec3 N = normalize(vN);
      float inside = mix(outsideK, 1.0, maskAt(vM));
      float tooth = toothAt(vW.xy);
      float slope = clamp((light.z - dot(N, light)) * 2.2, 0.0, 1.0);
      float castSh = texture2D(shTex, uv).r * shadowK * rise;
      float dark = max(slope, castSh * 0.85);
      vec2 p = vW.xy + (vec2(noise(vW.xy * 0.02), noise(vW.yx * 0.02 + 7.0)) - 0.5) * 6.0; // the hand isn't a ruler
      float h = strokes(p, -0.66, gap, 1.0) * smoothstep(0.12, 0.45, dark)
              + strokes(p, 0.42, gap * 1.15, 4.0) * smoothstep(0.6, 1.0, dark) * 0.8;
      float facing = dot(N, normalize(cameraPosition - vW));
      float edge = (1.0 - smoothstep(0.1, 0.32, facing)) * smoothstep(0.25, 0.6, noise(vW.xy * 0.12)) * edgesK;
      float a = clamp(h * 0.6 * hatchK * inside + edge * 0.7 * inside, 0.0, 0.8) * (0.45 + 0.55 * tooth);
      if (foldA > 0.0 && creaseK > 0.0) { // creases: a thin worn line, paper rubbed lighter beside it
        float P = WH.x / foldN, d = abs(fract(vM.x / P + 0.5) - 0.5) * P;
        if (foldX > 0.0) d = min(d, abs(vM.y - WH.y * 0.5));
        float line = 1.0 - smoothstep(0.0, 0.7 + fwidth(d), d);
        c = mix(c, vec3(1.0), (1.0 - smoothstep(0.0, 7.0, d)) * 0.14 * creaseK);
        a = max(a, line * 0.4 * creaseK * (0.5 + 0.5 * tooth));
      }
      if (gutD > 0.0) { float g = 1.0 - smoothstep(0.0, gutW * 0.7, abs(vM.x - gutX)); c *= 1.0 - 0.22 * g * g; }
      c *= 0.975 + 0.035 * tooth;
      gl_FragColor = vec4(mix(c, ink, a), 1.0);
      #include <colorspace_fragment>
    }`,
});

// the sheet: a grid in map px; z comes from the shader
const sheetGeo = (() => {
  const pos = new Float32Array(nx * ny * 3);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) pos.set([i * STEP, -j * STEP, 0], (j * nx + i) * 3);
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6); let k = 0;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.set([a, c, b, b, c, d], k); k += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(W / 2, -H / 2, 0), Math.hypot(W, H)); return g;
})();
const sheet = new THREE.Mesh(sheetGeo, sheetMat);
sheet.frustumCulled = false;

// the edge: vertical strips round the sheet, top following the sheet, bottom on the table (solid) or just under it (thin)
const skirtMat = new THREE.ShaderMaterial({
  uniforms: { ...U, sideCol: { value: new THREE.Color() }, stripes: { value: 18 }, thick: { value: 26 }, solid: { value: 1 } },
  vertexShader: `${ZFN}
    attribute float aTop; attribute vec2 aOut;
    uniform float thick, solid;
    varying float vZ; varying float vH; varying float vA; varying vec3 vN; varying vec3 vW;
    void main() {
      vec2 m = vec2(position.x, -position.y);
      float zt = zAt(m), zb = solid > 0.5 ? -thick : zt - thick;
      float z = mix(zb, zt, aTop);
      vZ = z - zb; vH = zt - zb; vA = dot(position.xy, vec2(-aOut.y, aOut.x));
      vN = vec3(aOut, 0.0); vW = vec3(position.xy, z);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vW, 1.0);
    }`,
  fragmentShader: `${NOISE}
    uniform vec3 sideCol, ink, light; uniform float stripes, thick, gap, hatchK;
    varying float vZ; varying float vH; varying float vA; varying vec3 vN; varying vec3 vW;
    void main() {
      vec3 c = sideCol;
      if (stripes > 0.0) { // the sheets of the stack: alternate a touch, a pencil-grey line between them
        float s = vZ / max(0.001, thick) * stripes;
        c *= mod(floor(s), 2.0) < 1.0 ? 1.0 : 0.965;
        c = mix(c, c * 0.8, smoothstep(0.36, 0.5, abs(fract(s) - 0.5)) * 0.55);
      }
      c *= 1.0 - 0.22 * (1.0 - smoothstep(0.0, 5.0, vH - vZ));   // the lip just under the top edge
      vec3 L = normalize(vec3(light.xy, 0.0001));
      float dark = clamp(0.55 - dot(normalize(vN), L) * 0.55, 0.0, 1.0);
      float tooth = toothAt(vec2(vA, vZ) * 1.3);
      c *= 0.86 + 0.14 * (1.0 - dark);
      float h = strokes(vec2(vA, vZ * 2.0), -0.66, gap * 0.8, 3.0) * smoothstep(0.45, 0.85, dark);
      c = mix(c, ink, clamp(h * 0.45 * hatchK, 0.0, 0.6) * (0.45 + 0.55 * tooth));
      c *= 0.975 + 0.035 * tooth;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});
const skirtGeo = (() => {
  const pts = []; // [x, y, outX, outY] along the border, clockwise from top-left (world y = -map y)
  for (let x = 0; x <= W; x += STEP) pts.push([x, 0, 0, 1]);
  for (let y = 0; y <= H; y += STEP) pts.push([W, y, 1, 0]);
  for (let x = W; x >= 0; x -= STEP) pts.push([x, H, 0, -1]);
  for (let y = H; y >= 0; y -= STEP) pts.push([0, y, -1, 0]);
  const pos = [], top = [], out = [], idx = [];
  pts.forEach(([x, y, ox, oy]) => { for (const t of [1, 0]) { pos.push(x, -y, 0); top.push(t); out.push(ox, oy); } });
  for (let n = 0; n < pts.length - 1; n++) { if (pts[n][2] !== pts[n + 1][2] || pts[n][3] !== pts[n + 1][3]) continue; const a = n * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(out, 2));
  g.setIndex(idx); return g;
})();
const skirt = new THREE.Mesh(skirtGeo, skirtMat);
skirt.frustumCulled = false;
skirtMat.side = THREE.DoubleSide;

// the journal's cover board (a flat box under the page block) and the table
const coverMat = new THREE.ShaderMaterial({
  uniforms: { ...U, col: { value: new THREE.Color() } },
  vertexShader: `varying vec3 vN; varying vec3 vW; void main() { vN = normal; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
  fragmentShader: `${NOISE}
    uniform vec3 col, ink, light; uniform float gap, hatchK; varying vec3 vN; varying vec3 vW;
    void main() {
      float lit = dot(normalize(vN), normalize(light)), dark = clamp(0.6 - lit * 0.6, 0.0, 1.0);
      float tooth = toothAt(vW.xy * 1.7 + vW.z);
      vec3 c = col * (0.8 + 0.2 * (1.0 - dark)) * (0.95 + 0.07 * tooth);
      float h = strokes(vW.xy + vW.zz, -0.66, gap * 0.8, 5.0) * smoothstep(0.45, 0.85, dark);
      gl_FragColor = vec4(mix(c, ink, clamp(h * 0.35 * hatchK, 0.0, 0.5)), 1.0);
      #include <colorspace_fragment>
    }`,
});
const cover = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), coverMat);
const tableMat = new THREE.ShaderMaterial({
  uniforms: { col: { value: new THREE.Color() }, vig: { value: 0.35 }, ctr: { value: new THREE.Vector2(W / 2, -H / 2) },
    shC: { value: new THREE.Vector2() }, shHalf: { value: new THREE.Vector2() }, shBlur: { value: 10 }, shK: { value: 0.45 } },
  vertexShader: `varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
  fragmentShader: `${NOISE}
    uniform vec3 col; uniform float vig, shBlur, shK; uniform vec2 ctr, shC, shHalf; varying vec3 vW;
    void main() {
      vec2 p = vW.xy;
      vec3 c = col * (0.97 + 0.04 * toothAt(p * 0.6));
      c *= 1.0 - vig * smoothstep(0.35, 1.6, length((p - ctr) / vec2(1400.0, 1000.0)));
      vec2 d = abs(p - shC) - shHalf; float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      c *= 1.0 - shK * (1.0 - smoothstep(-shBlur, shBlur * 1.6, sd));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});
const table = new THREE.Mesh(new THREE.PlaneGeometry(14000, 10000), tableMat);
table.position.set(W / 2, -H / 2, 0);

// ---------- landmark cards (from spike/tilt-3d.js): the vignette stands on its foot line like a pop-up ----------
const CX = 24, CY = 10;
const cardMat = (img, w, h) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { size: { value: new THREE.Vector2(w, h) }, map: { value: Object.assign(new THREE.Texture(img), { colorSpace: THREE.SRGBColorSpace, anisotropy: maxAniso, needsUpdate: true }) } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `${NOISE} uniform sampler2D map; uniform vec2 size; varying vec2 vUv;
    void main() { vec4 t = texture2D(map, vUv); if (t.a < 0.02) discard;
      gl_FragColor = vec4(t.rgb * (0.975 + 0.035 * toothAt(vUv * size)), t.a);
      #include <colorspace_fragment>
    }`,
});
const CARDS = LMraw.map((l) => {
  const g = new THREE.PlaneGeometry(1, 1, CX, CY), m = new THREE.Mesh(g, cardMat(l.img, l.box[2], l.box[3]));
  m.frustumCulled = false; return { l, m, pos: g.attributes.position };
});
function poseCards(stand, yawDeg) {
  const yw = (yawDeg * Math.PI) / 180, f = [Math.sin(yw), Math.cos(yw)], right = [f[1], -f[0]];
  const th = (stand * Math.PI) / 2, up = Math.sin(th), along = Math.cos(th);
  for (const { l, m, pos } of CARDS) {
    m.visible = !!P.cards;
    const [bx, by, bw, bh] = l.box, foot = by + bh, base = zAt(l.x, foot);
    for (let j = 0; j <= CY; j++) for (let i = 0; i <= CX; i++) {
      const n = j * (CX + 1) + i, u = i / CX, v = 1 - j / CY;
      const du = bx + u * bw - l.x, hv = v * bh;
      const wx = l.x + du * right[0] + hv * along * f[0], wy = -foot + du * right[1] + hv * along * f[1];
      const footX = l.x + du * right[0], footY = foot - du * right[1];
      const zUp = base + hv * up + (zAt(footX, footY) - base) * Math.max(0, 1 - hv / 10) - 0.8;
      const zFlat = zAt(wx, -wy) + 0.6;
      pos.setXYZ(n, wx, wy, zFlat + (zUp - zFlat) * up);
    }
    pos.needsUpdate = true;
  }
}

const scene = new THREE.Scene();
scene.add(table, cover, skirt, sheet, ...CARDS.map((c) => c.m));

// ---------- tilt-shift (Paper Terrain's depth-of-field pass) ----------
const post = new THREE.ShaderMaterial({
  uniforms: { tColor: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 5 }, uFar: { value: 30000 }, uFocus: { value: 3000 }, uBlur: { value: 0.5 }, uMaxPx: { value: 7 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear, uFar, uFocus, uBlur, uMaxPx; varying vec2 vUv;
    float lin(vec2 uv) { float z = texture2D(tDepth, uv).r * 2.0 - 1.0; return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear)); }
    float cocAt(float d) { return smoothstep(0.06, 0.4, abs(d - uFocus) / max(1.0, uFocus)) * uBlur; }
    void main() {
      float d = lin(vUv), coc = cocAt(d); vec3 col = texture2D(tColor, vUv).rgb;
      if (coc > 0.015) {
        vec2 texel = 1.0 / uRes; vec3 acc = col; float wSum = 1.0;
        for (int i = 1; i <= 12; i++) {
          float fi = float(i); vec2 off = vec2(cos(fi * 2.39996323), sin(fi * 2.39996323)) * sqrt(fi / 12.0) * coc * uMaxPx * texel;
          vec2 suv = clamp(vUv + off, vec2(0.001), vec2(0.999)); float sd = lin(suv);
          float w = sd < d ? 1.0 : smoothstep(0.0, 0.12, cocAt(sd) + 0.04);
          acc += texture2D(tColor, suv).rgb * w; wSum += w;
        }
        col = acc / wSum;
      }
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
});
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
let rt = null;
function sizeRT() {
  const dpr = Math.min(1.5, renderer.getPixelRatio()), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (rt && rt.width === w && rt.height === h) return;
  rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
  post.uniforms.tColor.value = rt.texture; post.uniforms.tDepth.value = rt.depthTexture; post.uniforms.uRes.value.set(w, h);
  post.uniforms.uMaxPx.value = 7 * (Math.min(w, h) / 1080);
}

// ---------- apply settings to the scene ----------
let dirty = true, shadowT = 0, shadowMs = 0;
function apply(changed = null) {
  U.kz.value = pxPerMetre * P.ve; U.baseM.value = P.baseM; U.cap.value = P.cap; U.rise.value = P.rise; U.country.value = P.country ? 1 : 0;
  U.foldA.value = P.foldA; U.foldN.value = P.foldN; U.foldX.value = P.foldX; U.gutX.value = P.gutX; U.gutD.value = Math.min(P.gutD, P.solid ? P.thick * 0.8 : P.gutD); // never dips through the page block U.gutW.value = P.gutW;
  const a = (P.az * Math.PI) / 180, al = (P.alt * Math.PI) / 180;
  U.light.value.set(Math.sin(a) * Math.cos(al), Math.cos(a) * Math.cos(al), Math.sin(al)); // world y = −map y, so north = +y
  U.hatchK.value = P.hatchK;
  const S = sheetMat.uniforms;
  S.reliefK.value = P.reliefK; S.drawK.value = P.drawK; S.paperCol.value.set(P.paperCol); S.shadowK.value = P.shadowK; S.edgesK.value = P.edgesK; S.outsideK.value = P.outsideK; S.creaseK.value = P.creaseK;
  const K = skirtMat.uniforms; K.sideCol.value.set(P.sideCol); K.stripes.value = P.stripes; K.thick.value = P.thick; K.solid.value = P.solid;
  skirt.visible = P.thick > 0.2;
  // cover board under the page block
  const M = P.coverM, CT = P.coverT;
  cover.visible = CT > 0.2;
  cover.scale.set(W + 2 * M, H + 2 * M, Math.max(0.1, CT)); cover.position.set(W / 2, -H / 2, -P.thick - CT / 2);
  coverMat.uniforms.col.value.set(P.coverCol);
  const tz = -P.thick - CT - 0.2; table.position.z = tz;
  const T = tableMat.uniforms;
  T.col.value.set(P.tableCol); T.vig.value = P.vig; T.shK.value = P.tshadow;
  const lift = P.thick + CT + (P.solid ? 0 : P.foldA * 0.6), tanAlt = Math.tan(al), hx = Math.sin(a), hy = Math.cos(a);
  T.shC.value.set(W / 2 - (hx * lift) / tanAlt, -H / 2 - (hy * lift) / tanAlt); T.shHalf.value.set(W / 2 + M, H / 2 + M); T.shBlur.value = 6 + lift * 0.5;
  document.documentElement.classList.toggle('nolabels', !P.labels);
  if (changed === 'cards') composeBase();
  if (changed === 'feather') buildMask();
  if (!changed || ['ve', 'cap', 'baseM', 'country', 'feather', 'az', 'alt', 'foldA', 'foldN', 'foldX', 'gutX', 'gutD', 'gutW'].includes(changed)) {
    clearTimeout(shadowT); shadowT = setTimeout(() => { shadowMs = computeShadows(); }, changed ? 140 : 0);
  }
  cam = P.persp ? persp : ortho;
  dirty = true;
}

// ---------- camera (as spike/tilt-3d.js: target, scale, pitch, yaw; perspective or parallel) ----------
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -20000, 20000), persp = new THREE.PerspectiveCamera(28, 1, 5, 30000);
let cam = persp;
const view = { cx: W / 2, cy: H / 2, scale: 0.5, pitch: 0, yaw: 0 }, goal = { ...view };
const panelW = () => (document.documentElement.classList.contains('bare') ? 0 : 300);
const fitSheet = () => Math.min(innerWidth / W, innerHeight / H);
const FRAMES = {
  object: () => { const s = Math.min((innerWidth - panelW()) / (W * 1.18), innerHeight / (H * 1.42)); return { cx: W / 2 + panelW() / 2 / s, cy: H / 2 + 40, scale: s }; },
  home: () => ({ cx: 1066, cy: 461, scale: 1.86 * fitSheet() }),       // the site's home view (VIEW_DEFAULTS)
  close: () => ({ cx: 1066, cy: 461, scale: 2.55 * fitSheet() }),
};
let frameName = FRAMES[q.get('frame')] ? q.get('frame') : 'object';
let D = 3000;
function applyCamera() {
  const w = innerWidth, h = innerHeight, p = (view.pitch * Math.PI) / 180, y = (view.yaw * Math.PI) / 180;
  renderer.setSize(w, h, false);
  const f = [Math.sin(y), Math.cos(y)];
  if (cam === ortho) { Object.assign(ortho, { left: -w / 2 / view.scale, right: w / 2 / view.scale, top: h / 2 / view.scale, bottom: -h / 2 / view.scale }); D = 6000; }
  else { persp.aspect = w / h; D = (h / 2 / view.scale) / Math.tan((persp.fov * Math.PI) / 360); }
  cam.position.set(view.cx - f[0] * Math.sin(p) * D, -view.cy - f[1] * Math.sin(p) * D, Math.cos(p) * D);
  cam.up.set(f[0] * Math.cos(p), f[1] * Math.cos(p), Math.sin(p));
  cam.lookAt(view.cx, -view.cy, 0);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // hatching keeps ~8 px between strokes on screen; stepped so it doesn't swim
  U.gap.value = P.gapK * 2 ** (Math.round(Math.log2(8.5 / view.scale) * 2) / 2);
}

// ---------- live labels (spike/tilt-3d.js) ----------
const FONT = { 't-place': ['AD', 15, '.12em'], 't-place--big': ['AD', 19, '.12em'], 't-place--small': ['RB', 20, '0'], 't-region': ['AD', 17, '.45em'], 't-region--soft': ['RB', 22, '.08em'], 't-region--wakhan': ['AD', 14, '.28em'], 't-river': ['RB', 19, '0'], 't-note': ['RB', 21, '0'], 't-note--small': ['RB', 18, '0'], 't-landmark': ['RB', 17, '0'], 't-country': ['AD', 14, '.55em'], 't-compass': ['AD', 20, '0'], 't-scale': ['RB', 16, '0'], 't-town': ['AD', 11, '.06em'], 't-pass': ['RB', 15, '0'],
  'w-place': ['AD', 12, '.06em'], 'w-small': ['RB', 15, '0'], 'w-note': ['RB', 16, '0'], 'w-peak': ['AD', 12, '.08em'], 'w-region': ['AD', 11, '.5em'], 'w-country': ['AD', 12, '.6em'], 'w-river': ['RB', 15, '0'] };
const host = $('labels');
const LBL = map.labels.map((l) => {
  const cls = l.cls.split(/\s+/), key = [...cls].reverse().find((c) => FONT[c]) || 't-place', [fam, size, sp] = FONT[key];
  const el = document.createElement('div');
  el.className = `lbl hide ${fam}${cls.includes('t-place--big') ? ' heavy' : ''}`; // hidden until placed
  const faint = cls.includes('w-region') ? 'opacity:.55;' : cls.includes('w-country') ? 'opacity:.35;' : cls.includes('t-country') ? 'opacity:.45;' : '';
  el.style.cssText = `font-size:${size}px;letter-spacing:${sp};${faint}`;
  for (const ch of l.text) { const s = document.createElement(ch === ' ' ? 'i' : 'span'); if (ch !== ' ') s.textContent = ch; el.append(s); } // label text is data
  host.append(el);
  const ax = l.anchor === 'end' ? -100 : l.anchor === 'middle' ? -50 : 0;
  return { l, el, ax, size, pri: l.priority ?? 5 };
}).sort((a, b) => a.pri - b.pri);
await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]);
for (const L of LBL) { L.w = L.el.offsetWidth; L.h = L.el.offsetHeight; }
const v3 = new THREE.Vector3();
function placeLabels() {
  if (!P.labels) return;
  const w = innerWidth, h = innerHeight, kept = [], home = 1.86 * fitSheet();
  const f = Math.max(1, 1 + 2 * (view.scale / home - 1) / (2.55 / 1.86 - 1)); // home = 1, close-up = 3 (as the site's f())
  const mid = (r) => (r[0] + r[1]) / 2;
  for (const L of LBL) {
    const { l } = L;
    const on = f >= mid(l.reveal || [0, 0]) - 0.001 && !(l.hide && f >= mid(l.hide));
    if (!on) { L.el.classList.add('hide'); continue; }
    v3.set(l.x, -l.y, zAt(l.x, l.y)).project(cam);
    const sx = ((v3.x + 1) / 2) * w, sy = ((1 - v3.y) / 2) * h;
    if (sx < -200 || sx > w - panelW() + 50 || sy < 20 || sy > h + 50) { L.el.classList.add('hide'); continue; }
    L.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(${L.ax}%, -80%) rotate(${l.rot || 0}deg)`;
    const rad = Math.max(L.h, L.size) * 0.5, ang = ((l.rot || 0) * Math.PI) / 180, start = (L.ax / 100) * L.w, circles = [];
    for (let d = start + rad * 0.6; d <= start + L.w; d += rad) circles.push([sx + Math.cos(ang) * d + Math.sin(ang) * rad, sy + Math.sin(ang) * d - Math.cos(ang) * rad]);
    const hit = kept.some(([cx, cy, cr]) => circles.some(([qx, qy]) => (cx - qx) ** 2 + (cy - qy) ** 2 < (cr + rad) ** 2));
    L.el.classList.toggle('hide', hit);
    if (!hit) kept.push(...circles.map(([cx, cy]) => [cx, cy, rad]));
  }
}

// ---------- motion ----------
let tween = null, coast = null, riseAnim = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function go(to, ms = 1300) {
  coast = null;
  if (still) { Object.assign(goal, to); Object.assign(view, to); return; }
  const from = { ...goal }, t0 = performance.now();
  tween = (now) => { const t = Math.min(1, (now - t0) / ms), e = ease(t); for (const k in to) goal[k] = from[k] + (to[k] - from[k]) * e; if (t === 1) tween = null; };
}
function playRise() {
  if (still) { P.rise = 1; apply('rise'); return; }
  const t0 = performance.now(); P.rise = 0;
  riseAnim = (now) => { const t = Math.min(1, (now - t0) / (P.riseSec * 1000)); P.rise = 1 - (1 - t) ** 3; U.rise.value = P.rise; if (t === 1) riseAnim = null; };
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hitV = new THREE.Vector3();
function groundAt(ev) { // the paper plane is enough to aim a click
  ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, cam);
  return ray.ray.intersectPlane(plane, hitV) ? [hitV.x, -hitV.y] : null;
}
const rad = (d) => (d * Math.PI) / 180;
function panBy(dx, dy) {
  const y = rad(goal.yaw), s = goal.scale, dg = dy / s / Math.max(0.35, Math.cos(rad(goal.pitch)));
  goal.cx += -Math.cos(y) * (dx / s) + Math.sin(y) * dg;
  goal.cy += -Math.sin(y) * (dx / s) - Math.cos(y) * dg;
  goal.cx = Math.max(-200, Math.min(W + 200, goal.cx)); goal.cy = Math.max(-200, Math.min(H + 200, goal.cy));
}
let drag = null;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => { coast = null; tween = null; drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, turn: e.button === 2 || e.shiftKey, moved: false, hist: [] }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) { drag.moved = true; document.documentElement.classList.add('dragging'); }
  if (!drag.moved) return;
  const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY;
  if (drag.turn) { goal.yaw = Math.max(-P.peek, Math.min(P.peek, goal.yaw - dx * 0.25)); goal.pitch = Math.max(0, Math.min(75, goal.pitch - dy * 0.25)); }
  else panBy(dx, dy);
  drag.hist.push([performance.now(), { ...goal }]); if (drag.hist.length > 6) drag.hist.shift();
});
canvas.addEventListener('pointerup', (e) => {
  document.documentElement.classList.remove('dragging');
  const d = drag; drag = null;
  if (d?.moved) {
    const a = d.hist[0], b = d.hist.at(-1), dt = b && a && b[0] - a[0];
    if (!d.turn && dt > 0 && performance.now() - b[0] < 80) { const v = {}; for (const k of ['cx', 'cy']) v[k] = Math.max(-1.2, Math.min(1.2, ((b[1][k] - a[1][k]) / dt) * 0.6)); coast = v; }
    return;
  }
  if (e.button !== 0 || view.scale > 2.2 * fitSheet()) return;
  const p = groundAt(e); if (!p) return;
  go({ cx: p[0], cy: p[1], scale: 2.55 * fitSheet() });
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault(); coast = null; tween = null;
  const s0 = goal.scale, s1 = Math.max(0.2, Math.min(6 * fitSheet(), s0 * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
  const p = groundAt(e);
  if (p) { const t = 1 - s0 / s1; goal.cx += (p[0] - goal.cx) * t; goal.cy += (p[1] - goal.cy) * t; }
  goal.scale = s1;
}, { passive: false });
const back = () => go({ ...FRAMES[frameName](), yaw: 0, pitch: P.tilt });
canvas.addEventListener('dblclick', back);
addEventListener('keydown', (e) => { if (e.key === 'Escape') back(); });
addEventListener('resize', () => { dirty = true; });

// ---------- panel ----------
const presetsEl = $('presets'), framesEl = $('frames'), knobsEl = $('knobs');
for (const [k, pr] of Object.entries(PRESETS)) {
  const b = document.createElement('button'); b.textContent = pr.name; b.dataset.k = k;
  b.onclick = () => { preset = k; Object.assign(P, PRESETS[k]); syncPanel(); apply(); save(); };
  presetsEl.append(b);
}
for (const [k, label] of [['object', 'Whole object'], ['home', 'Site home'], ['close', 'Close-up']]) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.k = k;
  b.onclick = () => { frameName = k; syncPanel(); go({ ...FRAMES[k](), yaw: 0, pitch: P.tilt }); };
  framesEl.append(b);
}
const inputs = {};
for (const [title, list] of KNOBS) {
  const h2 = document.createElement('h2'); h2.textContent = title; knobsEl.append(h2);
  for (const [k, label, min, max, step, unit = ''] of list) {
    if (min === 'check') {
      const row = document.createElement('label'); row.className = 'check';
      const i = document.createElement('input'); i.type = 'checkbox'; row.append(i, label); knobsEl.append(row);
      i.onchange = () => { P[k] = i.checked ? 1 : 0; apply(k); save(); out(); };
      inputs[k] = { i, set: () => { i.checked = !!P[k]; } };
      continue;
    }
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label;
    const i = document.createElement('input'), o = document.createElement('output');
    if (min === 'color') { i.type = 'color'; } else Object.assign(i, { type: 'range', min, max, step });
    row.append(lb, i, o); knobsEl.append(row);
    const show = () => { o.textContent = min === 'color' ? '' : `${+(+P[k]).toFixed(2)}${unit}`; };
    i.oninput = () => { P[k] = min === 'color' ? i.value : +i.value; show(); if (k === 'tilt') goal.pitch = P.tilt; apply(k); save(); out(); };
    inputs[k] = { i, set: () => { i.value = P[k]; show(); } };
  }
}
function syncPanel() {
  for (const b of presetsEl.children) b.classList.toggle('on', b.dataset.k === preset);
  for (const b of framesEl.children) b.classList.toggle('on', b.dataset.k === frameName);
  for (const k in inputs) inputs[k].set();
  out();
}
function out() { const { rise, name, ...rest } = P; $('out').textContent = JSON.stringify({ object: preset, ...rest }); }
$('rise').onclick = playRise;
$('reset').onclick = () => { Object.assign(P, COMMON, PRESETS[preset], { rise: P.rise }); syncPanel(); apply(); save(); goal.pitch = P.tilt; };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('out').textContent); $('ok').textContent = 'copied'; } catch { $('ok').textContent = 'select it below'; } setTimeout(() => { $('ok').textContent = ''; }, 1500); };

// ---------- go ----------
syncPanel();
apply();
Object.assign(view, FRAMES[frameName](), { pitch: still ? P.tilt : 0, yaw: 0 }); Object.assign(goal, view);
if (!still) { setTimeout(() => go({ pitch: P.tilt }, 2200), 500); setTimeout(playRise, 900); }
let frames = 0, fpsT = performance.now(), last = performance.now(), fps = 0;
const prev = { ...view };
renderer.setAnimationLoop((now) => {
  const dt = Math.min(64, now - last); last = now;
  if (tween) tween(now);
  if (riseAnim) { riseAnim(now); dirty = true; }
  if (coast) {
    for (const k in coast) goal[k] += coast[k] * dt;
    const decay = Math.exp(-dt / 140); let speed = 0;
    for (const k in coast) { coast[k] *= decay; speed += Math.abs(coast[k]); }
    if (speed < 0.002) coast = null;
  }
  const k = 1 - Math.exp(-dt / 90);
  for (const key in goal) view[key] += (goal[key] - view[key]) * k;
  const moving = Object.keys(view).some((key) => Math.abs(view[key] - prev[key]) > 1e-4);
  if (!moving && !dirty) return; // render on demand
  Object.assign(prev, view); dirty = false;
  applyCamera();
  const stand = Math.min(1, Math.max(0, view.pitch / 35));
  poseCards(stand * stand * (3 - 2 * stand), view.yaw);
  if (P.dof > 0.01 && cam === persp) {
    sizeRT(); post.uniforms.uFocus.value = D; post.uniforms.uBlur.value = P.dof * Math.min(1, view.pitch / 30);
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  } else renderer.render(scene, cam);
  placeLabels();
  if (++frames >= 30) { fps = Math.round((frames * 1000) / (now - fpsT)); fpsT = now; frames = 0; }
  say(`${PRESETS[preset].name} · ${nx}×${ny} grid · shadows ${shadowMs.toFixed(0)} ms · ${fps} fps`);
});
document.documentElement.dataset.ready = '1';
window.__sheet = { P, view, goal, apply, FRAMES, playRise };
