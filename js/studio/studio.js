// Map Studio — an internal bench for tuning the sketch map's drawing style (spike/map-studio.html).
// Sliders → a style object → the render worker redraws the whole map (all zoom tiers) → shown here with the
// same tier fades as the site. "Copy settings" hands the changed values over, to be baked into the site.
import { STYLE_DEFAULTS, FRAME } from '../map/sketch-map.js';
import { TIERS } from '../map/tiers.js';
import { SECTIONS, PRESETS } from './knobs.js';

const $ = (s, el = document) => el.querySelector(s);
const STORE = 'fieldnotes-studio', LOOKS = 'fieldnotes-studio-looks';
const clone = (o) => JSON.parse(JSON.stringify(o));
// the live site's look (data/map-style.json); the studio's `style` = only the changes on top of it
const { _note, ...SITE } = await fetch('../data/map-style.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({}));
const base = (k) => { const [a, b] = k.split('.'); return SITE[a]?.[b] ?? STYLE_DEFAULTS[a][b]; };
const get = (st, k) => { const [a, b] = k.split('.'); return st[a]?.[b] ?? base(k); };
const isDefault = (k, v) => Math.abs(v - base(k)) < 1e-9;
const full = (st) => Object.fromEntries([...new Set([...Object.keys(SITE), ...Object.keys(st)])].map((a) => [a, { ...(SITE[a] || {}), ...(st[a] || {}) }]));
const prune = (st) => { let out = {}; for (const [a, o] of Object.entries(st)) for (const [b, v] of Object.entries(o)) if (STYLE_DEFAULTS[a] && b in STYLE_DEFAULTS[a]) out = set(out, `${a}.${b}`, v); return out; };
function set(st, k, v) {
  const [a, b] = k.split('.'), out = clone(st);
  if (isDefault(k, v)) { if (out[a]) { delete out[a][b]; if (!Object.keys(out[a]).length) delete out[a]; } }
  else (out[a] ||= {})[b] = v;
  return out;
}
const changedCount = (st) => Object.values(st).reduce((n, o) => n + Object.keys(o).length, 0);

// ---------- state ----------
let style = prune((() => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } })());
const undo = [], redo = [];
const hidden = new Set();
function commit(next, { record = true } = {}) {
  if (JSON.stringify(next) === JSON.stringify(style)) return;
  if (record) { undo.push(style); redo.length = 0; }
  style = next;
  localStorage.setItem(STORE, JSON.stringify(style));
  syncPanel(); syncBar(); requestRender();
}

// ---------- rendering (worker) ----------
const worker = new Worker(new URL('./render-worker.js', import.meta.url), { type: 'module' });
let job = 0, shown = -1, pending = null, timer = 0, busy = false;
const waiters = new Map();
worker.onmessage = ({ data }) => { const w = waiters.get(data.id); waiters.delete(data.id); w && w(data); };
const draw = (st) => new Promise((res) => { const id = ++job; waiters.set(id, res); worker.postMessage({ id, style: full(st), seed: 'marco' }); });
function requestRender() { clearTimeout(timer); timer = setTimeout(renderNow, 140); status('Drawing…', true); }
async function renderNow() {
  if (busy) { pending = true; return; }
  busy = true; pending = false;
  const res = await draw(style);
  busy = false;
  if (res.error) { status('Error — see console', false); console.error(res.error); }
  else { $('#after').innerHTML = res.svg; shown = res.id; status(`Drawn in ${(res.ms / 1000).toFixed(1)} s`, false); applyTiers(); }
  if (pending) renderNow();
}
function status(t, working) { const s = $('#status'); s.textContent = t; s.classList.toggle('working', working); }

