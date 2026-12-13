// The 3D map engine (from spike/paper-afghanistan.html, where it is tuned). Paper Afghanistan — a fresh start, modelled on Paper Terrain by Alexander Chen (MIT licence,
// github.com/alexanderchen/paper-terrain): the slab, its 18-sheet paper edge, the studio floor and fog, the sun and
// fill lights, the orbit camera and its easing, the smoked-glass caption on a stem, the room dimming while a caption
// is open, and the tilt-shift pass follow that project's index.html, scaled from its 12.8-unit square tile to our
// 2000×1300 sheet. What sits on it is ours: the sketch drawing (tiles/intro plates), the elevation grid, the place
// names (tiles/map.json) and the photo stacks (data/photos.json), placed through js/map/geo.js.
import * as THREE from '../../vendor/three-0.187.0/three.module.js';
import { createGeo, FRAME } from '../map/geo.js';
import { loadTerrain } from '../map/terrain.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const clamp01 = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => { const u = clamp01(t); return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; };
const rad = (d) => (d * Math.PI) / 180;
const TOP = 7; // the layer of things drawn on top of the tilt-shift, at full resolution (onTop)
// The build shares the main thread with the story on top of it (the overture writes at 60 fps while the map is built
// behind it): every ~10 ms of work it lets a frame through. A message, not a timer: timers crawl in a background tab.
const yieldNow = (() => { const ch = new MessageChannel(), q = []; ch.port1.onmessage = () => q.shift()?.(); return () => new Promise((ok) => { q.push(ok); ch.port2.postMessage(0); }); })();
let sliceAt = 0;
const slice = async () => { if (performance.now() - sliceAt < 10) return; await yieldNow(); sliceAt = performance.now(); };
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- sizes (Paper Terrain's numbers × S) ----------
const W = FRAME.w, H = FRAME.h;
const BG = 0xb8b5af;
const SW = 16, S = SW / 12.8;                // slab width in world units; Paper Terrain's tile is 12.8

// ---------- settings ----------
// the names come in tiers, from the high-level ones to the small ones; each tier shows over a band of zoom:
// zoom 1 = the whole view, ~2.5 = the opening's close view of the north-east, 3.4 = right down at a pile
export const NAME_TIERS = [['capital', 'Capital'], ['city', 'Cities'], ['province', 'Provinces'], ['region', 'Regions, ranges'], ['river', 'Rivers'], ['town', 'Towns'], ['village', 'Villages, small'], ['pass', 'Passes, peaks'], ['landmark', 'Landmarks']];
export const ZA = 0.6, ZN = 3.4; // "from the start" … "never hides"
export const NAME_PRESETS = { // [on, appears at zoom, gone by zoom] per tier
  mine:      ['Your pick', { capital: [1, ZA, ZN], city: [1, ZA, ZN], province: [1, ZA, 1.5], region: [0, 0.95, 3.15], river: [0, 1.4, ZN], town: [1, ZA, ZN], village: [0, 2.3, ZN], pass: [1, ZA, ZA], landmark: [1, 2.4, ZN] }], // 2026-12-11, second paste
  calm:      ['Fewer as you zoom in', { capital: [1, ZA, ZN], city: [1, ZA, ZN], province: [1, ZA, 1.5], region: [1, ZA, 2.1], river: [1, ZA, 2.1], town: [1, ZA, 1.9], village: [1, ZA, 1.6], pass: [1, ZA, 1.6], landmark: [0, ZA, ZN] }],
  reveal:    ['More as you zoom in', { capital: [1, ZA, ZN], city: [1, ZA, ZN], province: [1, ZA, 1.5], region: [1, ZA, 2.2], river: [1, 1.4, ZN], town: [1, 1.7, ZN], village: [1, 2.3, ZN], pass: [1, 2.1, ZN], landmark: [1, 2.4, ZN] }],
  high:      ['High level only', { capital: [1, ZA, ZN], city: [1, ZA, ZN], province: [0, ZA, ZN], region: [1, ZA, ZN], river: [0, ZA, ZN], town: [0, ZA, ZN], village: [0, ZA, ZN], pass: [0, ZA, ZN], landmark: [0, ZA, ZN] }],
  provinces: ['Provinces', { capital: [1, ZA, ZN], city: [1, 1.8, ZN], province: [1, ZA, ZN], region: [0, ZA, ZN], river: [0, ZA, ZN], town: [0, ZA, ZN], village: [0, ZA, ZN], pass: [0, ZA, ZN], landmark: [0, ZA, ZN] }],
  all:       ['Everything', Object.fromEntries(NAME_TIERS.map(([k]) => [k, [1, ZA, ZN]]))],
};
export const presetVals = (p) => Object.fromEntries(Object.entries(NAME_PRESETS[p][1]).flatMap(([t, [on, a, b]]) => [[`nOn_${t}`, on], [`nFrom_${t}`, a], [`nTo_${t}`, b]]));
export const DEFAULTS = { // the user's pick, 2026-12-11, fourth round: + the names (their own detail bands, title case, grow in), contours fade in, taller stems
  // (third round, 2026-12-10: echo-line border in sepia, gilded edge, cut smoothed once)
  // (earlier picks: the Survey 1886 sheet, then the plain sketch; Paper Terrain's own: ve 5, capK .135, edge .26·S, alt 28, sunK 2.2, dof on)
  surface: 'sketch', reliefK: 1.5, names: 0,
  ve: 9, capK: 0.075, country: 1, falloff: 130, edge: 0.03,
  sketchMarks: 0,
  piece: 'sheet', layers: 0, lift: 0, edgeStyle: 'gilt', edgeLight: 0.3,
  az: 284, alt: 61, sunK: 4, exposure: 1.16,
  dblZoom: 0.6, // a double click on the land: the camera glides there and comes this much closer (× distance, down to zoomNear)
  zoomNear: 4.3, zoomFar: 9.8, // how close / how far the wheel and pinch may take the camera (camera distance; the whole sheet ≈ 24.4). The user's pick, 2026-12-11: never farther out than home (9.8), and no closer than 4.3
  dof: 1, dofNear: 0.085, dofFar: 0.48, dofBlur: 7.5, stacks: 1, stackSize: 0.45, // dofNear/Far: the sharp zone and the blur ramp, as a share of the focus distance
  ci: 350, contourK: 0, surveyNames: 0,
  labelMode: 'floating', labelScale: 1.45, stemH: 0.23,
  pencil: '', rThick: -0.85, rPress: 0.65, rGrain: 0.1, rGrainSize: 0.4, rSoft: 0, rWobble: 0, rSlope: 0, rLight: 0.26, rMinE: 0, rSheen: 1, rDent: 1.5,
  border: 'echo', bCol: 'sepia', bW: 1.9, bInk: 0.24, bGap: 1.3, bN: 4, bBand: 2.5, bBevel: 0.8, cutSmooth: 1,
  oContour: 'fade', oCam: 'dolly', oDolly: 5.2, oDollyLead: 1.2,
  oEnd: { lx: 2.2, lz: -1.6, dist: 9.8, elev: 32, azim: -6 }, // the dolly's end: the north-east, Mazar … Kabul … the Wakhan
   oSpeed: 1, oOverlap: 0.25, oRise: 2.8, oWater: 1, oPencil: 1.4, oNames: 1.8,
  engrave: 1, eOpacity: 1, eInt: 25, eIdx: 1, eWidth: 0.4, eSmooth: 13, eInk: 0.23, eGroove: 0, eTint: 0.63, eLo: 1150, eHi: 4100,
  // names: which ones, at which zoom (the tiers above), and how they look and appear
  nPreset: 'mine', ...presetVals('mine'),
  nFont: 'fell', nInk: 'ink', nCase: 'title', nAppear: 'grow', nDur: 0.55,
  nHier: 1.1, nTrack: 1, nOpac: 1, nHalo: 1.22, nPad: 0, nMax: 32, nDot: 0, provLines: 0.35, nBehind: 0, nBehindLift: 0.12, nNudge: 1,
};

// createPaperMap({ canvas, names, base, settings, still, onChange, takeOver }) → the map's API (see the end).
// canvas = the WebGL canvas; names = the element the floating names go in; base = the site root as seen from the page
// ('./' for the site, '../' for a spike); settings = overrides on DEFAULTS; still = no motion (reduced motion, ?still);
  // takeOver = a drag/scroll takes the camera from the opening; escOk() = may Esc step back now; avoid() = screen rects;
  // dblOk(e) = may a double click zoom in on the land there (the page's own things, e.g. an open stack, take it first)
  // [x0, y0, x1, y1] the names keep off (the site's title block, hint, frame).
// Nothing renders until start() (or pose(), one frame): the site keeps the GPU free while the overture writes.
// lazy (default on): a frame that would look exactly like the last one drawn is not drawn (see "at rest" below).
export async function createPaperMap({ canvas, names: namesEl, base = './', settings = {}, still = false, onChange = null, takeOver = true, escOk = () => true, avoid = null, dblOk = () => true, lazy = true }) {
  const P = { ...DEFAULTS, ...settings };
  const listeners = {};
  const emit = (type, e = {}) => { for (const fn of listeners[type] || []) fn({ type, ...e }); };
  // ---------- renderer (as Paper Terrain) ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; // r187: PCF is the soft one now
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = P.exposure;

  // ---------- our data ----------
  // the lettering's fonts are asked for now, alongside the data (they were only found once it was all in: ~0.7 s on slow 4G)
  const fontsIn = Promise.all(['20px "Architects Daughter"', '20px "Reenie Beanie"', '20px "IM Fell English"', 'italic 20px "IM Fell English"'].map((f) => document.fonts.load(f))).catch(() => []);
  const [terrain, map, country, photos, provinces, ...plates] = await Promise.all([
    loadTerrain(`${base}data/afg-elevation.json`),
    fetch(`${base}tiles/map.json`).then((r) => r.json()),
    fetch(`${base}data/afghanistan.json`).then((r) => r.json()),
    fetch(`${base}data/photos.json`).then((r) => r.json()).catch(() => ({ stacks: [] })),
    fetch(`${base}data/afg-provinces.json`).then((r) => r.json()).then((d) => d.provinces).catch(() => []),
    ...['outline', 'water', 'relief', 'marks'].map((p) => loadImg(`${base}tiles/intro/${p}.webp`)),
  ]);
  const [plOutline, plWater, plRelief, plMarks] = plates;
  const geo = createGeo({ frame: FRAME, seed: map.seed, flaws: true });
  // the slab is Afghanistan itself: its outline is the whole piece — no rectangle, no neighbours
  const RING = country.afghanistan[0].map((ll) => geo.toMap(ll));
  const [X0, Y0, X1, Y1] = (() => {
    const m = 10, xs = RING.map((p) => p[0]), ys = RING.map((p) => p[1]);
    return [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m];
  })();
  const BW = X1 - X0, BH = Y1 - Y0;
  const SH = (SW * BH) / BW;
  const GX = 400, GZ = Math.round((GX * BH) / BW);
  const toWorld = (mx, my) => [((mx - X0) / BW - 0.5) * SW, ((my - Y0) / BH - 0.5) * SH];
  const LAND_BOX = (() => { const w = RING.map(([x, y]) => toWorld(x, y)), xs = w.map((p) => p[0]), zs = w.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; })(); // where the look point may go
  const gridMap = (i, j) => [X0 + (i / (GX - 1)) * BW, Y0 + (j / (GZ - 1)) * BH];
  const realW = (BW * 111320) / geo.k; // metres across the slab

  // ---------- the elevation grid, smoothed twice (Paper Terrain's DEM step) ----------
  const height = terrain.smoothed(1);
  let E = new Float32Array(GX * GZ);
  sliceAt = performance.now();
  for (let j = 0; j < GZ; j++) {
    for (let i = 0; i < GX; i++) E[j * GX + i] = Math.max(0, height(...geo.fromMap(gridMap(i, j))) || 0);
    await slice();
  }
  for (let p = 0; p < 2; p++) {
    const sm = Float32Array.from(E);
    for (let j = 1; j < GZ - 1; j++) for (let i = 1; i < GX - 1; i++) { const n = j * GX + i; sm[n] = (E[n] * 4 + E[n - GX] + E[n + GX] + E[n - 1] + E[n + 1]) / 8; }
    E = sm;
  }
  let minE = Infinity, maxE = -Infinity; for (const e of E) { if (e < minE) minE = e; if (e > maxE) maxE = e; }
  const SPAN = Math.max(1, maxE - minE);

  // country mask per vertex (1 inside), softened by the falloff
  const MW = 800, MH = 520, M = new Float32Array(GX * GZ);
  function buildMask() {
    const c = document.createElement('canvas'); c.width = MW; c.height = MH;
    const g = c.getContext('2d', { willReadFrequently: true });
    const shape = document.createElement('canvas'); shape.width = MW; shape.height = MH;
    const s = shape.getContext('2d'); s.fillStyle = '#fff'; s.beginPath();
    for (const ring of country.afghanistan) ring.forEach((ll, i) => { const [x, y] = geo.toMap(ll); s[i ? 'lineTo' : 'moveTo']((x * MW) / W, (y * MH) / H); });
    s.fill();
    g.fillStyle = '#000'; g.fillRect(0, 0, MW, MH);
    g.filter = `blur(${((P.falloff * MW) / W / 2).toFixed(2)}px)`; g.drawImage(shape, 0, 0); g.filter = 'none';
    const d = g.getImageData(0, 0, MW, MH).data;
    for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
      const [mx, my] = gridMap(i, j), x = Math.min(MW - 1, Math.round((mx / W) * (MW - 1))), y = Math.min(MH - 1, Math.round((my / H) * (MH - 1)));
      M[j * GX + i] = d[(y * MW + x) * 4] / 255;
    }
  }
  buildMask(); await slice();

  // ---------- scene ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 32 * S, 84 * S);

  const makeCanvasTex = (w, h, draw, rx = 1, ry = 1) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 16;
    return t;
  };
  const floorTex = makeCanvasTex(1024, 1024, (g, w, h) => {
    const rg = g.createRadialGradient(w * 0.42, h * 0.4, w * 0.03, w * 0.5, h * 0.5, w * 0.5);
    rg.addColorStop(0, '#D4D1CB'); rg.addColorStop(0.55, '#C2BFBA'); rg.addColorStop(1, '#B8B5AF');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    const img = g.getImageData(0, 0, w, h), d = img.data, r = rnd(7);
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 6; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
  });
  const paperEdgeTex = makeCanvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#E6E0D6'; g.fillRect(0, 0, w, h);
    const nL = 18;
    for (let i = 0; i < nL; i++) {
      const y = (i / nL) * h;
      g.fillStyle = i % 2 === 0 ? 'rgba(255,253,248,0.28)' : 'rgba(70,60,48,0.09)'; g.fillRect(0, y, w, h / nL);
      g.fillStyle = 'rgba(85,76,65,0.22)'; g.fillRect(0, y, w, 1.4);
    }
    const tg = g.createLinearGradient(0, 0, 0, 24);
    tg.addColorStop(0, 'rgba(30,24,18,0.25)'); tg.addColorStop(1, 'rgba(30,24,18,0)');
    g.fillStyle = tg; g.fillRect(0, 0, w, 24);
  }, 2, 1);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(180 * S, 180 * S), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // ---------- the printed surface: our drawing, names written into it ----------
  const PS = plOutline.naturalWidth / W;
  const surfC = document.createElement('canvas'); surfC.width = plOutline.naturalWidth; surfC.height = plOutline.naturalHeight;
  const surfTex = new THREE.CanvasTexture(surfC); surfTex.colorSpace = THREE.SRGBColorSpace; surfTex.anisotropy = 16;
  surfTex.repeat.set(BW / W, BH / H); surfTex.offset.set(X0 / W, 1 - Y1 / H); // only the slab's piece of the sheet
  const AD = '"Architects Daughter", cursive', RB = '"Reenie Beanie", cursive';
  function nameStyle(cls) { // [family, size in map px, letter-spacing in em, opacity]
    const has = (c) => cls.includes(c);
    if (has('t-place--big')) return [AD, 19, 0.12, 1];
    if (has('t-place--small')) return [RB, 20, 0, 0.95];
    if (has('t-place')) return [AD, 15, 0.12, 1];
    if (has('t-town') || has('w-place')) return [AD, 11, 0.06, 0.95];
    if (has('t-country') || has('w-country')) return [AD, 14, 0.55, 0.45];
    if (has('w-region')) return [AD, 11, 0.5, 0.55];
    if (has('t-region--soft')) return [RB, 22, 0.08, 0.85];
    if (has('t-region')) return [AD, 16, 0.4, 0.9];
    if (has('t-compass')) return [AD, 20, 0, 1];
    if (has('w-peak')) return [AD, 12, 0.08, 1];
    if (has('t-river') || has('w-river')) return [RB, 19, 0, 0.9];
    return [RB, 17, 0, 0.95];
  }
  function provinceLines(w, h) { // the provinces' borders as a light dashed pencil line, kept off the country's own border
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.strokeStyle = `rgba(74,60,46,${Math.min(1, P.provLines)})`; g.lineWidth = 1.1 * PS; g.setLineDash([5 * PS, 3.5 * PS]); g.lineJoin = 'round';
    for (const pr of provinces) for (const r of pr.rings) { g.beginPath(); r.forEach((ll, i) => { const [x, y] = geo.toMap(ll); g[i ? 'lineTo' : 'moveTo'](x * PS, y * PS); }); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; g.setLineDash([]); g.lineWidth = 9 * PS; g.beginPath(); // the outer edges are the border's
    RING.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * PS, y * PS)); g.closePath(); g.stroke();
    return c;
  }
  function composeSurface() {
    const g = surfC.getContext('2d'), w = surfC.width, h = surfC.height;
    g.globalAlpha = 1; g.fillStyle = P.surface === 'plaster' ? '#f4f2ed' : '#ebe7dd'; g.fillRect(0, 0, w, h);
    if (P.surface === 'plaster') { surfTex.needsUpdate = true; return; }
    if (P.surface === 'outline') { g.globalAlpha = 0.55; g.drawImage(plWater, 0, 0); g.drawImage(plOutline, 0, 0); g.globalAlpha = 1; surfTex.needsUpdate = true; return; }
    g.drawImage(plWater, 0, 0); if (P.border === 'pencil') g.drawImage(plOutline, 0, 0); // the drawn border, unless another border style is picked
    // the drawn mountains are drawn by the slab's shader (pencil knobs below), not baked in here
    if (P.sketchMarks) g.drawImage(plMarks, 0, 0); // the landmark vignettes, × marks and compass: off by default — just the pencil
    if (P.provLines > 0 && provinces.length) g.drawImage(provinceLines(w, h), 0, 0);
    if (P.names > 0 && P.labelMode === 'printed') { // handwritten names on the sheet only when names are printed
      const mid = (r) => (r ? (r[0] + r[1]) / 2 : 0), f = P.names;
      g.fillStyle = '#37332e'; g.textBaseline = 'alphabetic';
      for (const l of map.labels) {
        if (mid(l.reveal) > f + 0.001 || (l.hide && f >= mid(l.hide))) continue;
        const [fam, size, sp, a] = nameStyle(l.cls);
        g.save(); g.globalAlpha = a; g.translate(l.x * PS, l.y * PS); g.rotate(rad(l.rot || 0));
        g.font = `${size * PS}px ${fam}`; g.letterSpacing = `${sp * size * PS}px`;
        g.textAlign = l.anchor === 'end' ? 'right' : l.anchor === 'middle' ? 'center' : 'left';
        g.fillText(l.text, 0, size * PS * 0.3); // label text is data, drawn as pixels
        g.restore();
      }
    }
    surfTex.needsUpdate = true;
  }
  await Promise.race([fontsIn, new Promise((r) => setTimeout(r, 3000))]);


  // ---------- "Survey 1886": the surface redrawn as an old survey sheet, after the 1886 USGS sheet Paper Terrain lays
  // on Carlisle — cream paper, orange-brown contours with heavier index lines, blue water, black dash-dot boundaries,
  // engraved serif lettering. Drawn fresh from our data, for the slab's piece only. ----------
  const SERIF = '"IM Fell English", Georgia, serif';
  const TW = 4096, TH = Math.round((TW * BH) / BW), KS = TW / BW; // survey px per map px
  const survC = document.createElement('canvas'); survC.width = TW; survC.height = TH;
  const survTex = new THREE.CanvasTexture(survC); survTex.colorSpace = THREE.SRGBColorSpace; survTex.anisotropy = 16;
  const sp = (ll) => { const [x, y] = geo.toMap(ll); return [(x - X0) * KS, (y - Y0) * KS]; };
  let CG = null; // a finer, gently smoothed height grid for the contours
  function contourGrid() {
    if (CG) return CG;
    const nx = 1000, ny = Math.round((nx * BH) / BW); let z = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = Math.max(0, height(...geo.fromMap([X0 + (i / (nx - 1)) * BW, Y0 + (j / (ny - 1)) * BH])) || 0);
    const t = Float32Array.from(z);
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const n = j * nx + i; z[n] = (t[n] * 4 + t[n - 1] + t[n + 1] + t[n - nx] + t[n + nx]) / 8; }
    return (CG = { nx, ny, z });
  }
  function drawSurvey() {
    const g = survC.getContext('2d'), r = rnd(1886);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.setLineDash([]);
    // the paper: cream, a little aged and uneven
    g.fillStyle = '#f1e6c6'; g.fillRect(0, 0, TW, TH);
    for (let n = 0; n < 70; n++) {
      const x = r() * TW, y = r() * TH, rr = (0.05 + r() * 0.22) * TW, gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, `rgba(${r() < 0.5 ? '205,180,130' : '250,244,226'},${0.05 + r() * 0.07})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    const grain = g.getImageData(0, 0, TW, TH), d = grain.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.8; }
    g.putImageData(grain, 0, 0);
    // the graticule, faint, every degree
    g.strokeStyle = 'rgba(95,80,60,0.28)'; g.lineWidth = 0.5 * KS;
    for (let lon = 60; lon <= 76; lon++) { g.beginPath(); for (let lat = 28; lat <= 40; lat += 0.25) { const [x, y] = sp([lon, lat]); lat === 28 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    for (let lat = 28; lat <= 40; lat++) { g.beginPath(); for (let lon = 59; lon <= 77; lon += 0.25) { const [x, y] = sp([lon, lat]); lon === 59 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
    // contours: marching squares on the fine grid; every fifth line is an index contour
    const { nx, ny, z } = contourGrid(), ci = P.ci, cx = TW / (nx - 1), cy = TH / (ny - 1);
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()]; // [thin in, index in, thin out, index out]
    const maskAtS = (x, y) => { const i = Math.round((x / TW) * (GX - 1)), j = Math.round((y / TH) * (GZ - 1)); return M[clamp(j, 0, GZ - 1) * GX + clamp(i, 0, GX - 1)]; };
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = z[j * nx + i], b = z[j * nx + i + 1], c = z[(j + 1) * nx + i + 1], e = z[(j + 1) * nx + i];
      const lo = Math.min(a, b, c, e), hi = Math.max(a, b, c, e);
      for (let lv = Math.ceil(lo / ci) * ci; lv < hi; lv += ci) {
        if (lv <= 0) continue;
        const pts = [], cut = (p, q, vp, vq) => pts.push([p[0] + ((lv - vp) / (vq - vp)) * (q[0] - p[0]), p[1] + ((lv - vp) / (vq - vp)) * (q[1] - p[1])]);
        const A = [i, j], B = [i + 1, j], C = [i + 1, j + 1], D = [i, j + 1];
        if ((a > lv) !== (b > lv)) cut(A, B, a, b); if ((b > lv) !== (c > lv)) cut(B, C, b, c);
        if ((c > lv) !== (e > lv)) cut(C, D, c, e); if ((e > lv) !== (a > lv)) cut(D, A, e, a);
        for (let k = 0; k + 1 < pts.length; k += 2) {
          const x0 = pts[k][0] * cx, y0 = pts[k][1] * cy, x1 = pts[k + 1][0] * cx, y1 = pts[k + 1][1] * cy;
          const inside = !P.country || maskAtS((x0 + x1) / 2, (y0 + y1) / 2) > 0.5;
          const path = paths[(lv % (ci * 5) === 0 ? 1 : 0) + (inside ? 0 : 2)];
          path.moveTo(x0, y0); path.lineTo(x1, y1);
        }
      }
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    const brown = (al) => `rgba(196,112,52,${al})`;
    [[0, 0.32, 0.62], [1, 0.62, 0.9], [2, 0.32, 0.25], [3, 0.62, 0.35]].forEach(([n, w, al]) => { g.strokeStyle = brown(al * P.contourK); g.lineWidth = w * KS; g.stroke(paths[n]); });
    // water
    g.strokeStyle = '#4f86b4';
    for (const rv of country.rivers) {
      g.lineWidth = clamp(1.5 - rv.rank * 0.13, 0.4, 1.2) * KS; g.beginPath();
      rv.pts.forEach((ll, i) => { const [x, y] = sp(ll); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    }
    for (const lk of country.lakes || []) { const [x, y] = sp(lk.at); g.fillStyle = '#a9c9de'; g.strokeStyle = '#4f86b4'; g.lineWidth = 0.4 * KS; g.beginPath(); g.ellipse(x, y, 5 * KS, 2.2 * KS, -0.2, 0, Math.PI * 2); g.fill(); g.stroke(); }
    // boundaries: a soft hand-coloured band inside Afghanistan, then the engraved dash-dot line
    const ring = (rg) => { const pth = new Path2D(); rg.forEach((ll, i) => { const [x, y] = sp(ll); i ? pth.lineTo(x, y) : pth.moveTo(x, y); }); pth.closePath(); return pth; };
    const afg = ring(country.afghanistan[0]);
    g.save(); g.clip(afg); g.strokeStyle = 'rgba(214,130,96,0.30)'; g.lineWidth = 9 * KS; g.stroke(afg); g.restore();
    g.strokeStyle = 'rgba(40,34,28,0.55)'; g.lineWidth = 0.45 * KS; g.setLineDash([5 * KS, 1.6 * KS, 1 * KS, 1.6 * KS]);
    for (const rg of country.neighbours) g.stroke(ring(rg));
    g.strokeStyle = '#2a241e'; g.lineWidth = 0.9 * KS; g.stroke(afg); g.setLineDash([]);
    // towns: an engraved ring and dot
    for (const c of country.cities) {
      const [x, y] = sp(c.at), rr = (c.rank <= 1 ? 2.3 : c.rank <= 4 ? 1.7 : 1.2) * KS;
      g.fillStyle = '#2a241e'; g.strokeStyle = '#2a241e'; g.lineWidth = 0.35 * KS;
      if (c.rank <= 1) { g.fillRect(x - rr, y - rr, rr * 2, rr * 2); } else { g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, y, rr * 0.45, 0, Math.PI * 2); g.fill(); }
    }
    // lettering: the same names, set like an engraved survey sheet
    if (P.surveyNames > 0 && P.labelMode === 'printed') {
      const mid = (rv) => (rv ? (rv[0] + rv[1]) / 2 : 0), f = P.surveyNames, placed = [];
      const list = map.labels.filter((l) => mid(l.reveal) <= f + 0.001 && !(l.hide && f >= mid(l.hide)) && surveyStyle(l.cls))
        .sort((p1, p2) => (p1.priority ?? 5) - (p2.priority ?? 5) || mid(p1.reveal) - mid(p2.reveal));
      for (const l of list) {
        const [size, spc, italic, caps, col, al] = surveyStyle(l.cls), text = caps ? l.text.toUpperCase() : l.text;
        g.font = `${italic ? 'italic ' : ''}${size * KS}px ${SERIF}`; g.letterSpacing = `${spc * size * KS}px`;
        // a name that would sit on one already set is left off (most important first), like an engraver would
        const w = g.measureText(text).width, h = size * KS, x0 = l.anchor === 'end' ? -w : l.anchor === 'middle' ? -w / 2 : 0;
        const ang = rad(l.rot || 0), cs = Math.cos(ang), sn = Math.sin(ang), ox = (l.x - X0) * KS, oy = (l.y - Y0) * KS;
        const corners = [[x0, -h * 0.55], [x0 + w, -h * 0.55], [x0, h * 0.4], [x0 + w, h * 0.4]].map(([u, v]) => [ox + u * cs - v * sn, oy + u * sn + v * cs]);
        const box = [Math.min(...corners.map((c) => c[0])), Math.min(...corners.map((c) => c[1])), Math.max(...corners.map((c) => c[0])), Math.max(...corners.map((c) => c[1]))];
        const pad = 1.5 * KS;
        if (placed.some((q) => box[0] < q[2] + pad && box[2] > q[0] - pad && box[1] < q[3] + pad && box[3] > q[1] - pad)) continue;
        placed.push(box);
        g.save(); g.globalAlpha = al; g.fillStyle = col; g.translate(ox, oy); g.rotate(ang);
        g.textAlign = l.anchor === 'end' ? 'right' : l.anchor === 'middle' ? 'center' : 'left'; g.textBaseline = 'alphabetic';
        g.fillText(text, 0, h * 0.3); // label text is data, drawn as pixels
        g.restore();
      }
    }
    survTex.needsUpdate = true;
  }
  function surveyStyle(cls) { // [size map px, letter-spacing em, italic, caps, colour, opacity]; null = not on a survey sheet
    const has = (c) => cls.includes(c), INK = '#2a241e', BLUE = '#2f5f8a';
    if (has('t-place--big')) return [17, 0.3, 0, 1, INK, 1];
    if (has('t-place--small')) return [11, 0.04, 0, 0, INK, 1];
    if (has('t-place')) return [12.5, 0.22, 0, 1, INK, 1];
    if (has('t-town') || has('w-place') || has('w-small')) return [9.5, 0.03, 0, 0, INK, 0.95];
    if (has('t-country') || has('w-country')) return [15, 0.7, 0, 1, INK, 0.7];
    if (has('t-region--soft')) return [13, 0.12, 1, 0, INK, 0.75];
    if (has('t-region') || has('w-region')) return [12, 0.5, 0, 1, '#6b4a2e', 0.8];
    if (has('t-river') || has('w-river')) return [11, 0.06, 1, 0, BLUE, 0.95];
    if (has('t-pass') || has('w-peak')) return [9, 0.04, 1, 0, INK, 0.9];
    return null; // the sketch's own notes, landmarks, compass and scale stay off the survey sheet
  }

  // ---------- the piece: everything that is the country (slab, edge, photo stacks) moves together, so it can float ----------
  const piece = new THREE.Group(); scene.add(piece);
  const EDGE_TEX = { // what the cut edge is made of; one texture band = one P.edge (or 18 layers when terraced)
    stripes: paperEdgeTex,
    card: makeCanvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#EEE8DB'; g.fillRect(0, 0, w, h); const r = rnd(3);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,105,85' : '255,252,244'},${0.05 + r() * 0.06})`; g.fillRect(r() * w, r() * h, 2 + r() * 14, 1); }
      const tg = g.createLinearGradient(0, 0, 0, 18); tg.addColorStop(0, 'rgba(30,24,18,0.22)'); tg.addColorStop(1, 'rgba(30,24,18,0)'); g.fillStyle = tg; g.fillRect(0, 0, w, 18);
    }, 2, 1),
    plaster: makeCanvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#F2F0EB'; g.fillRect(0, 0, w, h); const r = rnd(5);
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(150,140,125,${0.03 + r() * 0.04})`; g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 1.6, 0, Math.PI * 2); g.fill(); }
    }, 2, 1),
    greyboard: makeCanvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#8E877B'; g.fillRect(0, 0, w, h); const r = rnd(9);
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '60,52,42' : '200,190,172'},${0.12 + r() * 0.2})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
      g.fillStyle = 'rgba(40,34,28,0.18)'; for (const y of [0.33, 0.66]) g.fillRect(0, y * h, w, 1.2);
      g.fillStyle = '#E9E2D3'; g.fillRect(0, 0, w, 7); // the printed sheet laminated on top
    }, 2, 1),
    gilt: makeCanvasTex(512, 256, (g, w, h) => { // gilded edges, like a fine book's
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#E2C57E'); gr.addColorStop(0.5, '#C9A24F'); gr.addColorStop(1, '#A9843A');
      g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rnd(13);
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,240,190' : '120,90,30'},${0.06 + r() * 0.1})`; g.fillRect(r() * w, r() * h, 6 + r() * 40, 1); }
    }, 2, 1),
    ink: makeCanvasTex(512, 256, (g, w, h) => { // painted edges: a deep sepia-black
      g.fillStyle = '#5A4E44'; g.fillRect(0, 0, w, h); const r = rnd(17);
      for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '120,105,90'},${0.08 + r() * 0.1})`; g.fillRect(r() * w, r() * h, 1 + r() * 8, 1); }
    }, 2, 1),
    kraft: makeCanvasTex(512, 256, (g, w, h) => {
      const n = 6;
      for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#B8916A' : '#ECE3CF'; g.fillRect(0, (i / n) * h, w, h / n); g.fillStyle = 'rgba(60,44,28,0.28)'; g.fillRect(0, (i / n) * h, w, 1.2); }
      const r = rnd(11); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(80,60,40,${r() * 0.08})`; g.fillRect(r() * w, r() * h, 1 + r() * 6, 1); }
    }, 2, 1),
  };

  // ---------- the slab ----------
  const slabGeo = new THREE.PlaneGeometry(SW, SH, GX - 1, GZ - 1);
  slabGeo.rotateX(-Math.PI / 2);
  const slabPos = slabGeo.attributes.position;
  const slab = new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ map: surfTex, roughness: 0.88, metalness: 0 }));
  slab.castShadow = true; slab.receiveShadow = true; piece.add(slab);
  function applySurface() {
    if (P.surface === 'survey') { drawSurvey(); slab.material.map = survTex; } else { composeSurface(); slab.material.map = surfTex; }
    slab.material.needsUpdate = true;
  }

  // cut along the border: everything outside Afghanistan is cut away (alpha map + alpha test, which the shadow pass
  // honours too); alpha-to-coverage smooths the cut with the MSAA samples
  // the border has only ~425 points, so its corners are sharp kinks: P.cutSmooth rounds them (Chaikin's corner cutting)
  function ringPts() {
    let R = RING.slice(); if (R[0][0] === R.at(-1)[0] && R[0][1] === R.at(-1)[1]) R = R.slice(0, -1);
    for (let p = 0; p < P.cutSmooth; p++) {
      const o = [];
      for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); }
      R = o;
    }
    return R;
  }
  const cutC = document.createElement('canvas'); cutC.width = 4096; cutC.height = Math.round((4096 * BH) / BW);
  const cutTex = new THREE.CanvasTexture(cutC); cutTex.generateMipmaps = false; cutTex.minFilter = THREE.LinearFilter;
  let landC;
  function drawCut() {
    const g = cutC.getContext('2d', { willReadFrequently: true }), k = cutC.width / BW;
    g.fillStyle = '#000'; g.fillRect(0, 0, cutC.width, cutC.height); g.fillStyle = '#fff'; g.beginPath();
    ringPts().forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - X0) * k, (y - Y0) * k)); g.closePath(); g.fill();
    cutTex.needsUpdate = true; landC = g.getImageData(0, 0, cutC.width, cutC.height).data;
  }
  await slice(); drawCut(); await slice();
  Object.assign(slab.material, { alphaMap: cutTex, alphaTest: 0.5, alphaToCoverage: true });
  // the shadow pass gets its own cut (alpha-to-coverage there would drop the whole slab's shadow)
  slab.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: cutTex, alphaTest: 0.5 });
  slab.material.shadowSide = THREE.DoubleSide; // a single surface: by default only its underside would cast

  // ---------- engraved contours ("topographic texture"): hair-fine isolines from the real elevation in metres, worked
  // out per pixel so they stay one line-width wide at any zoom (fwidth); every eIdx-th is an index line; each line is
  // shaded like a groove cut into the surface — darker on slopes turned from the sun, a thin lit lip on the sunny side
  // (after Tanaka's illuminated contours); where lines would crowd into grey, the in-between ones fade; a soft
  // cream-to-sand tint follows the height ----------
  const EL = new Float32Array(E); // the lines' own elevation: smoothed further so they flow (the land keeps its shape)
  slabGeo.setAttribute('aElev', new THREE.BufferAttribute(EL, 1));
  function smoothLines() {
    EL.set(E); const t = new Float32Array(EL.length);
    for (let p = 0; p < P.eSmooth; p++) {
      t.set(EL);
      for (let j = 1; j < GZ - 1; j++) for (let i = 1; i < GX - 1; i++) { const n = j * GX + i; EL[n] = (t[n] * 4 + t[n - 1] + t[n + 1] + t[n - GX] + t[n + GX] + (t[n - GX - 1] + t[n - GX + 1] + t[n + GX - 1] + t[n + GX + 1]) * 0.5) / 10; }
    }
    slabGeo.attributes.aElev.needsUpdate = true;
  }
  const ENG_U = {
    uEOn: { value: 1 }, uEOp: { value: 1 }, uEInt: { value: 100 }, uEIdx: { value: 5 }, uEW: { value: 0.9 }, uEInk: { value: 0.55 }, uEGroove: { value: 0.6 },
    uETint: { value: 0.55 }, uELo: { value: 600 }, uEHi: { value: 4200 }, uSunH: { value: new THREE.Vector2(0, 1) },
    uRelief: { value: Object.assign(new THREE.Texture(plRelief), { needsUpdate: true, anisotropy: 16 }) }, uRelOn: { value: 1 }, uRelK: { value: 1 }, uRThick: { value: 0 }, uRPress: { value: 1 }, uRGrain: { value: 0.35 }, uRGrainSize: { value: 1.5 },
    uRSoft: { value: 0 }, uRWobble: { value: 0 }, uRSlope: { value: 0 }, uRLight: { value: 0.4 }, uRMinE: { value: 0 }, uRSheen: { value: 0.3 }, uRDent: { value: 0.3 }, uRCol: { value: new THREE.Color('#4a4642') }, uSun3: { value: new THREE.Vector3(0, 1, 0) },
    uBPen: { value: 0 }, uBPenW: { value: 1.8 }, uMapK: { value: 1 }, uRelRev: { value: 1 }, uEngRev: { value: 1e5 }, uEngFade: { value: 1 }, uTintK: { value: 1 }, uBRev: { value: 2 }, uFound: { value: 1 }, uPaperCol: { value: new THREE.Color('#ebe7dd') },
    uBord: { value: null }, uBStyle: { value: 1 }, uBW: { value: 1.2 }, uBInk: { value: 0.85 }, uBGap: { value: 0.05 }, uBN: { value: 6 }, uBBand: { value: 0.15 }, uBBevel: { value: 0 },
    uBCol: { value: new THREE.Color('#3b342c') }, uSlabWH: { value: new THREE.Vector2(SW, SH) },
    uLowCol: { value: new THREE.Color('#c9a878') }, uHighCol: { value: new THREE.Color('#f1e9d8') }, uInkCol: { value: new THREE.Color('#5b4c3b') },
  };
  slab.material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ENG_U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aElev; varying float vElev; varying vec3 vWN; varying vec3 vWP;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWN = normalize(transpose(inverse(mat3(modelMatrix))) * objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvElev = aElev; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, relA * uRSheen); roughnessFactor = mix(roughnessFactor, 0.3, bGilt);')
      .replace('#include <common>', `#include <common>
        varying float vElev; varying vec3 vWN; varying vec3 vWP;
        uniform sampler2D uRelief; uniform float uRelOn, uRelK, uRThick, uRPress, uRGrain, uRGrainSize, uRSoft, uRWobble, uRSlope, uRLight, uRMinE, uRSheen, uRDent;
        uniform vec3 uRCol; uniform vec3 uSun3;
        float rHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float rNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rHash(i), rHash(i + vec2(1, 0)), f.x), mix(rHash(i + vec2(0, 1)), rHash(i + vec2(1, 1)), f.x), f.y); }
        // the pencil: the relief plate's strokes, thickened or thinned, pressed harder or lighter, smudged, trembling
        // graphite only: the plate also holds pale, near-white washes inside the domed hills — those aren't pencil
        float inkAt(vec2 uv, float bias) { vec4 t = texture2D(uRelief, uv, bias); return t.a * clamp((0.9 - dot(t.rgb, vec3(0.299, 0.587, 0.114))) * 2.5, 0.0, 1.0); }
        float pencil(vec2 uv) {
          vec2 px = 1.0 / vec2(textureSize(uRelief, 0));
          uv += (vec2(rNoise(vWP.xz * 9.0), rNoise(vWP.zx * 9.0 + 5.3)) - 0.5) * uRWobble * px * 2.0;
          float a = inkAt(uv, 0.0);
          float r = abs(uRThick) + uRSoft * 2.5;
          if (r > 0.01) {
            float mx = a, mn = a, sum = a;
            for (int k = 0; k < 8; k++) {
              float ang = float(k) * 0.785398;
              float t = inkAt(uv + vec2(cos(ang), sin(ang)) * r * px, 0.0);
              mx = max(mx, t); mn = min(mn, t); sum += t;
            }
            float w = uRThick >= 0.0 ? mx : mn;                       // bolder: dilate · finer: erode
            a = mix(mix(a, w, clamp(abs(uRThick), 0.0, 1.0)), sum / 9.0, uRSoft);
          }
          float wash = inkAt(uv, 3.5);                    // the plate blurred: soft washes stay soft,
          vec2 tx = uv * vec2(textureSize(uRelief, 0)); float lod = log2(max(max(length(dFdx(tx)), length(dFdy(tx))), 1e-4));
          a += max(a - wash * 0.85, 0.0) * 2.2 * (1.0 - smoothstep(0.0, 1.5, lod)); // only crisp strokes are lifted, and only up close
          a *= mix(1.0, 0.7, smoothstep(0.5, 2.0, lod));                 // far away, the strokes soften (as the drawn plate did)
          return pow(clamp(a, 0.0, 1.0), 1.0 / uRPress);                  // pressure
        }

        uniform float uEOp, uEOn, uEInt, uEIdx, uEW, uEInk, uEGroove, uETint, uELo, uEHi; uniform vec2 uSunH;
        uniform vec3 uLowCol, uHighCol, uInkCol;
        uniform float uBPen, uBPenW, uMapK, uRelRev, uEngRev, uEngFade, uTintK, uBRev, uFound; uniform vec3 uPaperCol;
        uniform sampler2D uBord; uniform float uBStyle, uBW, uBInk, uBGap, uBN, uBBand, uBBevel; uniform vec3 uBCol; uniform vec2 uSlabWH;
        // one family of isolines: coverage of a line uEW px wide, the signed side (+ uphill), and how crowded they are
        vec3 iso(float e) {
          float f = fract(e), dist = min(f, 1.0 - f), fw = max(fwidth(e), 1e-5), px = dist / fw;
          float cov = 1.0 - smoothstep(uEW * 0.5 - 0.5, uEW * 0.5 + 0.5, px);
          return vec3(cov, f < 0.5 ? 1.0 : -1.0, fw);
        }
      `)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // the opening: the sheet starts blank; its drawing fades in later
        diffuseColor.rgb = mix(uPaperCol, diffuseColor.rgb, uMapK);
        float relA = 0.0;
        #ifdef USE_MAP
        if (uRelOn > 0.5) {
          relA = pencil(vMapUv);
          float tooth = smoothstep(0.25, 0.75, rNoise(vWP.xz * 60.0 / uRGrainSize) * 0.65 + rNoise(vWP.xz * 160.0 / uRGrainSize) * 0.35);
          float gfw = fwidth(vWP.x * 60.0 / uRGrainSize);
          relA *= mix(1.0, tooth * 1.25, uRGrain * (1.0 - smoothstep(0.35, 0.8, gfw)));                                   // graphite only on the paper's tooth
          float steep = length(vWN.xz);
          relA *= mix(1.0, smoothstep(0.04, 0.3, steep), uRSlope);                  // only where the land slopes
          float lit = clamp(dot(normalize(vWN), normalize(uSun3)), 0.0, 1.0);
          relA *= mix(1.0, 1.35 - lit * 0.9, uRLight);                               // heavier on the shaded side
          relA *= smoothstep(uRMinE - 200.0, uRMinE + 200.0, vElev);               // only above a height
          relA = clamp(relA * uRelK * uRelRev, 0.0, 1.0);
          vec3 tone = texture2D(uRelief, vMapUv).rgb;                 // the drawing's own tone: light hatching, darker outlines
          vec3 sc = clamp(uRCol * (0.35 + tone * 1.25), 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, sc, relA);
          if (uRDent > 0.0) { // pressed into the paper: a lit lip on the sun side of each stroke, a dark one opposite
            vec2 d = vec2(uSun3.x, -uSun3.z); d = normalize(d + 1e-5) * 1.6 / vec2(textureSize(uRelief, 0));
            float emb = pencil(vMapUv - d) - pencil(vMapUv + d);
            diffuseColor.rgb *= 1.0 + clamp(emb, -1.0, 1.0) * uRDent * 0.22 * uRelK;
          }
        }
        #endif
        if (uEOn > 0.5) {
          diffuseColor.rgb *= mix(vec3(1.0), mix(uLowCol, uHighCol, smoothstep(uELo, uEHi, vElev)) / uHighCol, uETint * uTintK);
          vec3 a = iso(vElev / uEInt);
          float fade = 1.0 - smoothstep(0.18, 0.4, a.z);          // closer than ~3-5 px apart: let the in-between lines go
          vec3 b = uEIdx > 0.5 ? iso(vElev / (uEInt * uEIdx)) : vec3(0.0);
          float bcov = uEIdx > 0.5 ? (1.0 - smoothstep(uEW * 0.8 - 0.5, uEW * 0.8 + 0.5, min(fract(vElev / (uEInt * uEIdx)), 1.0 - fract(vElev / (uEInt * uEIdx))) / max(b.z, 1e-5))) * (1.0 - smoothstep(0.3, 0.55, b.z)) * 0.85 : 0.0;
          float erv = (1.0 - smoothstep(uEngRev - 150.0, uEngRev, vElev)) * uEngFade; // the lines sweep up the slopes as the land rises
          float cov = max(a.x * fade, bcov) * erv;
          vec2 hz = vWN.xz; float steep = length(hz);
          float facing = steep > 1e-3 ? dot(hz / steep, uSunH) : 0.0;  // +1: this slope looks at the sun
          float ink = uEInk * (1.0 - uEGroove * 0.6 * max(facing, 0.0)) * (1.0 + uEGroove * 0.4 * max(-facing, 0.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uInkCol / uHighCol * 0.9, clamp(cov * ink * 1.6, 0.0, 1.0) * uEOp);
          // the lit lip: a hairline just beside the groove, on the side that faces the sun
          float f = fract(vElev / uEInt), dist = min(f, 1.0 - f) / max(a.z, 1e-5);
          float lip = (1.0 - smoothstep(uEW * 0.5 + 0.2, uEW * 0.5 + 1.6, dist)) * (1.0 - a.x) * fade * erv;
          diffuseColor.rgb += uEOp * lip * uEGroove * 0.16 * clamp(a.y * facing * 3.0, 0.0, 1.0);
        }
        // ---- the border: every style is drawn from the distance to the cut (d, world units, + inside)
        float bGilt = 0.0;
        {
          vec2 buv = vec2(vWP.x / uSlabWH.x + 0.5, vWP.z / uSlabWH.y + 0.5);
          vec2 bf = texture2D(uBord, buv).rg; float d = bf.r;
          float bRev = 1.0 - smoothstep(uBRev - 0.025, uBRev, bf.g);     // drawn so far, both ways round from the Wakhan
          vec3 preB = diffuseColor.rgb;
          float fw = max(length(vec2(dFdx(d), dFdy(d))), 1e-6);          // world units per screen pixel, across the border
          vec2 tp = 1.0 / vec2(textureSize(uBord, 0));
          vec2 gr = vec2(texture2D(uBord, buv + vec2(tp.x, 0.0)).r - texture2D(uBord, buv - vec2(tp.x, 0.0)).r,
                         texture2D(uBord, buv + vec2(0.0, tp.y)).r - texture2D(uBord, buv - vec2(0.0, tp.y)).r);
          vec2 inward = normalize(gr + 1e-7), tang = vec2(-inward.y, inward.x);
          int st = int(uBStyle + 0.5);
          float ink = 0.0;
          #define BLINE(c, w) (1.0 - smoothstep((w) * 0.5 - 0.5, (w) * 0.5 + 0.5, abs(d - (c)) / fw))
          float crowd = smoothstep(2.5, 5.0, uBGap / fw);                  // lines closer than ~3 px: let them go
          if (st == 2) ink = BLINE(uBW * 0.5 * fw, uBW);                                   // keyline
          else if (st == 3) ink = max(BLINE(uBW * 0.75 * fw, uBW * 1.5), BLINE(uBGap, uBW * 0.7) * 0.9 * crowd); // double rule
          else if (st == 4) {                                                              // echo lines, widening inward
            ink = BLINE(uBW * 0.5 * fw, uBW);
            for (int k = 1; k < 12; k++) {
              if (float(k) > uBN) break;
              float c = uBGap * pow(float(k), 1.3);
              ink = max(ink, BLINE(c, uBW * 0.8) * pow(1.0 - float(k - 1) / uBN, 1.2) * crowd);
            }
          } else if (st == 5) {                                                            // pencil hatching along the edge
            float s = dot(vWP.xz, tang) / max(uBGap, 1e-4), sfw = max(fwidth(s), 1e-5), id = floor(s);
            float h = fract(sin(id * 91.3 + 7.1) * 43758.5453), len = uBBand * (0.35 + 0.65 * h);
            float tick = 1.0 - smoothstep(uBW * 0.5 - 0.5, uBW * 0.5 + 0.5, abs(fract(s) - 0.5) / sfw);
            tick *= (1.0 - smoothstep(len * 0.6, len, d)) * smoothstep(1.5, 3.0, 1.0 / sfw);
            float tooth = 0.55 + 0.45 * rNoise(vWP.xz * 300.0);
            ink = max(BLINE(uBW * 0.5 * fw, uBW) * 0.9, tick * 0.75 * tooth);
            ink = max(ink, (1.0 - smoothstep(0.0, uBBand, d)) * 0.12 * tooth);                // a little rubbed graphite
          } else if (st == 6) {                                                            // a hand-coloured wash
            float n = rNoise(vWP.xz * 28.0) * 0.6 + rNoise(vWP.xz * 95.0) * 0.4, e = uBBand * (0.7 + 0.6 * n);
            float body = 1.0 - smoothstep(e * 0.55, e, d), rim = 1.0 - smoothstep(0.0, uBBand * 0.1, abs(d - e * 0.9));
            float w = clamp(body * 0.6 + rim * 0.45 * body, 0.0, 1.0) * uBInk;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.35 + 0.85 * uBCol), w);
            ink = BLINE(uBW * 0.5 * fw, uBW) * 0.8;
          } else if (st == 7) {                                                            // gilt rule
            ink = BLINE(uBW * 0.8 * fw, uBW * 1.6) + BLINE(uBGap, uBW * 0.6) * 0.7 * crowd;
            bGilt = clamp(ink, 0.0, 1.0);
            ink *= 0.85 + 0.3 * rNoise(vWP.xz * 400.0);
          } else if (st == 8) {                                                            // torn (deckled) paper
            float n = rNoise(vWP.xz * 60.0) * 0.55 + rNoise(vWP.xz * 190.0) * 0.3 + rNoise(vWP.xz * 560.0) * 0.15;
            float rw = uBBand * (0.25 + 1.0 * n), rim = 1.0 - smoothstep(rw - fw, rw + fw, d);
            float fib = rNoise(vec2(dot(vWP.xz, tang) * 900.0, d * 120.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.985, 0.97, 0.94) * (0.94 + 0.08 * fib), rim * uBInk);
            float lip = 1.0 - smoothstep(0.0, 1.8, abs(d - rw) / fw);
            diffuseColor.rgb *= 1.0 - lip * 0.22 * uBInk;
          }
          if (st != 6 && st != 8) diffuseColor.rgb = mix(diffuseColor.rgb, uBCol, clamp(ink * uBInk, 0.0, 1.0));
          else diffuseColor.rgb = mix(diffuseColor.rgb, uBCol, clamp(ink * uBInk, 0.0, 1.0));
          if (uBBevel > 0.0) {                                             // the cut's bevel catches the light
            float lip = 1.0 - smoothstep(uBBevel * 0.5, uBBevel + 0.5, d / fw);
            diffuseColor.rgb *= 1.0 + lip * (0.25 * dot(-inward, uSunH) + 0.07);
          }
          // the opening's pen: a clear ink outline drawn round the country first, easing back to the chosen border later
          if (uBPen > 0.0) { float pen = 1.0 - smoothstep(uBPenW * 0.5 - 0.5, uBPenW * 0.5 + 0.5, abs(d / fw - uBPenW * 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, uBCol * 0.7, clamp(pen * uBPen, 0.0, 1.0)); }
          diffuseColor.rgb = mix(preB, diffuseColor.rgb, bRev); bGilt *= bRev;
        }
      `);
  };
  slab.material.customProgramCacheKey = () => 'engraved-pencil-border-5';
  const PENCILS = { // a grade is a starting point; every knob still moves on its own
    hb:       ['HB fine',     { pencil: 'hb', rThick: -0.6, rPress: 0.8, rGrain: 0.3, rSoft: 0, rSheen: 0.25, rDent: 0.35, col: '#5a5650' }],
    graphite: ['2B',          { pencil: 'graphite', rThick: 0, rPress: 1, rGrain: 0.35, rSoft: 0, rSheen: 0.3, rDent: 0.3, col: '#4a4642' }],
    soft:     ['6B soft',     { pencil: 'soft', rThick: 0.8, rPress: 1.9, rGrain: 0.4, rSoft: 0.12, rSheen: 0.5, rDent: 0.15, col: '#34312e' }],
    charcoal: ['Charcoal',    { pencil: 'charcoal', rThick: 1.4, rPress: 2.6, rGrain: 0.55, rSoft: 0.18, rSheen: 0, rDent: 0.2, col: '#222120' }],
    sepia:    ['Sepia ink',   { pencil: 'sepia', rThick: 0.2, rPress: 1.5, rGrain: 0.1, rSoft: 0, rSheen: 0.1, rDent: 0.1, col: '#5d4330' }],
    blue:     ['Blue pencil', { pencil: 'blue', rThick: 0, rPress: 1.1, rGrain: 0.4, rSoft: 0.05, rSheen: 0.2, rDent: 0.25, col: '#3d5b86' }],
  };
  function stylePencil() {
    const U = ENG_U, pc = PENCILS[P.pencil];
    U.uRelOn.value = P.surface === 'sketch' ? 1 : 0; U.uRelK.value = P.reliefK; U.uRThick.value = P.rThick; U.uRPress.value = P.rPress;
    U.uRGrain.value = P.rGrain; U.uRGrainSize.value = P.rGrainSize; U.uRSoft.value = P.rSoft; U.uRWobble.value = P.rWobble; U.uRSlope.value = P.rSlope;
    U.uRLight.value = P.rLight; U.uRMinE.value = P.rMinE; U.uRSheen.value = P.rSheen; U.uRDent.value = P.rDent;
    U.uRCol.value.set(pc ? pc[1].col : '#4a4642');
    U.uSun3.value.copy(sun.position).normalize();
  }
  const KM = realW / 1000 / SW; // km per world unit
  const BCOLS = { ink: ['Ink', '#3b342c'], sepia: ['Sepia', '#6b4a2e'], madder: ['Madder', '#b0563f'], ochre: ['Ochre', '#b58a3a'], sage: ['Sage', '#6f8a68'], indigo: ['Indigo', '#3f5878'], gold: ['Gold', '#c29a48'] };
  const BORDERS = { // the border's look: a style + a starting point for its knobs
    pencil:   ['Pencil (drawn)',  1, {}],
    none:     ['Clean cut',       0, { bBevel: 1.6 }],
    keyline:  ['Keyline',         2, { bCol: 'ink', bW: 1.1, bInk: 0.85, bBevel: 1.2 }],
    neatline: ['Double rule',     3, { bCol: 'sepia', bW: 1.1, bInk: 0.85, bGap: 3.5, bBevel: 0.8 }],
    echo:     ['Echo lines',      4, { bCol: 'sepia', bW: 0.8, bInk: 0.75, bGap: 2.5, bN: 6, bBevel: 0.8 }],
    hatch:    ['Pencil hatching', 5, { bCol: 'ink', bW: 0.9, bInk: 0.8, bGap: 1.6, bBand: 9, bBevel: 0 }],
    wash:     ['Colour wash',     6, { bCol: 'madder', bW: 0.9, bInk: 0.8, bBand: 16, bBevel: 0.8 }],
    gilt:     ['Gilt rule',       7, { bCol: 'gold', bW: 1.3, bInk: 0.95, bGap: 3, bBevel: 1.2, edgeStyle: 'gilt' }],
    deckle:   ['Torn paper',      8, { bCol: 'ink', bInk: 0.75, bBand: 2.2, bW: 0.8, bBevel: 0 }],
  };
  function styleBorder() {
    const U = ENG_U, b = BORDERS[P.border] || BORDERS.pencil;
    U.uBStyle.value = b[1]; U.uBW.value = P.bW * Math.min(2, devicePixelRatio || 1); U.uBInk.value = P.bInk;
    U.uBGap.value = P.bGap / KM; U.uBN.value = P.bN; U.uBBand.value = P.bBand / KM; U.uBBevel.value = P.bBevel * Math.min(2, devicePixelRatio || 1);
    U.uBCol.value.set((BCOLS[P.bCol] || BCOLS.ink)[1]);
  }
  function styleEngrave() {
    const U = ENG_U; U.uEOn.value = P.engrave ? 1 : 0; U.uEOp.value = P.eOpacity; U.uEInt.value = P.eInt; U.uEIdx.value = P.eIdx; U.uEW.value = P.eWidth * Math.min(2, devicePixelRatio || 1);
    U.uEInk.value = P.eInk; U.uEGroove.value = P.eGroove; U.uETint.value = P.eTint; U.uELo.value = P.eLo; U.uEHi.value = P.eHi;
    const a = rad(P.az); U.uSunH.value.set(Math.sin(a), -Math.cos(a)); // toward the sun, in world x/z
  }


  // the 18-sheet paper-stack edge, following the border all the way round, from the terrain down to the table
  function buildEdge() { // the border in world units, cut into short even steps
    const out = [], step = 0.025, pts = ringPts().map(([x, y]) => toWorld(x, y));
    if (pts[0][0] !== pts.at(-1)[0] || pts[0][1] !== pts.at(-1)[1]) pts.push(pts[0]);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
      for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    out.push(out[0]); return out;
  }
  let EDGE = buildEdge();
  // the opening draws the border from one point, both ways round, meeting on the far side: the Wakhan's tip
  let EDGE_START = 0;
  function findStart() { let b = 0; EDGE.forEach(([x], i) => { if (x > EDGE[b][0]) b = i; }); EDGE_START = b / (EDGE.length - 1); }
  findStart();
  const bothWays = (f) => { const s = (((f - EDGE_START) % 1) + 1) % 1; return Math.min(s, 1 - s) * 2; }; // 0 at the start … 1 opposite

  // how far each point of the slab is from the border (world units, + inside): every border style is drawn from it
  const BF_NX = 1024, BF_NZ = Math.round((1024 * SH) / SW), BF_MAX = 0.8; // ~67 km reach
  const bordTex = new THREE.DataTexture(new Uint16Array(BF_NX * BF_NZ * 2), BF_NX, BF_NZ, THREE.RGFormat, THREE.HalfFloatType);
  Object.assign(bordTex, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  ENG_U.uBord.value = bordTex;
  function buildBorderField() { for (const _ of borderFieldSteps()); } // (all at once: a knob moved on the spike)
  function* borderFieldSteps() { // (yields now and then: the first build lets frames through)
    const d2 = new Float32Array(BF_NX * BF_NZ).fill(BF_MAX * BF_MAX), arc = new Float32Array(BF_NX * BF_NZ), cx = BF_NX / SW, cz = BF_NZ / SH;
    for (let k = 0; k < EDGE.length - 1; k++) {
      const [ax, az] = EDGE[k], [bx, bz] = EDGE[k + 1], ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - BF_MAX + SW / 2) * cx)), i1 = Math.min(BF_NX - 1, Math.ceil((Math.max(ax, bx) + BF_MAX + SW / 2) * cx));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - BF_MAX + SH / 2) * cz)), j1 = Math.min(BF_NZ - 1, Math.ceil((Math.max(az, bz) + BF_MAX + SH / 2) * cz));
      for (let j = j0; j <= j1; j++) {
        const z = (j + 0.5) / cz - SH / 2;
        for (let i = i0; i <= i1; i++) {
          const x = (i + 0.5) / cx - SW / 2; let t = ((x - ax) * ex + (z - az) * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const dx = x - ax - t * ex, dz = z - az - t * ez, q = dx * dx + dz * dz, n = j * BF_NX + i; if (q < d2[n]) { d2[n] = q; arc[n] = k + t; }
        }
      }
      if (k % 8 === 7) yield;
    }
    const out = bordTex.image.data;
    for (let j = 0; j < BF_NZ; j++) for (let i = 0; i < BF_NX; i++) {
      const n = j * BF_NX + i, x = (i + 0.5) / cx - SW / 2, z = (j + 0.5) / cz - SH / 2;
      out[n * 2] = THREE.DataUtils.toHalfFloat(Math.sqrt(d2[n]) * (landAt(x, z) ? 1 : -1));
      out[n * 2 + 1] = THREE.DataUtils.toHalfFloat(bothWays(arc[n] / (EDGE.length - 1)));
      if (i === BF_NX - 1 && j % 16 === 15) yield;
    }
    bordTex.needsUpdate = true;
  }
  const skirtN = (EDGE.length - 1) * 6;
  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(skirtN * 3), 3));
  skirtGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(skirtN * 2), 2));
  skirtGeo.setAttribute('aArc', new THREE.BufferAttribute(new Float32Array(skirtN), 1));
  const skirt = new THREE.Mesh(skirtGeo, new THREE.MeshStandardMaterial({ map: paperEdgeTex, roughness: 0.88, side: THREE.DoubleSide }));
  skirt.castShadow = true; skirt.receiveShadow = true; piece.add(skirt);
  const EDGE_PLAIN = new THREE.Color('#EEE8DB');
  skirt.material.onBeforeCompile = (sh) => { // the wall's finish (gilt, ink) follows the pen round the border in the opening
    sh.uniforms.uBRev = ENG_U.uBRev; sh.uniforms.uPlain = { value: EDGE_PLAIN };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aArc; varying float vArc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArc = aArc;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArc; uniform float uBRev; uniform vec3 uPlain;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat wRev = 1.0 - smoothstep(uBRev - 0.025, uBRev, vArc); diffuseColor.rgb = mix(uPlain, diffuseColor.rgb, wRev);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(emissive * uPlain, totalEmissiveRadiance, wRev);');
  };
  skirt.material.customProgramCacheKey = () => 'skirt-reveal-1';
  let edgeUnit = P.edge;
  function styleEdge() { const t = EDGE_TEX[P.edgeStyle] || paperEdgeTex; Object.assign(skirt.material, { map: t, emissiveMap: t, roughness: P.edgeStyle === 'gilt' ? 0.4 : 0.88 }); skirt.material.emissive.setScalar(P.edgeLight); skirt.material.needsUpdate = true; }
  let Y_TABLE = -P.edge - 0.004;
  function updateSkirt() {
    if (skirtGeo.attributes.position.count !== (EDGE.length - 1) * 6) { // the cut was re-smoothed: a new number of steps
      skirtGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((EDGE.length - 1) * 18), 3));
      skirtGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((EDGE.length - 1) * 12), 2));
      skirtGeo.setAttribute('aArc', new THREE.BufferAttribute(new Float32Array((EDGE.length - 1) * 6), 1));
    }
    const arcA = skirtGeo.attributes.aArc.array; let ao = 0;
    const v = skirtGeo.attributes.position.array, uv = skirtGeo.attributes.uv.array, yBot = Y_TABLE;
    let o = 0, t = 0, run = 0;
    for (let k = 0; k < EDGE.length - 1; k++) {
      const [ax, az] = EDGE[k], [bx, bz] = EDGE[k + 1], ay = heightAt(ax, az) + 0.004, by = heightAt(bx, bz) + 0.004;
      const len = Math.hypot(bx - ax, bz - az), u0 = run / 6.4, u1 = (run + len) / 6.4; run += len;
      // stacked materials repeat one band per sheet; solid ones (card, gilt, ink, plaster, greyboard) stretch one band over the wall
      const solid = !['stripes', 'kraft'].includes(P.edgeStyle) && P.layers === 0;
      const va = solid ? 1 : Math.max(0.1, (ay - yBot) / edgeUnit), vb = solid ? 1 : Math.max(0.1, (by - yBot) / edgeUnit);
      v.set([ax, ay, az, ax, yBot, az, bx, by, bz, bx, by, bz, ax, yBot, az, bx, yBot, bz], o); o += 18;
      uv.set([u0, va, u0, 0, u1, vb, u1, vb, u0, 0, u1, 0], t); t += 12;
      const ca = bothWays(k / (EDGE.length - 1)), cb = bothWays((k + 1) / (EDGE.length - 1)); arcA.set([ca, ca, cb, cb, ca, cb], ao); ao += 6;
    }
    skirtGeo.attributes.position.needsUpdate = true; skirtGeo.attributes.uv.needsUpdate = true; skirtGeo.attributes.aArc.needsUpdate = true;
    skirtGeo.computeVertexNormals(); skirtGeo.computeBoundingSphere();
  }

  // heights: Paper Terrain's normalised curve with its soft cap, our exaggeration
  const Y = new Float32Array(GX * GZ);
  let rise = still ? 1 : 0;
  function setHeights() {
    const cap = SW * P.capK, maxY = cap * Math.tanh(((SPAN / realW) * SW * P.ve) / cap);
    for (let n = 0; n < GX * GZ; n++) {
      let y = Math.pow(clamp01((E[n] - minE) / SPAN), 0.9) * maxY * (1 + (M[n] - 1) * P.country);
      if (P.layers > 0) y = Math.floor(y / (maxY / P.layers) + 1e-4) * (maxY / P.layers); // terraces: one card per level
      Y[n] = y; slabPos.setY(n, y); // full height; the rise scales the slab (GPU), not the vertices
    }
    slabPos.needsUpdate = true; slabGeo.computeVertexNormals(); slabGeo.computeBoundingSphere(); slab.scale.y = Math.max(rise, 1e-4);
    Y_TABLE = -P.edge - 0.004; floor.position.y = Y_TABLE;
    edgeUnit = P.layers > 0 ? (maxY / P.layers) * 18 : P.edge; // terraced: each stripe of the edge is one layer
    piece.position.y = P.lift;
    updateSkirt(); seatStacks(); placeCard();
  }
  const heightAt = (wx, wz) => { // bilinear on the current heights
    const fi = clamp01(wx / SW + 0.5) * (GX - 1), fj = clamp01(wz / SH + 0.5) * (GZ - 1);
    const i0 = Math.floor(fi), j0 = Math.floor(fj), i1 = Math.min(GX - 1, i0 + 1), j1 = Math.min(GZ - 1, j0 + 1), tx = fi - i0, tz = fj - j0;
    return rise * lerp(lerp(Y[j0 * GX + i0], Y[j0 * GX + i1], tx), lerp(Y[j1 * GX + i0], Y[j1 * GX + i1], tx), tz);
  };

  // ---------- museum place card in front of the south edge, and the scale bar (Paper Terrain) ----------
  const sRatio = (12.8 * S) / 10.8;
  const card = (() => {
    const label = 'AFGHANISTAN', fSz = 34, padX = 42, padY = 26, tracking = 4.2, MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
    const tc = document.createElement('canvas'), tg = tc.getContext('2d');
    tg.font = `500 ${fSz}px ${MONO}`;
    let tw = 0; for (let i = 0; i < label.length; i++) tw += tg.measureText(label[i]).width + (i < label.length - 1 ? tracking : 0);
    const cw = Math.max(360, Math.ceil(tw + padX * 2)), ch = Math.ceil(padY * 2 + fSz * 1.25);
    tc.width = cw; tc.height = ch; tg.font = `500 ${fSz}px ${MONO}`; tg.textBaseline = 'middle'; tg.fillStyle = '#242220';
    let x = (cw - tw) / 2; for (let i = 0; i < label.length; i++) { tg.fillText(label[i], x, ch / 2 + 1); x += tg.measureText(label[i]).width + tracking; }
    const ink = new THREE.CanvasTexture(tc); ink.colorSpace = THREE.SRGBColorSpace; ink.anisotropy = 8;
    const paper = makeCanvasTex(128, 64, (g) => { g.fillStyle = '#F5F2EC'; g.fillRect(0, 0, 128, 64); g.fillStyle = 'rgba(120,112,100,0.04)'; for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 128, 1); });
    const k = 0.008 * sRatio, cardW = cw * k, cardD = ch * k, cardH = 0.11 * sRatio;
    const top = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }), edge = new THREE.MeshStandardMaterial({ map: paperEdgeTex, roughness: 0.88 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(cardW, cardH, cardD), [edge, edge, top, edge, edge, edge]);
    box.castShadow = box.receiveShadow = true;
    const text = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardD), new THREE.MeshBasicMaterial({ map: ink, transparent: true, depthWrite: false }));
    text.rotation.x = -Math.PI / 2; text.renderOrder = 4;
    const bar = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'), inkC = 'rgba(46,43,39,0.52)';
      g.strokeStyle = inkC; g.lineWidth = 2.2; const bw = 144, x0 = 16, x1 = x0 + bw, y = 34;
      g.beginPath(); g.moveTo(x0, y - 7); g.lineTo(x0, y); g.lineTo(x1, y); g.lineTo(x1, y - 7); g.moveTo(x0 + bw / 2, y - 4); g.lineTo(x0 + bw / 2, y); g.stroke();
      const km = Math.round((bw / 512) * 2.6 * S * (realW / 1000) / SW / 10) * 10; // what the drawn bar spans on the slab
      g.font = `500 21px ${MONO}`; g.fillStyle = inkC; g.textBaseline = 'top'; g.fillText(`${km} KM`, x0, y + 12);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6 * S, 0.49 * S), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; return m;
    })();
    scene.add(box, text, bar);
    return { box, text, bar, cardH };
  })();
  let cardLift = 0;
  function placeCard() {
    const z = SH / 2 + 1.05 * sRatio, y = Y_TABLE + cardLift;
    card.box.position.set(0, y + card.cardH / 2, z); card.text.position.set(0, y + card.cardH + 0.003, z);
    card.bar.position.set(SW / 2 + 1.55 * S, Y_TABLE + 0.008, SH * 0.3);
  }

  // ---------- light (Paper Terrain: warm sun with soft shadows, hemisphere fill, ambient) ----------
  const sun = new THREE.DirectionalLight(0xfff6e6, P.sunK);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -12.5 * S, right: 12.5 * S, top: 12.5 * S, bottom: -12.5 * S, near: 0.5, far: 60 * S });
  sun.shadow.bias = 0; sun.shadow.normalBias = 0.02 * S;
  const fill = new THREE.HemisphereLight(0xfaf4ea, 0x8a7f70, 0.72), amb = new THREE.AmbientLight(0xfff8ee, 0.28);
  const pinLight = new THREE.PointLight(0xfffbf2, 0, 2.2 * S, 2);
  scene.add(sun, sun.target, fill, amb, pinLight);
  for (const l of [sun, fill, amb, pinLight]) l.layers.enable(TOP); // they light the things drawn on top, too
  function placeSun() { // sun "from" an azimuth (0 = north, 90 = east) and a height
    const a = rad(P.az), e = rad(P.alt), d = 16.3 * S;
    sun.position.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, -Math.cos(a) * Math.cos(e) * d);
    sun.target.position.set(0, 0, 0); sun.shadow.camera.updateProjectionMatrix();
  }

  // ---------- the photo stacks: real prints, in trip order, standing on the slab ----------
  const T = 0.006 * S; // print thickness
  const STACKS = [];
  const printEdge = new THREE.MeshStandardMaterial({ color: 0xf3f0e9, roughness: 0.8 });
  // a pile must stand on the country: its offset from the town is kept if that stays on land, else it sits at the town,
  // else it is pulled just inside the nearest stretch of border
  const inside = ([x, y]) => { let c = false; for (let i = 0, j = RING.length - 1; i < RING.length; j = i++) { const [xi, yi] = RING[i], [xj, yj] = RING[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  function onLand([x, y], [dx, dy]) {
    if (inside([x + dx, y + dy])) return [x + dx, y + dy];
    if (inside([x, y])) return [x, y];
    let best = null, bd = Infinity;
    for (let i = 0; i < RING.length - 1; i++) {
      const [ax, ay] = RING[i], [bx, by] = RING[i + 1], l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = clamp01(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l2);
      const px = ax + t * (bx - ax), py = ay + t * (by - ay), d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = [px, py]; }
    }
    for (const m of [6, 10, 16, 3]) { // step inward from the border point
      for (let a = 0; a < 16; a++) { const q = [best[0] + Math.cos((a * Math.PI) / 8) * m, best[1] + Math.sin((a * Math.PI) / 8) * m]; if (inside(q)) return q; }
    }
    return best;
  }
  function buildStacks() {
    for (const s of STACKS) { scene.remove(s.group); s.group.traverse((o) => { o.geometry?.dispose(); }); }
    STACKS.length = 0;
    (photos.stacks || []).filter((s) => s.precision !== 'hidden' && s.photos?.length).forEach((s, si) => {
      const [mx, my] = onLand(geo.toMap([s.lon, s.lat]), [s.dx || 0, s.dy || 0]), [wx, wz] = toWorld(mx, my);
      const group = new THREE.Group(), r = rnd(si * 97 + 13), prints = [];
      const list = s.photos.slice(0, 4); // the top four; the rest are under them
      list.forEach((ph, k) => {
        const asp = ph.w && ph.h ? ph.w / ph.h : 1.33, L = P.stackSize;
        const w = asp >= 1 ? L : L * asp, d = asp >= 1 ? L / asp : L;
        const c = document.createElement('canvas'), cw = asp >= 1 ? 320 : Math.round(320 * asp), chh = asp >= 1 ? Math.round(320 / asp) : 320;
        c.width = cw; c.height = chh; const g = c.getContext('2d'); g.fillStyle = '#f6f3ec'; g.fillRect(0, 0, cw, chh);
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        const src = ph.thumb || ph.img;
        if (src) loadImg(`${base}${src.replace(/^\.\//, '')}`).then((im) => { const b = Math.round(Math.min(cw, chh) * 0.05); g.drawImage(im, b, b, cw - 2 * b, chh - 2 * b); tex.needsUpdate = true; }).catch(() => {});
        const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, T, d), [printEdge, printEdge, top, printEdge, printEdge, printEdge]);
        m.castShadow = m.receiveShadow = true;
        const jit = k === 0 ? 0 : 1;
        m.rotation.y = rad(-(s.rot || 0) + jit * (r() - 0.5) * 16);
        m.position.set(jit * (r() - 0.5) * L * 0.12, (list.length - 1 - k) * T * 1.15 + T / 2, jit * (r() - 0.5) * L * 0.12);
        m.userData.stack = STACKS.length; m.userData.y0 = m.position.y;
        group.add(m); prints.push(m);
      });
      group.position.set(wx, 0, wz); piece.add(group);
      STACKS.push({ s, group, prints, wx, wz, base: 0, drop: still ? 0 : 1, lift: 0, liftTo: 0, n: s.photos.length, title: s.title || s.place || '' });
    });
    seatStacks();
  }
  function seatStacks() {
    for (const st of STACKS) {
      let b = 0; const L = P.stackSize * 0.5;
      for (const [dx, dz] of [[0, 0], [L, 0], [-L, 0], [0, L], [0, -L], [L, L], [-L, -L], [L, -L], [-L, L]]) b = Math.max(b, heightAt(st.wx + dx, st.wz + dz));
      st.base = b + 0.002;
    }
  }

  // ---------- smoked-glass caption on a stem (Paper Terrain) ----------
  const holo = new THREE.Group(); holo.visible = false; scene.add(holo);
  const holoC = document.createElement('canvas'); holoC.width = 1024; holoC.height = 128;
  const holoG = holoC.getContext('2d');
  let holoTex = new THREE.CanvasTexture(holoC); holoTex.colorSpace = THREE.SRGBColorSpace;
  const holoMat = new THREE.MeshBasicMaterial({ map: holoTex, transparent: true, side: THREE.DoubleSide });
  const holoPanel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), holoMat); holo.add(holoPanel);
  const STEM = 0.36;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, STEM, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88 }));
  stem.position.y = STEM / 2; holo.add(stem);
  const pinCore = new THREE.Mesh(new THREE.SphereGeometry(0.01, 20, 20), new THREE.MeshBasicMaterial({ color: 0xffffff })); pinCore.position.y = 0.01; holo.add(pinCore);
  let holoKey = '';
  function drawCaption(text, prog) {
    const key = `${text}|${Math.round(prog * 40)}`; if (key === holoKey) return; holoKey = key;
    const fSz = 36, padX = 28, padY = 18, FONT = `500 ${fSz}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    holoG.font = FONT;
    const cw = Math.min(1200, Math.ceil(holoG.measureText(text).width + padX * 2)), ch = Math.ceil(padY * 2 + fSz * 1.28);
    if (holoC.width !== cw || holoC.height !== ch) {
      holoC.width = cw; holoC.height = ch; holoTex.dispose(); holoTex = new THREE.CanvasTexture(holoC); holoTex.colorSpace = THREE.SRGBColorSpace; holoTex.anisotropy = 16;
      holoMat.map = holoTex; holoMat.needsUpdate = true;
    }
    holoG.clearRect(0, 0, cw, ch);
    const gr = holoG.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, 'rgba(14,14,16,0.54)'); gr.addColorStop(1, 'rgba(16,15,14,0.58)');
    holoG.fillStyle = gr; holoG.fillRect(0, 0, cw, ch);
    holoG.font = FONT; holoG.textBaseline = 'middle'; holoG.fillStyle = '#fff';
    holoG.fillText(text.slice(0, Math.round(text.length * prog)), padX, ch / 2); // the caption types itself in
    holoTex.needsUpdate = true;
    const k = 0.0015; holoPanel.scale.set(cw * k, ch * k, 1); holoPanel.position.y = STEM + (ch * k) / 2;
  }

  // ---------- camera: Paper Terrain's orbit {lx, ly, lz, dist, elev, azim}, eased ----------
  const camera = new THREE.PerspectiveCamera(33.5, 1, 0.12, 140 * S);
  const REST = { lx: 0, ly: 0.05, lz: 0, dist: 19.5 * S, elev: 48, azim: 0 };
  const cam = still ? { ...REST } : { lx: 0, ly: 0, lz: 0, dist: 27 * S, elev: 66, azim: -14 };
  const tgt = { ...REST };
  let active = null, capProg = 0, dim = 0, dimTo = 0;
  function focus(st) {
    if (active !== st) emit('photostop', { layer: stopOf(st) });
    active = st; capProg = 0; dimTo = 1; holoKey = '';
    Object.assign(tgt, { lx: st.wx, lz: st.wz, ly: st.base + P.lift, dist: 5.5 * S, elev: 46 });
  }
  const restAt = () => ({ ...REST, dist: Math.min(REST.dist, P.zoomFar) }); // the whole sheet, but never farther than the zoom limit
  function back() { active = null; dimTo = 0; holo.visible = false; Object.assign(tgt, restAt()); }
  function topView() { const top = tgt.elev < 78; active = null; dimTo = 0; holo.visible = false; Object.assign(tgt, top ? { lx: 0, lz: 0, ly: 0, dist: 25.5 * S, elev: 89.4, azim: 0 } : REST); }

  // input (Paper Terrain's drag/orbit/wheel, plus picking a stack)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (e) => {
    if (!P.stacks) return null;
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(STACKS.map((s) => s.group), true)[0];
    return hit ? STACKS[hit.object.userData.stack] : null;
  };
  let drag = null, hover = null;
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch {} // (a pointer that has already gone)
    drag = { x: e.clientX, y: e.clientY, moved: false, orbit: e.shiftKey || e.button === 2, lx0: tgt.lx, lz0: tgt.lz, az0: tgt.azim, el0: tgt.elev };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      const h = pick(e); if (h !== hover) { if (hover) hover.liftTo = 0; hover = h; if (h) h.liftTo = 1; canvas.classList.toggle('over', !!h); }
      return;
    }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    if (drag.orbit) { tgt.azim = drag.az0 - dx * 0.35; tgt.elev = clamp(drag.el0 + dy * 0.28, 14, 89.4); return; }
    const az = rad(cam.azim), sc = cam.dist * 0.0014, rx = -dx * sc, rz = -dy * sc;
    // the look point (the middle of the view) stays over the land: at the border it slides along it, never across, so a
    // long drag can't take the country off the screen (2026-12-11: dragged at home, it could leave an empty table)
    const nx = clamp(drag.lx0 + rx * Math.cos(az) + rz * Math.sin(az), LAND_BOX.x0, LAND_BOX.x1);
    const nz = clamp(drag.lz0 - rx * Math.sin(az) + rz * Math.cos(az), LAND_BOX.z0, LAND_BOX.z1);
    if (landAt(nx, nz)) { tgt.lx = nx; tgt.lz = nz; } else if (landAt(nx, tgt.lz)) tgt.lx = nx; else if (landAt(tgt.lx, nz)) tgt.lz = nz;
    if (active) { active = null; dimTo = 0; holo.visible = false; emit('photostop', { layer: null }); }
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || d.moved || e.button !== 0) return;
    const st = pick(e); if (!st) return;
    if (st === active) emit('open', { stack: st, layer: stopOf(st) }); else focus(st); // a second click on it: the photos
  });
  // a double click on the land zooms in on that spot: the look point glides there and the camera comes closer
  // (one double click = one step, P.dblZoom, down to P.zoomNear; at the closest it only recentres). Never out: the user
  // doesn't want the whole map (2026-12-11). Esc still steps back to home. A double click on a stack is the stack's.
  function groundAt(clientX, clientY) { // where the ray under the pointer meets the land (a march along it, then halving)
    const r = canvas.getBoundingClientRect(); ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction, below = (t) => o.y + d.y * t < heightAt(o.x + d.x * t, o.z + d.z * t) + P.lift;
    const step = 0.02 * S, end = cam.dist * 4;
    for (let t = step; t < end; t += step) if (below(t)) { let a = t - step, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (below(m)) b = m; else a = m; } return [o.x + d.x * b, o.z + d.z * b]; }
    return null;
  }
  function zoomAt(clientX, clientY) {
    const g = groundAt(clientX, clientY); if (!g || !landAt(g[0], g[1])) return false;
    leave();
    tgt.lx = clamp(g[0], -SW * 0.52, SW * 0.52); tgt.lz = clamp(g[1], -SH * 0.52, SH * 0.52);
    tgt.dist = clamp(tgt.dist * P.dblZoom, P.zoomNear, P.zoomFar);
    return true;
  }
  canvas.addEventListener('dblclick', (e) => { if (pick(e) || !dblOk(e)) return; if (!zoomAt(e.clientX, e.clientY)) home(); }); // off the land: back to home (the user, 2026-12-11)
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && escOk()) stepBack(); }, true); // escOk: the page's own layers (lightbox, lists) take Esc first
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const sens = e.ctrlKey ? 0.0085 : 0.0012; // trackpad pinch arrives as ctrl+wheel
    tgt.dist = clamp(tgt.dist * Math.exp(e.deltaY * sens), P.zoomNear, P.zoomFar);
  }, { passive: false });


  // ---------- names, three ways (P.labelMode): 'printed' on the sheet (above), 'floating' — survey type standing
  // upright over the land, a constant size on screen, never on top of another name or a photo pile, stepping aside
  // when a ridge hides its spot — and 'flags' — Paper Terrain's white pin and stem, a small paper tag on top ----------
  const landAt = (wx, wz) => { const x = Math.round((wx / SW + 0.5) * (cutC.width - 1)), y = Math.round((wz / SH + 0.5) * (cutC.height - 1)); return x >= 0 && y >= 0 && x < cutC.width && y < cutC.height && landC[(y * cutC.width + x) * 4] > 127; };
  const POINTY = /t-place|t-town|w-place|w-small|t-pass|w-peak/;
  const tierOf = (l) => { const c = l.cls;
    if (c === 'province') return 'province'; if (/t-place--big/.test(c)) return 'capital'; if (l.text.startsWith('(')) return 'pass'; // "(highest in Afghanistan)" goes with Noshaq
    if (/t-place--small|w-small/.test(c)) return 'village'; if (/t-place/.test(c)) return 'city'; if (/t-town|w-place/.test(c)) return 'town';
    if (/t-region|w-region/.test(c)) return 'region'; if (/t-river|w-river/.test(c)) return 'river'; if (/t-pass|w-peak/.test(c)) return 'pass'; if (/t-landmark/.test(c)) return 'landmark';
    return null;
  };
  const floatStyle = (cls) => cls === 'province' ? [9.5, 0.42, 0, 1, '#6b4a2e', 0.55] : /t-landmark/.test(cls) ? [9.5, 0.03, 1, 0, '#2a241e', 0.85] : surveyStyle(cls);
  const PROV_LABELS = provinces.map((p) => { const [x, y] = geo.toMap(p.at); return { text: p.name, cls: 'province', x, y, rot: 0, priority: 2 }; });
  const NAMES = [...map.labels, ...PROV_LABELS].filter((l) => floatStyle(l.cls) && tierOf(l) && (inside([l.x, l.y]) || POINTY.test(l.cls))) // the neighbours are gone, so are their names
    .map((l) => {
      const [size, spc, italic, caps, col, al] = floatStyle(l.cls), el = document.createElement('div'), sp = document.createElement('span');
      el.className = `nl${italic ? ' it' : ''}${POINTY.test(l.cls) ? ' pt' : ''}`; el.append(sp);
      namesEl.append(el);
      // a point name hangs on its town: the nearest town mark within reach of the label's spot
      let at = [l.x, l.y];
      if (POINTY.test(l.cls)) {
        let bd = 40 ** 2;
        for (const c of country.cities) { const [cx, cy] = geo.toMap(c.at), d = (cx - l.x) ** 2 + (cy - l.y) ** 2; if (d < bd) { bd = d; at = [cx, cy]; } }
      }
      if (!inside(at)) at = onLand(at, [0, 0]);
      const [wx, wz] = toWorld(...at), ang = rad(l.rot || 0);
      const kind = col === '#2f5f8a' ? 'river' : col === '#6b4a2e' ? 'region' : 'ink';
      return { l, el, sp, size, spc, caps, al, kind, tier: tierOf(l), point: POINTY.test(l.cls), wx, wz, dir: [Math.cos(ang), Math.sin(ang)], pri: (l.priority ?? 5) + (POINTY.test(l.cls) ? 0 : 0.5), w: 0, h: 0, on: false };
    }).sort((a, b) => a.pri - b.pri);
  const NAME_FONTS = { fell: ['Engraved serif', '"IM Fell English", Georgia, serif'], hand: ['Handwritten', '"Architects Daughter", cursive'], scrawl: ['Scrawl', '"Reenie Beanie", cursive'], serif: ['Book serif', 'Georgia, "Times New Roman", serif'], sans: ['Clean sans', 'system-ui, -apple-system, "Segoe UI", sans-serif'], mono: ['Typewriter', 'ui-monospace, "SF Mono", Menlo, monospace'] };
  const NAME_INKS = { ink: ['Ink', '#2a241e', '#6b4a2e', '#2f5f8a'], sepia: ['Sepia', '#4a3424', '#7a5434', '#3f6280'], graphite: ['Graphite', '#3b3a38', '#5d5953', '#4a5966'], blue: ['Blue-black', '#1f2b3a', '#3b4a5c', '#2f5f8a'], one: ['One ink', '#2a241e', '#2a241e', '#2a241e'] };
  const NAME_CASES = [['map', 'As the map'], ['caps', 'ALL CAPS'], ['title', 'Title case']];
  const NAME_APPEARS = [['fade', 'Fade'], ['rise', 'Rise'], ['blur', 'Focus in'], ['grow', 'Grow'], ['none', 'Snap']];
  const titleCase = (t) => t.toLowerCase().replace(/(^|[\s(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/-(\p{L}{2,})/gu, (m, w) => `-${w[0].toUpperCase()}${w.slice(1)}`).replace(/(\d) M\b/g, '$1 m'); // metres stay small
  function styleNames() {
    const [, ink, reg, riv] = NAME_INKS[P.nInk] || NAME_INKS.ink;
    namesEl.style.fontFamily = (NAME_FONTS[P.nFont] || NAME_FONTS.fell)[1];
    namesEl.style.setProperty('--halo', P.nHalo); namesEl.style.setProperty('--dur', `${P.nAppear === 'none' ? 0 : P.nDur}s`);
    namesEl.className = `a-${P.nAppear}${P.nDot ? ' dots' : ''}`;
    const small = P.nFont === 'scrawl' ? 1.35 : 1; // Reenie Beanie runs small
    for (const n of NAMES) {
      const base = n.size * (n.point ? 1 : 0.95), px = 10.5 * (base / 10.5) ** P.nHier * 1.12 * P.labelScale * small;
      const caps = P.nCase === 'caps' || (P.nCase === 'map' && n.caps);
      n.sp.textContent = caps ? n.l.text.toUpperCase() : P.nCase === 'title' || /^[^a-z]*$/.test(n.l.text) ? titleCase(n.l.text) : n.l.text; // label text is data
      n.el.style.fontSize = `${px.toFixed(1)}px`; n.el.style.letterSpacing = `${(caps ? n.spc : Math.min(n.spc, 0.06)) * P.nTrack}em`;
      n.el.style.color = n.kind === 'river' ? riv : n.kind === 'region' ? reg : ink;
      n.el.style.setProperty('--a', Math.min(1, n.al * P.nOpac));
      n.el.classList.toggle('tag', P.labelMode === 'flags' && n.point);
    }
    for (const n of NAMES) { n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; }
    namesEl.style.display = P.labelMode === 'printed' || P.labelMode === 'none' ? 'none' : '';
  }
  // stems for the flags
  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NAMES.length * 6), 3));
  const stems = new THREE.LineSegments(stemGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  stems.frustumCulled = false; scene.add(stems);
  const pinGeo = new THREE.SphereGeometry(0.012 * S, 12, 10), pinMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pins = new THREE.InstancedMesh(pinGeo, pinMat, NAMES.length); pins.frustumCulled = false; scene.add(pins);
  const m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), camPos = new THREE.Vector3();
  function hiddenByLand(x, y, z) { // walk from the eye to the spot; land in the way hides it
    camPos.copy(camera.position);
    for (let i = 1; i < 28; i++) {
      const t = i / 28, qx = camPos.x + (x - camPos.x) * t, qy = camPos.y + (y - camPos.y) * t, qz = camPos.z + (z - camPos.z) * t;
      if (landAt(qx, qz) && qy < heightAt(qx, qz) + P.lift - 0.004) return true;
    }
    return false;
  }
  let nameGate = Infinity, shownZoom = -1, shownCount = -1;
  function placeNames() {
    if (P.labelMode === 'printed' || P.labelMode === 'none') { stems.visible = pins.visible = false; return; }
    const flags = P.labelMode === 'flags', w = canvas.clientWidth, h = canvas.clientHeight;
    const zoomF = clamp(1 + Math.log2(REST.dist / cam.dist) * 1.15, ZA, ZN); // the whole view = 1 … the opening's close view ≈ 2.5 … at a pile 3.4
    if (Math.abs(zoomF - shownZoom) > 0.01) { shownZoom = zoomF; emit('zoom', { zoom: zoomF }); }
    let count = 0;
    camera.updateMatrixWorld();
    const placed = [];
    // the photo piles keep their room: no name on top of a stack
    if (P.stacks) for (const st of STACKS) {
      if (!st.group.visible) continue;
      v.set(st.wx, st.base + P.lift, st.wz).project(camera); v2.set(st.wx + P.stackSize * 0.6, st.base + P.lift, st.wz).project(camera);
      const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h, r = Math.max(10, Math.hypot(((v2.x - v.x) / 2) * w, ((v2.y - v.y) / 2) * h));
      placed.push([x - r, y - r * 1.1, x + r, y + r * 0.8]);
    }
    if (avoid) for (const r of avoid()) placed.push(r); // the page's own lettering and frame (screen rects, css px)
    const pos = stemGeo.attributes.position.array; let k = 0;
    // a name the page holds elsewhere (a stack's caption) is placed first, so its stack keeps its name (2026-12-11: Kunduz and
    // Faizabad lost theirs to a neighbouring label)
    const held = nameAt ? NAMES.map((n, i) => (nameAt(n) ? i : -1)).filter((i) => i >= 0) : [];
    const order = held.length ? [...held, ...NAMES.map((_, i) => i).filter((i) => !held.includes(i))] : NAMES.map((_, i) => i);
    order.forEach((i) => { const n = NAMES[i];
      const from = P[`nFrom_${n.tier}`], to = P[`nTo_${n.tier}`];
      let show = !!P[`nOn_${n.tier}`] && zoomF >= from - 0.001 && (to >= ZN || zoomF < to) && count < P.nMax && i < nameGate; // the opening lets them in, most important first
      const g = heightAt(n.wx, n.wz) + P.lift, top = flags && n.point ? g + P.stemH * (0.55 + 0.45 * Math.min(1, cam.dist / REST.dist)) : g + 0.02;
      let sx = 0, sy = 0, box = null, ang = 0, an = null;
      if (show) {
        v.set(n.wx, top, n.wz).project(camera);
        sx = ((v.x + 1) / 2) * w; sy = ((1 - v.y) / 2) * h;
        if (v.z > 1 || sx < -50 || sx > w + 50 || sy < -30 || sy > h + 30) show = false;
        if (show && nameAt) an = nameAt(n); // a page can hold a name elsewhere first (a caption under its photo stack), else it sits as usual
      }
      if (show && P.nBehind && hiddenByLand(n.wx, top + 0.01 + P.nBehindLift, n.wz)) show = false; // a ridge in the way hides it (tested a little above the ground: names float)
      if (show) {
        if (!n.point && Math.abs(n.l.rot || 0) > 3) { // rivers and ranges keep their line across the map, upright on screen
          v2.set(n.wx + n.dir[0] * 0.5, top, n.wz + n.dir[1] * 0.5).project(camera);
          ang = Math.atan2(((1 - v2.y) / 2) * h - sy, ((v2.x + 1) / 2) * w - sx);
          if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
        }
        const tag = flags && n.point, bw = n.w, bh = n.h;
        const cs = Math.abs(Math.cos(ang)), sn = Math.abs(Math.sin(ang)), ew = bw * cs + bh * sn, eh = bw * sn + bh * cs;
        // where the name may sit: a town's name tries its right, then (P.nNudge) its left, below and above, before giving way
        let sides = tag ? [['c', -bw / 2, -bh - 2]] : !n.point ? [['c', -bw / 2, -bh / 2]] : (P.nNudge ? [['r', 7, -bh / 2], ['l', -bw - 7, -bh / 2], ['b', -bw / 2, 4], ['t', -bw / 2, -bh - 4]] : [['r', 7, -bh / 2]]);
        sides = sides.map((q) => [...q, sx, sy]);
        if (an) { // an.sides: a string of single sides ('blr') or a list (['b', 'bl', 'br', 'bL', 'bR']: below; shifted left / right; clear of it)
          const all = [['r', 7, -bh / 2], ['l', -bw - 7, -bh / 2], ['b', -bw / 2, 4], ['t', -bw / 2, -bh - 4], ['bl', -bw + 4, 4], ['br', -4, 4], ['bL', -bw - 10, 4], ['bR', 10, 4]];
          const want = Array.isArray(an.sides) ? an.sides : [...(an.sides || 'b')];
          // 'T' = above the thing it captions (an.top = its top edge): the last resort when everything below is taken
          sides = want.map((c) => (c === 'T' ? ['t', -bw / 2, -bh - 4, an.x, an.top ?? an.y] : all.find((q) => q[0] === c)?.concat([an.x, an.y]))).filter(Boolean).concat(sides);
        }
        show = false;
        for (const [side, ox, oy, ax, ay] of sides) {
          const cx = ax + (ox + bw / 2) * Math.cos(ang), cy = ay + oy + bh / 2 + (ox + bw / 2) * Math.sin(ang);
          box = [cx - ew / 2 - P.nPad, cy - eh / 2 - P.nPad * 0.67, cx + ew / 2 + P.nPad, cy + eh / 2 + P.nPad * 0.67];
          if (box[0] < 4 || box[2] > w - 4 || placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue;
          show = true; placed.push(box); count++;
          if (n.side !== side) { n.side = side; n.el.dataset.side = side; }
          n.el.style.transform = `translate(${(cx - bw / 2).toFixed(1)}px, ${(cy - bh / 2).toFixed(1)}px) rotate(${ang.toFixed(3)}rad)`;
          break;
        }
      }
      if (show !== n.on) { n.on = show; n.el.classList.toggle('on', show); }
      // the pin and stem
      if (flags && n.point && show) {
        pos.set([n.wx, g, n.wz, n.wx, top, n.wz], k); k += 6;
        m4.makeTranslation(n.wx, g + 0.004, n.wz); pins.setMatrixAt(i, m4);
      } else pins.setMatrixAt(i, zero);
    });
    for (let j = k; j < pos.length; j++) pos[j] = 0;
    stemGeo.attributes.position.needsUpdate = true; stemGeo.setDrawRange(0, k / 3);
    pins.instanceMatrix.needsUpdate = true; stems.visible = pins.visible = flags;
    if (count !== shownCount) { shownCount = count; emit('names', { count }); }
  }

  // ---------- tilt-shift (Paper Terrain's 12-tap pass, DoF buffer capped at 1.35× DPR) ----------
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const dofMat = new THREE.ShaderMaterial({
    uniforms: { tColor: { value: null }, tDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: camera.near }, uFar: { value: camera.far }, uFocusDist: { value: 10 }, uBlurScale: { value: 1 }, uMaxBlurPx: { value: 7.5 }, uZ0: { value: 0.085 }, uZ1: { value: 0.48 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uRes;
      uniform float uNear, uFar, uFocusDist, uBlurScale, uMaxBlurPx, uZ0, uZ1; varying vec2 vUv;
      float getLinearDepth(vec2 uv) { float z = texture2D(tDepth, uv).r * 2.0 - 1.0; return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear)); }
      void main() {
        float d = getLinearDepth(vUv);
        float coc = smoothstep(uZ0, uZ1, abs(d - uFocusDist) / max(1.0, uFocusDist)) * uBlurScale;
        vec2 texel = 1.0 / uRes; vec3 col = texture2D(tColor, vUv).rgb;
        if (coc > 0.015) {
          float rad = coc * uMaxBlurPx; vec3 acc = col; float wSum = 1.0;
          for (int i = 1; i <= 12; i++) {
            float fi = float(i); vec2 off = vec2(cos(fi * 2.39996323), sin(fi * 2.39996323)) * (sqrt(fi / 12.0) * rad) * texel;
            vec2 suv = clamp(vUv + off, vec2(0.001), vec2(0.999));
            float sd = getLinearDepth(suv);
            float sCoc = smoothstep(uZ0, uZ1, abs(sd - uFocusDist) / max(1.0, uFocusDist)) * uBlurScale;
            float w = (sd < d) ? 1.0 : smoothstep(0.0, 0.12, sCoc + 0.04);
            acc += texture2D(tColor, suv).rgb * w; wSum += w;
          }
          col = acc / wSum;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dofMat));
  let dofRT = null;
  // On top (onTop(mesh)): things read up close in front of everything (the letter, js/map3d/letter-reread.js) skip the
  // tilt-shift's buffer — capped at 1.35× DPR, it left the handwriting soft on a retina screen (the user, 2026-12-13: "not
  // sharp and crisp at all") — and are drawn after it, straight to the screen at its full resolution, lit by the same lights.
  const onTopSet = new Set();
  function drawOnTop() {
    let any = false; for (const o of onTopSet) if (o.visible && o.parent) { any = true; break; }
    if (!any) return;
    const bg = scene.background, ac = renderer.autoClear, su = renderer.shadowMap.autoUpdate, mask = camera.layers.mask;
    scene.background = null; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; camera.layers.set(TOP);
    renderer.clearDepth(); renderer.render(scene, camera);
    scene.background = bg; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = su; camera.layers.mask = mask;
  }
  function syncSize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const dpr = Math.min(1.35, renderer.getPixelRatio()), rw = Math.round(w * dpr), rh = Math.round(h * dpr);
    if (!dofRT || dofRT.width !== rw || dofRT.height !== rh) {
      dofRT?.dispose();
      dofRT = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, samples: 0 });
      dofRT.depthTexture = new THREE.DepthTexture(rw, rh);
      dofMat.uniforms.tColor.value = dofRT.texture; dofMat.uniforms.tDepth.value = dofRT.depthTexture; dofMat.uniforms.uRes.value.set(rw, rh);
    }
  }
  addEventListener('resize', syncSize); // (the engine lives as long as the page)

  let heightT = 0;
  function changed(k) {
    if (k === 'labelMode' || k === 'labelScale' || /^n[A-Z]/.test(k)) styleNames();
    if (k === 'provLines') applySurface();
    if (k === 'eSmooth') smoothLines();
    if (k === 'border' || k === 'bCol' || /^b[A-Z]/.test(k) || k === 'az') styleBorder();
    if (k === 'border') { applySurface(); styleEdge(); updateSkirt(); }
    if (k === 'edgeStyle') updateSkirt();
    if (k === 'cutSmooth') { drawCut(); EDGE = buildEdge(); findStart(); buildBorderField(); updateSkirt(); }
    if (k === 'pencil' || k === 'surface' || k === 'reliefK' || k === 'az' || k === 'alt' || /^r[A-Z]/.test(k)) stylePencil();
    if (/^(rThick|rPress|rGrain|rSoft|rSheen|rDent)$/.test(k)) P.pencil = ''; // a hand-moved knob is no grade any more
    if (k.startsWith('e') && ['engrave', 'eOpacity', 'eInt', 'eIdx', 'eWidth', 'eInk', 'eGroove', 'eTint', 'eLo', 'eHi'].includes(k) || k === 'az') styleEngrave();
    if (k === 'edgeStyle' || k === 'edgeLight') styleEdge();
    if (k === 'lift') piece.position.y = P.lift;
    if (['edge', 'layers', 'lift', 'edgeStyle', 'edgeLight'].includes(k)) P.piece = '';
    if (['surface', 'reliefK', 'names', 'sketchMarks', 'ci', 'contourK', 'surveyNames', 'labelMode'].includes(k) || (P.surface === 'survey' && (k === 'country' || k === 'falloff'))) applySurface();
    if (k === 'falloff') buildMask();
    if (['ve', 'capK', 'country', 'falloff', 'edge', 'layers'].includes(k)) { clearTimeout(heightT); heightT = setTimeout(setHeights, 30); }
    if (k === 'az' || k === 'alt') placeSun();
    if (k === 'sunK') sun.intensity = P.sunK;
    if (k === 'exposure') renderer.toneMappingExposure = P.exposure;
    if (k === 'stackSize') buildStacks();
    if (k === 'stacks') for (const s of STACKS) s.group.visible = !!P.stacks;
    onChange?.(k);
  }

  // ---------- the opening: the flat sheet is there from the first frame → the camera pans and dollies in while the land rises, contours sweeping up → rivers →
  // pencil mountains → names → the photo piles, in trip order. Each phase has a length; P.oOverlap lets them run into each other.
  const PHASES = [['rise', 'oRise'], ['water', 'oWater'], ['pencil', 'oPencil'], ['names', 'oNames']];
  const CAM_FROM = { dolly: () => ({ lx: 0, lz: 0.2, dist: REST.dist * 1.08, elev: 62, azim: 0 }), settle: () => ({ lx: 0, lz: 0, dist: REST.dist * 1.35, elev: 80, azim: 0 }), orbit: () => ({ lx: 0, lz: 0, dist: REST.dist * 1.12, elev: 30, azim: -42 }), fixed: () => ({ ...REST }) };
  let intro = null;
  function playIntro() {
    active = null; dimTo = 0; holo.visible = false;
    if (still) { introAt(Infinity); return; }
    const sp = 1 / P.oSpeed, st = {}, du = {}; let t = (P.oCam === 'dolly' ? 0.05 + Math.max(0, P.oDollyLead) * sp : 0.3);
    for (const [k, key] of PHASES) { du[k] = Math.max(0.05, P[key] * sp); st[k] = t; t += du[k] * (1 - P.oOverlap); }
    const from = (CAM_FROM[P.oCam] || CAM_FROM.settle)(), dolly = P.oCam === 'dolly';
    // the dolly: the camera holds on the whole sheet while the border draws, then pushes in on the north-east;
    // the land starts rising a beat after the push begins, and keeps rising while the camera travels
    let camA = 0, camB = st.names + du.names;
    if (dolly) {
      camA = Math.max(0.05, st.rise - P.oDollyLead / P.oSpeed); camB = camA + P.oDolly / P.oSpeed;
    }
    st.stacks = t;
    const to = dolly ? { ...P.oEnd } : { ...REST };
    intro = { t0: performance.now(), st, du, from, to, camA, camB, cam: true, end: st.stacks + 0.3 + STACKS.length * 0.14 + 0.8, stacked: false };
    for (const s of STACKS) { s.drop = 1; s.dropAt = 0; }
    Object.assign(cam, from); Object.assign(tgt, from);
    introAt(0);
  }
  const ph = (k, t) => clamp01((t - intro.st[k]) / intro.du[k]);
  function introAt(t) { // every revealed thing at time t (s); Infinity = all done
    const U = ENG_U, done = t === Infinity;
    const r = done ? 1 : ph('rise', t);
    const w = done ? 1 : ph('water', t), p = done ? 1 : ph('pencil', t), n = done ? 1 : ph('names', t);
    U.uBRev.value = 2; U.uBPen.value = 0; // the border is on the sheet from the start (no drawing-in)
    const cv = done ? 1 : clamp01(n * 2.5); cardLift = (1 - (1 - (1 - cv) ** 3)) * 0.5; // the place card arrives with the names
    card.box.visible = card.text.visible = card.bar.visible = cv > 0; placeCard();
    const rr = easeInOut(r); if (rr !== rise) { rise = rr; slab.scale.y = Math.max(rise, 1e-4); updateSkirt(); seatStacks(); }
    if (P.oContour === 'sweep') { U.uEngRev.value = done ? 1e5 : minE - 150 + (maxE - minE + 300) * easeInOut(r); U.uEngFade.value = 1; }
    else { U.uEngRev.value = 1e5; U.uEngFade.value = easeInOut(r); }
    U.uTintK.value = easeInOut(r); U.uMapK.value = easeInOut(w); U.uRelRev.value = easeInOut(p);
    nameGate = done ? Infinity : n * NAMES.length;
    if (done) { const was = !!intro; intro = null; for (const s of STACKS) { s.drop = 0; s.dropAt = 0; } if (was) emit('introend'); }
  }
  function introTick(now) {
    const t = (now - intro.t0) / 1000;
    if (intro.cam) { const u = clamp01((t - intro.camA) / (intro.camB - intro.camA)), c = 1 - (1 - u ** 1.25) ** 3; /* gets moving at once, glides to a stop */ for (const k of ['lx', 'lz', 'dist', 'elev', 'azim']) tgt[k] = lerp(intro.from[k], intro.to[k], c); }
    if (!intro.stacked && t >= intro.st.stacks) { intro.stacked = true; STACKS.forEach((s, i) => { s.dropAt = now + i * 140; }); }
    if (t >= intro.end) { const stacks = STACKS.map((s) => [s.drop, s.dropAt]); introAt(Infinity); STACKS.forEach((s, i) => { [s.drop, s.dropAt] = stacks[i]; }); }
    else introAt(t);
  }
  canvas.addEventListener('pointerdown', () => { if (intro && takeOver) intro.cam = false; }); // the visitor takes the camera
  canvas.addEventListener('wheel', () => { if (intro && takeOver) intro.cam = false; }, { passive: true });
  function sideView() { active = null; dimTo = 0; holo.visible = false; Object.assign(tgt, { lx: 0.2, lz: 0.5, dist: 13 * S, elev: 12, azim: -24 }); } // low, from the south-south-west: the whole border's edge in view

  // ---------- go ----------
  placeSun(); applySurface(); styleEdge(); smoothLines(); styleEngrave(); stylePencil(); await slice();
  for (const _ of borderFieldSteps()) await slice();
  styleBorder(); buildStacks(); await slice(); setHeights(); await slice(); syncSize(); styleNames();
  // ---------- at rest: no drawing ----------
  // Every frame the scene is boiled down to one number (a hash): the camera, the canvas size, and for everything visible its place,
  // colour, opacity, textures, geometry and uniforms (rounded far below a pixel, so easing that never quite ends still
  // comes to rest). The same number as the last frame drawn = the same picture: the GPU is left alone (laptop fans and
  // batteries). The page's own things (the stacks, markers) live in the scene, so they are summed up too. Safety net: it
  // still draws once a second, and at once after the GPU context comes back.
  let acc = 0, lastSig = NaN, drawnAt = -1e9, skipped = 0, drawn = 0;
  const put = (x) => { const q = Math.round((+x || 0) * 1e5); acc = Math.imul(acc ^ (q | 0) ^ ((q / 4294967296) | 0), 16777619); }; // (FNV-style hash; ∞ → 0)
  const putV = (v) => {
    if (v == null) return;
    if (typeof v !== 'object') put(v);
    else if (v.isTexture) { put(v.version); put(v.id); }
    else if (v.isColor) { put(v.r); put(v.g); put(v.b); }
    else if (v.elements) { for (const e of v.elements) put(e); }
    else if ('x' in v) { put(v.x); put(v.y); put(v.z); put(v.w); }
  };
  const putM = (m) => {
    put(m.id); put(m.version); put(m.opacity); put(m.visible); putV(m.color); putV(m.emissive);
    putV(m.map); putV(m.alphaMap); putV(m.emissiveMap);
    if (m.uniforms) for (const u of Object.values(m.uniforms)) putV(u?.value);
  };
  function sceneSig() {
    acc = 2166136261 | 0;
    scene.updateMatrixWorld(); if (camera.parent === null) camera.updateMatrixWorld();
    put(canvas.width); put(canvas.height); put(renderer.toneMappingExposure);
    putV(camera.matrixWorld); putV(camera.projectionMatrix);
    scene.traverseVisible((o) => {
      put(o.id); putV(o.matrixWorld);
      if (o.isLight) { put(o.intensity); putV(o.color); }
      if (o.isInstancedMesh) { put(o.count); put(o.instanceMatrix.version); }
      const g = o.geometry;
      if (g) { put(g.id); put(g.drawRange.count); put(g.index?.version); for (const a of Object.values(g.attributes)) put(a.version); }
      if (o.material) for (const m of [].concat(o.material)) putM(m);
    });
    for (const u of Object.values(ENG_U)) putV(u?.value);
    putM(dofMat);
    return acc;
  }
  canvas.addEventListener('webglcontextrestored', () => { lastSig = NaN; });

  let last = performance.now(), frames = 0, fpsT = last, fps = 0;
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05); last = Math.max(last, now); // (a rAF time can be older than the clock read at start())
    // the rise: the country lifts out of the paper, then the stacks drop on in trip order
    if (intro) introTick(now);
    for (const s of STACKS) {
      if (s.dropAt && now >= s.dropAt && s.drop > 0) s.drop = Math.max(0, s.drop - dt * 2.2);
      s.lift = lerp(s.lift, s.liftTo, 1 - Math.exp(-10 * dt));
      const waiting = s.drop > 0 && !(s.dropAt && now >= s.dropAt); // not yet dropped
      s.group.visible = !!P.stacks && !waiting;
      s.group.position.y = s.base + (1 - easeInOut(1 - s.drop)) * 1.2 * S;
      const top = s.prints[0]; if (top) { top.position.y = top.userData.y0 + s.lift * 0.08 * S; top.rotation.x = s.lift * 0.06; }
    }
    // camera easing (Paper Terrain: k = 1 − e^(−9 dt)); keep the look point on the ground
    if (!active) tgt.ly = lookY ? lookY() : heightAt(tgt.lx, tgt.lz) * 0.6 + 0.05 + P.lift; // lookY: a page holding the look point (spike/photo-stacks-3d)
    const k = 1 - Math.exp(-9 * dt);
    for (const key of ['lx', 'ly', 'lz', 'dist', 'elev', 'azim']) cam[key] = lerp(cam[key], tgt[key], k);
    // the room dims while a caption is open, a small lamp lights the stack
    dim = lerp(dim, dimTo, 1 - Math.exp(-7 * dt));
    const gDim = 1 - 0.62 * dim; sun.intensity = P.sunK * gDim; fill.intensity = 0.72 * gDim; amb.intensity = 0.28 * gDim; pinLight.intensity = 0.28 * dim * 4;
    const eR = rad(cam.elev), aR = rad(cam.azim), hr = cam.dist * Math.cos(eR);
    camera.position.set(cam.lx + Math.sin(aR) * hr, cam.ly + cam.dist * Math.sin(eR), cam.lz + Math.cos(aR) * hr);
    camera.lookAt(cam.lx, cam.ly, cam.lz);
    emit('frame', { now, dt }); // a page's own things in the scene follow the camera here, before the render
    if (active) {
      capProg = Math.min(1, capProg + dt / 0.9);
      drawCaption(`${active.title}  ×${active.n}`, capProg);
      const y = active.base + active.prints.length * T * 1.15 + P.lift;
      holo.position.set(active.wx, y, active.wz); holo.rotation.y = aR; holo.visible = true;
      holo.scale.setScalar(clamp(camera.position.distanceTo(holo.position) / 4.75, 0.72, 3.6));
      pinLight.position.set(active.wx, y + 0.24 * S, active.wz);
    }
    if (P.dof) {
      const fd = focusAt ? focusAt() : null; // a page can pull focus to something else (a hovered stack)
      dofMat.uniforms.uFocusDist.value = fd ?? cam.dist;
      dofMat.uniforms.uZ0.value = P.dofNear; dofMat.uniforms.uZ1.value = Math.max(P.dofNear + 0.01, P.dofFar); dofMat.uniforms.uMaxBlurPx.value = P.dofBlur;
      dofMat.uniforms.uBlurScale.value = 1 - THREE.MathUtils.smoothstep(cam.elev, 58, 88); // sharp from straight above
    }
    const sig = lazy ? sceneSig() + (P.dof ? 1 : 0) : NaN;
    if (sig === lastSig && now - drawnAt < 1000) skipped++;
    else {
      lastSig = sig; drawnAt = now; drawn++;
      if (P.dof) { renderer.setRenderTarget(dofRT); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); drawOnTop(); }
      else { camera.layers.enable(TOP); renderer.render(scene, camera); camera.layers.disable(TOP); }
    }
    placeNames();
    if (++frames >= 30) { fps = Math.round((frames * 1000) / (now - fpsT)); fpsT = now; frames = 0; emit('fps', { fps, text: `${GX}×${GZ} slab · ${STACKS.length} stacks · ${fps} fps` }); }
    tickSite(now);
  }


  // ---------- for the site: start/stop, the view, events, the stacks as the trip's stops ----------
  // The view, as the flat map's two-state zoom: home = where the opening ends (P.oEnd, the north-east, the photos) ·
  // leaned in (closer, or at a stack) — and one more step out, the whole sheet (REST). "Zoomed" = closer than home.
  // One step back = Esc: a stack or leaned in → home, and no further (the whole sheet only by the page's own button). Double click = zoom in there.
  let running = false, lookY = null, focusAt = null, nameAt = null;
  function start() { if (running) return; running = true; last = performance.now(); renderer.setAnimationLoop(frame); }
  function stop() { running = false; renderer.setAnimationLoop(null); }
  function pose() { playIntro(); frame(performance.now()); } // the opening's first frame, rendered once (the clock restarts at play)
  // warm(): before the first frame, compile every shader without waiting on it (KHR_parallel_shader_compile) and send the
  // textures to the GPU one at a time, letting frames through — else the first frame stalls the page for ~150 ms.
  // Call it once the scene is complete (the page's own stacks added); the shadow pass still compiles on the first frame.
  async function warm() {
    sliceAt = performance.now();
    const target = P.dof ? dofRT : null, was = renderer.getRenderTarget();
    renderer.setRenderTarget(target); const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(was);
    await slice();
    await renderer.compileAsync(postScene, postCam);
    const texs = new Set();
    const add = (t) => { if (t?.isTexture && !t.isRenderTargetTexture && !t.isDepthTexture) texs.add(t); };
    scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) { add(v); } for (const m of [].concat(o.material || [])) for (const u of Object.values(m.uniforms || {})) add(u?.value); });
    for (const u of Object.values(ENG_U)) add(u?.value);
    for (const t of texs) { renderer.initTexture(t); await slice(); }
    await ready;
  }
  const isIn = () => !!active || tgt.dist < P.oEnd.dist * 0.85;
  const leave = () => { const was = active; active = null; dimTo = 0; holo.visible = false; if (intro) intro.cam = false; if (was) emit('photostop', { layer: null }); };
  function home() { leave(); Object.assign(tgt, { ...P.oEnd }); }
  function whole() { leave(); Object.assign(tgt, restAt()); }
  function leanIn() { leave(); tgt.dist = P.oEnd.dist * 0.6; tgt.elev = Math.min(tgt.elev, P.oEnd.elev + 8); }
  const view = () => (isIn() ? home() : leanIn());
  // Esc: back to home, never on out to the whole sheet (the user, 2026-12-11); also from a view dragged or turned away at home's distance
  const awayFromHome = () => Math.hypot(tgt.lx - P.oEnd.lx, tgt.lz - P.oEnd.lz) > 0.25 || Math.abs(tgt.azim - P.oEnd.azim) > 2 || Math.abs(tgt.elev - P.oEnd.elev) > 2;
  function stepBack() { if (isIn() || awayFromHome()) home(); }
  // stops = the trip (frame-controls.js tripCtl): one per stack in photos.json order, each with its stack, centre() and deal()
  const STOPS = STACKS.map((st, i) => ({ s: st.s, centre: () => i, deal: () => { if (intro) intro.cam = false; if (STACKS[i]) focus(STACKS[i]); } }));
  function stopOf(st) { return STOPS[STACKS.indexOf(st)] || null; }
  class Pt { constructor(x, y) { this.x = x; this.y = y; } divideBy(k) { return new Pt(this.x / k, this.y / k); } distanceTo(p) { return Math.hypot(p.x - this.x, p.y - this.y); } }
  const vp = new THREE.Vector3();
  const on = (types, fn) => { for (const t of types.split(/\s+/)) (listeners[t] ||= []).push(fn); return api.map; };
  const off = (types, fn) => { for (const t of types.split(/\s+/)) listeners[t] = (listeners[t] || []).filter((f) => f !== fn); return api.map; };
  // moving / settled, as Leaflet's zoomstart · moveend · zoomend (the frame's trip listens to these)
  let wasMoving = false, lastDist = tgt.dist, wasIn = null;
  function tickSite() {
    if (Math.abs(tgt.dist - lastDist) > lastDist * 0.01) emit('zoomstart');
    lastDist = tgt.dist;
    const moving = Math.abs(cam.dist - tgt.dist) > tgt.dist * 0.003 || Math.abs(cam.lx - tgt.lx) > 0.004 || Math.abs(cam.lz - tgt.lz) > 0.004 || Math.abs(cam.elev - tgt.elev) > 0.2 || Math.abs(cam.azim - tgt.azim) > 0.2;
    if (wasMoving && !moving) { emit('moveend'); emit('zoomend'); }
    wasMoving = moving;
    const nowIn = isIn(); if (nowIn !== wasIn) { wasIn = nowIn; emit('zoomed', { zoomed: nowIn }); }
  }
  const api = {
    P, THREE, renderer, scene, camera, cam, tgt, REST, STACKS, NAMES, stops: STOPS,
    // the subset of Leaflet's map that js/map/frame-controls.js uses (zoom 1 = in, 0 = the whole sheet)
    map: {
      on, off, fire: emit,
      getZoom: () => (isIn() ? 1 : 0), getMaxZoom: () => 1,
      getSize: () => new Pt(canvas.clientWidth, canvas.clientHeight),
      latLngToContainerPoint(i) { const st = STACKS[i]; if (!st) return new Pt(-1e4, -1e4); vp.set(st.wx, st.base + P.lift, st.wz).project(camera); return new Pt(((vp.x + 1) / 2) * canvas.clientWidth, ((1 - vp.y) / 2) * canvas.clientHeight); },
    },
    on, off, start, stop, pose, warm, slice, playIntro, get skipped() { return skipped; }, get drawn() { return drawn; }, introAt, get intro() { return intro; }, get active() { return active; }, get running() { return running; },
    focus, back, home, whole, zoomAt, groundAt, leanIn, view, stepBack, isIn, topView, sideView, changed,
    // for a page that puts its own things on the land (spike/photo-stacks-3d.html): the ground, the projection, the look point
    canvas, piece, geo, S, heightAt, toWorld, onLand, setLookY: (fn) => { lookY = fn; }, setFocus: (fn) => { focusAt = fn; }, getFocus: () => focusAt, onTop: (mesh) => { mesh.layers.set(TOP); onTopSet.add(mesh); }, setNameAt: (fn) => { nameAt = fn; }, // nameAt(n) → null or { x, y (css px), sides: 'blr' }
    room: (v, at) => { if (active) return; dimTo = v; if (at) pinLight.position.copy(at); }, // dim the room, a small lamp at `at`
    // for what lies on the table round the country (js/map3d/surround.js): the table itself and the cut, in world x/z
    floor, edge: () => EDGE,

    buildMask, setHeights, styleEdge, syncSize,
    PENCILS, BORDERS, BCOLS, NAME_FONTS, NAME_INKS, NAME_CASES, NAME_APPEARS,
  };
  return api;
}
