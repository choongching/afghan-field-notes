// The sheet itself: one paper layer over the whole page (map, terrain, lettering, notes), under the buttons.
// See research/paper-texture.md for why it is built this way. In short:
//   - Procedural and seeded, rendered once to seamless canvas tiles (never a live SVG filter over the screen).
//   - A height field (tooth + fibres) lit by a raking light (direction is a knob), plus a broad
//     low-frequency mottle (tone + warmth). Both are mid-grey-centred and blended soft-light: 0.5 = no change.
//   - It is stuck to the map, not the screen: it pans with the drawing (no "shower-door" sliding), and the
//     fine tooth uses a two-octave "dynamic canvas" (Cunzi et al. 2003) so zooming in feels like leaning in to
//     the paper while the grain stays the same size on screen. The broad mottle simply scales with the map.
//   - ?paper opens a tuning panel; tweaks persist in localStorage (only with ?paper) and "copy" gives the JSON
//     to paste into PAPER_DEFAULTS.

import { rng } from '../engine.js';

// tuned by the user in ?paper (2026-12-04)
export const PAPER_DEFAULTS = {
  strength: 1,     // how much of the paper shows overall (layer opacity)
  rough: 0.99,       // depth of the fine tooth
  grain: 0.85,          // size of the tooth (1 ≈ 2.4 px cells)
  relief: 0.5,      // how strongly the light rakes the surface (bump lighting)
  light: 184,        // where the light comes from, compass degrees (0 = north, 184 = from the south)
  lightHeight: 52,   // light elevation in degrees: low = raking, more texture
  fibres: 1.37,      // cellulose fibres lying in the sheet
  mottle: 0.4,       // broad cloudy unevenness in the paper's tone
  mottleSize: 1.65,     // size of the mottle blotches
  warmth: 0.81,      // age tint in the mottle ("too yellow" was rejected once — this was the user's own pick)
  blend: 'soft-light',
};
export const PAPER_KNOBS = [
  ['strength', 'Strength', 0, 1, 0.01],
  ['rough', 'Roughness (tooth)', 0, 1.5, 0.01],
  ['grain', 'Grain size', 0.5, 3, 0.05],
  ['relief', 'Surface relief', 0, 1.5, 0.01],
  ['light', 'Light direction', 0, 360, 1],
  ['lightHeight', 'Light height', 8, 80, 1],
  ['fibres', 'Fibres', 0, 1.5, 0.01],
  ['mottle', 'Mottle (broad)', 0, 1.5, 0.01],
  ['mottleSize', 'Mottle size', 0.3, 3, 0.05],
  ['warmth', 'Warmth', 0, 1, 0.01],
];
const BLENDS = ['soft-light', 'overlay', 'hard-light'];

const TOOTH_PX = 512; // css px of one tooth tile
const MOTTLE_PX = 1400; // css px of one mottle tile at the whole-map view (× mottleSize)
const OCTAVE = 3; // dynamic-canvas octave = the map's one zoom jump (1× ↔ 3×)

// ---------- periodic value noise (tiles seamlessly) ----------
function lattice(n, r) { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r() * 2 - 1; return a; }
function noiseInto(out, N, cells, amp, r) {
  const n = Math.max(1, Math.round(cells)), a = lattice(n, r), k = n / N;
  for (let y = 0; y < N; y++) {
    const gy = y * k, yi = Math.floor(gy), fy = gy - yi, sy = fy * fy * (3 - 2 * fy);
    const y0 = (yi % n) * n, y1 = ((yi + 1) % n) * n;
    for (let x = 0; x < N; x++) {
      const gx = x * k, xi = Math.floor(gx), fx = gx - xi, sx = fx * fx * (3 - 2 * fx);
      const x0 = xi % n, x1 = (xi + 1) % n;
      const top = a[y0 + x0] + (a[y0 + x1] - a[y0 + x0]) * sx, bot = a[y1 + x0] + (a[y1 + x1] - a[y1 + x0]) * sx;
      out[y * N + x] += (top + (bot - top) * sy) * amp;
    }
  }
}
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Fibres: short, slightly curved strokes drawn 3×3 times so they wrap around the tile edges.
function fibreField(N, scale, r) {
  const c = canvasOf(N, N), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.lineCap = 'round';
  const count = Math.round(700 * (N / scale / TOOTH_PX) ** 2);
  for (let i = 0; i < count; i++) {
    const x = r() * N, y = r() * N, a = r() * Math.PI, len = (5 + r() ** 2 * 26) * scale, bend = (r() - 0.5) * len * 0.5;
    const dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
    g.strokeStyle = `rgba(255,255,255,${(0.25 + r() * 0.5).toFixed(2)})`;
    g.lineWidth = (0.5 + r() * 0.7) * scale;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      g.beginPath(); g.moveTo(x - dx + ox, y - dy + oy);
      g.quadraticCurveTo(x + ox - dy / len * bend * 2, y + oy + dx / len * bend * 2, x + dx + ox, y + dy + oy); g.stroke();
    }
  }
  const px = g.getImageData(0, 0, N, N).data, f = new Float32Array(N * N);
  for (let i = 0; i < f.length; i++) f[i] = px[i * 4] / 255;
  return f;
}

