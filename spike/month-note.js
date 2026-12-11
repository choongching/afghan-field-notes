// This month in Afghanistan: the sun seal's note as a journal leaf (J3 · the date in the margin), mounted on the 3D front
// page in the frame. Every option lives in the module (js/map3d/month-note.js: OPENINGS, MONTH_NOTE_DEFAULTS); this page
// only chooses and tunes. ?opt=unfold|turn|spread|drawer · ?bare
import { MONTH_NOTE_DEFAULTS, OPENINGS, mountMonthNote } from '../js/map3d/month-note.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
if (q.has('bare')) document.documentElement.classList.add('bare');
const KEY = 'fieldnotes-month-note-1';
const START = { ...MONTH_NOTE_DEFAULTS };
let S = { ...START };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (OPENINGS[q.get('opt')]) S.option = q.get('opt');

const LABELS = { unfold: 'Unfolds like a map', turn: 'The page turns', spread: 'Spreads like ink', drawer: 'Out of the band' };
// [key, [[value, label], …]]
const SEGS = [
  ['margin', [['printed', 'Month printed'], ['written', 'Month written']]],
  ['rule', [['drawn', 'Rule drawn'], ['printed', 'Rule printed']]],
  ['underline', [[1, 'Underlines'], [0, 'No underlines']]],
  ['again', [['write', 'Write it again'], ['written', 'Opened again: written']]],
];
// [key, label, min, max, step, unit, options it matters for (none = all)]
const KNOBS = [
  ['width', 'Leaf width', 260, 460, 2, ' px'],
  ['size', 'Handwriting', 13, 24, 0.5, ' px'],
  ['leading', 'Line height', 1.2, 1.9, 0.02, '×'],
  ['after', 'After the click', 0, 0.8, 0.01, ' s'],
  ['open', 'Opening', 0.3, 2.5, 0.05, ' s'],
  ['pause', 'Before the pen', 0, 1, 0.05, ' s'],
  ['write', 'Writing', 1.5, 12, 0.1, ' s'],
  ['unwrite', 'Unwriting', 0.15, 1.5, 0.05, ' s'],
  ['close', 'Going back', 0.15, 1.5, 0.05, ' s'],
  ['settle', 'Paper bounce', 0, 2, 0.05, '', ['unfold', 'turn', 'drawer']],
  ['shadow', 'Shadow', 0, 2, 0.05, ''],
  ['creases', 'Creases', 0, 1, 0.05, '', ['unfold']],
];

let note = null;
const apply = (relayout = true) => {
  localStorage.setItem(KEY, JSON.stringify(S));
  if (note && relayout) note.set({ ...S });
  $('out').textContent = JSON.stringify(S);
  for (const b of $('opt').children) b.classList.toggle('on', b.dataset.k === S.option);
  for (const b of $('segs').querySelectorAll('button')) b.classList.toggle('on', String(S[b.dataset.key]) === b.dataset.v);
  $('desc').textContent = OPENINGS[S.option] || '';
  for (const f of inputs) f();
};

for (const k of Object.keys(OPENINGS)) {
  const b = document.createElement('button'); b.textContent = LABELS[k] || k; b.dataset.k = k;
  b.onclick = () => { S.option = k; apply(); note?.replay(); }; $('opt').append(b);
}
for (const [key, vals] of SEGS) {
  const seg = document.createElement('div'); seg.className = 'seg'; seg.style.marginBottom = '4px';
  for (const [v, label] of vals) {
    const b = document.createElement('button'); b.textContent = label; b.dataset.key = key; b.dataset.v = String(v);
    b.onclick = () => { S[key] = v; apply(); }; seg.append(b);
  }
  $('segs').append(seg);
}
const inputs = [];
for (const [k, label, min, max, step, unit = '', only] of KNOBS) {
  const row = document.createElement('div'); row.className = 'knob';
  const lb = document.createElement('label'); lb.textContent = label;
  const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step }), o = document.createElement('output');
  row.append(lb, i, o); $('knobs').append(row);
  i.oninput = () => { S[k] = +i.value; apply(); };
  inputs.push(() => { i.value = S[k]; o.textContent = `${+(+S[k]).toFixed(3)}${unit}`; row.classList.toggle('off', !!only && !only.includes(S.option)); });
}
$('min').onclick = () => $('panel').classList.toggle('min');
$('play').onclick = () => note?.toggle();
$('replay').onclick = () => note?.replay();
$('scrub').oninput = () => { const st = note?.state; if (st) note.scrub(+$('scrub').value * st.end); };
$('reset').onclick = () => { S = { ...START }; apply(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(JSON.stringify(S)); $('ok').textContent = ' copied'; } catch { $('ok').textContent = ' select it below'; }
  setTimeout(() => { $('ok').textContent = ''; }, 1500);
};
apply(false);

// the scrub slider follows the note while it plays
(function follow() {
  const st = note?.state;
  if (st?.end) { $('scrub').value = String(st.p / st.end); $('scrubv').textContent = `${st.p.toFixed(1)} s`; }
  requestAnimationFrame(follow);
})();

// mount the note on the site in the frame, once it has loaded (the module waits for the frame controls' sun seal)
const fr = $('site');
function mount() {
  if (note) return;
  const w = fr.contentWindow;
  note = mountMonthNote(w, { ...S }, { reduced: w.matchMedia('(prefers-reduced-motion: reduce)').matches });
  window.__note = note; // for testing
  (async () => {
    for (let i = 0; i < 240 && !note.state.end; i++) await new Promise((r) => setTimeout(r, 250));
    $('status').textContent = note.state.end ? `${note.M.full} · ${note.M.af}, ${note.M.sign} · click the sun seal` : 'the sun seal did not appear (no WebGL 2?)';
  })();
}
// the frame may have finished loading before this script ran (it often does): mount now, or when it loads
const ready = () => { try { const d = fr.contentDocument; return d && d.readyState === 'complete' && d.location.href !== 'about:blank'; } catch { return false; } };
if (ready()) mount(); else fr.addEventListener('load', mount);
