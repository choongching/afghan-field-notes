// Spike: a mark in the frame's top tablet that brings the letter back (spike/letter-reread.html). The live site plays in
// the frame with ?reread=<settings>; js/map3d/letter-reread.js applies them (REREAD_DEFAULTS = the spike's starting point;
// the site without ?reread is unchanged). Every knob goes straight to the frame's window.__reread.set().
import { REREAD_DEFAULTS, SYMBOLS, symbolSVG } from '../js/map3d/letter-reread.js';

const $ = (id) => document.getElementById(id);
const frame = $('site');

const WAYS = {
  slide: ['1 · Slides down', 'The folded letter slides straight down out from under the tablet, eases to a stop a little above the middle and opens where it stops (already opening as it settles).'],
  drawn: ['2 · Drawn out of the frame', 'It comes out from under the tablet tipped back, nearly edge-on, like a letter drawn out of a slot, and tips up to face you as it comes down; then opens.'],
  hung: ['3 · Lowered on a thread', 'It is lowered from the tablet as if on a thread, gently in and out, with one small swing that dies away; then opens.'],
};
// [key, label, min | 'check' | 'text' | [[value, label]…], max, step, unit]
const MARK_KNOBS = [
  ['symSize', 'Its size', 0.7, 1.5, 0.01, '×'],
  ['lines', 'Lines out to the shoulders', 'check'],
  ['word', 'Pencilled under it on hover', [['read the letter again', 'read the letter again'], ['the letter', 'the letter'], ['read it again', 'read it again'], ['the journal', 'the journal'], ['', '(nothing)']]],
];
const KNOBS = [
  ['The move', [['slideDur', 'Comes down in', 0.3, 2.5, 0.05, ' s'], ['openAt', 'Starts opening at (× the slide)', 0.3, 1.5, 0.05, '×'], ['unfoldDur', 'Opens in', 0.5, 3, 0.05, ' s'],
    ['tipFrom', '"Drawn": tipped back from', 20, 88, 1, '°'], ['swing', '"Thread": first swing', 0, 20, 0.5, '°'], ['sway', 'Its slow sway', 0, 1, 0.05, '×'], ['lean', 'Its lean', -6, 6, 0.1, '°']]],
  ['Where it hangs', [['size', 'Its size (× the opening\'s)', 0.6, 1.3, 0.01, '×'], ['restY', 'Rests at (0 = middle, + up)', -0.5, 0.5, 0.01, ''], ['dist', 'Distance from the camera', 0.15, 0.5, 0.01, '×']]],
  ['Behind it', [['dim', 'The room dims', 0, 1, 0.01, ''], ['soften', 'The land softens (× blur)', 1, 4, 0.05, '×'], ['names', 'Place names stay at', 0, 1, 0.01, '']]],
  ['The writing', [['rewrite', 'The hand writes it again', 'check'], ['writeSpeed', '… at (× the overture\'s pace)', 3, 30, 0.5, '×']]],
  ['Going away', [['closeText', 'Written in its corner', [['fold it away', 'fold it away'], ['back to the map', 'back to the map'], ['fold', 'fold'], ['close', 'close']]],
    ['closeMark', 'It shows it can be pressed', [['drawn', 'loop + light hatching from the start'], ['hatch', 'loop + hatching on hover'], ['loop', 'a pencil loop on hover']]],
    ['refoldDur', 'Folds in', 0.3, 2, 0.05, ' s'], ['away', 'Then', [['up', 'back up into the tablet'], ['down', 'drops away out of the bottom']]], ['awayDur', '… in', 0.2, 2, 0.05, ' s']]],
];

const KEY = 'fieldnotes-letter-reread-1';
let S = { ...REREAD_DEFAULTS }; try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const diff = () => Object.fromEntries(Object.entries(S).filter(([k, v]) => v !== REREAD_DEFAULTS[k]));
const save = () => localStorage.setItem(KEY, JSON.stringify(diff()));

// ---------- the frame ----------
function load() { frame.src = `../index.html?nooverture&nomusic&reread=${encodeURIComponent(JSON.stringify(diff()))}`; }
const rr = () => { try { const r = frame.contentWindow.__reread; return r && typeof r.set === 'function' ? r : null; } catch { return null; } };
const live = (patch) => rr()?.set(patch);
setInterval(() => {
  const r = rr();
  $('status').textContent = r ? `letter: ${r.phase}` : 'the site is drawing… (the mark comes in with the frame)';
}, 300);

// ---------- the panel ----------
for (const [k, [label, desc]] of Object.entries(SYMBOLS)) {
  const b = document.createElement('button'); b.dataset.k = k; b.title = desc;
  b.innerHTML = `<span class="chip">${symbolSVG(k, { height: 26 })}</span><span class="nm"></span>`;
  b.querySelector('.nm').textContent = label;
  b.onclick = () => { S.symbol = k; save(); sync(); live({ symbol: k }); };
  $('marks').append(b);
}
for (const [k, [label, desc]] of Object.entries(WAYS)) {
  const b = document.createElement('button'); b.dataset.k = k; b.textContent = label;
  const s = document.createElement('small'); s.textContent = desc; b.append(s);
  b.onclick = () => { S.way = k; save(); sync(); live({ way: k }); };
  $('ways').append(b);
}
const rows = [];
function knobs(list, into) {
  for (const [k, label, a, b, step, unit = ''] of list) {
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label; row.append(lb);
    let input, out = null;
    if (a === 'check') input = Object.assign(document.createElement('input'), { type: 'checkbox' });
    else if (Array.isArray(a)) { input = document.createElement('select'); for (const [v, l] of a) input.append(new Option(l, v)); }
    else { input = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step }); out = document.createElement('output'); }
    row.append(input); if (out) row.append(out); into.append(row);
    input.oninput = () => {
      S[k] = input.type === 'range' ? +input.value : input.type === 'checkbox' ? input.checked : input.value;
      save(); sync(); live({ [k]: S[k] });
    };
    rows.push(() => {
      const v = S[k];
      if (input.type === 'range') { input.value = v; out.textContent = `${+(+v).toFixed(2)}${unit}`; }
      else if (input.type === 'checkbox') input.checked = !!v;
      else input.value = v;
    });
  }
}
knobs(MARK_KNOBS, $('markKnobs'));
for (const [title, list] of KNOBS) { const h = document.createElement('h2'); h.textContent = title; $('knobs').append(h); knobs(list, $('knobs')); }
function sync() {
  for (const b of $('marks').children) b.classList.toggle('on', b.dataset.k === S.symbol);
  for (const b of $('ways').children) b.classList.toggle('on', b.dataset.k === S.way);
  $('about').textContent = SYMBOLS[S.symbol]?.[1] ?? '';
  for (const f of rows) f();
  $('out').textContent = JSON.stringify(diff());
}
$('copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify(diff(), null, 1));
$('reset').onclick = () => { S = { ...REREAD_DEFAULTS }; save(); sync(); load(); };
$('min').onclick = () => $('panel').classList.toggle('min');
$('reload').onclick = () => load();
$('openL').onclick = () => rr()?.open();
$('closeL').onclick = () => rr()?.close();
sync();
load();
window.__spike = { get S() { return S; }, frame, rr };
