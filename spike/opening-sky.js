// Spike: the handwritten title and the folded letter in the sky as one world (spike/opening-sky.html). The live site
// plays in the frame with ?sky=<settings>; js/map3d/opening-sky.js applies them (SKY_DEFAULTS = the site as it is now).
// Live knobs go straight to the frame's window.__sky.set(); the ↻ ones reload it.
import { SKY_DEFAULTS } from '../js/map3d/opening-sky.js';

const $ = (id) => document.getElementById(id);
const frame = $('site');

// the ways: [label, what it is, settings over SKY_DEFAULTS]
const PAPER_SKY = { inkDrop: false, entry: 'lift', skyMode: 'page', vigSky: false, grain: 'page', letterGrain: 1.5, letterGrainSize: 1.4, cloudLit: '#fbf9f3', cloudShade: '#a49b8c', skyBack0: 0.25, skyBack1: 0.85, letterLight: 0.85, letterTint: '#fff6e6' };
const OPTIONS = {
  now: ['A · As it is now', 'For reference: the title on warm paper, then a grey picture of the sky flies in, its edges feathered, and the grain lifts off.', {}],
  paper: ['B · A paper sky', 'The sky is the title\'s own paper colour, so the page simply lifts off it: no picture, no edges. The grain lifts off with the page — the sky is clean — and the letter carries the same grain on its own paper. The sky turns to the table\'s tone on the way down.', PAPER_SKY],
  behind: ['C · The sky behind the title', 'B, but once the title is written the page lifts off the sky behind it while the title holds: the camera looks down on a sea of cloud, and the title is unwritten on the air; the letter comes out of the same air.', { ...PAPER_SKY, entry: 'behind', pageLift: 1.4, titlePitch: -8 }],
  parchment: ['D · A deeper parchment', 'B, on a deeper, older paper for both the title and the sky, so the letter\'s lighter sheet stands out against it; a stronger vignette on the page.', { ...PAPER_SKY, page: '#ddd5c3', vignette: 0.3, cloudLit: '#f4eee2', cloudShade: '#988d7b', letterLight: 1, letterTint: '#fff2de' }],
};

// [key, label, min | 'color' | 'check' | [[value, label]…], max, step, unit, live]
const KNOBS = [
  ["The title's page", [['page', 'Paper colour', 'color', 0, 0, '', true], ['vignette', 'Vignette', 0, 0.6, 0.01, '', true], ['inkDrop', 'Ink drop first', 'check'], ['titleHold', 'Title holds', 0.5, 5, 0.1, ' s']]],
  ['The hand-off', [['entry', 'The sky comes in', [['fly', 'flies in as a picture (now)'], ['lift', 'the page lifts off it'], ['behind', 'comes up behind the title']]],
    ['pageLift', 'Page lifts in', 0.1, 3, 0.05, ' s'], ['behindHold', 'Title on the air for', 0, 5, 0.1, ' s'], ['flyFrom', 'Picture starts at', 0.1, 1, 0.01, '×'], ['flySeconds', 'Picture flies in', 0.5, 6, 0.1, ' s']]],
  ['The sky', [['skyMode', 'Its colour', [['table', "the table's grey (now)"], ['page', "the title's paper"], ['custom', 'its own']]], ['skyColor', 'Its own colour', 'color', 0, 0, '', true],
    ['skyBack0', "To the table's tone from", 0, 1, 0.01, '', true], ['skyBack1', '… done at (of the way down)', 0, 1, 0.01, '', true], ['pitch', 'Camera looks (+ up, − down)', -20, 15, 0.5, '°', true], ['titlePitch', '… behind the title', -25, 15, 0.5, '°', true], ['pitchLift', '… lifts to the cruise in', 0.5, 8, 0.1, ' s', true],
    ['cloudLit', 'Clouds, lit', 'color', 0, 0, '', true], ['cloudShade', 'Clouds, shade', 'color', 0, 0, '', true]]],
  ['Paper grain + vignette', [['grain', 'The grain lifts off', [['page', 'with the title\'s page (clean sky)'], ['handoff', 'at the hand-off (now)'], ['landed', 'when the camera lands'], ['drawn', "when the map's opening is over"], ['never', 'never']]],
    ['grainSky', 'Grain over the sky', 0, 1.5, 0.01, '×', true], ['letterGrain', 'Grain on the letter', 0, 2, 0.01, '', true], ['letterGrainSize', '… its size', 0.3, 3, 0.01, '×', true], ['grainLift', 'It lifts in', 0.2, 6, 0.1, ' s', true], ['vigSky', 'Vignette over the sky too', 'check']]],
  ['The letter comes in', [['flyIn', 'Flies in for', 1, 10, 0.1, ' s', true], ['fromFar', 'From (× its distance)', 1, 10, 0.1, '×', true], ['fromX', 'From left ↔ right', -1.5, 1.5, 0.01, '', true],
    ['fromY', 'From below ↔ above', -1.5, 1.5, 0.01, '', true], ['unfoldAt', 'Opens at', 1, 8, 0.1, ' s'], ['letterLight', 'Its paper, brighter', 0, 1.5, 0.01, '', true], ['letterTint', 'Its paper, warmer', 'color', 0, 0, '', true]]],
];

