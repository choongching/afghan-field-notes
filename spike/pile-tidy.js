// Pile spike: only the photo stacks, each in every state side by side, on a bare sheet.
//   columns: at rest (hover it by hand) · lifted (held up, as on hover) · falling back (lift → drop on a loop) · dealt out
//   rows:    the stops you tick (default: one of each pile size, biggest first)
// The piles are the site's own: addPhotoPrints() from js/map/photos.js with css/photos.css, on a small Leaflet sheet.
// .restack(pile knobs) lays every pile out again, .lift(lift knobs) sets the hover lift. Settings persist in
// localStorage; "Copy settings" gives PILE_DEFAULTS + LIFT_DEFAULTS for js/map/photos.js.
import { addPhotoPrints, PILE_DEFAULTS, LIFT_DEFAULTS } from '../js/map/photos.js';

const KEY = 'fieldnotes-piletidy-v2';
const PILES = {
  site: { label: 'On the site', note: 'your pick (PILE_DEFAULTS)', o: { ...PILE_DEFAULTS } },
  now: { label: 'Old piles', note: 'before: odd angles, all edges', o: { mode: 'scatter', tilt: 30, minTilt: 8, spread: 12, step: 0.8, show: 99, fit: 0, top: 1, side: 'random' } },
  neat: { label: 'Neat pile', note: 'small tilts, 3 edges show', o: { mode: 'scatter', tilt: 8, minTilt: 4, spread: 4.5, step: 0.5, show: 3, fit: 0.5, top: 1, side: 'alternate' } },
  two: { label: 'Two peeking', note: 'one edge either side', o: { mode: 'scatter', tilt: 10, minTilt: 6, spread: 4, step: 0.3, show: 2, fit: 0.5, top: 1, side: 'alternate' } },
  fan: { label: 'Fanned', note: 'like a hand of cards', o: { mode: 'fan', tilt: 18, minTilt: 0, spread: 2, step: 1, show: 3, fit: 0.5, top: 1, side: 'random' } },
  deck: { label: 'Squared deck', note: 'straight, stepped down-right', o: { mode: 'deck', tilt: 2, minTilt: 0, spread: 1, step: 2.2, show: 3, fit: 0.5, top: 0.6, side: 'random' } },
  flat: { label: 'Just the top', note: 'one print, no edges', o: { mode: 'scatter', tilt: 0, minTilt: 0, spread: 0, step: 0, show: 0, fit: 1, top: 1, side: 'random' } },
};
const LIFTS = {
  site: { label: 'On the site', note: 'your pick (LIFT_DEFAULTS)', o: { ...LIFT_DEFAULTS } },
  none: { label: 'No lift', note: 'before: hover only loosens', o: { lift: 0, grow: 1, shadow: 0, loose: 1, rise: 260, drop: 420, bounce: 0 } },
  gentle: { label: 'Gentle lift', note: 'a little off the sheet', o: { lift: 4, grow: 1.03, shadow: 1, loose: 0.3, rise: 240, drop: 380, bounce: 0.4 } },
  picked: { label: 'Picked up', note: 'higher, clear shadow', o: { lift: 8, grow: 1.06, shadow: 2, loose: 0.5, rise: 300, drop: 460, bounce: 0.6 } },
  float: { label: 'Floating', note: 'high and steady, no fan-out', o: { lift: 12, grow: 1.08, shadow: 3, loose: 0, rise: 420, drop: 520, bounce: 0.3 } },
};
const PILE_KNOBS = [
  ['mode', 'Layout', ['scatter', 'fan', 'deck'], 0, 0, 'scatter = odd angles · fan = like cards · deck = squared up'],
  ['show', 'Edges showing', 0, 12, 1, 'prints under the top that show; the rest hide under it'],
  ['tilt', 'Tilt', 0, 30, 0.5, 'most a print under the top turns (fan: the whole fan) °'],
  ['minTilt', 'Least tilt', 0, 20, 0.5, 'scatter only: the least it turns'],
  ['spread', 'Slide', 0, 14, 0.5, 'how far off-centre, map px'],
  ['step', 'Step', 0, 3, 0.1, 'per print, map px'],
  ['top', 'Top print tilt', 0, 2, 0.05, '× the stop\'s own small tilt (whole pile)'],
  ['fit', 'Fit under top', 0, 1, 0.05, 'shrinks prints under the top so portraits poke out less'],
  ['side', 'Sides', ['random', 'alternate'], 0, 0],
];
const LIFT_KNOBS = [
  ['lift', 'Lift', 0, 20, 0.5, 'how high it rises, map px'],
  ['grow', 'Grow', 1, 1.2, 0.01, '× size held up (nearer your eye)'],
  ['shadow', 'Shadow', 0, 4, 0.1, 'how far its shadow drops away'],
  ['loose', 'Fan out', 0, 1.5, 0.05, 'prints loosen while held (1 = today)'],
  ['rise', 'Rise ms', 80, 800, 10, 'up: eases out, like a hand lifting'],
  ['drop', 'Fall ms', 150, 1000, 10, 'down: gravity, speeds up all the way'],
  ['bounce', 'Bounce', 0, 1.5, 0.05, '0 = lands dead · 1 = a light paper bounce'],
  ['hold', 'Loop: held', 200, 2000, 50, 'spike only: how long the loop holds it up'],
];
const COLS = [['rest', 'At rest', 'hover it by hand'], ['up', 'Lifted', 'as on hover'], ['fall', 'Falling back', 'lifts and drops on a loop'], ['open', 'Dealt out', 'after a click']];

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let pileP = saved.pileP === null || saved.pileP in PILES ? saved.pileP : 'neat', liftP = saved.liftP === null || saved.liftP in LIFTS ? saved.liftP : 'gentle';
let pile = { ...PILE_DEFAULTS, ...(PILES[pileP] || PILES.neat).o, ...(saved.pile || {}) };
let lift = { ...LIFT_DEFAULTS, hold: 700, ...(LIFTS[liftP] || LIFTS.gentle).o, ...(saved.lift || {}) };
const $ = (id) => document.getElementById(id);
const save = () => localStorage.setItem(KEY, JSON.stringify({ pileP, liftP, pile, lift, shown: [...shown] }));
const liftOnly = () => { const { hold, ...o } = lift; return o; };
const out = () => { $('out').value = `// js/map/photos.js\nexport const PILE_DEFAULTS = ${JSON.stringify(pile)};\nexport const LIFT_DEFAULTS = ${JSON.stringify(liftOnly())};`; };

