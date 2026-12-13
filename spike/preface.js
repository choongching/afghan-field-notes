// Spike: the Preface — the big title in the sky, left hanging there, and the camera away down to the folded letter
// (spike/preface.html; the engine is js/map3d/preface.js, PREFACE_DEFAULTS). Five ways for the camera to go; every knob
// is live (the title's words and size rewrite it).
import { createPreface, PREFACE_DEFAULTS } from '../js/map3d/preface.js';

const $ = (id) => document.getElementById(id);

// the moves: [label, what it is, settings over PREFACE_DEFAULTS]
const OPTIONS = {
  tilt: ['A · Tilt and sink (the reference)', 'The camera tilts down as it sinks: the bank under the words is nearer than they are, so it rises faster and swallows them from below; white inside the cloud; out under its base, the letter ahead.',
    { dive: 12, diveAt: 0.55, lookBias: 1.9, dropBias: 0.85, dur: 4.6, ease: 'inOut' }],
  crane: ['B · Crane straight down', 'Looking level the whole way, the camera drops like a lift: the words slide up out of the top, the clouds rise past it floor by floor, and the letter rises in from the bottom edge.',
    { dive: 0, lookBias: 1, dropBias: 0.9, dur: 3.1, ease: 'soft', creep: 0.15 }],
  swoop: ['C · The swoop', 'A drone\'s dive: it noses down hard into the cloud tops, banking as it swings out to one side, then pulls out level under the base and curves round onto the letter.',
    { dive: 36, diveAt: 0.4, bank: 9, arc: 7, push: 4, lookBias: 0.7, dropBias: 0.95, dur: 5.2, ease: 'inOut' }],
  spiral: ['D · Spiral down', 'It circles as it sinks: the words turn away in the air (you see they hang in space), the clouds sweep sideways past, and it comes round to face the letter.',
    { orbit: 120, dive: 12, diveAt: 0.45, bank: 5, lookBias: 0.9, dropBias: 1, dur: 5.6, ease: 'soft' }],
  under: ['E · Under the words', 'It flies forward toward the title and dips under it, the words passing overhead, then dives into the bank behind them and comes down to the letter.',
    { push: 18, lookBias: 1.8, dive: 14, diveAt: 0.62, dropBias: 1.5, dur: 5.4, ease: 'inOut' }],
};

