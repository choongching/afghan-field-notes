// Frame spike: the printed border round the whole map screen. The live site runs in an iframe; the frame is drawn
// inside it by js/map/deco-frame.js — the module the site would use — so layering (paper, prints, soft focus,
// buttons) is the real thing. Presets = the recipes from research/afghan-frame-art.md. Settings persist in
// localStorage; "Copy settings" gives the JSON for FRAME_DEFAULTS.

import { FRAME_DEFAULTS, mountFrame } from '../js/map/deco-frame.js';
import { PRESETS } from './frame-presets.js';

const KEY = 'fieldnotes-frame';
const INK = '#37332e', PAPER = '#ebe7dd', RED = '#b8432f', GREEN = '#5f8c4e', TILE = '#1aa0b4';
const VIEWPORTS = { desktop: ['100%', '100%'], tablet: ['820px', '1100px'], phone: ['390px', '780px'] };
const clone = (x) => JSON.parse(JSON.stringify(x));

// every option keeps its own tweaks (store[id]); switching back finds them as you left them
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const store = saved.store || {};
if (saved.o && saved.preset && !saved.store) store[saved.preset] = saved.o; // the first version kept one set
const fresh = (id) => ({ ...clone(FRAME_DEFAULTS), ...clone(PRESETS[id].o) });
function settingsOf(id) {
  const x = store[id] ? { ...fresh(id), ...clone(store[id]) } : fresh(id);
  // a stored ring list without the ids this option's knobs aim at (older saves) gets the option's own rings back
  const ids = (PRESETS[id].knobs || []).map((k) => k[1]).filter((t) => t.includes('.')).map((t) => t.split('.')[0]);
  if (ids.some((rid) => !x.rings.some((r) => r.id === rid))) x.rings = fresh(id).rings;
  return x;
}
let preset = saved.preset in PRESETS ? saved.preset : Object.keys(PRESETS)[0];
let o = settingsOf(preset);
let vpMode = saved.vp in VIEWPORTS ? saved.vp : 'desktop';
let play = saved.play || 'opening'; // opening | overture | still
let compare = false;
// URL overrides (screenshots / sharing): ?preset=id&play=still&vp=phone&nopanel
const U = new URLSearchParams(location.search);
if (U.get('preset') in PRESETS) { preset = U.get('preset'); o = U.has('shot') ? fresh(preset) : settingsOf(preset); }
if (U.get('play') in { opening: 1, overture: 1, still: 1 }) play = U.get('play');
if (U.get('vp') in VIEWPORTS) vpMode = U.get('vp');
if (U.has('nopanel')) document.body.classList.add('nopanel');
if (U.has('shot')) document.getElementById('hidePanel').hidden = true; // clean screenshots
const save = () => { if (U.has('shot')) return; store[preset] = o; localStorage.setItem(KEY, JSON.stringify({ preset, store, vp: vpMode, play })); };

// ---------------- the live site ----------------
const vp = document.getElementById('vp');
let F = null, W = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const QS = { opening: '?nooverture&nomusic&noframe', overture: '?nomusic&noframe', still: '?nooverture&still&nomusic&noframe' }; // the site's own frame off: this page draws the one being tuned

async function attach(frameEl, opts, { live }) {
  const w = frameEl.contentWindow, doc = frameEl.contentDocument;
  for (let i = 0; i < 300 && !doc.querySelector('.paper-layer.pl-tooth')?.style.backgroundImage.includes('blob'); i++) await sleep(50);
  const f = mountFrame(doc, opts);
  const html = doc.documentElement;
  const go = () => { f.render(); f.enter(); };
  if (html.classList.contains('op-play')) go();
  else if (html.classList.contains('opening') || doc.getElementById('overture')?.hidden === false || !w.__map) {
    const mo = new MutationObserver(() => { if (html.classList.contains('op-play')) { mo.disconnect(); go(); } });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    // a still / no-opening load never adds op-play
    (async () => { for (let i = 0; i < 200 && !w.__map; i++) await sleep(100); await sleep(400); if (!html.classList.contains('op-play') && !f.el.classList.contains('on')) { mo.disconnect(); f.render(); f.show(); } })();
  } else { f.render(); f.show(); }
  if (live) { F = f; W = w; }
  return f;
}

