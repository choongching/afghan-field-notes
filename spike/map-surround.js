// The table round the map (spike): the 3D front page in a frame; the site mounts js/map3d/surround.js itself
// (window.__surround inside the frame) and this page sets its knobs live. Every option and knob lives in the module (SURROUND_OPTIONS, SURROUND_DEFAULTS);
// this page only chooses, mixes and tunes. ?opt=<key> · ?bare
import { SURROUND_DEFAULTS, SURROUND_OPTIONS, SURROUND_COLS, mountSurround } from '../js/map3d/surround.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const html = document.documentElement;
if (q.has('bare')) html.classList.add('bare');
const KEY = 'fieldnotes-map-surround-2'; // -2: after the user's pick became SURROUND_DEFAULTS
let opt = 'pick', S = null;
try { ({ opt = opt, S = null } = JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (SURROUND_OPTIONS[q.get('opt')]) { opt = q.get('opt'); S = null; }
const optionVals = (k) => ({ ...SURROUND_DEFAULTS, ...SURROUND_OPTIONS[k][2] });
S ||= optionVals(opt);

// [layer key, title, what it is, knobs: [key, label, min, max, step, unit] or [key, label, 'col']]
const LAYERS = [
  ['water', 'Water-lining', 'Lines echoing the border outward.', [
    ['wN', 'Lines', 1, 20, 1], ['wFirst', 'First, out by', 0.02, 0.8, 0.01], ['wGap', 'Gap', 0.02, 0.8, 0.01], ['wGrow', 'Gap grows ×', 0.8, 1.8, 0.01],
    ['wW', 'Weight', 0.3, 3, 0.05, ' px'], ['wInk', 'Ink', 0.05, 1, 0.01], ['wFade', 'Fade outward', 0, 1, 0.01], ['wWobble', 'Hand (wobble)', 0, 2, 0.05],
    ['wLift', 'Pen lifts', 0, 0.6, 0.01], ['wSmooth', 'Rounder', 0, 30, 1, ' tx'], ['wCol', 'Colour', 'col']]],
  ['halo', 'Coastal hatching', 'Short engraved strokes in a band round the border.', [
    ['hBand', 'Band', 0.1, 1.5, 0.01], ['hGap', 'Line spacing', 0.02, 0.2, 0.002], ['hAngle', 'Angle', -90, 90, 1, '°'], ['hW', 'Weight', 0.3, 2.5, 0.05, ' px'],
    ['hInk', 'Ink', 0.05, 1, 0.01], ['hRag', 'Ragged end', 0, 1, 0.01], ['hCol', 'Colour', 'col']]],
  ['shade', 'Diffusion', 'A soft shadow hugging the slab.', [
    ['sK', 'Strength', 0, 0.6, 0.01], ['sSpread', 'Spread', 0.1, 3, 0.05], ['sOff', 'Away from sun', 0, 1.5, 0.01]]],
  ['nb', 'Neighbours', 'The countries round it, faintly, with their names.', [
    ['nbInk', 'Ink', 0.05, 1, 0.01], ['nbW', 'Weight', 0.3, 3, 0.05, ' px'], ['nbDash', 'Dashes', 0, 0.5, 0.01], ['nbReach', 'Fade out by', 1, 8, 0.1],
    ['nbNames', 'Names', 0, 1, 1], ['nbNameInk', 'Name ink', 0.05, 1, 0.01], ['nbSize', 'Name size', 0.08, 0.5, 0.01], ['nbCol', 'Colour', 'col']]],
  ['grat', 'Graticule', 'Lines of longitude and latitude, no numbers.', [
    ['gStep', 'Every', 0.5, 5, 0.5, '°'], ['gInk', 'Ink', 0.03, 0.6, 0.01], ['gW', 'Weight', 0.3, 2.5, 0.05, ' px'], ['gReach', 'Fade out by', 1, 8, 0.1]]],
  ['tone', 'The table', 'Darker away from the land, warmth, paper tooth.', [
    ['tVig', 'Darker far out', 0, 0.5, 0.01], ['tR0', 'From', 0, 6, 0.1], ['tR1', 'To', 1, 12, 0.1], ['tWarm', 'Warmth', 0, 1, 0.01], ['tGrain', 'Paper tooth', 0, 1, 0.01]]],
];

let sur = null;
const syncs = [];
function apply() {
  localStorage.setItem(KEY, JSON.stringify({ opt, S }));
  sur?.set(S);
  $('out').textContent = JSON.stringify(S);
  for (const b of $('opts').children) b.classList.toggle('on', b.dataset.k === opt);
  $('desc').textContent = SURROUND_OPTIONS[opt]?.[1] || 'Your own mix.';
  for (const f of syncs) f();
}

for (const [k, [label]] of Object.entries(SURROUND_OPTIONS)) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.k = k;
  b.onclick = () => { opt = k; S = optionVals(k); apply(); }; $('opts').append(b);
}
for (const [layer, title, what, knobs] of LAYERS) {
  const box = document.createElement('div'); box.className = 'layer';
  const h = document.createElement('h2'), on = Object.assign(document.createElement('input'), { type: 'checkbox' });
  h.append(on, title); box.append(h);
  const p = document.createElement('p'); p.textContent = what; box.append(p);
  on.onchange = () => { S[layer] = on.checked ? 1 : 0; opt = 'mix'; apply(); };
  syncs.push(() => { on.checked = !!S[layer]; box.classList.toggle('off', !S[layer]); });
  for (const [k, label, min, max, step, unit = ''] of knobs) {
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label; row.append(lb);
    if (min === 'col') {
      const sel = document.createElement('select');
      for (const [ck, [cl]] of Object.entries(SURROUND_COLS)) sel.append(new Option(cl, ck));
      sel.onchange = () => { S[k] = sel.value; opt = 'mix'; apply(); };
      row.append(sel, document.createElement('span'));
      syncs.push(() => { sel.value = S[k]; });
    } else {
      const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step }), o = document.createElement('output');
      row.append(i, o);
      i.oninput = () => { S[k] = +i.value; opt = 'mix'; apply(); };
      syncs.push(() => { i.value = S[k]; o.textContent = `${+(+S[k]).toFixed(3)}${unit}`; });
    }
    box.append(row);
  }
  $('layers').append(box);
}
$('min').onclick = () => $('panel').classList.toggle('min');
$('reset').onclick = () => { if (SURROUND_OPTIONS[opt]) S = optionVals(opt); apply(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(JSON.stringify(S)); $('ok').textContent = ' copied'; } catch { $('ok').textContent = ' select it below'; }
  setTimeout(() => { $('ok').textContent = ''; }, 1500);
};
apply();

