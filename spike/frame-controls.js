// Frame controls spike: where music, the view, "Afghanistan, today" and the trip live, built into the printed frame.
// The live site runs in an iframe (same origin) with its own controls (the user's pick, option B); every option here
// replaces them through the site's own module, js/map/frame-controls.js, with the site's own pieces (window.__controlDeps:
// map, stacks, frame, music, view, almanac) — so it drives the real map, music and stacks. Each option keeps its own
// knobs; settings persist in localStorage; "Copy settings" gives the JSON for CONTROLS / COMMON / OPTIONS in the module.

import { COMMON, CONTROLS, OPTIONS as MODULE_OPTIONS, mountControls } from '../js/map/frame-controls.js';

const OPTIONS = {
  asis: { label: 'In the site now', note: `option ${CONTROLS.option}, as built`, o: {},
    find: 'What the site mounts itself: CONTROLS + COMMON in js/map/frame-controls.js.', use: '—' },
  ...MODULE_OPTIONS,
};

const KEY = 'fieldnotes-framectl';
const VIEWPORTS = { desktop: ['100%', '100%'], tablet: ['820px', '1100px'], phone: ['390px', '780px'] };
const SITES = { 'whole map': '../index.html?nooverture&f=1', '3×': '../index.html?nooverture&f=3&at=1300,420' };

// per-option knobs: [kind, key, label, ...]
const KNOBS = {
  crown: [['range', 'h', 'Height', 26, 50, 1, 'px'], ['range', 'steps', 'Shoulder steps', 0, 3, 1], ['seg', 'rest', 'At rest', ['time', 'time+temp']], ['seg', 'open', 'Today opens on', ['hover', 'click']]],
  seals: [['range', 'R', 'Seal radius', 16, 40, 1, 'px'], ['range', 'inset', 'Inwards', 0, 1, 0.05], ['seg', 'rest', 'Line by today', ['none', 'time', 'time+temp']], ['check', 'spin', 'Petals turn while music plays']],
  foot: [['range', 'h', 'Height', 26, 50, 1, 'px'], ['range', 'steps', 'Shoulder steps', 0, 3, 1], ['check', 'words', 'Words beside the icons'], ['check', 'hint', 'First-visit hint inside'], ['seg', 'open', 'Today opens on', ['hover', 'click']]],
  tabs: [['seg', 'side', 'Edge', ['right', 'left']], ['seg', 'place', 'Place', ['middle', 'lower']], ['range', 'size', 'Tab size', 0.7, 1.5, 0.05], ['seg', 'drawers', 'Drawers for', ['today', 'all']]],
  band: [['range', 'h', 'Open height', 30, 64, 1, 'px'], ['range', 'reach', 'Opens within', 20, 160, 5, 'px'], ['seg', 'pull', 'Pull shows', ['chevron', 'time']], ['check', 'peek', 'Opens once on arrival']],
  rail: [['range', 'h', 'Height', 24, 44, 1, 'px'], ['range', 'inset', 'Side room', 0, 300, 5, 'px'], ['seg', 'names', 'Bead names', ['current', 'all']], ['check', 'clock', 'Kabul time in the top tablet']],
};
const COMMON_KNOBS = [
  ['range', 'scale', 'Size', 0.7, 1.5, 0.05], ['range', 'wash', 'Green wash', 0, 0.45, 0.01], ['range', 'hatch', 'Engraving gap', 0, 8, 0.1, 'px'],
  ['range', 'ring', 'Border width', 2, 9, 0.5, 'px'], ['range', 'paper', 'Paper tooth', 0, 1, 0.01], ['range', 'shadow', 'Shadow', 0, 1, 0.01],
  ['seg', 'onColour', '"On" colour', ['tile', 'green', 'red']], ['seg', 'labels', 'Pencil labels', ['hover', 'always', 'never']],
  ['check', 'glint', 'Light runs over it on arrival'], ['check', 'tuck', 'Zoomed in: weather steps aside'],
];

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const store = saved.store || {};
let opt = saved.opt in OPTIONS ? saved.opt : 'crown';
let common = { ...COMMON, ...(saved.common || {}) };
let vpMode = saved.vp in VIEWPORTS ? saved.vp : 'desktop';
let compare = false, showOpen = false, start = saved.start in SITES ? saved.start : 'whole map';
const U = new URLSearchParams(location.search); // ?opt=seals&vp=phone&nopanel&open (screenshots)
if (U.get('opt') in OPTIONS) opt = U.get('opt');
if (U.get('vp') in VIEWPORTS) vpMode = U.get('vp');
if (U.has('nopanel')) document.body.classList.add('nopanel');
if (U.has('open')) showOpen = true;
if (U.has('z3')) start = '3×';
const settingsOf = (k) => ({ ...OPTIONS[k].o, ...(store[k] || {}) });
let o = settingsOf(opt);
const save = () => { if (U.has('shot')) return; store[opt] = o; localStorage.setItem(KEY, JSON.stringify({ opt, store, common, vp: vpMode, start })); };

