// Spike: clouds beneath the folded letter; once it folds, the camera turns down and sinks through them to the map
// (the user, 2026-12-12: "the paper floating in the sky with clouds beneath it, and when the paper refolds and the camera
// pans downwards, we move the camera down past those layers and layers of soft clouds" — subtle, soft, delicate; after
// mont-fort.com). The flight is spike/paper-fold.js's, untouched (its panel on the right, its settings shared); this
// adds the clouds (js/map3d/clouds.js) and a panel on the left to choose how they are drawn. The study: research/clouds.md.
// ?cloud=<option> · ?t=<s> · ?bare
import { createClouds, CLOUD_DEFAULTS } from '../js/map3d/clouds.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const F = await new Promise((ok) => { const f = () => (window.__fold ? ok(window.__fold) : setTimeout(f, 60)); f(); });
const { pm } = F, { THREE, camera } = pm;

// the options: [label, what it is, settings over CLOUD_DEFAULTS]
const OPTIONS = { // (over CLOUD_DEFAULTS = the user's pick, E, pasted 2026-12-12)
  sheets: ['A · Watercolour sheets', 'Paper-thin sheets of cloud at four heights, softly lit, the pigment darker at the rims and settling in the grain.', { style: 'sheets', edgeInk: 0.25, grain: 0.3 }],
  cut: ['B · Cut paper', 'Crisp-edged sheets with a deckled rim, each casting a soft shadow on the one below: layers of torn paper.',
    { style: 'sheets', soft: 0.025, edgeInk: 0.55, edgeW: 0.05, grain: 0.2, cast: 0.55, slices: 1, billow: 0.7, erode: 0.2, lightK: 1, cover: 0.5 }],
  cards: ['C · As mont-fort', 'Their technique as it is: unlit two-colour noise cards and a round hole in the middle of the screen. For reference.',
    { style: 'sheets', soft: 0.4, lightK: 0, under: 0.15, cast: 0, edgeInk: 0, grain: 0, billow: 0.25, erode: 0.5, holeMode: 'screen', holeR: 14, lit: '#f6f7f8', shade: '#c6cfd3', slices: 3 }],
  puffs: ['D · Soft puffs', 'Hundreds of soft camera-facing puffs where the field is dense (the classic billboard clouds): the most depth as you pass.',
    { style: 'puffs', soft: 0.3, edgeInk: 0.15, grain: 0.2, lightK: 1.2, scale: 0.02, cover: 0.55, billow: 0.45, erode: 0.35 }],
  volume: ['E · Volume — your pick', 'The field ray-marched as real volume at half resolution: light through it toward the sun. Your settings, pasted 2026-12-12.', {}],
  pencil: ['F · Volume, pencil-shaded', 'Your volume, its shade drawn in wavering pencil hatching and its rim inked like a watercolour.',
    { edgeInk: 0.45, hatch: 0.4, hatchGap: 0.3, hatchW: 0.07 }],
};
const KEY = 'fieldnotes-cloud-descent-1';
let store = {}; try { store = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let opt = OPTIONS[q.get('cloud')] ? q.get('cloud') : (OPTIONS[store.opt] ? store.opt : 'volume');
const settingsOf = (k) => ({ ...CLOUD_DEFAULTS, ...OPTIONS[k][2], ...(store[k] || {}) });
let S = settingsOf(opt);

const cl = await createClouds(pm, S);
S = cl.S;

// ---------- the clock: the descent is the fold flight's turn → arrive ----------
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const baseFov = camera.fov, baseBlur = pm.P.dofBlur, center = new THREE.Vector3(pm.P.oEnd.lx, 0, pm.P.oEnd.lz);
pm.on('frame', ({ now }) => { // after paper-fold.js's own (it placed the camera)
  const t = F.t, T = F.T, u = clamp01((t - T.turn) / Math.max(0.1, T.arrive - T.turn));
  // a breath of the lens on the way through: wider (or tighter) in the clouds, exactly home's at landing
  const bump = t > T.turn ? Math.sin(Math.PI * u ** 0.6) ** 2 : 0;
  const fov = baseFov + S.fovPunch * bump;
  if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
  cl.visible = t < T.arrive + 0.5;
  // the depth of field (focused on the land) would blur the clouds as the land behind them: let it go on the way through
  const inClouds = smooth((t - T.turn + 0.8) / 0.8) * (1 - smooth((u - 0.7) / 0.3));
  pm.P.dofBlur = baseBlur * (1 - S.sharp * inClouds);
  cl.tick(now, { hole: smooth((u - S.holeAt) / Math.max(0.05, S.holeDur)), center, sky: 1 - smooth((u - 0.55) / 0.45) });
});
pm.on('fps', (ev) => { $('cstatus').textContent = `${cl.kind} · ${cl.count} ${cl.kind === 'puffs' ? 'puffs' : 'draws'} · ${ev.fps} fps`; });

// ---------- panel ----------
const KNOBS = [
  ['The deck', [['lo', 'Lowest at', 4, 16, 0.1], ['hi', 'Highest at', 8, 30, 0.1], ['layers', 'Layers', 1, 8, 1], ['slices', 'Sheets per layer', 1, 5, 1, '', 'sheets'], ['sliceGap', 'Their spacing', 0.1, 1.5, 0.05, '', 'sheets'],
    ['scale', 'Cloud size (small →)', 0.006, 0.06, 0.001], ['cover', 'Cover', 0.1, 0.95, 0.01], ['soft', 'Softness', 0, 0.8, 0.005], ['billow', 'Wispy ↔ billowy', 0, 1, 0.01],
    ['erode', 'Torn edges', 0, 1, 0.01], ['thin', 'Upper layers thinner', 0, 0.8, 0.01], ['wind', 'Drift', 0, 3, 0.05], ['windDir', 'Drift direction', 0, 360, 1, '°']]],
  ['Light', [['sunAz', 'Sun from', 0, 360, 1, '°'], ['sunAlt', 'Sun height', 5, 85, 1, '°'], ['lightK', 'Modelling', 0, 4, 0.05], ['under', 'Darker below', 0, 0.8, 0.01],
    ['cast', 'Shadow on the sheet below', 0, 1, 0.01, '', 'sheets'], ['bright', 'Brightness', 0.5, 1.5, 0.01], ['lit', 'Lit colour', 'color'], ['shade', 'Shade colour', 'color']]],
  ['Made by hand', [['edgeInk', 'Darker rims', 0, 1, 0.01], ['edgeW', 'Rim width', 0.01, 0.5, 0.005], ['grain', 'Grain / deckle', 0, 1, 0.01],
    ['hatch', 'Pencil hatching', 0, 1, 0.01], ['hatchGap', 'Hatch spacing', 0.05, 0.6, 0.005], ['hatchW', 'Hatch weight', 0.02, 0.3, 0.005], ['hatchAng', 'Hatch angle', 0, 180, 1, '°']]],
  ['Passing through', [['near0', 'Gone when this near', 0, 3, 0.05], ['near1', 'Whole from', 0.5, 12, 0.1], ['cross', 'Fade at its height', 0.1, 4, 0.05, '', 'sheets'],
    ['far0', 'Melts into the sky from', 10, 90, 1], ['far1', '… gone at', 30, 160, 1], ['haze', 'Sky colour far off', 0, 1, 0.01]]],
  ['The opening', [['holeMode', 'Round', [['world', 'the landing point'], ['screen', 'the middle of the screen']]], ['holeR', 'Its size', 2, 30, 0.5], ['holeAt', 'Opens at (of the way down)', 0, 1, 0.01],
    ['holeDur', 'Opening takes', 0.05, 1, 0.01], ['holeRag', 'Ragged edge', 0, 1.2, 0.01], ['holeTop', 'Top layer opens', 0, 1, 0.01]]],
  ['Puffs', [['puffN', 'How many', 50, 1500, 10], ['puffSize', 'Size', 1, 14, 0.1]], 'puffs'],
  ['Volume', [['bandK', 'Clear air between layers', 0, 3, 0.05], ['steps', 'Steps', 12, 128, 1], ['res', 'Resolution', 0.25, 1, 0.05], ['density', 'Density', 0.2, 4, 0.05], ['lightStep', 'Light step', 0.2, 3, 0.05]], 'volume'],
  ['The camera', [['fovPunch', 'Lens breathes through clouds', -12, 16, 0.5, '°'], ['sharp', 'Sharp through the clouds', 0, 1, 0.01], ['sky', 'Sky paler on the way down', 0, 1, 0.01]]],
];

for (const [k, [label, desc]] of Object.entries(OPTIONS)) {
  const b = document.createElement('button'); b.dataset.k = k; b.textContent = label;
  const s = document.createElement('small'); s.textContent = desc; b.append(s);
  b.onclick = () => { opt = k; S = settingsOf(k); cl.set(S); S = cl.S; save(); sync(); };
  $('opts').append(b);
}
const rows = [];
let timer = null;
for (const [title, knobs, only] of KNOBS) {
  const h = document.createElement('h2'); h.textContent = title; $('cknobs').append(h);
  const group = [h];
  for (const [k, label, a, b, step, unit = '', onlyK] of knobs) {
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label; row.append(lb);
    let input, out = document.createElement('output');
    if (a === 'color') { input = Object.assign(document.createElement('input'), { type: 'color' }); }
    else if (Array.isArray(a)) { input = document.createElement('select'); for (const [v, l] of a) input.append(new Option(l, v)); input.style.gridColumn = 'span 2'; out = null; }
    else input = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step });
    row.append(input); if (out) row.append(out); $('cknobs').append(row); group.push(row);
    input.oninput = () => {
      const v = input.type === 'range' ? +input.value : input.value;
      // structural knobs rebuild the clouds: wait for the hand to stop
      if (['layers', 'slices', 'sliceGap', 'lo', 'hi', 'puffN', 'puffSize'].includes(k) || (S.style === 'puffs' && ['scale', 'cover', 'billow', 'thin'].includes(k))) { S[k] = v; clearTimeout(timer); timer = setTimeout(() => cl.set({}), 200); }
      else cl.set({ [k]: v });
      save(); sync();
    };
    rows.push(() => {
      if (input.type === 'range') { input.value = S[k]; out.textContent = `${+(+S[k]).toFixed(3)}${unit}`; } else input.value = S[k];
      row.style.display = onlyK && onlyK !== S.style ? 'none' : '';
    });
  }
  if (only) rows.push(() => { for (const el of group) el.style.display = S.style === only ? '' : 'none'; });
}
function save() { store.opt = opt; store[opt] = { ...S }; localStorage.setItem(KEY, JSON.stringify(store)); }
function sync() {
  for (const b of $('opts').children) b.classList.toggle('on', b.dataset.k === opt);
  for (const f of rows) f();
  $('cout').textContent = JSON.stringify({ option: opt, ...S });
}
$('ccopy').onclick = () => navigator.clipboard?.writeText(JSON.stringify({ option: opt, ...S }, null, 1));
$('creset').onclick = () => { delete store[opt]; S = settingsOf(opt); cl.set(S); S = cl.S; save(); sync(); };
$('cmin').onclick = () => $('cpanel').classList.toggle('min');
$('descent').onclick = () => { F.seek(F.T.holdEnd + 0.01); F.playing = true; };
$('fromstart').onclick = () => { F.seek(0); F.playing = true; };
sync();
window.__clouds = { cl, get S() { return S; }, F, pick: (k) => $('opts').querySelector(`[data-k="${k}"]`)?.click() };
