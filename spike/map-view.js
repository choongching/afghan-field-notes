// spike/map-view.html — tune the map's home view over the live site.
// The site runs in the iframe with ?view=zoom,x,y,close; knobs move it live through window.__view (js/site.js).
// Your pick → VIEW_DEFAULTS in js/map/home-view.js.
import { VIEW_DEFAULTS, clampView } from '../js/map/home-view.js';
import { createGeo } from '../js/map/geo.js';

const $ = (id) => document.getElementById(id);
const FRAME = { w: 2000, h: 1300 };
const KEY = 'fieldnotes-view-spike';

const PRESETS = [
  ['The site now', { ...VIEW_DEFAULTS }],
  ['Whole map (before)', { zoom: 1, x: 1000, y: 650, close: 3 }],
  ['Your circle', { zoom: 1.45, x: 1258, y: 516, close: 3 }],
  ['The photos', null], // fitted to the stops, filled in once photos.json is in
  ['North, closer', { zoom: 1.7, x: 1280, y: 450, close: 3.4 }],
];

let state = clampView({ ...VIEW_DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') });
let screen = localStorage.getItem(`${KEY}-screen`) || 'fill';
const site = $('site'), vp = $('vp'), stage = $('stage');
const win = () => site.contentWindow;
const live = () => win()?.__view;

// ---- the frame: the live site at a chosen screen size, scaled to fit the stage ----
function siteUrl(full = false) {
  const v = [state.zoom, Math.round(state.x), Math.round(state.y), state.close].join(',');
  return `../index.html?${full ? '' : 'nooverture&'}nomusic&view=${v}`;
}
function layoutVp() {
  const sw = stage.clientWidth - 40, sh = stage.clientHeight - 50;
  let w = sw, h = sh, k = 1;
  if (screen !== 'fill') { [w, h] = screen.split('x').map(Number); k = Math.min(1, sw / w, sh / h); }
  Object.assign(vp.style, { width: `${w}px`, height: `${h}px`, transform: `translate(-50%, -50%) scale(${k})` });
  $('vpTag').textContent = `${w} × ${h}${k < 1 ? ` · shown at ${Math.round(k * 100)}%` : ''}`;
  $('vpTag').style.transform = `scale(${1 / k})`; $('vpTag').style.transformOrigin = '0 100%';
}
function load(full = false) { site.src = siteUrl(full); }

// ---- knobs ----
const KNOBS = { zoom: (v) => `${v.toFixed(2)}×`, x: (v) => Math.round(v), y: (v) => Math.round(v), close: (v) => `${v.toFixed(2)}×` };
function render() {
  for (const k of Object.keys(KNOBS)) { $(`k-${k}`).value = state[k]; $(`o-${k}`).textContent = KNOBS[k](state[k]); }
  $('closeNote').textContent = `× the whole map (3 = how it was) · ${(state.close / state.zoom).toFixed(2)}× closer than home`;
  const line = `export const VIEW_DEFAULTS = { zoom: ${+state.zoom.toFixed(2)}, x: ${Math.round(state.x)}, y: ${Math.round(state.y)}, close: ${+state.close.toFixed(2)} };`;
  $('out').textContent = `// js/map/home-view.js\n${line}\n\n// or try it on the site:\n/?view=${+state.zoom.toFixed(2)},${Math.round(state.x)},${Math.round(state.y)},${+state.close.toFixed(2)}`;
  drawMini();
}
let saveT = 0;
function set(o, push = true) {
  state = clampView({ ...state, ...o });
  if (push) live()?.set(state);
  render();
  clearTimeout(saveT); saveT = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(state)), 200);
}
for (const k of Object.keys(KNOBS)) $(`k-${k}`).addEventListener('input', (e) => set({ [k]: +e.target.value }));