const KEY = 'fieldnotes-opening-sky-1';
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let opt = OPTIONS[store.opt] ? store.opt : 'paper';
const settingsOf = (k) => ({ ...SKY_DEFAULTS, ...OPTIONS[k][2], ...(store[k] || {}) });
let S = settingsOf(opt);
const diff = () => Object.fromEntries(Object.entries(S).filter(([k, v]) => v !== SKY_DEFAULTS[k]));
const save = () => { store.opt = opt; store[opt] = diff(); localStorage.setItem(KEY, JSON.stringify(store)); };

// ---------- the frame ----------
let afterLoad = null;
function replay(then = null) {
  afterLoad = then; $('replay').classList.remove('due');
  frame.src = `../index.html?nomusic&sky=${encodeURIComponent(JSON.stringify(diff()))}`;
}
frame.addEventListener('load', () => {
  const w = frame.contentWindow, f = afterLoad; afterLoad = null;
  if (!f) return;
  const until = (ok) => new Promise((r) => { const k = () => (ok() ? r() : setTimeout(k, 50)); k(); });
  until(() => w.__overture?.schedule).then(() => f(w));
});
const live = (patch) => { try { frame.contentWindow.__sky?.set(patch); } catch {} };
setInterval(() => { // what the frame is doing
  try {
    const w = frame.contentWindow, ov = w.__overture, fl = w.__flight;
    $('status').textContent = `title ${ov ? ov.t.toFixed(1) : '–'} s · sky ${fl ? (fl.held ? 'held behind the title' : fl.t.toFixed(1) + ' s') : '–'}${fl?.waiting ? ' · waiting for "continue"' : ''}`;
  } catch { $('status').textContent = ''; }
}, 250);

// ---------- the panel ----------
for (const [k, [label, desc]] of Object.entries(OPTIONS)) {
  const b = document.createElement('button'); b.dataset.k = k; b.textContent = label;
  const s = document.createElement('small'); s.textContent = desc; b.append(s);
  b.onclick = () => { opt = k; S = settingsOf(k); save(); sync(); replay(); };
  $('opts').append(b);
}
const rows = [];
for (const [title, knobs] of KNOBS) {
  const h = document.createElement('h2'); h.textContent = title; $('knobs').append(h);
  for (const [k, label, a, b, step, unit = '', isLive = false] of knobs) {
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label;
    if (!isLive) { const r = document.createElement('span'); r.className = 'replay'; r.textContent = '↻'; r.title = 'shows on the next replay'; lb.append(r); }
    row.append(lb);
    let input, out = null;
    if (a === 'color') input = Object.assign(document.createElement('input'), { type: 'color' });
    else if (a === 'check') input = Object.assign(document.createElement('input'), { type: 'checkbox' });
    else if (Array.isArray(a)) { input = document.createElement('select'); for (const [v, l] of a) input.append(new Option(l, v)); }
    else { input = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step }); out = document.createElement('output'); }
    row.append(input); if (out) row.append(out); $('knobs').append(row);
    input.oninput = () => {
      S[k] = input.type === 'range' ? +input.value : input.type === 'checkbox' ? input.checked : input.value;
      save(); sync();
      if (isLive || (k === 'skyMode')) live({ [k]: S[k] });
      if (!isLive) $('replay').classList.add('due');
    };
    rows.push(() => {
      if (input.type === 'range') { input.value = S[k]; out.textContent = `${+(+S[k]).toFixed(2)}${unit}`; }
      else if (input.type === 'checkbox') input.checked = !!S[k];
      else input.value = S[k];
    });
  }
}
function sync() {
  for (const b of $('opts').children) b.classList.toggle('on', b.dataset.k === opt);
  for (const f of rows) f();
  $('out').textContent = JSON.stringify({ way: opt, ...diff() });
}
$('copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify({ way: opt, ...diff() }, null, 1));
$('reset').onclick = () => { delete store[opt]; S = settingsOf(opt); save(); sync(); replay(); };
$('min').onclick = () => $('panel').classList.toggle('min');
$('replay').onclick = () => replay();
$('exit').onclick = () => replay((w) => { const ov = w.__overture; ov.seek(Math.max(0, ov.schedule.exitAt - 1.2)); });
$('cont').onclick = () => { try { frame.contentWindow.document.querySelector('.fp-hit:not([hidden])')?.click(); } catch {} };
sync();
replay();
window.__spike = { get S() { return S; }, pick: (k) => $('opts').querySelector(`[data-k="${k}"]`)?.click(), replay, frame };