// ---- the sheet ----
const map = L.map('map', { crs: L.CRS.Simple, zoomControl: false, attributionControl: false, zoomSnap: 0.25, zoomDelta: 0.5, minZoom: -1, maxZoom: 4, doubleClickZoom: false });
const ll = (x, y) => L.latLng(-y, x);
const geo = { toMap: ([x, y]) => [x, y] }; // the stacks are placed straight in sheet px
const fromRoot = (u) => (typeof u === 'string' && u.startsWith('./') ? `../${u.slice(2)}` : u); // photos.json paths are from the site root
const all = ((await fetch('../data/photos.json').then((r) => r.json())).stacks || [])
  .filter((s) => Array.isArray(s.photos) && s.photos.length)
  .map((s) => ({ ...s, photos: s.photos.map((p) => ({ ...p, img: fromRoot(p.img), thumb: fromRoot(p.thumb) })) }));
// default rows: one stop of each pile size, biggest first
const bySize = [...all].sort((a, b) => b.photos.length - a.photos.length);
const firstOfSize = bySize.filter((s, i) => i === 0 || s.photos.length !== bySize[i - 1].photos.length).map((s) => s.id);
let shown = new Set(Array.isArray(saved.shown) && saved.shown.length ? saved.shown : firstOfSize);

let layers = [], loops = [], placed = [];
const marks = $('marks');
const X = { rest: 0, up: 105, fall: 210 }, LEAD = 30;
function build() {
  layers.forEach((l) => l.remove()); document.querySelector('.photo-overlay')?.remove(); document.querySelector('.pp-lightbox')?.remove();
  loops.forEach(clearTimeout); loops = []; placed = [];
  const rows = bySize.filter((s) => shown.has(s.id));
  // each row as tall as its dealt-out spread (3 across from 5 prints, 2 below that; cell = the biggest print + 8)
  let y = 60;
  const stacks = [];
  for (const s of rows) {
    const n = s.photos.length, cols = n <= 4 ? 2 : 3, nr = Math.ceil(n / cols), cell = 82;
    const h = Math.max(150, nr * cell + 50), wOpen = cols * cell;
    const cy = y + h / 2;
    const xo = X.fall + 75 + wOpen / 2;
    for (const [c] of COLS) {
      const x = c === 'open' ? xo : X[c];
      const py = c === 'open' ? cy : y + 95; // the piles near the top of the row, by its name; the spread in its middle
      stacks.push({ ...s, lon: x, lat: py + LEAD, dx: 0, dy: -LEAD, _col: c });
    }
    placed.push({ s, y: cy, top: y, xo });
    y += h;
  }
  layers = addPhotoPrints({ map, geo, stacks, toLatLng: ll, reduced: false, pile, lift: liftOnly() });
  layers.forEach((ly, i) => {
    const c = stacks[i]._col;
    ly.loadThumbs(); ly.sharpen();
    ly._el.dataset.col = c;
    if (c === 'up') ly._el.classList.add('pp-up');
    if (c === 'open') ly._el.classList.add('open');
    if (c === 'fall') loop(ly);
  });
  // a click opens / closes the pile here, without the site's zoom-and-glide
  document.querySelector('.photo-overlay').addEventListener('click', (e) => {
    const el = e.target.closest('.ps'); if (!el) return;
    e.stopPropagation(); e.preventDefault(); el.classList.toggle('open');
  }, true);
  drawMarks();
}
function loop(ly) {
  const up = () => { ly._el.classList.add('pp-up'); loops.push(setTimeout(down, lift.rise + lift.hold)); };
  const down = () => { ly._el.classList.remove('pp-up'); loops.push(setTimeout(up, lift.drop + 900)); };
  loops.push(setTimeout(up, 400));
}
function drawMarks() {
  marks.textContent = '';
  if (!placed.length) return;
  const top = 8;
  for (const [c, label, note] of COLS) {
    const x = c === 'open' ? X.fall + 75 + 123 : X[c];
    const sp = document.createElement('span'), sm = document.createElement('small');
    sp.textContent = label; sm.textContent = note; sp.append(sm);
    const p = map.latLngToContainerPoint(ll(x, top)); sp.style.left = `${p.x}px`; sp.style.top = `${p.y}px`;
    marks.append(sp);
  }
  for (const { s, top: ry } of placed) {
    const sp = document.createElement('span'); sp.className = 'row'; sp.textContent = `${s.place} ×${s.photos.length}`;
    const p = map.latLngToContainerPoint(ll(-45, ry + 4)); sp.style.translate = '0 0'; sp.style.left = `${p.x}px`; sp.style.top = `${p.y}px`;
    marks.append(sp);
  }
}
map.on('move zoom viewreset resize', drawMarks);
// fit the four columns to the width, from the top row down (scroll the sheet for the rest)
const fit = () => {
  const W = map.getSize().x, x0 = -55, x1 = 545, z = Math.min(2.5, Math.log2(W / (x1 - x0)));
  map.setZoom(z, { animate: false });
  const tl = map.project(ll(x0, -20), z), size = map.getSize();
  map.setView(map.unproject(tl.add([size.x / 2, size.y / 2]), z), z, { animate: false });
};

