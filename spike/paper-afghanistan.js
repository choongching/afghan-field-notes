// Paper Afghanistan — the 3D map's design bench. The engine (the slab, light, names, stacks, the opening) lives in
// js/map3d/paper-map.js, which the site mounts too; this page adds the two panels of knobs over it. Modelled on Paper
// Terrain by Alexander Chen (MIT licence, github.com/alexanderchen/paper-terrain).
// ?bare (no panel) · ?still (no rise)
import { createPaperMap, NAME_TIERS, NAME_PRESETS, presetVals, ZA, ZN } from '../js/map3d/paper-map.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
if (q.has('bare')) document.documentElement.classList.add('bare');
const still = q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'fieldnotes-paper-af-6'; // -6: the user's names pick, second round (towns from the start, no villages, names never hidden by ridges)
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const pm = await createPaperMap({
  canvas: $('gl'), names: $('names'), base: '../', settings: saved, still,
  onChange: () => { save(); $('out').textContent = JSON.stringify(P); syncPicks(); },
});
const { P, changed, buildMask, setHeights, styleEdge, sideView, topView, back, playIntro, cam, PENCILS, BORDERS, BCOLS, NAME_FONTS, NAME_INKS, NAME_CASES, NAME_APPEARS } = pm;
const save = () => localStorage.setItem(KEY, JSON.stringify(P));
const syncPicks = () => { for (const b of $('pencil').children) b.classList.toggle('on', b.dataset.k === P.pencil); for (const b of $('piece').children) b.classList.toggle('on', b.dataset.k === P.piece); };
pm.on('zoom', (e) => { $('zoomnow').textContent = e.zoom.toFixed(2); });
pm.on('names', (e) => { $('namecount').textContent = e.count; });
pm.on('fps', (e) => { $('status').textContent = e.text; });

