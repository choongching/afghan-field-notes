// Spike: how the folded letter comes into the sky — a camera dolly, after the user's storyboard — and the clouds close
// behind it (spike/letter-entry.html). The live site plays in the frame with ?entry=<settings>; js/map3d/letter-entry.js
// applies them (ENTRY_DEFAULTS = the site as it is now). Live knobs go straight to the frame's window.__flight.setEntry();
// the ↻ ones reload it.
import { ENTRY_DEFAULTS } from '../js/map3d/letter-entry.js';

const $ = (id) => document.getElementById(id);
const frame = $('site');

// the ways: [label, what it is, settings over ENTRY_DEFAULTS] (A · as it is now and B · crane down + dolly in, with the
// title on its paper page: dropped by the user, 2026-12-12; the letters kept as they were)
const DOLLY = { way: 'dolly', deck: true, askMark: 'drawn', askSize: 1 };
const OPTIONS = {
  tilt: ['C · Tilt down + dolly in', 'The letter hangs still below the frame; the camera stays at its height and tilts down onto it while it pushes in; the cloud bank lies just below the letter, so the clouds swing up into the frame behind it as the camera tilts.', { ...DOLLY, crane: 0, startY: -1.1, deckTop: -1 }],
  among: ['D · Among the clouds', 'The camera cranes down to the letter inside a thinner cloud bank: smaller clouds above the letter as well as below, the nearest just behind it, so they slide past as the camera moves.', { ...DOLLY, crane: 0.6, deckTop: 4, deckDepth: 12, deckFrom: 1.2, deckFar: 26, deckCover: 0.5, deckSize: 5, deckLayers: 1 }],
  sky: ['E · The title in the sky', 'One world from the first frame: no ink drop — the sky appears, its clouds coming up out of its own colour; the hand writes the title in the air in front of them, unwrites it, and the camera cranes down from where it was to the letter, pushing in, so it rises in from the bottom edge, growing, and comes to rest a little below the middle. No paper page, no picture flying in.', { ...DOLLY, crane: 1, title: 'sky' }],
  card: ['F · The title on a sheet in the sky', 'E, but the title is written on a sheet of the letter\'s own paper hanging in the sky; once unwritten the blank sheet is left up there, and the camera cranes down past it to the letter.', { ...DOLLY, crane: 1, title: 'card', titleDist: 2.4, titleSize: 0.8 }],
};