// ---- the panel ----
function presets(host, list, cur, pick) {
  host.textContent = '';
  for (const [k, p] of Object.entries(list)) {
    const b = document.createElement('button'), t = document.createElement('b'), n = document.createElement('span');
    b.type = 'button'; t.textContent = p.label; n.textContent = p.note; b.append(t, n);
    b.classList.toggle('on', k === cur); b.onclick = () => pick(k); host.append(b);
  }
}
function knobs(host, defs, o, onChange) {
  host.textContent = '';
  for (const [key, label, a, max, step, note] of defs) {
    const row = document.createElement('div'), l = document.createElement('label'), id = `k-${key}`;
    row.className = 'knob'; l.textContent = label; l.htmlFor = id; row.append(l);
    if (Array.isArray(a)) {
      const sel = document.createElement('select'); sel.id = id;
      for (const v of a) { const op = document.createElement('option'); op.value = v; op.textContent = v; sel.append(op); }
      sel.value = o[key]; sel.onchange = () => { o[key] = sel.value; onChange(); };
      row.append(sel, document.createElement('span'));
    } else {
      const r = document.createElement('input'), v = document.createElement('output');
      r.type = 'range'; r.id = id; r.min = a; r.max = max; r.step = step; r.value = o[key] ?? a; v.textContent = r.value;
      r.oninput = () => { o[key] = +r.value; v.textContent = r.value; onChange(); };
      row.append(r, v);
    }
    host.append(row);
    if (note) { const p = document.createElement('p'); p.className = 'note'; p.textContent = note; host.append(p); }
  }
}
const applyPile = () => { layers.restack?.(pile); out(); save(); };
const applyLiftK = () => { layers.lift?.(liftOnly()); out(); save(); };
const pickPile = (k) => { pileP = k; pile = { ...PILE_DEFAULTS, ...PILES[k].o }; render(); applyPile(); };
const pickLift = (k) => { liftP = k; lift = { ...LIFT_DEFAULTS, hold: lift.hold, ...LIFTS[k].o }; render(); applyLiftK(); };
// a slider marks the preset as custom: only the preset buttons are redrawn, never the slider under the pointer
function render() {
  presets($('pilePresets'), PILES, pileP, pickPile);
  presets($('liftPresets'), LIFTS, liftP, pickLift);
  knobs($('pileKnobs'), PILE_KNOBS, pile, () => { pileP = null; presets($('pilePresets'), PILES, pileP, pickPile); applyPile(); });
  knobs($('liftKnobs'), LIFT_KNOBS, lift, () => { liftP = null; presets($('liftPresets'), LIFTS, liftP, pickLift); applyLiftK(); });
}
function stopsList() {
  const host = $('stops'); host.textContent = '';
  for (const s of bySize) {
    const l = document.createElement('label'), c = document.createElement('input');
    c.type = 'checkbox'; c.checked = shown.has(s.id);
    c.onchange = () => { c.checked ? shown.add(s.id) : shown.delete(s.id); save(); build(); };
    l.append(c, `${s.place} ×${s.photos.length}`); host.append(l);
  }
}
$('fit').onclick = fit;
$('reset').onclick = () => { pile = { ...PILE_DEFAULTS, ...(PILES[pileP] || PILES.neat).o }; lift = { ...LIFT_DEFAULTS, hold: lift.hold, ...(LIFTS[liftP] || LIFTS.gentle).o }; render(); applyPile(); applyLiftK(); };
$('copy').onclick = () => { out(); navigator.clipboard?.writeText($('out').value).then(() => { $('ok').textContent = 'copied'; setTimeout(() => { $('ok').textContent = ''; }, 1500); }); };

render(); stopsList(); out();
map.setView(ll(300, 300), 1, { animate: false });
build(); fit();
window.__pile = { map, get layers() { return layers; } }; // for checks