// ---------- panel ----------
const SURFACES = [['survey', 'Survey 1886'], ['sketch', 'Sketch drawing'], ['outline', 'Outline only'], ['plaster', 'Plaster']];
const KNOBS = [
  ['Opening (seconds)', [['oSpeed', 'Speed', 0.25, 3, 0.05, '×'], ['oOverlap', 'Phases overlap', 0, 0.9, 0.01], ['oDolly', 'Dolly length', 1, 12, 0.1, 's'], ['oDollyLead', 'Dolly leads the rise by', -2, 3, 0.1, 's'], ['oRise', 'Land rises', 0.5, 8, 0.1, 's'], ['oWater', 'Rivers', 0.1, 4, 0.1, 's'], ['oPencil', 'Pencil mountains', 0.1, 4, 0.1, 's'], ['oNames', 'Names', 0.1, 5, 0.1, 's']]],
  ['Border', [['bW', 'Line width', 0.4, 4, 0.05, 'px'], ['bInk', 'Strength', 0, 1, 0.01], ['bGap', 'Spacing', 0.3, 20, 0.1, ' km'], ['bN', 'Echo lines', 1, 10, 1], ['bBand', 'Band width', 1, 60, 0.5, ' km'], ['bBevel', 'Cut bevel (light)', 0, 4, 0.05, 'px'], ['cutSmooth', 'Smooth the cut', 0, 4, 1]]],
  ['Engraved contours', [['engrave', 'Engraved contours', 'check'], ['eOpacity', 'Opacity', 0, 1, 0.01], ['eInt', 'Line every', 25, 400, 5, 'm'], ['eIdx', 'Heavier every', 0, 10, 1], ['eWidth', 'Line width', 0.4, 3, 0.05, 'px'], ['eSmooth', 'Line smoothness', 0, 16, 1], ['eInk', 'Line depth', 0, 1, 0.01], ['eGroove', 'Groove light', 0, 1, 0.01], ['eTint', 'Sand-to-cream', 0, 1, 0.01], ['eLo', 'Sand below', 0, 3000, 50, 'm'], ['eHi', 'Cream above', 1000, 7000, 50, 'm']]],
  ['Survey sheet', [['ci', 'Contour every', 100, 500, 50, 'm'], ['contourK', 'Contour ink', 0, 1.5, 0.05], ['surveyNames', 'Printed names', 0, 3, 1]]],
  ['Drawn mountains', [['reliefK', 'Strength', 0, 1.5, 0.05], ['rThick', 'Stroke weight', -1.5, 2.5, 0.05, 'px'], ['rPress', 'Pressure', 0.4, 3, 0.05], ['rGrain', 'Paper grain', 0, 1, 0.01], ['rGrainSize', 'Grain size', 0.4, 4, 0.05], ['rSoft', 'Smudge', 0, 1, 0.01], ['rWobble', 'Hand wobble', 0, 4, 0.05, 'px'], ['rSlope', 'Only on slopes', 0, 1, 0.01], ['rLight', 'Shade with the light', 0, 1, 0.01], ['rMinE', 'Start above', 0, 4500, 50, 'm'], ['rSheen', 'Graphite sheen', 0, 1, 0.01], ['rDent', 'Pressed into paper', 0, 1.5, 0.01]]],
  ['Sketch drawing', [ ['sketchMarks', 'Landmark sketches', 'check'], ['names', 'Handwritten names (Printed)', 0, 3, 1]]],
  ['Height', [['ve', 'Exaggeration', 5, 60, 1, '×'], ['capK', 'Height cap', 0.04, 0.3, 0.005], ['country', 'Lower toward the border', 'check'], ['falloff', 'Border ramp', 0, 160, 2, 'px']]],
  ['Thickness', [['edge', 'Base thickness', 0.01, 2.5, 0.01], ['layers', 'Layers (0 = smooth)', 0, 30, 1], ['lift', 'Float above table', 0, 2, 0.02], ['edgeLight', 'Edge brightness', 0, 0.8, 0.01]]],
  ['Light', [['az', 'Sun from', 0, 360, 1, '°'], ['alt', 'Sun height', 6, 80, 1, '°'], ['sunK', 'Sun strength', 0.5, 4, 0.05], ['exposure', 'Exposure', 0.5, 1.5, 0.01]]],
  ['Camera & photos', [['dof', 'Tilt-shift blur', 'check'], ['stacks', 'Photo stacks', 'check'], ['stackSize', 'Print size', 0.15, 0.8, 0.01]]],
];
const segEl = $('surface'), knobsEl = $('knobs'), inputs = {};
const PIECES = {
  sheet:  ['Thin sheet',        { edge: 0.03, layers: 0, lift: 0, edgeStyle: 'card', country: 1, ve: 9, edgeLight: 0.3 }],
  stack:  ['Paper stack',       { edge: 0.33, layers: 0, lift: 0, edgeStyle: 'stripes', country: 0, ve: 9, edgeLight: 0.22 }],
  layers: ['Layered card',      { edge: 0.12, layers: 14, lift: 0, edgeStyle: 'kraft', country: 0, ve: 12, edgeLight: 0.2 }],
  board:  ['Greyboard',         { edge: 0.45, layers: 0, lift: 0, edgeStyle: 'greyboard', country: 0, ve: 9, edgeLight: 0.15 }],
  block:  ['Museum block',      { edge: 1.2, layers: 0, lift: 0, edgeStyle: 'plaster', country: 0, ve: 9, edgeLight: 0.3 }],
  float:  ['Floating sheet',    { edge: 0.06, layers: 0, lift: 0.8, edgeStyle: 'card', country: 1, ve: 9, edgeLight: 0.3 }],
};
const EDGE_STYLES = [['stripes', 'Paper stack'], ['card', 'Card'], ['ink', 'Painted ink'], ['gilt', 'Gilded'], ['kraft', 'Kraft layers'], ['greyboard', 'Greyboard'], ['plaster', 'Plaster']];
{
  const mk = (id, title, list, key, after, onPick) => {
    const h2 = document.createElement('h2'); h2.textContent = title; const seg = document.createElement('div'); seg.className = 'seg'; seg.id = id;
    for (const [k, label] of list) { const b = document.createElement('button'); b.textContent = label; b.dataset.k = k; b.onclick = () => onPick(k); seg.append(b); }
    after.after(h2, seg); return seg;
  };
  const pieceSeg = mk('piece', 'The piece', Object.entries(PIECES).map(([k, [label]]) => [k, label]), 'piece', segEl, (k) => {
    P.piece = k; Object.assign(P, PIECES[k][1]); sync(); buildMask(); setHeights(); styleEdge(); changed('piece'); sideView();
  });
  mk('edgestyle', 'Edge made of', EDGE_STYLES, 'edgeStyle', pieceSeg, (k) => { P.edgeStyle = k; sync(); changed('edgeStyle'); });
}
{
  const h2 = document.createElement('h2'); h2.textContent = 'Pencil (drawn mountains)'; const seg = document.createElement('div'); seg.className = 'seg'; seg.id = 'pencil';
  for (const [k, [label, v]] of Object.entries(PENCILS)) { const b = document.createElement('button'); b.textContent = label; b.dataset.k = k; b.onclick = () => { const { col, ...rest } = v; Object.assign(P, rest); sync(); changed('pencil'); }; seg.append(b); }
  $('edgestyle').after(h2, seg);
}
{
  const mk = (id, title, entries, onPick, after) => {
    const h2 = document.createElement('h2'); h2.textContent = title; const seg = document.createElement('div'); seg.className = 'seg'; seg.id = id;
    for (const [k, label] of entries) { const b = document.createElement('button'); b.textContent = label; b.dataset.k = k; b.onclick = () => onPick(k); seg.append(b); }
    after.after(h2, seg); return seg;
  };
  const bs = mk('border', 'Border', Object.entries(BORDERS).map(([k, v]) => [k, v[0]]), (k) => { P.border = k; Object.assign(P, BORDERS[k][2]); sync(); changed('border'); }, $('edgestyle'));
  mk('bcol', 'Border colour', Object.entries(BCOLS).map(([k, v]) => [k, v[0]]), (k) => { P.bCol = k; sync(); changed('bCol'); }, bs);
}
{
  const mk = (id, title, entries, key) => {
    const h2 = document.createElement('h2'); h2.textContent = title; const seg = document.createElement('div'); seg.className = 'seg'; seg.id = id;
    for (const [k, label] of entries) { const b = document.createElement('button'); b.textContent = label; b.dataset.k = k; b.onclick = () => { P[key] = k; sync(); changed(key); playIntro(); }; seg.append(b); }
    return [h2, seg];
  };
  const box = [...mk('ocontour', 'Opening · contours', [['sweep', 'Sweep up the slopes'], ['fade', 'Fade in']], 'oContour'),
    ...mk('ocam', 'Opening · camera', [['dolly', 'Dolly into the north-east'], ['settle', 'Settle from above'], ['orbit', 'Swing round'], ['fixed', 'Still']], 'oCam')];
  segEl.previousElementSibling.before(...box); // above the Surface heading
}
for (const [k, label] of SURFACES) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.k = k;
  b.onclick = () => { P.surface = k; sync(); changed('surface'); }; segEl.append(b);
}
function addKnobs(parent, title, list) {
  if (title) { const h2 = document.createElement('h2'); h2.textContent = title; parent.append(h2); }
  for (const [k, label, min, max, step, unit = ''] of list) {
    if (min === 'check') {
      const row = document.createElement('label'); row.className = 'check'; const i = document.createElement('input'); i.type = 'checkbox';
      row.append(i, label); parent.append(row);
      i.onchange = () => { P[k] = i.checked ? 1 : 0; changed(k); }; inputs[k] = () => { i.checked = !!P[k]; }; continue;
    }
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label;
    const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step }), o = document.createElement('output');
    row.append(lb, i, o); parent.append(row);
    const show = () => { o.textContent = `${+(+P[k]).toFixed(3)}${unit}`; };
    i.oninput = () => { P[k] = +i.value; show(); changed(k); };
    inputs[k] = () => { i.value = P[k]; show(); };
  }
}
for (const [title, list] of KNOBS) addKnobs(knobsEl, title, list);
// ---------- the Names & labels panel (left) ----------
const LABEL_MODES = [['floating', 'Floating type'], ['flags', 'Pins & tags'], ['printed', 'Printed'], ['none', 'No names']];
$('nmin').onclick = () => $('namespanel').classList.toggle('min');
const zoomOut = $('zoomnow'), countOut = $('namecount'), namesPanel = $('nameknobs'), SEGS = [];
function addSeg(parent, id, title, entries, key, after = () => {}) {
  const h2 = document.createElement('h2'); h2.textContent = title; const seg = document.createElement('div'); seg.className = 'seg'; seg.id = id;
  for (const [k, label] of entries) { const b = document.createElement('button'); b.textContent = label; b.dataset.k = k; b.onclick = () => { P[key] = k; after(k); sync(); changed(key); }; seg.append(b); }
  parent.append(h2, seg); SEGS.push([id, key]); return seg;
}
addSeg(namesPanel, 'labelmode', 'How names stand', LABEL_MODES, 'labelMode');
addSeg(namesPanel, 'npreset', 'How much detail', Object.entries(NAME_PRESETS).map(([k, [label]]) => [k, label]), 'nPreset', (k) => Object.assign(P, presetVals(k)));
{ // one row a tier: on/off, the zoom it appears at, the zoom it's gone by
  const h2 = document.createElement('h2'); h2.textContent = 'Each kind of name · shown between zoom'; const grid = document.createElement('div'); grid.className = 'tiers';
  for (const t of ['', '', 'appears', 'gone by', '']) { const d = document.createElement('div'); d.className = 'hd'; d.textContent = t; grid.append(d); }
  const fmt = (a, b) => `${a <= ZA ? '0' : (+a).toFixed(1)} → ${b >= ZN ? '∞' : (+b).toFixed(1)}`;
  for (const [t, label] of NAME_TIERS) {
    const on = Object.assign(document.createElement('input'), { type: 'checkbox' }), lb = document.createElement('div'); lb.textContent = label;
    const mkR = (key) => { const i = Object.assign(document.createElement('input'), { type: 'range', min: ZA, max: ZN, step: 0.05 }); i.oninput = () => { P[key] = +i.value; if (P[`nFrom_${t}`] > P[`nTo_${t}`]) P[key === `nFrom_${t}` ? `nTo_${t}` : `nFrom_${t}`] = +i.value; custom(); }; return i; };
    const fr = mkR(`nFrom_${t}`), to = mkR(`nTo_${t}`), o = document.createElement('output');
    on.onchange = () => { P[`nOn_${t}`] = on.checked ? 1 : 0; custom(); };
    const custom = () => { P.nPreset = ''; sync(); changed('nTier'); };
    inputs[`nTier_${t}`] = () => { on.checked = !!P[`nOn_${t}`]; fr.value = P[`nFrom_${t}`]; to.value = P[`nTo_${t}`]; o.textContent = fmt(P[`nFrom_${t}`], P[`nTo_${t}`]); for (const e of [lb, fr, to, o]) e.classList.toggle('off', !P[`nOn_${t}`]); };
    grid.append(on, lb, fr, to, o);
  }
  namesPanel.append(h2, grid);
}
addKnobs(namesPanel, '', [['nMax', 'Most names at once', 5, 120, 1], ['nPad', 'Room round a name', 0, 24, 0.5, 'px'], ['provLines', 'Province lines', 0, 1, 0.01], ['nNudge', 'Move a name round its town to fit', 'check'], ['nBehind', 'Hide names behind ridges', 'check'], ['nBehindLift', 'Unless they clear it by', 0, 0.6, 0.01]]);
addSeg(namesPanel, 'nfont', 'Typeface', Object.entries(NAME_FONTS).map(([k, [label]]) => [k, label]), 'nFont');
addSeg(namesPanel, 'nink', 'Ink', Object.entries(NAME_INKS).map(([k, [label]]) => [k, label]), 'nInk');
addSeg(namesPanel, 'ncase', 'Letters', NAME_CASES, 'nCase');
addKnobs(namesPanel, 'Type', [['labelScale', 'Size', 0.6, 2.2, 0.05, '×'], ['nHier', 'Big vs small names', 0, 2.5, 0.05], ['nTrack', 'Letter spacing', 0, 3, 0.05, '×'], ['nOpac', 'Ink strength', 0.2, 1.6, 0.01], ['nHalo', 'Paper halo', 0, 1.5, 0.01], ['nDot', 'A dot at each town', 'check'], ['stemH', 'Stem height (pins)', 0.1, 0.8, 0.01]]);
addSeg(namesPanel, 'nappear', 'How they appear', NAME_APPEARS, 'nAppear');
addKnobs(namesPanel, '', [['nDur', 'Takes', 0.05, 2, 0.05, 's']]);
function sync() { for (const b of segEl.children) b.classList.toggle('on', b.dataset.k === P.surface); for (const [id, key] of SEGS) for (const b of $(id).children) b.classList.toggle('on', b.dataset.k === P[key]); for (const b of $('piece').children) b.classList.toggle('on', b.dataset.k === P.piece); for (const b of $('edgestyle').children) b.classList.toggle('on', b.dataset.k === P.edgeStyle); for (const b of $('pencil').children) b.classList.toggle('on', b.dataset.k === P.pencil); for (const b of $('border').children) b.classList.toggle('on', b.dataset.k === P.border); for (const b of $('bcol').children) b.classList.toggle('on', b.dataset.k === P.bCol); for (const [id, key] of [['ocontour', 'oContour'], ['ocam', 'oCam']]) for (const b of $(id).children) b.classList.toggle('on', b.dataset.k === P[key]); for (const k in inputs) inputs[k](); $('out').textContent = JSON.stringify(P); }
$('rise').onclick = playIntro;
{ // frame the dolly's end yourself: move the camera, then press this
  const b = document.createElement('button'); b.textContent = 'Set the dolly end to this view';
  b.onclick = () => { P.oEnd = Object.fromEntries(['lx', 'lz', 'dist', 'elev', 'azim'].map((k) => [k, +cam[k].toFixed(3)])); changed('oEnd'); b.textContent = 'Dolly end set ✓'; setTimeout(() => { b.textContent = 'Set the dolly end to this view'; }, 1500); };
  $('rise').after(b);
}
$('top').onclick = topView;
$('side').onclick = sideView;
$('rest').onclick = back;
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(P)); $('ok').textContent = ' copied'; } catch { $('ok').textContent = ' select it below'; } setTimeout(() => { $('ok').textContent = ''; }, 1500); };

sync();
playIntro();
pm.start();
document.documentElement.dataset.ready = '1';
window.__paper = pm;