// ---- the sheet: outline plate + stops + the home box ----
const cv = $('miniCv'), cx = cv.getContext('2d');
const plate = new Image(); plate.src = '../tiles/intro/outline.webp'; plate.onload = () => drawMini();
let stops = [];
function viewBox() {
  // what the iframe's screen shows at home, in map px (same maths as site.js: fit × 0.96, then × zoom)
  const w = win()?.innerWidth || vp.clientWidth, h = win()?.innerHeight || vp.clientHeight;
  const s = 0.96 * Math.min(w / FRAME.w, h / FRAME.h) * state.zoom;
  const c = (live() && !isIn() && live().center()) || state;
  return { x: c.x - w / s / 2, y: c.y - h / s / 2, w: w / s, h: h / s, cx: c.x, cy: c.y };
}
function drawMini() {
  const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
  if (!r.width) return;
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
  const k = cv.width / FRAME.w;
  cx.fillStyle = '#ebe7dd'; cx.fillRect(0, 0, cv.width, cv.height);
  if (plate.complete && plate.naturalWidth) cx.drawImage(plate, 0, 0, cv.width, cv.height);
  for (const [x, y] of stops) { cx.fillStyle = '#1aa0b4'; cx.beginPath(); cx.arc(x * k, y * k, 2.6 * d, 0, 7); cx.fill(); }
  const b = viewBox();
  cx.fillStyle = 'rgb(55 51 46 / .18)'; // dim what home leaves out
  cx.beginPath(); cx.rect(0, 0, cv.width, cv.height); cx.rect(b.x * k, b.y * k, b.w * k, b.h * k); cx.fill('evenodd');
  cx.strokeStyle = '#b8432f'; cx.lineWidth = 1.6 * d; cx.strokeRect(b.x * k, b.y * k, b.w * k, b.h * k);
  cx.beginPath(); cx.arc(b.cx * k, b.cy * k, 3 * d, 0, 7); cx.stroke();
  if (Math.hypot(b.cx - state.x, b.cy - state.y) > 2) { // the site holds the view inside the sheet's edge
    cx.setLineDash([3 * d, 3 * d]); cx.beginPath(); cx.arc(state.x * k, state.y * k, 5 * d, 0, 7); cx.stroke(); cx.setLineDash([]);
  }
}
const mini = $('mini');
let drag = null;
mini.addEventListener('pointerdown', (e) => {
  const r = mini.getBoundingClientRect(), k = r.width / FRAME.w;
  const p = { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }, b = viewBox();
  const inside = p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;
  if (!inside) set({ x: p.x, y: p.y }); // click outside the box = centre there
  drag = { sx: e.clientX, sy: e.clientY, x0: inside ? b.cx : p.x, y0: inside ? b.cy : p.y, k };
  mini.setPointerCapture(e.pointerId); mini.classList.add('drag');
});
mini.addEventListener('pointermove', (e) => { if (drag) set({ x: drag.x0 + (e.clientX - drag.sx) / drag.k, y: drag.y0 + (e.clientY - drag.sy) / drag.k }); });
mini.addEventListener('pointerup', () => { drag = null; mini.classList.remove('drag'); });
mini.addEventListener('wheel', (e) => { e.preventDefault(); set({ zoom: +(state.zoom * Math.exp(-e.deltaY * 0.0015)).toFixed(3) }); }, { passive: false });

// ---- buttons ----
const isIn = () => !!win()?.document?.documentElement.classList.contains('zoomed');
$('toggle').addEventListener('click', () => { const v = live(); if (!v) return; if (isIn()) v.home(); else v.closeUp(); });
setInterval(() => { $('toggle').textContent = isIn() ? 'Back to home' : 'Lean in'; }, 300);
$('take').addEventListener('click', () => { const c = live()?.center(); if (c) set({ x: c.x, y: c.y }); });
$('replay').addEventListener('click', () => load(false));
$('replayFull').addEventListener('click', () => load(true));
$('reset').addEventListener('click', () => set({ ...VIEW_DEFAULTS }));
$('copy').addEventListener('click', async () => {
  const line = $('out').textContent.split('\n')[1];
  try { await navigator.clipboard.writeText(line); $('copied').textContent = 'copied'; } catch { $('copied').textContent = 'select it below'; }
  setTimeout(() => { $('copied').textContent = ''; }, 1600);
});
$('screen').value = screen;
$('screen').addEventListener('change', (e) => { screen = e.target.value; localStorage.setItem(`${KEY}-screen`, screen); layoutVp(); load(false); });
addEventListener('resize', () => { layoutVp(); drawMini(); });

function presetButtons() {
  const row = $('presets'); row.textContent = '';
  for (const [name, v] of PRESETS) {
    if (!v) continue;
    const b = document.createElement('button'); b.textContent = name;
    b.addEventListener('click', () => set(v));
    row.append(b);
  }
}

// ---- stops (real places through the drawing's own warp) + "The photos" preset ----
(async () => {
  try {
    const [meta, { stacks }] = await Promise.all([fetch('../tiles/map.json').then((r) => r.json()), fetch('../data/photos.json').then((r) => r.json())]);
    const geo = createGeo({ seed: meta.seed, flaws: true });
    stops = stacks.filter((s) => s.precision !== 'hidden' && Number.isFinite(+s.lon) && Number.isFinite(+s.lat)).map((s) => geo.toMap([+s.lon, +s.lat]));
    if (stops.length) {
      const xs = stops.map((p) => p[0]), ys = stops.map((p) => p[1]);
      const x0 = Math.min(...xs) - 140, x1 = Math.max(...xs) + 140, y0 = Math.min(...ys) - 140, y1 = Math.max(...ys) + 140; // room for the piles
      const w = win()?.innerWidth || 1440, h = win()?.innerHeight || 860, fit = 0.96 * Math.min(w / FRAME.w, h / FRAME.h);
      const zoom = Math.min(w / ((x1 - x0) * fit), h / ((y1 - y0) * fit));
      PRESETS.find((p) => p[0] === 'The photos')[1] = { zoom: +zoom.toFixed(2), x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2), close: Math.max(3, +(zoom * 1.8).toFixed(2)) };
    }
  } catch (e) { console.warn('stops', e); }
  presetButtons(); drawMini();
})();

// the box follows the site (panning, clamping at the edge, a resize)
site.addEventListener('load', () => { const w = win(); w?.addEventListener('resize', drawMini); setTimeout(drawMini, 1500); });
setInterval(() => { if (drag || !live()) return; drawMini(); }, 500);

presetButtons();
layoutVp();
render();
load(false);
