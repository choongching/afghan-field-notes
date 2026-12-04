// Stage C spike (research/3d-map.md): today's baked whole-map drawing draped on the real terrain, seen through a
// parallel (orthographic) camera that tilts. Labels stay live DOM text, projected from 3D and decluttered.
import * as THREE from '../vendor/three-0.187.0/three.module.js';
import { createGeo, FRAME } from '../js/map/geo.js';
import { loadTerrain } from '../js/map/terrain.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id), status = $('status'), panel = $('panel');
const say = (t) => { status.textContent = t; };
if (q.has('bare')) document.documentElement.classList.add('bare');
for (const k of ['pitch', 've']) if (q.has(k)) panel[k].value = q.get(k);
if (q.has('ortho')) panel.persp.checked = false;
if (q.has('nohatch')) panel.hatch.checked = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('still');

const canvas = $('gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { say('no WebGL here — the site would stay on the flat map'); throw new Error('no webgl'); }
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setClearColor(0xd9d3c5);

// ---- data: terrain, labels, the four opening plates (stacked = the t0 drawing) ----
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const [terrain, map, LM, ...plates] = await Promise.all([
  loadTerrain('../data/afg-elevation.json'),
  fetch('../tiles/map.json').then((r) => r.json()),
  // landmarks that stand up as pop-up cards (tools/build-3d.mjs): card image + patches of the drawing without them
  fetch('../tiles/3d/landmarks.json').then((r) => r.json()).then((j) => Promise.all(j.landmarks.map(async (l) => ({ ...l,
    img: await loadImg(`../tiles/3d/${l.id}.png`), p1: await loadImg(`../tiles/3d/${l.id}-p1.png`), p4: await loadImg(`../tiles/3d/${l.id}-p4.png`) })))).catch(() => []),
  ...['outline', 'water', 'relief', 'marks'].map((p) => loadImg(`../tiles/intro/${p}.webp`)),
]);
const geo = createGeo({ frame: FRAME, seed: map.seed, flaws: true });
const height = terrain.smoothed(+(q.get('smooth') || 1));
const pxPerMetre = geo.k / 111320; // map px per metre of height, before exaggeration

// texture: paper + plates, as drawn
const tc = document.createElement('canvas');
tc.width = plates[0].naturalWidth; tc.height = plates[0].naturalHeight;
const cx2 = tc.getContext('2d');
cx2.fillStyle = '#ebe7dd'; cx2.fillRect(0, 0, tc.width, tc.height);
for (const p of plates) cx2.drawImage(p, 0, 0);
const PS = tc.width / FRAME.w; // plate px per map px (1.5)
for (const l of LM) cx2.drawImage(l.p1, l.patch[0] * PS, l.patch[1] * PS); // the flat vignettes go; their ground part stays
const tex = new THREE.CanvasTexture(tc);
tex.colorSpace = THREE.SRGBColorSpace;
tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

// mesh: a grid in map px; heights from the DEM through the drawing's own warp (fromMap), so drawing,
// mesh and labels share one space
const STEP = 6, W = FRAME.w, H = FRAME.h, nx = Math.ceil(W / STEP) + 1, ny = Math.ceil(H / STEP) + 1;
const elev = new Float32Array(nx * ny), pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2);
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const x = Math.min(W, i * STEP), y = Math.min(H, j * STEP), n = j * nx + i;
  elev[n] = Math.max(0, height(...geo.fromMap([x, y])));
  pos.set([x, -y, 0], n * 3); uv.set([x / W, 1 - y / H], n * 2);
}
const idx = [];
for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
const g = new THREE.BufferGeometry();
g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
g.setIndex(idx);
let BOX;
// country mask: hatch fully inside Afghanistan, lightly over the neighbours (soft edge)
const country = await fetch('../data/afghanistan.json').then((r) => r.json());
const mc = document.createElement('canvas'); mc.width = 1000; mc.height = 650;
const mx = mc.getContext('2d');
mx.filter = 'blur(5px)'; mx.fillStyle = '#fff'; mx.beginPath();
for (const ring of country.afghanistan) ring.forEach((ll, i) => { const [x, y] = geo.toMap(ll); mx[i ? 'lineTo' : 'moveTo'](x / 2, y / 2); });
mx.fill();
const maskTex = new THREE.CanvasTexture(mc);