// hold B = the bare table; H = the panel away (keys from this page and from the map in the frame)
const keys = (win) => {
  win.addEventListener('keydown', (e) => {
    if (e.repeat || e.target?.matches?.('input, select')) return;
    if (e.key === 'b' || e.key === 'B') { html.classList.add('before'); sur?.before(true); }
    if (e.key === 'h' || e.key === 'H') html.classList.toggle('hide');
  });
  win.addEventListener('keyup', (e) => { if (e.key === 'b' || e.key === 'B') { html.classList.remove('before'); sur?.before(false); } });
};
keys(window);

// wait for the site in the frame to build its map, then lay the table
const fr = $('site');
(async () => {
  let pm = null;
  const t0 = performance.now();
  for (let i = 0; i < 240 && !(pm && fr.contentWindow.__surround); i++) { await new Promise((r) => setTimeout(r, 250)); pm = fr.contentWindow?.__paper || null; }
  if (!pm) { $('status').textContent = 'the map did not load (no WebGL 2?)'; return; }
  keys(fr.contentWindow);
  sur = fr.contentWindow.__surround || await mountSurround(pm, S); // (an older site without it: lay it from here)
  $('status').textContent = `table laid · map ready in ${Math.round(performance.now() - t0)} ms`;
  const farOut = pm.P.zoomFar;
  const VIEWS = [
    ['Home', () => { pm.P.zoomFar = farOut; pm.home(); }],
    ['Closer', () => { pm.P.zoomFar = farOut; pm.tgt.dist = 5.6; }],
    ['Whole country', () => { pm.P.zoomFar = 30; pm.whole(); }],
    ['Low, from the south', () => { pm.P.zoomFar = 30; pm.sideView(); }],
  ];
  for (const [label, go] of VIEWS) { const b = document.createElement('button'); b.textContent = label; b.onclick = go; $('views').append(b); }
  apply();
  window.__paper = pm; window.__surround = sur; // for testing
})();