// ---------- camera: pan + zoom, tiers fade like the site ----------
const stage = $('#stage');
const cam = { s: 1, x: 0, y: 0 };
const fitScale = () => Math.min(stage.clientWidth / FRAME.w, stage.clientHeight / FRAME.h) * 0.96;
const zf = () => cam.s / fitScale(); // 1 = whole map, 3 = the site's close view
function place() {
  const t = `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})`;
  for (const el of document.querySelectorAll('.cam')) el.style.transform = t;
  stage.style.setProperty('--cs', cam.s.toFixed(4));
  stage.style.setProperty('--lz', (0.9 + 0.1 * Math.min(3, zf()) / 3 * 1).toFixed(3));
  applyTiers();
  $('#zoomread').textContent = `${zf().toFixed(1)}×`;
  for (const b of document.querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === lastView);
  syncZoomNotes();
}
let lastView = 'whole';
function view(zoom, mx, my, name) {
  const s = fitScale() * zoom;
  cam.s = s; cam.x = stage.clientWidth / 2 - mx * s; cam.y = stage.clientHeight / 2 - my * s;
  lastView = name || ''; place();
}
const VIEWS = { whole: [1, FRAME.w / 2, FRAME.h / 2], kabul: [3, 1120, 570], wakhan: [3, 1485, 285], herat: [3, 490, 625], kandahar: [3, 805, 910], bamiyan: [3, 985, 540] };
const ramp = (z, [a, b]) => (b <= a ? (z >= a ? 1 : 0) : Math.max(0, Math.min(1, (z - a) / (b - a))));
function applyTiers() {
  const z = zf();
  for (const t of TIERS) stage.style.setProperty(`--${t.id}`, ramp(z, t.reveal).toFixed(3));
  // lettering that the site fades in or out on its own schedule (labelRule in tiers.js)
  stage.style.setProperty('--lbl1', ramp(z, [1.2, 1.5]).toFixed(3));
  stage.style.setProperty('--lblhide', (1 - ramp(z, [1.7, 2.1])).toFixed(3));
}
// tier fades as CSS (overview layers stay at 1)
$('#tiercss').textContent = TIERS.filter((t) => t.reveal[1] > 0).map((t) => `${t.layers.map((l) => `.sketch-map .layer-${l}`).join(',')}{opacity:var(--${t.id})}`).join('\n')
  + '\n.sketch-map .t-landmark,.sketch-map .t-river,.sketch-map .t-place--small{opacity:var(--lbl1)}\n.sketch-map .t-region--range,.sketch-map .t-region--wakhan{opacity:var(--lblhide)}';

let drag = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.split-handle, .canvas-ui')) return;
  drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y }; stage.setPointerCapture(e.pointerId); stage.classList.add('grabbing');
});
stage.addEventListener('pointermove', (e) => { if (!drag) return; cam.x = drag.cx + e.clientX - drag.x; cam.y = drag.cy + e.clientY - drag.y; lastView = ''; place(); });
stage.addEventListener('pointerup', () => { drag = null; stage.classList.remove('grabbing'); });
stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = stage.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), z = Math.max(0.7, Math.min(5, zf() * f)), s = z * fitScale();
  cam.x = px - ((px - cam.x) * s) / cam.s; cam.y = py - ((py - cam.y) * s) / cam.s; cam.s = s; lastView = ''; place();
}, { passive: false });
stage.addEventListener('dblclick', (e) => {
  if (e.target.closest('.canvas-ui, .split-handle')) return;
  if (zf() > 1.6) return view(...VIEWS.whole, 'whole');
  const r = stage.getBoundingClientRect(), mx = (e.clientX - r.left - cam.x) / cam.s, my = (e.clientY - r.top - cam.y) / cam.s;
  view(3, mx, my);
});
addEventListener('resize', () => { const [z, x, y] = VIEWS[lastView] || VIEWS.whole; view(z, x, y, lastView || 'whole'); });

// ---------- compare: split before/after, or hold \ ----------
let compare = 'off';
function setCompare(m) {
  compare = m; stage.dataset.compare = m;
  for (const b of document.querySelectorAll('[data-compare]')) b.setAttribute('aria-pressed', String(b.dataset.compare === m));
  if (m !== 'off') ensureBefore();
}
let beforeDone = false;
async function ensureBefore() { if (beforeDone) return; beforeDone = true; const res = await draw({}); $('#before').innerHTML = res.svg; applyTiers(); }
const handle = $('.split-handle');
handle.addEventListener('pointerdown', (e) => {
  e.stopPropagation(); handle.setPointerCapture(e.pointerId);
  const move = (ev) => { const r = stage.getBoundingClientRect(); stage.style.setProperty('--split', `${Math.max(2, Math.min(98, ((ev.clientX - r.left) / r.width) * 100))}%`); };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', () => handle.removeEventListener('pointermove', move), { once: true });
});