// ---- landmark shadows: painted once into a mask the terrain shader reads, so they lie on the real slopes ----
// The light is the shader's (north-west, ~40° up): a card's silhouette falls away to the south-east, sheared by
// height. Each height band is blurred by its height — sharp at the foot, diffuse at the tip — plus a tight contact
// smudge along the foot, which is what grounds it.
const LIGHT = new THREE.Vector3(-0.55, 0.55, 0.65).normalize();
const SHADOW_LEN = +(q.get('shadow') || 0.75);
const sc = document.createElement('canvas'); sc.width = tc.width; sc.height = tc.height;
const sx2 = sc.getContext('2d');
const shA = (-LIGHT.x / LIGHT.z) * SHADOW_LEN, shB = (LIGHT.y / LIGHT.z) * SHADOW_LEN; // map px of shadow per map px of height (east, south)
for (const l of LM) {
  const k = l.img.naturalWidth / l.box[2], [bx, by, , bh] = l.box, foot = by + bh;
  const sil = document.createElement('canvas'); sil.width = l.img.naturalWidth; sil.height = l.img.naturalHeight;
  const g2 = sil.getContext('2d'); g2.drawImage(l.img, 0, 0); g2.globalCompositeOperation = 'source-in'; g2.fillStyle = '#000'; g2.fillRect(0, 0, sil.width, sil.height);
  const BANDS = 10;
  for (let i = 0; i < BANDS; i++) { // band i: heights [h0, h1] above the foot
    const h0 = (bh * i) / BANDS, h1 = (bh * (i + 1)) / BANDS, v0 = (bh - h1) * k, v1 = (bh - h0) * k, hm = (h0 + h1) / 2;
    sx2.save();
    sx2.setTransform(PS / k, 0, (-PS * shA) / k, (-PS * shB) / k, PS * (bx + shA * (foot - by)), PS * (foot + shB * (foot - by)));
    sx2.filter = `blur(${(PS * (0.5 + hm * 0.09)).toFixed(1)}px)`;
    sx2.globalAlpha = 0.62 * (1 - 0.45 * (hm / bh));
    sx2.drawImage(sil, 0, v0, sil.width, v1 - v0 + 1, 0, v0, sil.width, v1 - v0 + 1);
    sx2.restore();
  }
  // contact: the bottom few px of the silhouette, folded down onto the ground right at the foot, barely blurred
  const hc = Math.min(5, bh);
  sx2.save();
  sx2.setTransform(PS / k, 0, 0, (-PS * 0.5) / k, PS * (bx + 0.6), PS * (foot + 0.5 * (foot - by)));
  sx2.filter = `blur(${(PS * 1.1).toFixed(1)}px)`; sx2.globalAlpha = 0.75;
  sx2.drawImage(sil, 0, (bh - hc) * k, sil.width, hc * k, 0, (bh - hc) * k, sil.width, hc * k);
  sx2.restore();
}
const shadeTex = new THREE.CanvasTexture(sc);
{ const pts = country.afghanistan.flat().map((ll) => geo.toMap(ll)); BOX = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))]; }