// The tooth tile: lit height field (tooth + fibres) + a little albedo from the same bumps.
export function toothTile(o, dpr = 1) {
  const N = Math.round(TOOTH_PX * dpr), r = rng('paper|tooth');
  const cells = TOOTH_PX / (2.4 * o.grain);
  const tooth = new Float32Array(N * N);
  noiseInto(tooth, N, cells, 0.6, r);
  noiseInto(tooth, N, cells * 2, 0.3, r);
  noiseInto(tooth, N, cells / 3, 0.35, r);
  const fib = o.fibres > 0 ? fibreField(N, dpr * Math.sqrt(o.grain), rng('paper|fibres')) : null;
  const h = new Float32Array(N * N);
  for (let i = 0; i < h.length; i++) h[i] = tooth[i] * o.rough + (fib ? fib[i] * o.fibres * 0.9 : 0);
  // light: compass azimuth (0 = north = screen up), elevation above the sheet
  const az = (o.light * Math.PI) / 180, el = (o.lightHeight * Math.PI) / 180;
  const Lx = Math.sin(az) * Math.cos(el), Ly = -Math.cos(az) * Math.cos(el), Lz = Math.sin(el);
  const K = o.relief * 2.2 * dpr / Math.sqrt(o.grain); // slope gain: same look at any dpr / grain size
  const img = new ImageData(N, N), d = img.data;
  for (let y = 0; y < N; y++) {
    const up = ((y - 1 + N) % N) * N, dn = ((y + 1) % N) * N, row = y * N;
    for (let x = 0; x < N; x++) {
      const l = (x - 1 + N) % N, rt = (x + 1) % N;
      const gx = (h[row + rt] - h[row + l]) * 0.5 * K, gy = (h[dn + x] - h[up + x]) * 0.5 * K;
      const shade = (-gx * Lx - gy * Ly + Lz) / Math.sqrt(gx * gx + gy * gy + 1) - Lz; // 0 on flat paper
      const albedo = tooth[row + x] * o.rough * 0.07 + (fib ? fib[row + x] * o.fibres * 0.06 : 0);
      const v = Math.max(0, Math.min(255, 128 + (shade * 0.95 + albedo) * 255));
      const i = (row + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
  }
  const c = canvasOf(N, N); c.getContext('2d').putImageData(img, 0, 0);
  return c;
}

// The mottle tile: broad, soft unevenness in the sheet's tone, with a hint of age-warmth in the darker clouds.
export function mottleTile(o) {
  const N = 160, r = rng('paper|mottle'), m = new Float32Array(N * N);
  noiseInto(m, N, 3, 0.55, r); noiseInto(m, N, 6, 0.3, r); noiseInto(m, N, 13, 0.15, r);
  const img = new ImageData(N, N), d = img.data;
  for (let i = 0; i < m.length; i++) {
    const v = 0.5 + m[i] * o.mottle * 0.2, t = o.warmth * (0.025 + 0.05 * Math.max(0, -m[i]));
    d[i * 4] = Math.round(255 * Math.min(1, v + t)); d[i * 4 + 1] = Math.round(255 * (v + t * 0.25)); d[i * 4 + 2] = Math.round(255 * Math.max(0, v - t * 1.3)); d[i * 4 + 3] = 255;
  }
  const c = canvasOf(N, N); c.getContext('2d').putImageData(img, 0, 0);
  return c;
}

const toUrl = (c) => new Promise((res) => c.toBlob((b) => res(URL.createObjectURL(b)), 'image/png'));

// cubic-bezier(0,0,.25,1): Leaflet's zoom transition, so the paper moves with the drawing
function leafletEase(t) {
  const x1 = 0, y1 = 0, x2 = 0.25, y2 = 1;
  const bx = (s) => 3 * x1 * s * (1 - s) ** 2 + 3 * x2 * s * s * (1 - s) + s ** 3, by = (s) => 3 * y1 * s * (1 - s) ** 2 + 3 * y2 * s * s * (1 - s) + s ** 3;
  let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (bx(mid) < t) lo = mid; else hi = mid; }
  return by((lo + hi) / 2);
}

// mountPaper({ tune }) → { options, render, update, ready, attach }
// The sheet is there from the first frame — over the preloader and the whole overture (ink drop, title, journal) —
// before the map exists: until attach() it is simply fixed to the screen. attach(map, { anchor, refZoom }) then
// sticks it to the map without moving it: the grain stays exactly where it is on screen, and from there pans and
// zooms with the drawing. (The map is at its whole-map view while the overture plays; the fly-in is a CSS transform
// on the stage, which the sheet ignores — it is the page the map lands on.)
// `ready` resolves once the first tiles are in (the overture waits for it, so its first frame already has the paper).
export function mountPaper({ tune = false } = {}) {
  const KEY = 'fieldnotes-paper';
  let saved = {};
  if (tune) try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
  const o = { ...PAPER_DEFAULTS, ...saved };
  const mk = (cls) => { const el = document.createElement('div'); el.className = `paper-layer ${cls}`; el.setAttribute('aria-hidden', 'true'); document.body.append(el); return el; };
  const mottleEl = mk('pl-mottle'), toothA = mk('pl-tooth'), toothB = mk('pl-tooth');
  let toothUrl = '', mottleUrl = '', anim = null;

  // place the layers for a view: anchor's screen position p, map scale s (relative to the whole-map view)
  function place(p, s) {
    const u = Math.log(Math.max(s, 1e-6)) / Math.log(OCTAVE), f = u - Math.floor(u);
    const sizeA = TOOTH_PX * OCTAVE ** f, sizeB = sizeA / OCTAVE;
    const wB = f * f * (3 - 2 * f), op = o.strength;
    toothA.style.cssText = `background-size:${sizeA}px;background-position:${p.x}px ${p.y}px;opacity:${(op * (1 - wB)).toFixed(3)}`;
    toothB.style.cssText = `background-size:${sizeB}px;background-position:${p.x}px ${p.y}px;opacity:${(op * wB).toFixed(3)}`;
    const ms = MOTTLE_PX * o.mottleSize * s;
    mottleEl.style.cssText = `background-size:${ms}px;background-position:${p.x}px ${p.y}px;opacity:${op}`;
    for (const el of [toothA, toothB]) { el.style.backgroundImage = toothUrl ? `url(${toothUrl})` : 'none'; el.style.mixBlendMode = o.blend; }
    mottleEl.style.backgroundImage = mottleUrl ? `url(${mottleUrl})` : 'none'; mottleEl.style.mixBlendMode = o.blend;
  }
  // before attach(): fixed to the screen, at the whole-map scale
  let now = () => [{ x: 0, y: 0 }, 1];
  const update = () => { if (!anim) place(...now()); };

  function attach(map, { anchor, refZoom }) {
    const scale = (z) => 2 ** (z - refZoom());
    // where the anchor sits on screen now vs. where the sheet's origin is: keep that offset (in whole-map px) for good
    const p = map.latLngToContainerPoint(anchor), s = scale(map.getZoom());
    const off = { x: -p.x / s, y: -p.y / s };
    const at = (pt, sc) => ({ x: pt.x + off.x * sc, y: pt.y + off.y * sc });
    now = () => { const sc = scale(map.getZoom()); return [at(map.latLngToContainerPoint(anchor), sc), sc]; };
    map.on('move zoom viewreset resize', update);
    map.on('zoomanim', (e) => {
      const [p0, s0] = now();
      const s1 = scale(e.zoom), p1 = at(map.layerPointToContainerPoint(map._latLngToNewLayerPoint(anchor, e.zoom, e.center)), s1);
      const t0 = performance.now(), id = {};
      anim = id;
      const step = (t) => {
        if (anim !== id) return;
        const k = leafletEase(Math.min(1, (t - t0) / 250));
        place({ x: p0.x + (p1.x - p0.x) * k, y: p0.y + (p1.y - p0.y) * k }, s0 + (s1 - s0) * k); // CSS interpolates scale linearly too
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    map.on('zoomend', () => { anim = null; update(); });
    update();
  }

  let busy = false, again = null;
  async function render(dpr = Math.min(2, devicePixelRatio || 1)) {
    if (busy) { again = dpr; return; }
    busy = true;
    const old = [toothUrl, mottleUrl];
    toothUrl = await toUrl(toothTile(o, dpr));
    mottleUrl = await toUrl(mottleTile(o));
    old.forEach((u) => u && URL.revokeObjectURL(u));
    update();
    busy = false;
    if (again) { const d = again; again = null; render(d); }
  }
  const ready = render();
  if (tune) tunePanel(o, { render, update, save: () => localStorage.setItem(KEY, JSON.stringify(diff(o))) });
  return { options: o, render, update, ready, attach };
}

const diff = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => PAPER_DEFAULTS[k] !== v));

// ?paper — sliders for every knob. Dragging re-renders at 1× for speed; letting go renders sharp.
function tunePanel(o, { render, update, save }) {
  const box = document.createElement('div'); box.className = 'paper-tune';
  const h = document.createElement('div'); h.className = 'pt-head'; h.textContent = 'Paper';
  const fold = document.createElement('button'); fold.type = 'button'; fold.textContent = '–'; fold.title = 'Fold';
  fold.onclick = () => { box.classList.toggle('folded'); fold.textContent = box.classList.contains('folded') ? '+' : '–'; };
  h.append(fold); box.append(h);
  const inputs = {};
  let t = 0;
  for (const [key, label, min, max, step] of PAPER_KNOBS) {
    const row = document.createElement('label'), name = document.createElement('span'), val = document.createElement('output'), inp = document.createElement('input');
    name.textContent = label; Object.assign(inp, { type: 'range', min, max, step, value: o[key] }); val.textContent = o[key];
    const live = key === 'strength'; // opacity only: no re-render needed
    inp.oninput = () => {
      o[key] = +inp.value; val.textContent = inp.value; save();
      if (live) return update();
      clearTimeout(t); t = setTimeout(() => render(1), 40);
    };
    inp.onchange = () => { if (!live) render(); };
    inputs[key] = [inp, val];
    row.append(name, val, inp); box.append(row);
  }
  const row = document.createElement('label'), name = document.createElement('span'), sel = document.createElement('select');
  name.textContent = 'Blend';
  for (const b of BLENDS) { const op = document.createElement('option'); op.value = op.textContent = b; sel.append(op); }
  sel.value = o.blend; sel.onchange = () => { o.blend = sel.value; save(); update(); };
  row.append(name, sel); box.append(row);
  const btns = document.createElement('div'); btns.className = 'pt-btns';
  const reset = document.createElement('button'), copy = document.createElement('button'), off = document.createElement('button');
  reset.type = copy.type = off.type = 'button';
  reset.textContent = 'Reset'; copy.textContent = 'Copy settings'; off.textContent = 'Hide paper';
  reset.onclick = () => {
    Object.assign(o, PAPER_DEFAULTS); save();
    for (const [k, [inp, val]] of Object.entries(inputs)) { inp.value = o[k]; val.textContent = o[k]; }
    sel.value = o.blend; render();
  };
  copy.onclick = async () => {
    const txt = JSON.stringify(Object.fromEntries(Object.keys(PAPER_DEFAULTS).map((k) => [k, o[k]])));
    try { await navigator.clipboard.writeText(txt); copy.textContent = 'Copied ✓'; } catch { copy.textContent = 'Copy failed'; console.log(txt); }
    setTimeout(() => { copy.textContent = 'Copy settings'; }, 1600);
  };
  off.onclick = () => { const hid = document.body.classList.toggle('paper-off'); off.textContent = hid ? 'Show paper' : 'Hide paper'; };
  btns.append(reset, copy, off); box.append(btns);
  document.body.append(box);
}