function load() {
  vp.textContent = '';
  F = null; W = null;
  if (compare) return loadCompare();
  const [vw, vh] = VIEWPORTS[vpMode];
  vp.style.setProperty('--vpw', vw); vp.style.setProperty('--vph', vh);
  const fr = document.createElement('iframe');
  fr.title = 'The live map'; fr.src = `../index.html${QS[play]}`;
  fr.addEventListener('load', () => attach(fr, o, { live: true }));
  vp.append(fr);
}
function loadCompare() {
  vp.style.setProperty('--vpw', '100%'); vp.style.setProperty('--vph', '100%');
  const grid = document.createElement('div'); grid.className = 'grid'; vp.append(grid);
  for (const [id, p] of Object.entries(PRESETS)) {
    const cell = document.createElement('div'); cell.className = 'cell';
    const fr = document.createElement('iframe'); fr.src = `../index.html${QS.still}`; fr.tabIndex = -1;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = p.label;
    b.onclick = () => { usePreset(id); compare = false; renderPanel(); load(); };
    cell.append(fr, b); grid.append(cell);
    const fit = () => { fr.style.transform = `scale(${Math.min(cell.clientWidth / 1440, cell.clientHeight / 860)})`; };
    new ResizeObserver(fit).observe(cell);
    fr.addEventListener('load', () => attach(fr, { ...settingsOf(id), enter: 'none' }, { live: false }));
  }
}
const apply = () => { save(); if (!F) return; Object.assign(F.options, o); F.render(); };
const zoom = (whole) => {
  if (!W?.__map) return;
  if (whole) return W.document.documentElement.classList.contains('zoomed') && W.__controlDeps?.view(); // the lens seal's action
  const m = W.__map, s = W.__stacks?.[0];
  m.setView(s ? s.centre() : m.getCenter(), m.getMaxZoom());
};

// ---------------- panel ----------------
const panel = document.getElementById('panel');
const el = (tag, props = {}, kids = []) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function slider(label, key, min, max, step, live = true) {
  const out = el('output', { textContent: o[key] });
  const inp = el('input', { type: 'range', min, max, step, value: o[key] });
  inp.oninput = () => { o[key] = +inp.value; out.textContent = inp.value; if (live) apply(); else save(); };
  return el('label', { className: 'row' }, [el('span', { textContent: label }), inp, out]);
}
function select(label, key, opts) {
  const s = el('select');
  for (const v of opts) s.append(el('option', { value: v, textContent: v }));
  s.value = o[key]; s.onchange = () => { o[key] = s.value; apply(); };
  return el('label', { className: 'row two' }, [el('span', { textContent: label }), s]);
}
function swatches(label, key, list) {
  const box = el('div', { className: 'sws' });
  const paint = () => box.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.c === o[key]));
  for (const c of list) { const b = el('button', { type: 'button', title: c }); b.dataset.c = c; b.style.background = c; b.onclick = () => { o[key] = c; paint(); apply(); }; box.append(b); }
  const pick = el('input', { type: 'color', value: o[key] }); pick.oninput = () => { o[key] = pick.value; paint(); apply(); }; box.append(pick);
  paint();
  return el('div', { className: 'row two' }, [el('span', { textContent: label }), box]);
}
function seg(label, cur, opts, on) {
  const box = el('div', { className: 'seg' });
  for (const [v, t] of opts) { const b = el('button', { type: 'button', textContent: t, className: v === cur ? 'on' : '' }); b.onclick = () => on(v); box.append(b); }
  return el('div', { className: 'row two' }, [el('span', { textContent: label }), box]);
}
function usePreset(id) { preset = id; o = settingsOf(id); save(); }