// The drawing, unlit, plus what a sketcher adds to show relief: broken pencil hatching on slopes turned from a
// north-west light (the 2D map's -38° graphite slant; a cross-hatch only on the darkest), pencil outlines where a
// ridge turns away from the eye, and the paper's tooth breaking every mark. Lines, never grey tone.
const mat = new THREE.ShaderMaterial({
  uniforms: { map: { value: tex }, detail: { value: null }, dRect: { value: new THREE.Vector4(0, 0, 1, 1) }, dMix: { value: 0 }, mask: { value: maskTex }, shade: { value: shadeTex }, shadeAmt: { value: 0 }, ink: { value: new THREE.Color('#37332e') }, hatch: { value: 1 }, edges: { value: 1 }, gap: { value: 5.2 },
    light: { value: new THREE.Vector3(-0.55, 0.55, 0.65).normalize() } },
  vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() { vUv = uv; vN = normal; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D map; uniform sampler2D detail; uniform vec4 dRect; uniform float dMix; uniform sampler2D mask; uniform sampler2D shade; uniform float shadeAmt;
    #define SHADE_K ${(+(q.get('shadek') || 0.75)).toFixed(2)}
    uniform vec3 ink; uniform float hatch; uniform float edges; uniform vec3 light; uniform float gap;
    varying vec2 vUv; varying vec3 vN; varying vec3 vW;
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
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      // zoomed in: the site's own sharp zoom tiles (t0 + detail tier) inside a window, feathered at its edge
      vec2 du = (vec2(vW.x, -vW.y) - dRect.xy) / (dRect.zw - dRect.xy);
      float inR = smoothstep(0.0, 0.05, du.x) * smoothstep(1.0, 0.95, du.x) * smoothstep(0.0, 0.05, du.y) * smoothstep(1.0, 0.95, du.y);
      if (dMix > 0.0 && inR > 0.0) c = mix(c, texture2D(detail, vec2(du.x, 1.0 - du.y)).rgb, inR * dMix);
      vec3 N = normalize(vN);
      float inside = mix(0.3, 1.0, texture2D(mask, vUv).r);
      float tooth = smoothstep(0.15, 0.85, noise(vW.xy * 0.9) * 0.6 + noise(vW.xy * 2.3) * 0.4);
      float dark = clamp((light.z - dot(N, light)) * 2.2, 0.0, 1.0);
      vec2 p = vW.xy + (vec2(noise(vW.xy * 0.02), noise(vW.yx * 0.02 + 7.0)) - 0.5) * 6.0;  // the hand isn't a ruler
      float h = strokes(p, -0.66, gap, 1.0) * smoothstep(0.12, 0.45, dark)
              + strokes(p, 0.42, gap * 1.15, 4.0) * smoothstep(0.6, 1.0, dark) * 0.8;
      // ridge outlines: where the surface turns away from the eye, broken like a pencil line
      float facing = dot(N, normalize(cameraPosition - vW));
      float edge = (1.0 - smoothstep(0.1, 0.32, facing)) * smoothstep(0.25, 0.6, noise(vW.xy * 0.12)) * edges;
      float a = clamp(h * 0.6 * hatch * inside + edge * 0.7 * inside, 0.0, 0.8) * (0.45 + 0.55 * tooth);
      c *= 0.975 + 0.035 * tooth;                                                       // paper grain
      c = mix(c, ink, a);
      // landmark shadows, in pencil: a light rubbed tone carrying close hatching at the slopes' slant (denser and
      // darker toward the foot, thinning out at the soft edge), all broken by the paper's tooth
      float sh = texture2D(shade, vUv).a * shadeAmt;
      if (sh > 0.01) {
        float hs = strokes(p, -0.66, gap * 0.55, 7.0) + strokes(p, -0.5, gap * 0.7, 11.0) * smoothstep(0.35, 0.7, sh);
        float tone = sh * (0.28 + 0.72 * clamp(hs, 0.0, 1.0) * smoothstep(0.03, 0.3, sh));
        c = mix(c, ink, clamp(tone, 0.0, 1.0) * SHADE_K * (0.45 + 0.55 * tooth));
      }
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});
const mesh = new THREE.Mesh(g, mat);
const scene = new THREE.Scene();
scene.add(mesh);
const board = new THREE.Mesh(new THREE.BoxGeometry(W, H, 14), new THREE.MeshBasicMaterial({ color: 0xc9c1b0 }));
board.position.set(W / 2, -H / 2, -7.2); scene.add(board);
const elevAt = (x, y) => { // bilinear from the mesh grid
  const gx = Math.max(0, Math.min(nx - 1.001, x / STEP)), gy = Math.max(0, Math.min(ny - 1.001, y / STEP)), i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, e = (a, b) => elev[b * nx + a];
  return e(i, j) * (1 - fx) * (1 - fy) + e(i + 1, j) * fx * (1 - fy) + e(i, j + 1) * (1 - fx) * fy + e(i + 1, j + 1) * fx * fy;
};
let ve = 0;
function setVE(v) {
  ve = v;
  for (let n = 0; n < nx * ny; n++) pos[n * 3 + 2] = elev[n] * ve * pxPerMetre;
  g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
}

// ---- landmark cards: the vignette's upright part on a card that stands on its foot line, like a pop-up book.
// It turns on its upright axis to face the camera, lies flat when the map does (so the flat view is the 2D map)
// and rises as the sheet tilts. Near the foot the card follows the ground, so a wide one never floats over a dip.
const CX = 24, CY = 10; // grid of each card
const cardMat = (img, w, h) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { size: { value: new THREE.Vector2(w, h) }, map: { value: Object.assign(new THREE.Texture(img), { colorSpace: THREE.SRGBColorSpace, anisotropy: renderer.capabilities.getMaxAnisotropy(), needsUpdate: true }) } },
  vertexShader: `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D map; uniform vec2 size; varying vec2 vUv; varying vec3 vW;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec4 t = texture2D(map, vUv);
      if (t.a < 0.02) discard;
      vec2 p = vUv * size;   // map px across the card: the same paper tooth as the ground
      float tooth = smoothstep(0.15, 0.85, noise(p * 0.9) * 0.6 + noise(p * 2.3) * 0.4);
      gl_FragColor = vec4(t.rgb * (0.975 + 0.035 * tooth), t.a);
      #include <colorspace_fragment>
    }`,
});
const CARDS = LM.map((l) => {
  const geo2 = new THREE.PlaneGeometry(1, 1, CX, CY); // positions rewritten every frame; uv: v = 0 at the foot
  const m = new THREE.Mesh(geo2, cardMat(l.img, l.box[2], l.box[3]));
  m.frustumCulled = false;
  scene.add(m);
  return { l, m, pos: geo2.attributes.position };
});
const groundZ = (x, y) => elevAt(x, y) * ve * pxPerMetre;
let standNow = 0;
function poseCards(stand) {
  const yw = (view.yaw * Math.PI) / 180, f = [Math.sin(yw), Math.cos(yw)], right = [f[1], -f[0]];
  const th = stand * Math.PI / 2, up = Math.sin(th), along = Math.cos(th);
  for (const { l, m, pos } of CARDS) {
    const [bx, by, bw, bh] = l.box, foot = by + bh, base = groundZ(l.x, foot);
    for (let j = 0; j <= CY; j++) for (let i = 0; i <= CX; i++) {
      const n = j * (CX + 1) + i, u = i / CX, v = 1 - j / CY; // PlaneGeometry rows run top → bottom
      const du = bx + u * bw - l.x, hv = v * bh;
      const wx = l.x + du * right[0] + hv * along * f[0], wy = -foot + du * right[1] + hv * along * f[1];
      const footX = l.x + du * right[0], footY = foot - du * right[1];
      const zUp = base + hv * up + (groundZ(footX, footY) - base) * Math.max(0, 1 - hv / 10) - 0.8;
      const zFlat = groundZ(wx, -wy) + 0.6;
      pos.setXYZ(n, wx, wy, zFlat + (zUp - zFlat) * up);
    }
    pos.needsUpdate = true;
  }
  mat.uniforms.shadeAmt.value = up;
}