// [key, label, min | 'check' | [[value, label]…], max, step, unit, live, shown when null]
const KNOBS = [
  ['The camera\'s move', [['dollyDur', 'The move takes', 0.5, 8, 0.1, ' s', true], ['ease', 'Its pace', [['inOut', 'sets off and settles'], ['out', 'already moving, settles'], ['soft', 'gentler in and out']], 0, 0, '', true],
    ['startY', 'Letter starts (↓ bottom edge = −1)', -2, 0, 0.01, '', true], ['startX', '… left ↔ right', -0.8, 0.8, 0.01, '', true], ['startSize', '… at its size ×', 0.2, 1, 0.01, '×', true],
    ['crane', 'Rises in by: tilt 0 … crane 1', 0, 1, 0.01, '', true], ['camRoll', 'Camera roll at the start', -10, 10, 0.1, '°', true], ['restY', 'Rests at (folded; 0 = middle)', -0.6, 0.3, 0.01, '', true],
    ['lean', 'The letter leans', -12, 12, 0.1, '°', true], ['openAt', 'It starts opening (× the move)', 0.3, 1.5, 0.05, '×', true], ['unfoldDur', '… and takes', 0.8, 4, 0.1, ' s', true],
    ['riseAt', 'The land starts rising (s from landing; − = before)', -3, 1, 0.1, ' s', false], ['riseDur', '… and rises in', 0.8, 4, 0.1, ' s', false], ['standAt', 'Where the camera stands in the sky (× the way to the turn)', 0, 1, 0.05, '×', false], ['refoldDur', 'After "continue": it folds in', 0.5, 3, 0.1, ' s', true], ['turnAt', 'The camera turns down (s after it has folded)', -0.8, 0.6, 0.05, ' s', true],
    ['down', 'The turn down', [['quick', 'under way at once'], ['inOut', 'eases in (as before)']], 0, 0, '', true], ['land', 'Down to the land in', 2, 6, 0.1, ' s', true], ['pitch', 'Cruise pitch (+ up, − down)', -20, 15, 0.5, '°', true, () => 6]]],
  ['The clouds behind it', [['deck', 'A cloud bank behind the letter', 'check'], ['deckTop', 'Its top, above the letter', -10, 12, 0.1, '', true], ['deckDepth', 'Its thickness', 1, 30, 0.1, '', true],
    ['deckFrom', 'Begins this far behind it', 0, 15, 0.1, '', true], ['deckFar', 'Gone by', 10, 120, 1, '', true], ['deckCover', 'How cloudy', 0.2, 0.95, 0.01, '', true], ['deckSize', 'Clouds smaller ×', 1, 8, 0.1, '×', true],
    ['deckLayers', 'Strata', 1, 4, 1, '', true], ['deckSoft', 'Melts into the sky', 0, 1, 0.01, '', true], ['deckOut', 'Once the letter has folded', [['stay', 'it stays: a layer to sink through'], ['fade', 'it thins away']], 0, 0, '', true]]],
];
KNOBS.unshift(['The title', [['title', 'The title is written', [['page', 'on its paper page (now)'], ['sky', 'in the sky, in the air'], ['card', 'on a sheet in the sky']]],
  ['titleDist', 'Hangs this far off (× the letter\'s)', 0.8, 5, 0.05, '×', true], ['titleSize', 'Its size (× on the page)', 0.4, 1.6, 0.01, '×', true],
  ['titleX', 'In the opening shot ← →', -0.6, 0.6, 0.01, '', true], ['titleY', '… ↓ ↑', -0.6, 0.6, 0.01, '', true],
  ['titleHold', 'It holds, written, for', 0.3, 4, 0.1, ' s', false, () => 2.2], ['titleLeave', 'Unwritten in', 0.1, 1.5, 0.05, ' s'], ['goAt', 'Camera sets off (s before − / after + it starts going)', -1.5, 0.6, 0.05, ' s']]]);
KNOBS.push(['"continue" on the letter', [['askMark', 'It shows it can be pressed', [['loop', 'a pencil loop on hover (now)'], ['hatch', '+ hatching scribbled in on hover'], ['drawn', 'loop + light hatching from the start, darker on hover']], 0, 0, '', true],
  ['askHatch', 'Hatching, dark', 0.1, 1, 0.01, '', true], ['askHatchRest', '… at rest (× that)', 0, 1, 0.01, '×', true], ['askHatchGap', '… its strokes apart', 0.08, 0.5, 0.01, '', true],
  ['askSize', 'Its size (× the writing)', 0.5, 1.6, 0.01, '×', true, () => 0.85]]]);
const WAY_ONLY = { way: [['fly', 'the letter flies in (now)'], ['dolly', 'the camera comes to it']] };

const KEY = 'fieldnotes-letter-entry-4'; // (-3: faster after "continue", 2026-12-12)
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let opt = OPTIONS[store.opt] ? store.opt : 'sky';
const settingsOf = (k) => ({ ...ENTRY_DEFAULTS, ...OPTIONS[k][2], ...(store[k] || {}) });
let S = settingsOf(opt);
const diff = () => Object.fromEntries(Object.entries(S).filter(([k, v]) => v !== ENTRY_DEFAULTS[k]));
function diffFromWay() { const w = { ...ENTRY_DEFAULTS, ...OPTIONS[opt][2] }; return Object.fromEntries(Object.entries(S).filter(([k, v]) => v !== w[k])); }
const save = () => { store.opt = opt; store[opt] = diffFromWay(); localStorage.setItem(KEY, JSON.stringify(store)); };