// [key, label, min | 'color' | 'text' | [[value, label]…], max, step, unit]
const KNOBS = [
  ['The title', [['kicker', 'First line', 'text'], ['name', 'Second line', 'text'], ['kickerSize', 'First line\'s size (× second)', 0.2, 0.8, 0.01, '×'],
    ['align', 'Lines', [['left', 'flush left (as the overture)'], ['centre', 'centred']]], ['titleW', 'Its width in the air', 6, 30, 0.1, ''],
    ['titleDist', 'This far off at the start', 12, 50, 0.5, ''], ['aimBelow', 'The camera looks below it by', -2, 8, 0.1, ''], ['titleX', '… sideways', -8, 8, 0.1, ''],
    ['ink', 'Ink', 'color'], ['inkAir', 'Air over the ink', 0, 0.5, 0.01, ''],
    ['titleAt', 'The hand starts at', 0, 3, 0.05, ' s'], ['titleWrite', '… writes it in', 1, 6, 0.1, ' s'], ['titleHold', 'It hangs, written, for', 0, 4, 0.05, ' s']]],
  ['The move', [['dur', 'Title to letter in', 2, 10, 0.1, ' s'], ['ease', 'Its pace', [['inOut', 'sets off and settles'], ['soft', 'gentler in and out'], ['quick', 'fast through the middle'], ['glide', 'sets off briskly, long settle']]],
    ['dropBias', 'Drops early ← → late', 0.4, 2.5, 0.01, ''], ['lookBias', 'Eyes lead ← → linger on the title', 0.3, 3, 0.01, ''],
    ['dive', 'Noses down', -10, 60, 0.5, '°'], ['diveAt', '… peaking at', 0.1, 0.9, 0.01, ''], ['bank', 'Banks (roll)', -20, 20, 0.5, '°'],
    ['arc', 'Swings out sideways', -15, 15, 0.1, ''], ['push', 'Flies forward mid-move', -10, 30, 0.1, ''], ['orbit', 'Circles round', -180, 180, 1, '°'],
    ['creep', 'Drifts in while it\'s written', 0, 1.5, 0.01, '/s'], ['breath', 'Hand-held breath', 0, 3, 0.01, '×'],
    ['letterDist', 'Ends this far from the letter', 1.5, 8, 0.05, ''], ['restY', 'The letter sits below the middle by', -0.3, 0.6, 0.01, ''],
    ['fov', 'Lens (° tall) at the start', 20, 70, 0.5, '°'], ['fovEnd', '… at the letter', 20, 70, 0.5, '°']]],
  ['The clouds', [['cloudsIn', 'Come up out of the sky in', 0, 3, 0.05, ' s'],
    ['camAbove', 'Camera starts above the bank\'s tops by', -1, 8, 0.05, ''], ['titleUp', 'The title above its eye by', -4, 10, 0.1, ''], ['bankDepth', 'Its thickness', 4, 40, 0.5, ''], ['bankCover', 'How cloudy', 0.2, 0.95, 0.01, ''],
    ['bankTowers', 'Towers rising above the tops', 0, 1, 0.01, ''], ['bankBelow', 'Its base, above the letter by', 1.5, 15, 0.1, ''],
    ['wisp', 'Wisps at the title\'s height', 0, 0.8, 0.01, ''], ['wispDepth', '… their layer\'s depth', 1, 14, 0.1, ''], ['wispStretch', '… flattened ×', 1, 6, 0.1, '×'],
    ['seaGap', 'The sea of cloud, under the letter by', 1, 20, 0.1, ''], ['seaDepth', '… its thickness', 2, 20, 0.1, ''], ['seaCover', '… how cloudy', 0.2, 0.95, 0.01, ''],
    ['scale', 'Cloud size (small ← → big)', 0.006, 0.05, 0.001, ''], ['billow', 'Wispy ← → billowy', 0, 1, 0.01, ''], ['erode', 'Torn edges', 0, 1.5, 0.01, ''],
    ['density', 'Thickness', 1, 12, 0.1, ''], ['soften', 'Grey bellies', 0, 0.8, 0.01, ''], ['floor', 'Light deep inside', 0.1, 1, 0.01, ''], ['dome', 'Round tops', 0.05, 0.9, 0.01, ''], ['whiteout', 'Inside the bank: lighter by', 0, 0.6, 0.01, ''], ['lightK', 'Self-shadow', 0, 4, 0.05, ''], ['bright', 'Brightness', 0.6, 1.6, 0.01, ''],
    ['haze', 'Far ones melt into the sky', 0, 1, 0.01, ''], ['wind', 'Drift', 0, 3, 0.05, ''], ['windDir', '… from', 0, 360, 1, '°'],
    ['boil', '… changing shape in place', 0, 2, 0.01, ''],
    ['near1', 'Clear of the lens within', 0.3, 6, 0.05, ''], ['far1', 'Gone by', 60, 400, 5, ''],
    ['steps', 'Quality: steps', 24, 128, 1, ''], ['res', '… resolution', 0.25, 1, 0.05, '×']]],
  ['The colour (white balance)', [['temp', 'Temperature (cool ← → warm)', -1, 1.5, 0.01, ''], ['tint', 'Tint (green ← → magenta)', -1, 1, 0.01, ''],
    ['expo', 'Exposure', -1.5, 1, 0.01, ' st'], ['sat', 'Saturation', 0, 1.5, 0.01, '×'], ['con', 'Contrast', 0.6, 1.5, 0.01, '×'],
    ['sepia', 'A sepia hint', 0, 1, 0.01, ''], ['sepiaCol', '… its tone', 'color'],
    ['vignette', 'Vignette: corners darker by', 0, 1, 0.01, ''], ['vigSize', '… starts at', 0, 1, 0.01, ''], ['vigSoft', '… softness', 0.1, 1.5, 0.01, ''], ['vigCol', '… toward', 'color']]],
  ['The sky and the light', [['skyTop', 'Sky above', 'color'], ['skyHorizon', 'At the horizon', 'color'], ['skyBelow', 'Below the horizon', 'color'],
    ['underTint', 'Under the bank: darker by', 0, 0.6, 0.01, ''], ['under', '… toward', 'color'], ['sunAz', 'Sun from (0 = ahead)', 0, 360, 1, '°'], ['sunAlt', '… its height', 5, 85, 1, '°'],
    ['sunGlow', 'Glow round the sun', 0, 0.4, 0.01, ''], ['lit', 'Clouds lit', 'color'], ['shade', 'Clouds in shade', 'color']]],
  ['The letter opens', [['openAt', 'Opens (s from the camera\'s arrival; − = as it settles)', -2, 2, 0.05, ' s'], ['unfoldDur', '… unfolds in', 0.6, 4, 0.05, ' s'],
    ['readFill', 'The camera pushes in: open, it fills', 0.4, 1, 0.01, '×'], ['readY', '… it sits (↑ +)', -0.3, 0.3, 0.005, ''], ['readStill', 'Open, it holds still (0 = sways on)', 0, 1, 0.01, ''],
    ['askMark', '"continue" shows it can be pressed', [['drawn', 'loop + light hatching from the start'], ['hatch', 'hatching scribbled in on hover'], ['loop', 'a pencil loop on hover']]], ['askSize', '… its size', 0.5, 1.6, 0.01, '×'],
    ['refoldDur', 'After "continue": folds in', 0.4, 3, 0.05, ' s'], ['downAt', 'The camera pans down (s after it has folded)', -1, 1, 0.05, ' s'],
    ['downDur', '… down into the cloud in', 1, 6, 0.1, ' s'], ['downPitch', '… turning down', 10, 90, 1, '°'], ['downDrop', '… sinking', 0, 20, 0.1, '']]],
  ['The letter', [['letterLight', 'Its paper\'s own light', 0, 1.2, 0.01, ''], ['letterSun', 'The sun on it', 0, 5, 0.05, ''], ['letterLean', 'Leans', -20, 20, 0.5, '°'], ['letterTurn', 'Turned', -40, 40, 0.5, '°'], ['letterSway', 'Sways', 0, 3, 0.05, '×'],
    ['follow', 'Turns toward the cursor', 0, 5, 0.05, '°'], ['followCam', 'The camera leans toward the cursor', 0, 3, 0.05, '°'], ['followEase', '… catching up in', 0.2, 4, 0.05, ' s']]],
];
const GRADE_PRESETS = {
  'like the map (warm, quiet)': { vignette: 0.25,  temp: 0.35, tint: 0.05, expo: -0.18, sat: 0.62, con: 0.95, sepia: 0.12, sepiaCol: '#f1e3c9' },
  'old print': { vignette: 0.4,  temp: 0.55, tint: 0.08, expo: -0.25, sat: 0.4, con: 0.9, sepia: 0.35, sepiaCol: '#efdcbc' },
  'faded morning': { vignette: 0.15,  temp: 0.15, tint: 0, expo: -0.05, sat: 0.55, con: 0.85, sepia: 0.06, sepiaCol: '#f1e3c9' },
  'none (as rendered)': { vignette: 0,  temp: 0, tint: 0, expo: 0, sat: 1, con: 1, sepia: 0, sepiaCol: '#f1e3c9' },
};
const SKY_PRESETS = {
  'soft blue': { skyTop: '#93abbf', skyHorizon: '#dde2e2', skyBelow: '#cdd2d3', shade: '#8d9097' },
  'paper sky': { skyTop: '#d3d0c8', skyHorizon: '#ebe7dd', skyBelow: '#dcd8cf', shade: '#8c857a' },
  'clear blue (the reference)': { skyTop: '#5f86b8', skyHorizon: '#c9d6e2', skyBelow: '#aebdcb', shade: '#8a93a3' },
  'the site\'s grey': { skyTop: '#b8b5af', skyHorizon: '#c9c6bf', skyBelow: '#b8b5af', shade: '#8c857a' },
};