// ---- camera: parallel (stable labels) or perspective (depth), pitched and turned around the target ----
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -8000, 8000), persp = new THREE.PerspectiveCamera(28, 1, 5, 30000);
let cam = persp;
// `goal` is where the controls want the camera; `view` glides after it every frame (damping), so nothing stops dead
const view = { cx: W / 2, cy: H / 2, scale: 1, pitch: 0, yaw: 0 }, goal = { ...view };
const jump = (to) => { Object.assign(view, to); Object.assign(goal, to); };
// the whole-map view frames the country (plus a little paper), not the whole sheet
const fitScale = () => Math.min(innerWidth / ((BOX[2] - BOX[0]) * 1.12), innerHeight / ((BOX[3] - BOX[1]) * 1.2));
const home = () => ({ cx: (BOX[0] + BOX[2]) / 2, cy: (BOX[1] + BOX[3]) / 2 + 40 });
function applyCamera() {
  const w = innerWidth, h = innerHeight, p = (view.pitch * Math.PI) / 180, y = (view.yaw * Math.PI) / 180;
  renderer.setSize(w, h, false);
  const f = [Math.sin(y), Math.cos(y)]; // horizontal looking direction (yaw 0 = north)
  let D = 3000;
  if (cam === ortho) Object.assign(ortho, { left: -w / 2 / view.scale, right: w / 2 / view.scale, top: h / 2 / view.scale, bottom: -h / 2 / view.scale });
  else { persp.aspect = w / h; D = (h / 2 / view.scale) / Math.tan((persp.fov * Math.PI) / 360); }
  cam.position.set(view.cx - f[0] * Math.sin(p) * D, -view.cy - f[1] * Math.sin(p) * D, Math.cos(p) * D);
  cam.up.set(f[0] * Math.cos(p), f[1] * Math.cos(p), Math.sin(p));
  cam.lookAt(view.cx, -view.cy, 0);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

// ---- sharp when zoomed in: a detail window built from the site's z2 tiles (t0 drawing + t2 detail tier) ----
const DZ = 2, TS = 256, K = 2 ** DZ, DW = 960, DH = 900; // map px → 3840×3600 texture px (≤ 4096)
const dc = document.createElement('canvas'); dc.width = DW * K; dc.height = DH * K;
const dx2 = dc.getContext('2d');
const detailTex = new THREE.CanvasTexture(dc);
detailTex.colorSpace = THREE.SRGBColorSpace; detailTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
mat.uniforms.detail.value = detailTex;
let dRect = null, dToken = 0, dFade = null;
const tile = (t, x, y) => loadImg(`../tiles/${t}/${DZ}/${x}/${y}.webp`).catch(() => null); // empty tiles don't exist
async function loadDetail(cx, cy) {
  const x0 = Math.round(Math.max(0, Math.min(W - DW, cx - DW / 2))), y0 = Math.round(Math.max(0, Math.min(H - DH, cy - DH * 0.62))); // more room beyond (north)
  if (dRect && Math.abs(dRect[0] - x0) < DW * 0.2 && Math.abs(dRect[1] - y0) < DH * 0.2) return;
  const token = ++dToken;
  const tx0 = Math.floor((x0 * K) / TS), tx1 = Math.floor(((x0 + DW) * K) / TS), ty0 = Math.floor((y0 * K) / TS), ty1 = Math.floor(((y0 + DH) * K) / TS);
  const layers = [];
  for (const t of ['t0', 't2']) { const jobs = []; for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) jobs.push(tile(t, x, y).then((img) => [img, x, y])); layers.push(await Promise.all(jobs)); }
  if (token !== dToken) return;
  dx2.fillStyle = '#ebe7dd'; dx2.fillRect(0, 0, dc.width, dc.height);
  for (const ts of layers) for (const [img, x, y] of ts) if (img) dx2.drawImage(img, x * TS - x0 * K, y * TS - y0 * K);
  for (const l of LM) dx2.drawImage(l.p4, (l.patch[0] - x0) * K, (l.patch[1] - y0) * K); // t0 without the flat vignettes
  detailTex.needsUpdate = true;
  dRect = [x0, y0]; mat.uniforms.dRect.value.set(x0, y0, x0 + DW, y0 + DH);
  fadeDetail(1);
}
function fadeDetail(to) { const from = mat.uniforms.dMix.value, t0 = performance.now(); dFade = (now) => { const t = Math.min(1, (now - t0) / 450); mat.uniforms.dMix.value = from + (to - from) * t; if (t === 1) dFade = null; }; }