// ---------- the frame ----------
let afterLoad = null;
function load(then) {
  afterLoad = then; $('replay').classList.remove('due');
  frame.src = `../index.html?nomusic&entry=${encodeURIComponent(JSON.stringify(diff()))}`;
}
const fromExit = (w) => { const ov = w.__overture; ov.seek(Math.max(0, ov.schedule.exitAt - 1.2)); };
// the title in the sky is part of what is judged (and the ink waits there for the sky): from the very start
const replay = () => load(S.title && S.title !== 'page' ? () => {} : fromExit);
frame.addEventListener('load', () => {
  const w = frame.contentWindow, f = afterLoad; afterLoad = null;
  if (!f) return;
  const until = (ok) => new Promise((r) => { const k = () => (ok() ? r() : setTimeout(k, 50)); k(); });
  until(() => w.__overture?.schedule).then(() => f(w));
});
const fl = () => { try { return frame.contentWindow.__flight; } catch { return null; } };
const live = (patch) => fl()?.setEntry?.(patch);
setInterval(() => { // what the frame is doing
  try {
    const w = frame.contentWindow, ov = w.__overture, f = w.__flight;
    $('status').textContent = `title ${ov ? ov.t.toFixed(1) : '–'} s · letter ${f ? f.t.toFixed(1) + ' s' : '–'}${f?.waiting ? ' · waiting for "continue"' : ''}`;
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
const knobs = [['The way', [['way', 'The letter comes in', WAY_ONLY.way]]], ...KNOBS];
for (const [title, list] of knobs) {
  const h = document.createElement('h2'); h.textContent = title; $('knobs').append(h);
  for (const [k, label, a, b, step, unit = '', isLive = false, shown = null] of list) {
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label;
    if (!isLive) { const r = document.createElement('span'); r.className = 'replay'; r.textContent = '↻'; r.title = 'shows on the next replay'; lb.append(r); }
    row.append(lb);
    let input, out = null;
    if (a === 'check') input = Object.assign(document.createElement('input'), { type: 'checkbox' });
    else if (Array.isArray(a)) { input = document.createElement('select'); for (const [v, l] of a) input.append(new Option(l, v)); }
    else { input = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step }); out = document.createElement('output'); }
    row.append(input); if (out) row.append(out); $('knobs').append(row);
    input.oninput = () => {
      S[k] = input.type === 'range' ? +input.value : input.type === 'checkbox' ? input.checked : input.value;
      save(); sync();
      if (isLive) live({ [k]: S[k] }); else $('replay').classList.add('due');
    };
    rows.push(() => {
      const v = S[k] ?? shown?.(S);
      if (input.type === 'range') { input.value = v; out.textContent = `${+(+v).toFixed(2)}${unit}`; out.style.opacity = S[k] == null ? 0.5 : 1; }
      else if (input.type === 'checkbox') input.checked = !!v;
      else input.value = v;
    });
  }
}
function sync() {
  for (const b of $('opts').children) b.classList.toggle('on', b.dataset.k === opt);
  for (const f of rows) f();
  $('out').textContent = JSON.stringify({ option: opt, ...diff() });
}
$('copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify({ option: opt, ...diff() }, null, 1));
$('reset').onclick = () => { delete store[opt]; S = settingsOf(opt); save(); sync(); replay(); };
$('min').onclick = () => $('panel').classList.toggle('min');
$('replay').onclick = () => replay();
$('full').onclick = () => load(() => {});
$('again').onclick = () => { const f = fl(); if (f && !f.waiting && f.t < (f.T().holdEnd ?? 0)) f.seek(0); else replay(); };
$('cont').onclick = () => { try { frame.contentWindow.document.querySelector('.fp-hit:not([hidden])')?.click(); } catch {} };
sync();
replay();
window.__spike = { get S() { return S; }, pick: (k) => $('opts').querySelector(`[data-k="${k}"]`)?.click(), replay, frame, fl };