const KEY = 'fieldnotes-preface-1';
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let opt = OPTIONS[store.opt] ? store.opt : 'crane'; // (the user's pick, 2026-12-12)
const wayOf = (k) => ({ ...PREFACE_DEFAULTS, ...OPTIONS[k][2] });
const settingsOf = (k) => ({ ...wayOf(k), ...(store[k] || {}) });
let S = settingsOf(opt);
const diff = () => Object.fromEntries(Object.entries(S).filter(([k, v]) => v !== PREFACE_DEFAULTS[k]));
const diffFromWay = () => { const w = wayOf(opt); return Object.fromEntries(Object.entries(S).filter(([k, v]) => v !== w[k])); };
const save = () => { store.opt = opt; store[opt] = diffFromWay(); localStorage.setItem(KEY, JSON.stringify(store)); };

// the journal: the site's own words (index.html's overture page), laid out by the letter's page
const paras = await fetch('../index.html').then((r) => r.text()).then((h) => [...new DOMParser().parseFromString(h, 'text/html').querySelectorAll('.ov-page p')].map((p) => p.textContent.trim()).filter(Boolean)).catch(() => []);
const host = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'letter' })); host.setAttribute('aria-hidden', 'true');
const pf = await createPreface({ canvas: $('stage'), settings: S, paras, host });
$('loading').remove();
const apply = (all = false) => pf.set(all ? { ...PREFACE_DEFAULTS, ...S } : S);