// ---- this option's own knobs: an option key ('band') or a ring field by ring id ('hatch.gap') ----
const ringOf = (id) => o.rings.find((r) => r.id === id);
const getK = (t) => { if (!t.includes('.')) return o[t]; const [id, f] = t.split('.'); return ringOf(id)?.[f]; };
const setK = (t, v) => { if (!t.includes('.')) { o[t] = v; return; } const [id, f] = t.split('.'), r = ringOf(id); if (r) r[f] = v; };
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const PALETTE = [INK, RED, GREEN, TILE, '#1f4e8c', '#8a6d3b'];
function knob([label, t, a, b, step]) {
  const cur = getK(t);
  if (typeof a === 'number') {
    const v = cur ?? a, out = el('output', { textContent: v });
    const inp = el('input', { type: 'range', min: a, max: b, step, value: v });
    inp.oninput = () => { setK(t, +inp.value); out.textContent = inp.value; syncRings(); apply(); };
    return el('label', { className: 'row' }, [el('span', { textContent: label }), inp, out]);
  }
  const list = Array.isArray(a) ? a : PALETTE, colours = a === 'colour' || list.every(isHex);
  if (colours) {
    const box = el('div', { className: 'sws' });
    const paint = () => box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.c === getK(t)));
    for (const c of list) { const x = el('button', { type: 'button', title: c }); x.dataset.c = c; x.style.background = c; x.onclick = () => { setK(t, c); paint(); syncRings(); apply(); }; box.append(x); }
    if (a === 'colour') { const pick = el('input', { type: 'color', value: isHex(cur) ? cur : INK }); pick.oninput = () => { setK(t, pick.value); paint(); apply(); }; box.append(pick); }
    paint();
    return el('div', { className: 'row two' }, [el('span', { textContent: label }), box]);
  }
  const sel = el('select');
  for (const v of list) sel.append(el('option', { value: v, textContent: v || '(same)' }));
  sel.value = cur ?? list[0]; sel.onchange = () => { setK(t, sel.value); apply(); };
  return el('label', { className: 'row two' }, [el('span', { textContent: label }), sel]);
}
let syncRings = () => {};