// ---------------- the live site ----------------
const vp = document.getElementById('vp');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let live = null; // { win, ctl }
async function ready(frameEl) {
  const w = frameEl.contentWindow;
  for (let i = 0; i < 400 && !(w.__controls && w.__controlDeps); i++) await sleep(100);
  await sleep(250);
  return w;
}
// the site's own controls make way; 'asis' = the site's own pick, with its defaults
const mountIn = (w, k, settings, com) => {
  w.__controls?.destroy(); w.__controls = null;
  const c = k === 'asis' ? mountControls(w, CONTROLS.option, {}, {}, w.__controlDeps) : mountControls(w, k, settings, com, w.__controlDeps);
  w.__controls = c;
  return c;
};
function remount() {
  if (!live) return;
  live.ctl = mountIn(live.win, opt, o, common);
  if (showOpen) setTimeout(() => live.ctl.forceOpen(true), 300);
}
function stage() {
  vp.innerHTML = '';
  const [vw, vh] = VIEWPORTS[vpMode];
  vp.style.setProperty('--vpw', compare ? '100%' : vw); vp.style.setProperty('--vph', compare ? '100%' : vh);
  if (compare) return grid();
  const f = document.createElement('iframe');
  f.title = 'The live map'; f.src = SITES[start];
  vp.append(f);
  live = null;
  f.addEventListener('load', async () => { live = { win: await ready(f), ctl: null }; remount(); });
}
function grid() {
  const g = document.createElement('div'); g.className = 'grid';
  vp.append(g);
  const fit = () => g.querySelectorAll('.view').forEach((c) => { c.querySelector('iframe').style.transform = `scale(${c.clientWidth / 1440})`; });
  for (const k of Object.keys(OPTIONS)) {
    const cell = document.createElement('div'); cell.className = 'cell';
    const f = document.createElement('iframe'); f.src = `${SITES[start]}&nomusic`; f.tabIndex = -1; f.title = OPTIONS[k].label;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = `${OPTIONS[k].label} — use this`;
    b.onclick = () => { opt = k; o = settingsOf(k); compare = false; save(); panel(); stage(); };
    const view = document.createElement('div'); view.className = 'view'; view.append(f);
    cell.append(view, b); g.append(cell);
    f.addEventListener('load', async () => {
      const w = await ready(f), c = mountIn(w, k, settingsOf(k), { ...common, glint: false });
      if (showOpen) setTimeout(() => c.forceOpen(true), 300);
    });
  }
  requestAnimationFrame(fit);
  new ResizeObserver(fit).observe(g);
}