// ---------- the panel ----------
for (const [k, [label, desc]] of Object.entries(OPTIONS)) {
  const b = document.createElement('button'); b.dataset.k = k; b.textContent = label;
  const s = document.createElement('small'); s.textContent = desc; b.append(s);
  b.onclick = async () => { opt = k; S = settingsOf(k); save(); await apply(true); sync(); fromMove(); };
  $('opts').append(b);
}
const rows = [];
function addKnob(host, [k, label, a, b, step, unit = '']) {
  const row = document.createElement('div'); row.className = 'knob';
  const lb = document.createElement('label'); lb.textContent = label; row.append(lb);
  let input, out = null;
  if (a === 'color') input = Object.assign(document.createElement('input'), { type: 'color' });
  else if (a === 'text') input = Object.assign(document.createElement('input'), { type: 'text' });
  else if (Array.isArray(a)) { input = document.createElement('select'); for (const [v, l] of a) input.append(new Option(l, v)); }
  else { input = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step }); out = document.createElement('output'); }
  row.append(input); if (out) row.append(out); host.append(row);
  input.oninput = () => { S[k] = input.type === 'range' ? +input.value : input.value; save(); pf.set({ [k]: S[k] }); sync(); };
  rows.push(() => { const v = S[k]; if (input.type === 'range') { input.value = v; out.textContent = `${+(+v).toFixed(3)}${unit}`; } else input.value = v; });
}
KNOBS.forEach(([title, list], i) => {
  const d = document.createElement('details'); if (i < 2 || title.startsWith('The colour')) d.open = true;
  const s = document.createElement('summary'); s.textContent = title; d.append(s);
  if (title.startsWith('The colour')) {
    const r = document.createElement('div'); r.className = 'row';
    for (const [name, p] of Object.entries(GRADE_PRESETS)) {
      const b = document.createElement('button'); b.textContent = name;
      b.onclick = () => { Object.assign(S, p); save(); pf.set(p); sync(); }; r.append(b);
    }
    // the map's own colours, to hold the picture against: its table and its paper
    const sw = document.createElement('div'); sw.className = 'row'; sw.style.fontSize = '10.5px'; sw.style.color = '#a9a39a';
    for (const [c, l] of [['#b8b5af', 'the map\'s table'], ['#ebe7dd', 'its paper'], ['#37332e', 'its ink']]) {
      const x = document.createElement('span'); x.style.cssText = `display:inline-flex;align-items:center;gap:4px`;
      const dot = document.createElement('i'); dot.style.cssText = `width:14px;height:14px;border-radius:3px;background:${c};border:1px solid rgba(255,255,255,.2)`;
      x.append(dot, l); sw.append(x);
    }
    d.append(r, sw);
  }
  if (title.startsWith('The sky')) {
    const r = document.createElement('div'); r.className = 'row';
    for (const [name, p] of Object.entries(SKY_PRESETS)) {
      const b = document.createElement('button'); b.textContent = name;
      b.onclick = () => { Object.assign(S, p); save(); pf.set(p); sync(); }; r.append(b);
    }
    d.append(r);
  }
  for (const k of list) addKnob(d, k);
  $('knobs').append(d);
});
function sync() {
  for (const b of $('opts').children) b.classList.toggle('on', b.dataset.k === opt);
  for (const f of rows) f();
  $('out').textContent = JSON.stringify({ option: opt, ...diff() });
}

// ---------- the clock ----------
const fromMove = () => { pf.seek(Math.max(0, pf.T().moveAt - 0.8)); pf.playing = true; };
$('replay').onclick = () => { pf.seek(0); pf.playing = true; };
$('fromMove').onclick = fromMove;
$('pause').onclick = () => { pf.playing = !pf.playing; };
$('cont').onclick = () => pf.press();
$('fromLetter').onclick = () => { pf.seek(Math.max(0, pf.T().moveEnd - 1.6)); pf.playing = true; };
$('scrub').oninput = (e) => { pf.playing = false; pf.seek(+e.target.value); };
setInterval(() => {
  const T = pf.T(), t = pf.t; $('scrub').max = (T.downEnd + 1).toFixed(1);
  if (pf.playing) $('scrub').value = t;
  $('tOut').textContent = `${t.toFixed(1)} s`;
  $('pause').textContent = pf.playing ? 'Pause' : 'Play';
  const what = t < T.titleAt ? 'the sky' : t < T.titleDone ? 'writing the title' : t < T.moveAt ? 'the title hangs' : t < T.moveEnd ? 'the camera goes down'
    : pf.waiting ? 'the letter waits for "continue"' : t < T.openEnd ? 'the letter opens' : t < T.holdEnd ? 'the letter is open' : t < T.folded ? 'it folds back up' : t < T.downEnd ? 'down into the cloud' : 'in the cloud';
  $('status').textContent = `${what} · move ${T.moveAt.toFixed(1)}–${T.moveEnd.toFixed(1)} s · open ${T.openEnd.toFixed(1)} s`;
}, 100);
$('copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify({ option: opt, ...diff() }, null, 1));
$('reset').onclick = async () => { delete store[opt]; S = settingsOf(opt); save(); await apply(true); sync(); };
$('min').onclick = () => $('panel').classList.toggle('min');
sync();
window.__preface = { pf, get S() { return S; }, pick: (k) => $('opts').querySelector(`[data-k="${k}"]`)?.click() };