function renderPanel() {
  panel.textContent = '';
  panel.append(el('h1', { textContent: 'Frame' }),
    el('p', { className: 'note', textContent: 'A printed border round the whole map, after old Afghan banknotes, stamps and Herat illumination. It comes in after the handwritten scene, as the map starts drawing. Pick an option, tweak, Copy settings.' }));

  panel.append(el('h2', { textContent: 'Options' }));
  const pre = el('div', { className: 'presets' });
  for (const [id, p] of Object.entries(PRESETS)) {
    const b = el('button', { type: 'button', className: id === preset ? 'on' : '' }, [el('b', { textContent: p.label }), el('span', { textContent: p.note })]);
    b.onclick = () => { usePreset(id); renderPanel(); apply(); if (F) F.enter(); };
    pre.append(b);
  }
  panel.append(pre);
  panel.append(el('div', { className: 'btns' }, [
    Object.assign(el('button', { type: 'button', textContent: compare ? 'Back to one' : 'Compare all' }), { onclick: () => { compare = !compare; renderPanel(); load(); } }),
  ]));

  const P = PRESETS[preset];
  panel.append(el('h2', { textContent: `This option · ${P.label}` }));
  for (const k of P.knobs || []) panel.append(knob(k));
  const reset = el('button', { type: 'button', textContent: 'Reset this option' });
  reset.onclick = () => { delete store[preset]; o = fresh(preset); save(); renderPanel(); apply(); };
  panel.append(el('div', { className: 'btns' }, [reset]));

  panel.append(el('h2', { textContent: 'View' }));
  panel.append(seg('Screen', vpMode, [['desktop', 'Desktop'], ['tablet', 'Tablet'], ['phone', 'Phone']], (v) => { vpMode = v; save(); renderPanel(); load(); }));
  panel.append(seg('Load', play, [['opening', 'Map drawing'], ['overture', 'Full intro'], ['still', 'Still']], (v) => { play = v; save(); renderPanel(); load(); }));
  panel.append(el('div', { className: 'btns' }, [
    Object.assign(el('button', { type: 'button', textContent: 'Whole map' }), { onclick: () => zoom(true) }),
    Object.assign(el('button', { type: 'button', textContent: 'Lean in (3×)' }), { onclick: () => zoom(false) }),
    Object.assign(el('button', { type: 'button', textContent: 'Replay entrance' }), { onclick: () => F?.enter() }),
    Object.assign(el('button', { type: 'button', textContent: 'Reload' }), { onclick: load }),
  ]));

  const shared = el('details', {}, [el('summary', { textContent: 'More knobs (shared by every option)' })]);
  const panelAppend = panel.append.bind(panel);
  panel.append = (...x) => shared.append(...x); // the general knobs go into the fold
  panel.append(el('h2', { textContent: 'Band' }));
  panel.append(slider('Band width', 'band', 8, 90, 1), slider('Paper margin', 'margin', 0, 40, 1), slider('Phone scale', 'phone', 0.3, 1, 0.01),
    slider('Line weight', 'weight', 0.3, 2.5, 0.05), slider('Hand (0 = engraved)', 'hand', 0, 2, 0.05));
  panel.append(el('h2', { textContent: 'Window' }));
  panel.append(select('Corners', 'corner', ['square', 'step', 'notch', 'lobed', 'round', 'chamfer']), slider('Corner size (× band)', 'cornerSize', 0, 4, 0.05), slider('Steps', 'steps', 1, 6, 1),
    select('Inner edge', 'edge', ['straight', 'scallop', 'cusp']), slider('Edge spacing', 'edgeRep', 8, 80, 1), slider('Edge depth', 'edgeDepth', 0, 20, 0.5));
  panel.append(el('h2', { textContent: 'Furniture' }));
  const PIECES = ['none', 'rosette', 'star', 'roundel', 'fan', 'strap', 'key'];
  panel.append(select('Corner piece', 'piece', PIECES), select('Bottom corners', 'pieceBottom', ['', ...PIECES]), slider('Piece size (× band)', 'pieceSize', 0.6, 2.5, 0.05),
    select('Mid-sides', 'mids', ['none', 'lozenge', 'strap', 'roundel']), select('On sides', 'midSides', ['lr', 'all']), slider('Mid length (× band)', 'midSize', 1, 6, 0.1),
    slider('Title tablet (× band, 0 = none)', 'tablet', 0, 20, 0.5), slider('Tablet depth', 'tabletDepth', 0.3, 3, 0.05), slider('Shoulder steps', 'tabletSteps', 0, 4, 1),
    el('p', { className: 'note', textContent: 'Mid-sides and the tablet show on wide screens only (≥ 900 px).' }));
  panel.append(el('h2', { textContent: 'Colour & paper' }));
  panel.append(swatches('Ink', 'ink', [INK, '#5b544b', RED, GREEN, TILE]), swatches('Ground', 'ground', [PAPER, '#e2dccd', '#d9d1bf', INK]), swatches('Accent', 'accent', [RED, GREEN, TILE, INK]),
    slider('Paper over frame', 'paper', 0, 1.5, 0.01), slider('Shadow into window', 'shadow', 0, 1, 0.01), slider('Room for buttons', 'uiPad', 0, 40, 1));
  panel.append(el('h2', { textContent: 'Entrance' }));
  panel.append(select('Style', 'enter', ['close', 'draw', 'none']), slider('Delay (s)', 'enterDelay', 0, 4, 0.05), slider('Duration (s)', 'enterDur', 0.2, 4, 0.05));

  const ta = el('textarea', { spellcheck: false, value: JSON.stringify(o.rings, null, 1) });
  syncRings = () => { if (document.activeElement !== ta) ta.value = JSON.stringify(o.rings, null, 1); };
  ta.oninput = () => { try { o.rings = JSON.parse(ta.value); ta.classList.remove('bad'); apply(); } catch { ta.classList.add('bad'); } };
  panel.append(el('details', {}, [el('summary', { textContent: 'Rings (outside → in), JSON' }), ta,
    el('p', { className: 'note', textContent: 'rule {at,w} · irule {off,w} follows the window · hatch {a,b,gap,w,dir: perp|para|diag|cross, every, ew} · guilloche {a,b,rep,waves} · solid {a,b,col,op} · beads {a,b,rep,size} · saw {a,b,rep,col,alt} · lozenges {a,b,rep,col} · stairs {a,b,rep,col,alt} · florets {a,b,rep} · sprigs {at,len,rep} (needs a margin). a, b, at, rep = fractions of the band; col = ink | ground | accent | #hex.' })]));

  const copy = el('button', { type: 'button', className: 'primary', textContent: 'Copy settings' });
  copy.onclick = async () => {
    const txt = JSON.stringify({ preset, ...o });
    try { await navigator.clipboard.writeText(txt); copy.textContent = 'Copied ✓'; } catch { copy.textContent = 'Copy failed'; console.log(txt); }
    setTimeout(() => { copy.textContent = 'Copy settings'; }, 1600);
  };
  panel.append = panelAppend;
  panel.append(shared, el('div', { className: 'btns' }, [copy]));
}

document.getElementById('hidePanel').onclick = (e) => { const off = document.body.classList.toggle('nopanel'); e.target.textContent = off ? 'Show panel' : 'Hide panel'; };
renderPanel();
load();