// ---------------- panel ----------------
const P = document.getElementById('panel');
function control(target, [kind, key, label, a, b, step, unit = ''], onSet) {
  const row = document.createElement('div');
  if (kind === 'range') {
    row.className = 'row';
    row.innerHTML = `<span>${label}</span><input type="range" min="${a}" max="${b}" step="${step}" value="${target[key]}"><output>${target[key]}${unit}</output>`;
    const inp = row.querySelector('input'), out = row.querySelector('output');
    inp.oninput = () => { target[key] = +inp.value; out.textContent = `${inp.value}${unit}`; onSet(); };
  } else if (kind === 'seg') {
    row.className = 'row two';
    row.innerHTML = `<span>${label}</span><div class="seg"></div>`;
    for (const v of a) {
      const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = v; bt.className = target[key] === v ? 'on' : '';
      bt.onclick = () => { target[key] = v; row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === bt)); onSet(); };
      row.querySelector('.seg').append(bt);
    }
  } else {
    row.className = 'row two';
    row.innerHTML = `<span></span><label><input type="checkbox"${target[key] ? ' checked' : ''}> ${label}</label>`;
    row.querySelector('input').onchange = (e) => { target[key] = e.target.checked; onSet(); };
  }
  return row;
}
let debounce = 0;
const changed = () => { save(); out(); clearTimeout(debounce); debounce = setTimeout(() => (compare ? stage() : remount()), 120); };
function out() { const t = P.querySelector('#out'); if (t) t.value = JSON.stringify({ option: opt, settings: o, common }, null, 2); }
function panel() {
  const O = OPTIONS[opt];
  P.innerHTML = `<h1>Frame controls — design options</h1>
    <p class="note">Music, the view (zoom) and today's Kabul note, gathered into the printed frame and shown in steps:
    <b>at rest</b> a quiet piece of the frame → <b>noticed</b> (hover) a pencilled name → <b>used</b> (click) it opens.
    The live map is in the frame: the controls really lean in, play the music and open.</p>
    <h2>Options</h2><div class="presets"></div>
    <div class="how"><p><b>How it's found</b>${O.find}</p><p><b>How it works</b>${O.use}</p></div>
    <div class="btns"><button type="button" id="cmp" class="${compare ? 'primary' : ''}">${compare ? 'Back to one' : 'Compare all'}</button>
      <button type="button" id="openBtn" class="${showOpen ? 'primary' : ''}">${showOpen ? 'Showing: opened' : 'Showing: at rest'}</button>
      <button type="button" id="replay">Replay arrival</button></div>
    <h2>Preview</h2><div id="vpSeg"></div><div id="startSeg"></div>
    ${KNOBS[opt] ? `<h2>${O.label.replace(/^. · /, '')}</h2><div id="g-opt"></div>` : ''}
    <h2>All options</h2><div id="g-common"></div>
    <h2>Settings</h2><div class="btns"><button type="button" class="primary" id="copy">Copy settings</button><button type="button" id="reset">Reset option</button></div>
    <textarea id="out" readonly></textarea>`;
  const pres = P.querySelector('.presets');
  for (const [k, p] of Object.entries(OPTIONS)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = k === opt ? 'on' : '';
    b.innerHTML = `<b>${p.label}</b><span>${p.note}</span>`;
    b.onclick = () => { opt = k; o = settingsOf(k); save(); panel(); compare ? stage() : remount(); };
    pres.append(b);
  }
  P.querySelector('#cmp').onclick = () => { compare = !compare; panel(); stage(); };
  P.querySelector('#openBtn').onclick = () => { showOpen = !showOpen; panel(); compare ? stage() : live?.ctl?.forceOpen(showOpen); };
  P.querySelector('#replay').onclick = () => (compare ? stage() : remount());
  const vs = control({ v: vpMode }, ['seg', 'v', 'Screen', Object.keys(VIEWPORTS)], () => {});
  vs.querySelectorAll('.seg button').forEach((bt) => bt.addEventListener('click', () => { vpMode = bt.textContent; save(); if (!compare) { const [w, h] = VIEWPORTS[vpMode]; vp.style.setProperty('--vpw', w); vp.style.setProperty('--vph', h); setTimeout(remount, 350); } }));
  P.querySelector('#vpSeg').append(vs);
  P.querySelector('#startSeg').append(control({ v: start }, ['seg', 'v', 'Start at', Object.keys(SITES)], () => {}));
  P.querySelectorAll('#startSeg .seg button').forEach((bt) => bt.addEventListener('click', () => { start = bt.textContent; save(); stage(); }));
  for (const k of KNOBS[opt] || []) P.querySelector('#g-opt').append(control(o, k, changed));
  for (const k of COMMON_KNOBS) P.querySelector('#g-common').append(control(common, k, changed));
  P.querySelector('#copy').onclick = async () => { out(); try { await navigator.clipboard.writeText(P.querySelector('#out').value); P.querySelector('#copy').textContent = 'Copied ✓'; } catch { P.querySelector('#out').select(); } };
  P.querySelector('#reset').onclick = () => { o = { ...OPTIONS[opt].o }; common = { ...COMMON }; save(); panel(); compare ? stage() : remount(); };
  out();
}
document.getElementById('hidePanel').onclick = (e) => { const off = document.body.classList.toggle('nopanel'); e.target.textContent = off ? 'Panel' : 'Hide panel'; setTimeout(remount, 50); };

panel();
stage();