// ---------- panel ----------
const panel = $('#panel');
panel.innerHTML = SECTIONS.map((sec) => `
  <section class="sec" data-sec="${sec.id}">
    <header>
      <button class="sec-toggle" aria-expanded="true"><span class="chev" aria-hidden="true"></span>${sec.title}<span class="dot" hidden></span></button>
      ${sec.layers.length ? `<button class="icon eye" title="Show / hide on the map" aria-pressed="true" data-eye="${sec.id}"><svg viewBox="0 0 20 20"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.4"/></svg></button>` : ''}
      <button class="icon reset" title="Reset this section" data-reset="${sec.id}"><svg viewBox="0 0 20 20"><path d="M4 10a6 6 0 1 0 1.8-4.3M4 3.5v3h3"/></svg></button>
    </header>
    <p class="hint">${sec.hint}</p>
    ${sec.zoom ? `<p class="zoom-note" hidden>Only visible when zoomed in. <button data-view="kabul">Look at 3×</button></p>` : ''}
    <div class="knobs">${sec.knobs.map((kn) => `
      <label class="knob" data-k="${kn.k}" title="${kn.tip ? `${kn.tip} · ` : ''}Double-click to reset">
        <span class="kl">${kn.label}</span><output></output>
        <input type="range" min="${kn.min}" max="${kn.max}" step="${kn.step}" data-k="${kn.k}">
        <i class="default-tick" aria-hidden="true"></i>
      </label>`).join('')}</div>
  </section>`).join('');

const fmt = (kn, v) => kn.fmt === '%' ? `${Math.round(v * 100)}%` : kn.fmt === 'x' ? `${(+v).toFixed(2)}×` : kn.fmt === 'px' ? `${+v} px` : kn.fmt === '°' ? (v == 0 ? 'off' : `${(+v).toFixed(2)}°`) : `${+v}`;
const KN = Object.fromEntries(SECTIONS.flatMap((s) => s.knobs.map((k) => [k.k, k])));
function syncPanel() {
  for (const lab of panel.querySelectorAll('.knob')) {
    const kn = KN[lab.dataset.k], v = get(style, kn.k), inp = $('input', lab);
    if (document.activeElement !== inp) inp.value = v;
    $('output', lab).textContent = fmt(kn, v);
    lab.classList.toggle('changed', !isDefault(kn.k, v));
    const d = base(kn.k);
    $('.default-tick', lab).style.left = `calc(7px + ${((d - kn.min) / (kn.max - kn.min)).toFixed(4)} * (100% - 14px))`;
    inp.style.setProperty('--fill', `${((v - kn.min) / (kn.max - kn.min)) * 100}%`);
  }
  for (const sec of SECTIONS) $(`[data-sec="${sec.id}"] .dot`).hidden = !sec.knobs.some((kn) => !isDefault(kn.k, get(style, kn.k)));
}
panel.addEventListener('input', (e) => {
  const k = e.target.dataset.k; if (!k) return;
  const v = +e.target.value;
  if (!live) live = style; // the state before this drag, for undo
  style = set(style, k, v); localStorage.setItem(STORE, JSON.stringify(style));
  syncPanel(); syncBar(); requestRender();
});
let live = null;
panel.addEventListener('change', (e) => { if (!e.target.dataset.k || !live) return; undo.push(live); redo.length = 0; live = null; syncBar(); });
panel.addEventListener('dblclick', (e) => {
  const lab = e.target.closest('.knob'); if (!lab) return;
  commit(set(style, lab.dataset.k, base(lab.dataset.k)));
});
panel.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.classList.contains('sec-toggle')) { const open = t.getAttribute('aria-expanded') !== 'true'; t.setAttribute('aria-expanded', String(open)); t.closest('.sec').classList.toggle('closed', !open); }
  if (t.dataset.reset) { const next = clone(style); for (const kn of SECTIONS.find((s) => s.id === t.dataset.reset).knobs) { const [a, b] = kn.k.split('.'); if (next[a]) { delete next[a][b]; if (!Object.keys(next[a]).length) delete next[a]; } } commit(next); }
  if (t.dataset.eye) {
    const sec = SECTIONS.find((s) => s.id === t.dataset.eye), on = t.getAttribute('aria-pressed') !== 'true';
    t.setAttribute('aria-pressed', String(on));
    for (const l of sec.layers) on ? hidden.delete(l) : hidden.add(l);
    $('#hidecss').textContent = [...hidden].map((l) => `.sketch-map .layer-${l}{display:none}`).join('');
  }
});
document.addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) view(...VIEWS[b.dataset.view], b.dataset.view); });
// hover a section → its layers stay, everything else steps back (what is this mark?)
let spotOn = true;
panel.addEventListener('pointerover', (e) => {
  const sec = e.target.closest('.sec'); const s = sec && SECTIONS.find((x) => x.id === sec.dataset.sec);
  $('#spotcss').textContent = spotOn && s && s.layers.length ? `.sketch-map g[class^="layer-"]:not(${s.layers.map((l) => `.layer-${l}`).join(',')}){opacity:.13 !important}` : '';
});
panel.addEventListener('pointerleave', () => { $('#spotcss').textContent = ''; });
function syncZoomNotes() { for (const n of panel.querySelectorAll('.zoom-note')) n.hidden = zf() > 1.6; }

// ---------- top bar ----------
const presetSel = $('#preset');
function looks() { try { return JSON.parse(localStorage.getItem(LOOKS)) || {}; } catch { return {}; } }
function fillPresets() {
  const mine = looks();
  presetSel.innerHTML = `<option value="" disabled>Start from…</option>
    <optgroup label="Presets">${Object.keys(PRESETS).map((n) => `<option value="p:${n}">${n}</option>`).join('')}</optgroup>
    ${Object.keys(mine).length ? `<optgroup label="My looks">${Object.keys(mine).map((n) => `<option value="m:${n.replace(/"/g, '&quot;')}">${n.replace(/</g, '&lt;')}</option>`).join('')}</optgroup>` : ''}`;
  syncBar();
}
presetSel.addEventListener('change', () => {
  const v = presetSel.value, src = v.startsWith('p:') ? PRESETS[v.slice(2)] : looks()[v.slice(2)];
  if (src) commit(prune(clone(src)));
});
function syncBar() {
  const now = JSON.stringify(style), all = { ...Object.fromEntries(Object.entries(PRESETS).map(([n, p]) => [`p:${n}`, p])), ...Object.fromEntries(Object.entries(looks()).map(([n, p]) => [`m:${n}`, p])) };
  const match = Object.entries(all).find(([, p]) => JSON.stringify(p) === now);
  presetSel.value = match ? match[0] : '';
  const n = changedCount(style);
  $('#changed').textContent = n ? `${n} change${n > 1 ? 's' : ''} from the live site` : 'Same as the live site';
  $('#undo').disabled = !undo.length; $('#redo').disabled = !redo.length;
}
$('#undo').onclick = () => { if (!undo.length) return; redo.push(style); commit(undo.pop(), { record: false }); };
$('#redo').onclick = () => { if (!redo.length) return; undo.push(style); commit(redo.pop(), { record: false }); };
$('#save').onclick = () => {
  const name = $('#lookname').value.trim(); if (!name) { $('#lookname').focus(); return; }
  const m = looks(); m[name] = clone(style); localStorage.setItem(LOOKS, JSON.stringify(m)); $('#lookname').value = ''; fillPresets(); toast(`Saved “${name}”`);
};
$('#copy').onclick = async () => {
  const text = `Map Studio settings (changes from the live site):\n${JSON.stringify(style, null, 2)}`;
  try { await navigator.clipboard.writeText(text); toast('Copied — paste it to Claude to apply it to the site'); }
  catch { prompt('Copy these settings:', JSON.stringify(style)); }
};
for (const b of document.querySelectorAll('[data-compare]')) b.onclick = () => setCompare(b.dataset.compare);
$('#spot').onchange = (e) => { spotOn = e.target.checked; };
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2600); }

// keys: Cmd/Ctrl-Z, Shift-Cmd-Z, \ (hold) = before, 0 = whole map, 3 = close view
let held = false;
addEventListener('keydown', (e) => {
  if (e.target.matches('input[type=text]')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('#redo') : $('#undo')).click(); }
  else if (e.key === '\\' && !held) { held = true; ensureBefore(); stage.dataset.hold = '1'; }
  else if (e.key === '0') view(...VIEWS.whole, 'whole');
  else if (e.key === '3') { const r = stage.getBoundingClientRect(); view(3, (r.width / 2 - cam.x) / cam.s, (r.height / 2 - cam.y) / cam.s); }
});
addEventListener('keyup', (e) => { if (e.key === '\\') { held = false; delete stage.dataset.hold; } });

// ---------- go ----------
fillPresets(); syncPanel(); setCompare('off');
view(...VIEWS.whole, 'whole');
await document.fonts.ready;
renderNow();