// ---- live labels, projected from their 3D anchor; zoomed in, the detail tiers' names join (as on the site) ----
const FONT = { 't-place': ['AD', 15, '.12em'], 't-place--big': ['AD', 19, '.12em'], 't-place--small': ['RB', 20, '0'], 't-region': ['AD', 17, '.45em'], 't-region--soft': ['RB', 22, '.08em'], 't-region--wakhan': ['AD', 14, '.28em'], 't-river': ['RB', 19, '0'], 't-note': ['RB', 21, '0'], 't-note--small': ['RB', 18, '0'], 't-landmark': ['RB', 17, '0'], 't-country': ['AD', 14, '.55em'], 't-compass': ['AD', 20, '0'], 't-scale': ['RB', 16, '0'], 't-town': ['AD', 11, '.06em'], 't-pass': ['RB', 15, '0'],
  'w-place': ['AD', 12, '.06em'], 'w-small': ['RB', 15, '0'], 'w-note': ['RB', 16, '0'], 'w-peak': ['AD', 12, '.08em'], 'w-region': ['AD', 11, '.5em'], 'w-country': ['AD', 12, '.6em'], 'w-river': ['RB', 15, '0'] };
const host = $('labels');
const LBL = map.labels.map((l) => {
  const cls = l.cls.split(/\s+/), key = [...cls].reverse().find((c) => FONT[c]) || 't-place', [fam, size, sp] = FONT[key];
  const el = document.createElement('div');
  el.className = `lbl ${fam}${cls.includes('t-place--big') ? ' heavy' : ''}`;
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
  const w = innerWidth, h = innerHeight, kept = [], f = view.scale / fitScale();
  for (const L of LBL) {
    const { l } = L;
    const mid = (r) => (r[0] + r[1]) / 2;
    const on = f >= mid(l.reveal || [0, 0]) - 0.001 && !(l.hide && f >= mid(l.hide));
    if (!on) { L.el.classList.add('hide'); continue; }
    v3.set(l.x, -l.y, elevAt(l.x, l.y) * ve * pxPerMetre).project(cam);
    const sx = ((v3.x + 1) / 2) * w, sy = ((1 - v3.y) / 2) * h;
    if (sx < -200 || sx > w + 200 || sy < 36 || sy > h + 50) { L.el.classList.add('hide'); continue; } // not squeezed against the far edge
    L.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(${L.ax}%, -80%) rotate(${l.rot || 0}deg)`;
    // declutter as on the site: circles of half the letter height along the baseline, priority order
    const rad = Math.max(L.h, L.size) * 0.5, ang = ((l.rot || 0) * Math.PI) / 180, start = (L.ax / 100) * L.w, circles = [];
    for (let d = start + rad * 0.6; d <= start + L.w; d += rad) circles.push([sx + Math.cos(ang) * d + Math.sin(ang) * rad, sy + Math.sin(ang) * d - Math.cos(ang) * rad]);
    const hit = kept.some(([cx, cy, cr]) => circles.some(([qx, qy]) => (cx - qx) ** 2 + (cy - qy) ** 2 < (cr + rad) ** 2));
    L.el.classList.toggle('hide', hit);
    if (!hit) kept.push(...circles.map(([cx, cy]) => [cx, cy, rad]));
  }
}

// ---- motion: eased jumps (click / Esc / space) move the goal; drags move it directly and coast on release ----
let tween = null, coast = null;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function go(to, ms = 1300) {
  coast = null;
  if (reduced) { jump(to); return; }
  const from = { ...goal }, t0 = performance.now();
  tween = (now) => { const t = Math.min(1, (now - t0) / ms), e = ease(t); for (const k in to) goal[k] = from[k] + (to[k] - from[k]) * e; if (t === 1) tween = null; };
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function groundAt(ev) {
  ndc.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, cam);
  const hit = ray.intersectObject(mesh)[0];
  return hit ? [hit.point.x, -hit.point.y] : null;
}
let zoomed = false, drag = null, lastClick = 0, detailWait = 0;
const setZoomed = (z) => { if (z !== zoomed) { zoomed = z; document.documentElement.classList.toggle('zoomed', z); } };
const rad = (d) => (d * Math.PI) / 180;
// move the ground under the pointer with it: screen px → map px, turned by the view's yaw, stretched by the tilt
function panBy(dx, dy) {
  const y = rad(goal.yaw), s = goal.scale, dg = dy / s / Math.max(0.35, Math.cos(rad(goal.pitch)));
  goal.cx += -Math.cos(y) * (dx / s) + Math.sin(y) * dg;
  goal.cy += -Math.sin(y) * (dx / s) - Math.cos(y) * dg;
  // keep the country in reach
  goal.cx = Math.max(BOX[0] - 150, Math.min(BOX[2] + 150, goal.cx)); goal.cy = Math.max(BOX[1] - 150, Math.min(BOX[3] + 150, goal.cy));
}
const turnBy = (dx, dy) => { goal.yaw -= dx * 0.25; goal.pitch = Math.max(0, Math.min(75, goal.pitch - dy * 0.25)); panel.pitch.value = Math.round(goal.pitch); panel.pitchO.value = `${panel.pitch.value}°`; };
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  coast = null; tween = null;
  drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, turn: e.button === 2 || e.shiftKey, moved: false, hist: [] };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) { drag.moved = true; document.documentElement.classList.add('dragging'); }
  if (!drag.moved) return;
  const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY;
  if (drag.turn) turnBy(dx, dy); else panBy(dx, dy);
  drag.hist.push([performance.now(), { ...goal }]); if (drag.hist.length > 6) drag.hist.shift();
});
canvas.addEventListener('pointerup', (e) => {
  document.documentElement.classList.remove('dragging');
  const d = drag; drag = null;
  if (d?.moved) {
    // carry on a little in the direction of the throw, slowing down
    const a = d.hist[0], b = d.hist.at(-1), dt = b && a && b[0] - a[0];
    if (!d.turn && dt > 0 && performance.now() - b[0] < 80) { const v = {}; for (const k of ['cx', 'cy']) v[k] = Math.max(-1.2, Math.min(1.2, ((b[1][k] - a[1][k]) / dt) * 0.6)); coast = v; } // a gentle glide when moving; turning stops where you leave it
    return;
  }
  if (zoomed || e.button !== 0) return;
  const p = groundAt(e); if (!p) return; // a click at the whole map leans in, as on the site
  lastClick = performance.now();
  go({ cx: p[0], cy: p[1], scale: fitScale() * 3 });
});
// wheel / trackpad: zoom toward the pointer, smoothly
canvas.addEventListener('wheel', (e) => {
  e.preventDefault(); coast = null; tween = null;
  const fit = fitScale(), s0 = goal.scale, s1 = Math.max(fit * 0.85, Math.min(fit * 6, s0 * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
  const p = groundAt(e);
  if (p) { const t = 1 - s0 / s1; goal.cx += (p[0] - goal.cx) * t; goal.cy += (p[1] - goal.cy) * t; }
  goal.scale = s1;
}, { passive: false });
const back = () => go({ ...home(), scale: fitScale(), yaw: 0 });
canvas.addEventListener('dblclick', (e) => { if (performance.now() - lastClick > 700 && zoomed) back(); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') back();
  if (e.key === ' ') { e.preventDefault(); go({ pitch: goal.pitch > 1 ? 0 : +panel.pitch.value }, 1000); }
});
panel.addEventListener('input', (e) => {
  panel.pitchO.value = `${panel.pitch.value}°`; panel.veO.value = `×${panel.ve.value}`;
  if (e.target.name === 'pitch') goal.pitch = +panel.pitch.value;
  if (e.target.name === 've') setVE(+panel.ve.value);
  if (e.target.name === 'persp') cam = panel.persp.checked ? persp : ortho;
  if (e.target.name === 'hatch') mat.uniforms.hatch.value = panel.hatch.checked ? 1 : 0;
  if (e.target.name === 'edges') mat.uniforms.edges.value = panel.edges.checked ? 1 : 0;
});
addEventListener('resize', () => { if (!zoomed) goal.scale = fitScale(); });

// ---- go: start flat (identical to the 2D map), then tilt the sheet in ----
panel.pitchO.value = `${panel.pitch.value}°`; panel.veO.value = `×${panel.ve.value}`;
setVE(+panel.ve.value);
cam = panel.persp.checked ? persp : ortho; mat.uniforms.hatch.value = panel.hatch.checked ? 1 : 0;
jump({ ...home(), scale: fitScale(), yaw: q.has('yaw') ? +q.get('yaw') : 0 });
say(`three r${THREE.REVISION} · ${nx}×${ny} grid · texture ${tc.width}×${tc.height}`);
let frames = 0, fpsT = performance.now(), last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(64, now - last); last = now;
  if (tween) tween(now);
  if (coast) { // the throw slows to a stop
    for (const k in coast) goal[k] += coast[k] * dt;
    goal.pitch = Math.max(0, Math.min(75, goal.pitch));
    const decay = Math.exp(-dt / 140); let speed = 0;
    for (const k in coast) { coast[k] *= decay; speed += Math.abs(coast[k]); }
    if (speed < 0.002) coast = null;
  }
  const k = 1 - Math.exp(-dt / 90); // the camera glides after the goal
  for (const key in goal) view[key] += (goal[key] - view[key]) * k;
  // zoomed in = past 1.4× the whole map; once the camera settles past 1.8×, sharp tiles load for where you are
  const f = view.scale / fitScale();
  setZoomed(f > 1.4);
  const settled = !drag && !coast && !tween && Math.abs(goal.cx - view.cx) + Math.abs(goal.cy - view.cy) < 1 && Math.abs(goal.scale / view.scale - 1) < 0.01;
  if (f > 1.8 && settled && now > detailWait) { detailWait = now + 300; loadDetail(view.cx, view.cy); }
  if (f < 1.6 && mat.uniforms.dMix.value > 0 && !dFade) fadeDetail(0);
  if (dFade) dFade(now);
  applyCamera();
  // the cards rise with the tilt: flat at 0°, upright by ~35°
  const st = panel.stand.checked ? Math.min(1, Math.max(0, view.pitch / 35)) : 0;
  standNow += (st - standNow) * k;
  poseCards(standNow * standNow * (3 - 2 * standNow));
  // pencil marks keep their size on screen (≈8 px apart), like the site's paper tooth; stepped so they don't swim
  mat.uniforms.gap.value = 2 ** (Math.round(Math.log2(8.5 / view.scale) * 2) / 2);
  renderer.render(scene, cam);
  placeLabels();
  if (++frames === 60) { status.dataset.fps = (60000 / (now - fpsT)).toFixed(0); fpsT = now; frames = 0; }
});
document.documentElement.dataset.ready = '1';
if (q.has('debug')) window.__spike = { view, goal };
if (q.has('at')) { const [x, y] = q.get('at').split(',').map(Number); jump({ cx: x, cy: y, scale: fitScale() * 3 }); }
setTimeout(() => go({ pitch: +panel.pitch.value }, 2200), reduced ? 0 : 700);
