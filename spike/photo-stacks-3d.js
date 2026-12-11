// Photo stacks in 3D — design bench (explore/3d-photo-stacks, 2026-12-11).
// Question: on the 3D map the camera looks across the land, not down on it, so prints lying flat read as slivers and
// only the top one moves. How should a stack sit on its place, what happens on hover and click, and how do big stacks
// (Kabul ×12) and close stops (the Wakhan) keep from crowding the screen and the map?
// At rest (keys 1–4):
//   A · Picked up   — prints lie on the land as a pile; coming close tilts the top one up, hover picks it up to you
//   B · Pop-up      — prints hinged to the land like a pop-up book: flat from afar, they rise to meet your eye
//   C · Standees    — upright cards on the land, turning to you; they stand up as you come near
//   D · Pin & card  — a diamond on the place, a stem, the stack held up on it facing you at a steady size on screen
// On click (round 2, the user: holding the whole stack up in the air "is too cluttered" → go straight to the close-up):
//   Straight to the close-up — the top print lifts off the pile and flies into the lightbox; closing flies it back
//   One print at a time      — the camera arrives, only the top print is held up; ← → swap it with the next (then the next stop)
//   Small fan                — up to 5 prints fanned just above the pile, the map stays in view
//   Whole stack in the air   — round 1 (row · arc · hand · wall · flat), kept for comparison
// Crowding at rest: only the top few prints show; stacks that are close on screen merge into one pile (pencil lines from
// each place) and split as you lean in — a click on a merged pile leans in.
// Round 5, the place marker: the diamond made properly — glazed tile · painted on · stone · map pin (js/map3d/stop-marker.js).
// Round 4, where it stands: on its place (the diamond at its feet, its name as a caption) · beside it on screen · the flat
// map's dx/dy offset (was the default: ~2½ prints away).
// The engine is the site's (js/map3d/paper-map.js) with its own stacks switched off. Research: research/3d-photo-stacks.md
// ?bare (no panel) · ?opt=lying|popup|standee|pin · ?open=lightbox|held|fan|spread
import { createPaperMap } from '../js/map3d/paper-map.js';
import { createLightbox, safeUrl } from '../js/map/photos.js';
import { createMarkers, MARKER_STYLES, MARKER_COLOURS } from '../js/map3d/stop-marker.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
if (q.has('bare')) document.documentElement.classList.add('bare');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const clamp01 = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- the options and their knobs ----------
const OPTIONS = {
  lying: ['A · Picked up', 'A pile lying on the land, as on the flat map. Coming close tilts the top print up a little; hover picks it up and turns it to you; the one under it peeks out.'],
  popup: ['B · Pop-up', 'Prints hinged to the land like a pop-up book: flat from afar (a quiet map), rising to meet your eye as you come near, the layers behind peeking over. Hover: they stand and part.'],
  standee: ['C · Standees', 'Upright cards standing by the place, always turned to you; lying down when far, standing up as you approach. Hover: they fan out like a hand of cards.'],
  pin: ['D · Pin & card', 'A turquoise diamond on the exact place, a thin stem, the stack held up on it facing you at a steady size on screen. Hover: the stem rises and the prints fan.'],
};
const OPENS = {
  lightbox: ['Straight to the close-up', 'Click: the top print lifts off the pile and flies into the close-up (the site\'s lightbox); the camera glides to the place behind it. Closing flies the print you were looking at back onto the pile.'],
  held: ['One print at a time', 'Click: the camera arrives at the place and only the top print is held up over it, the rest stay in the pile. ← → put it back under the pile and lift the next; past the last print, on to the next stop. Click the print: close-up.'],
  fan: ['Small fan', 'Click: the camera arrives and up to five prints fan out just above the pile, small enough that the map stays in view. Click a print: close-up.'],
  spread: ['Whole stack in the air', 'Round 1: every print held up over the place (row · arc · hand · wall · flat). Kept for comparison — crowded for big stacks.'],
};
const COMMON = { // [key, label, min, max, step] · [key, label, 'check'] · [key, label, [choices]]
  'Prints': [['size', 'Print size', 0.2, 0.9, 0.01], ['border', 'White border', 0, 0.16, 0.005], ['edge', 'Edge', ['plain', 'deckle', 'scallop']], ['shadows', 'Shadows', 'check']],
  'Stillness': [['still', 'Stacks stay put (nothing follows the camera)', 'check']],
  'Tidy where stops crowd': [['neat', 'Neat piles: squared up, the rest as paper edges', 'check'], ['neatStep', 'Neat: edge step', 0, 0.02, 0.0005], ['neatRoll', 'Neat: prints under turned', 0, 6, 0.1, '°'],
    ['fit', 'Shrink piles where stops crowd', 0, 1, 0.01], ['fitGap', 'Shrink: room each pile wants (× its width)', 0.6, 2.5, 0.01], ['fitMin', 'Shrink: no smaller than', 0.2, 1, 0.01],
    ['groupDist', 'Group stops closer than (world units, 0 = off)', 0, 1.5, 0.01], ['mkOnPile', 'Marker under a pile', ['full', 'small', 'none']]],
  'Zoom limits': [['zoomNear', 'Closest (camera distance; home 9.8)', 1, 9.8, 0.1], ['zoomFar', 'Farthest (whole sheet 24.4)', 9.8, 45, 0.1]],
  'Crowding at rest': [['restMax', 'Prints showing in a pile', 1, 6, 1], ['cluster', 'Merge stacks closer than (px, 0 = off)', 0, 180, 2], ['farScale', 'Size when far', 0.3, 1.5, 0.01], ['far', 'Far at (camera distance)', 8, 40, 0.5], ['near', 'Near at', 2, 20, 0.5], ['screenK', 'Steady size on screen', 0, 1, 0.01]],
  'Place': [['seat', 'Where the stack stands', ['on the place', 'beside it', 'flat map offset']], ['caption', 'On the place: its name sits under it', 'check'], ['besideSide', 'Beside it: on its', ['left', 'right', 'flat map side']], ['gapBeside', 'Beside it: gap (print widths)', 0, 1.5, 0.01], ['leader', 'Pencil line to the stack (beside · offset)', 'check']],
  'The place marker': [['mkStyle', 'Marker', Object.keys(MARKER_STYLES)], ['mkCompare', 'Compare: a different marker at each stop', 'check'], ['marker', 'Show the marker', 'check'],
    ['markerSize', 'Size', 0.02, 0.15, 0.001], ['mkWidth', 'Width (of its height)', 0.4, 1, 0.01], ['mkHand', 'Corners placed by hand', 0, 1, 0.01], ['mkColour', 'Colour', Object.keys(MARKER_COLOURS)],
    ['mkCount', 'Bigger for more photos', 0, 1, 0.01], ['mkScreen', 'Steady size on screen', 0, 1, 0.01], ['mkAnamorph', 'Lying: drawn for the eye (undo the squash)', 0, 1, 0.01],
    ['mkLine', 'Pencil outline', 0, 1, 0.01], ['mkShadow', 'Shadow on the land', 0, 1, 0.01], ['mkHover', 'Hover: grows ×', 1, 2, 0.01], ['mkGloss', 'Glaze / gloss', 0, 1, 0.01],
    ['mkThick', 'Tile: thickness', 0.02, 0.5, 0.01], ['mkBevel', 'Tile: bevel', 0, 0.2, 0.005], ['mkRim', 'Tile: gilt rim', 0, 0.35, 0.005], ['mkWash', 'Painted: wash', 0, 1, 0.01],
    ['mkTall', 'Stone: height', 1, 2.5, 0.01], ['mkFloat', 'Stone: above the land (× size)', 0, 2, 0.01], ['mkSpin', 'Stone: turns slowly', 0, 60, 1, '°/s'],
    ['mkPinH', 'Pin: needle', 0.02, 0.3, 0.005], ['mkLean', 'Pin: lean', 0, 30, 0.5, '°']],
  'Hover': [['hoverLift', 'Lift', 0, 0.4, 0.005], ['hoverScale', 'Grow', 1, 1.5, 0.01], ['rise', 'Rise time', 80, 1200, 10, 'ms'], ['fall', 'Fall time', 80, 1200, 10, 'ms'], ['bounce', 'Paper bounce (0 = lots)', 0.2, 1, 0.01]],
  'Focus on hover': [['focusFollow', 'Focus follows the hovered stack', 'check'], ['focusDelay', 'After hovering for', 0, 500, 10, 'ms'], ['focusPull', 'Focus pull', 80, 1500, 10, 'ms'], ['dofNear', 'Sharp zone (share of the distance)', 0, 0.8, 0.005], ['dofFar', 'Blur fully by', 0.1, 1.6, 0.01], ['dofBlur', 'Blur strength', 0, 12, 0.1, 'px'], ['darkName', 'Its place name darkens', 'check'], ['dimNames', 'Other names fade', 0, 1, 0.01], ['dimStacks', 'Other stacks darken', 0, 1, 0.01], ['dimRoom', 'The land dims (a lamp on the stack)', 0, 1, 0.01]],
  'Close-up': [['camMove', 'Camera behind it', ['stay', 'glide']], ['flyTime', 'Print flies in', 150, 1400, 10, 'ms'], ['flyBack', 'Flies back onto the pile', 'check']],
  'Arrive (held · fan · whole)': [['arriveElev', 'Camera comes down to', 8, 70, 1, '°'], ['fill', 'Prints fill the screen', 0.15, 0.9, 0.01], ['clearView', 'Rise over ridges in the way', 'check'], ['hush', 'Other stacks step back', 0, 1, 0.01], ['openScale', 'Size held up', 0.8, 3, 0.05], ['openLift', 'Held above the land', 0, 1.2, 0.01], ['face', 'Turn to the camera', 0, 1, 0.01], ['printFwd', 'Hovered print comes forward', 0, 0.4, 0.005], ['openTime', 'Lift time', 150, 1400, 10, 'ms'], ['stagger', 'One after another', 0, 160, 5, 'ms'], ['flowOn', 'One at a time: on to the next stop', 'check'], ['fanMax', 'Small fan: prints', 2, 8, 1], ['fanDeg', 'Fan / hand: spread', 2, 25, 0.5, '°']],
  'Whole stack in the air': [['spread', 'Held up as', ['row', 'arc', 'hand', 'wall', 'flat']], ['gap', 'Gap', 0, 0.2, 0.005], ['maxW', 'Widest', 1, 6, 0.1], ['arcDeg', 'Arc: bend', 10, 160, 1, '°']],
};
const OWN = {
  lying: [['jitter', 'Prints under turned up to', 0, 30, 0.5, '°'], ['slide', 'Slide', 0, 0.3, 0.005], ['nearTilt', 'Top print tilts up when near', 0, 80, 1, '°'], ['pickTilt', 'Hover: picked up to (from upright)', 0, 90, 1, '°'], ['pickFwd', 'Hover: toward you', 0, 0.4, 0.005], ['peek', 'Hover: the next one peeks out', 0, 0.8, 0.01]],
  popup: [['popFace', 'Rise toward your eye', 0, 1, 0.01], ['layerGap', 'Layer depth', 0, 0.3, 0.005], ['layerUp', 'Each layer higher', 0, 0.2, 0.005], ['layerSide', 'Each layer aside', 0, 0.3, 0.005], ['part', 'Hover: layers part ×', 1, 4, 0.05], ['jitter', 'Tilt in the plane', 0, 12, 0.5, '°']],
  standee: [['lean', 'Lean back', 0, 30, 0.5, '°'], ['fan', 'Fanned at rest', 0, 20, 0.5, '°'], ['hoverFan', 'Hover: fan', 0, 30, 0.5, '°'], ['layerGap', 'Card depth', 0, 0.2, 0.005], ['standNear', 'Lie down when far', 'check']],
  pin: [['stemH', 'Stem height', 0.05, 1, 0.01], ['stemHover', 'Hover: stem rises ×', 1, 2, 0.01], ['fan', 'Fanned at rest', 0, 20, 0.5, '°'], ['hoverFan', 'Hover: fan', 0, 30, 0.5, '°'], ['tiltCard', 'Card faces the camera', 0, 1, 0.01]],
};
const BASE = {
  size: 0.45, border: 0.055, edge: 'deckle', shadows: 1,
  neat: 1, neatStep: 0.006, neatRoll: 1.5, fit: 1, fitGap: 1, fitMin: 0.7, groupDist: 0, mkOnPile: 'small', zoomNear: 4.3, zoomFar: 9.8, // round 7 (the user's pick): tidy where stops crowd · zoom limits
  still: 1, // round 6: stacks stay put — set once for the home view; zoom and pan only move the camera
  restMax: 3, cluster: 60, farScale: 1, far: 24, near: 9, screenK: 0,
  seat: 'on the place', caption: 1, besideSide: 'left', gapBeside: 0.25, marker: 1, markerSize: 0.055, leader: 1,
  mkStyle: 'glazed tile', mkCompare: 0, mkWidth: 0.62, mkHand: 0.5, mkColour: 'turquoise', mkCount: 0.6, mkScreen: 0.5, mkAnamorph: 0.6, mkLine: 0.45, mkShadow: 0.5, mkHover: 1.3, mkGloss: 0.8,
  mkThick: 0.16, mkBevel: 0.07, mkRim: 0, mkWash: 0.8, mkTall: 1.5, mkFloat: 0.3, mkSpin: 0, mkPinH: 0.06, mkLean: 10, // round 5: the marker, made properly // round 4: the stack stands on its place (the flat map's dx/dy put it ~2½ prints away)
  hoverLift: 0.08, hoverScale: 1.1, rise: 420, fall: 380, bounce: 0.45,
  focusFollow: 1, focusDelay: 120, focusPull: 450, dofNear: 0.22, dofFar: 0.8, dofBlur: 5.5, darkName: 1, dimNames: 0.65, dimStacks: 0.45, dimRoom: 0.3,
  open: 'lightbox', camMove: 'glide', flyTime: 560, flyBack: 1,
  arriveElev: 22, fill: 0.42, clearView: 1, hush: 0.7, openScale: 1.4, openLift: 0.1, face: 0.85, printFwd: 0.1, openTime: 520, stagger: 45, flowOn: 1, fanMax: 5, fanDeg: 9,
  spread: 'row', gap: 0.05, maxW: 3.2, arcDeg: 70,
};
const DEFAULTS = {
  lying: { ...BASE, jitter: 12, slide: 0.08, nearTilt: 28, pickTilt: 25, pickFwd: 0.14, peek: 0.3 },
  popup: { ...BASE, popFace: 0.85, layerGap: 0.06, layerUp: 0.05, layerSide: 0.07, part: 2.2, jitter: 4, far: 26, near: 10 },
  standee: { ...BASE, spread: 'arc', lean: 9, fan: 6, hoverFan: 14, layerGap: 0.035, standNear: 1, far: 26, near: 11 },
  pin: { ...BASE, leader: 0, screenK: 0.6, size: 0.34, stemH: 0.32, stemHover: 1.3, fan: 5, hoverFan: 16, tiltCard: 1, markerSize: 0.045 },
};
const KEY = 'fieldnotes-stacks3d-3';
const R8 = (k) => { if (k.fitMin === 0.45 && k.fitGap === 1.25) { k.fitMin = 0.7; k.fitGap = 1; } }; // round 8: the old shrink defaults, saved before the user found them too small // -3: round 3 (focus follows the hovered stack, the darkening); round 4 adds `seat` (old `atPlace` is ignored)
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const state = { option: OPTIONS[q.get('opt')] ? q.get('opt') : (OPTIONS[saved.option] ? saved.option : 'popup'), by: {} };
for (const k of Object.keys(OPTIONS)) state.by[k] = { ...DEFAULTS[k], ...(saved.by?.[k] || {}) };
for (const k of Object.keys(OPTIONS)) { if (!(state.by[k].zoomFar < 42)) state.by[k].zoomFar = 13; R8(state.by[k]); } // the old 'all the way out' limit, saved before the user asked for less
let K = state.by[state.option];
if (OPENS[q.get('open')]) K.open = q.get('open');
const save = () => localStorage.setItem(KEY, JSON.stringify(state));

// ---------- the map (the site's engine, its own stacks off) ----------
let rects = [];
const pm = await createPaperMap({
  canvas: $('gl'), names: $('names'), base: '../', settings: { stacks: 0 }, still: true,
  escOk: () => !open && !lightbox.open, avoid: () => rects, dblOk: (e) => !open && !lightbox.open && !pick(e), // a double click on the land zooms in there
});
const { THREE, scene, camera, cam, tgt, heightAt, toWorld, onLand, geo, canvas } = pm;
const lightbox = createLightbox({});
const lbBox = document.querySelector('.pp-lightbox');
pm.playIntro(); pm.home(); Object.assign(cam, tgt); pm.start();
// stillness (round 6; the user: the stacks "shifting themselves, moving around when I zoom in or pan" is weird):
// with K.still every stack is set once as seen from the home view (its turn, its tilt, its size, where it stands) and
// nothing about it follows the camera after; only hover and a click move it. No merging either.
const HOME = { yaw: rad(tgt.azim), elev: tgt.elev };
Object.assign(pm.P, { zoomNear: K.zoomNear, zoomFar: Math.max(K.zoomNear + 0.5, K.zoomFar) });

// ---------- prints: a front (the photo, white border, cut edge) and a back (paper), pivot at the bottom edge ----------
const images = new Map();
const loadImg = (src) => images.get(src) || images.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })).get(src);
const srcOf = (p) => { const u = p.thumb || p.img; return u ? `../${u.replace(/^\.\//, '')}` : ''; };
function edgePath(g, w, h, kind, seed) {
  const r = rnd(seed); g.beginPath();
  if (kind === 'plain') { g.rect(0, 0, w, h); return; }
  const m = Math.min(w, h);
  if (kind === 'scallop') {
    const n = Math.max(6, Math.round(w / (m * 0.075))), nv = Math.max(4, Math.round(h / (m * 0.075))), rr = m * 0.018;
    const side = (x0, y0, x1, y1, cnt) => { for (let i = 0; i < cnt; i++) { const t0 = i / cnt, t1 = (i + 1) / cnt, mx = lerp(x0, x1, (t0 + t1) / 2), my = lerp(y0, y1, (t0 + t1) / 2); const nx = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0), ny = -(x1 - x0) / Math.hypot(x1 - x0, y1 - y0); g.quadraticCurveTo(mx - nx * rr * 2, my - ny * rr * 2, lerp(x0, x1, t1), lerp(y0, y1, t1)); } };
    const i = rr * 2; g.moveTo(i, i); side(i, i, w - i, i, n); side(w - i, i, w - i, h - i, nv); side(w - i, h - i, i, h - i, n); side(i, h - i, i, i, nv); g.closePath(); return;
  }
  const j = m * 0.012, step = m * 0.02, pts = []; // deckle: a torn, slightly wavy edge
  const run = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / step); for (let i = 0; i < n; i++) { const t = i / n; pts.push([lerp(x0, x1, t) + (r() - 0.5) * j * (x0 === x1 ? 2 : 0.4), lerp(y0, y1, t) + (r() - 0.5) * j * (y0 === y1 ? 2 : 0.4)]); } };
  const i = j * 1.5; run(i, i, w - i, i); run(w - i, i, w - i, h - i); run(w - i, h - i, i, h - i); run(i, h - i, i, i);
  g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath();
}
function paintPrint(pr) {
  const { cf, cb, seed } = pr, w = cf.width, h = cf.height;
  for (const [c, front] of [[cf, true], [cb, false]]) {
    const g = c.getContext('2d'); g.clearRect(0, 0, w, h); g.save(); edgePath(g, w, h, K.edge, seed); g.clip();
    g.fillStyle = front ? '#f7f4ee' : '#ebe5d7'; g.fillRect(0, 0, w, h);
    if (front) {
      const b = Math.round(Math.min(w, h) * K.border);
      if (pr.img) g.drawImage(pr.img, b, b, w - 2 * b, h - 2 * b); else { g.fillStyle = '#cfc8ba'; g.fillRect(b, b, w - 2 * b, h - 2 * b); }
    } else { // a few pencilled words on the back
      const r = rnd(seed + 7); g.strokeStyle = 'rgba(60,54,46,.28)'; g.lineWidth = Math.max(1.2, w / 220);
      for (let l = 0; l < 2; l++) { g.beginPath(); let x = w * 0.12; const y = h * (0.16 + l * 0.08); g.moveTo(x, y); while (x < w * (0.55 - l * 0.15)) { x += w * 0.02; g.lineTo(x, y + Math.sin(x * 0.3 + r() * 3) * h * 0.012); } g.stroke(); }
    }
    g.restore();
  }
  pr.tf.needsUpdate = pr.tb.needsUpdate = true;
}
const T = 0.006 * pm.S;
function makePrint(ph, seed) {
  const asp = ph.w && ph.h ? ph.w / ph.h : 1.33, long = 384;
  const cf = document.createElement('canvas'); cf.width = asp >= 1 ? long : Math.round(long * asp); cf.height = asp >= 1 ? Math.round(long / asp) : long;
  const cb = document.createElement('canvas'); cb.width = cf.width; cb.height = cf.height;
  const tf = new THREE.CanvasTexture(cf), tb = new THREE.CanvasTexture(cb);
  for (const t of [tf, tb]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  const geom = new THREE.PlaneGeometry(1, 1); geom.translate(0, 0.5, 0); // pivot = the middle of the bottom edge
  const mf = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: tf, alphaTest: 0.5, roughness: 0.6 }));
  const mb = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: tb, alphaTest: 0.5, roughness: 0.85 })); mb.rotation.y = Math.PI;
  mf.position.z = T / 2; mb.position.z = -T / 2;
  const obj = new THREE.Group(); obj.add(mf, mb); obj.rotation.order = 'YXZ';
  for (const m of [mf, mb]) { m.castShadow = m.receiveShadow = true; }
  const pr = { obj, mf, mb, cf, cb, tf, tb, ph, asp, seed, img: null, cur: null, last: null };
  paintPrint(pr);
  loadImg(srcOf(ph)).then((im) => { pr.img = im; paintPrint(pr); });
  return pr;
}
const dims = (pr, L) => (pr.asp >= 1 ? [L, L / pr.asp] : [L * pr.asp, L]);

// ---------- the stacks ----------
const photos = await fetch('../data/photos.json').then((r) => r.json());
const STACKS = [];
const ink = new THREE.LineBasicMaterial({ color: 0x37332e, transparent: true, opacity: 0.55 });
const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
(photos.stacks || []).filter((s) => s.precision !== 'hidden' && s.photos?.length).forEach((s, i) => {
  const placeM = geo.toMap([s.lon, s.lat]);
  const [px, pz] = toWorld(...onLand(placeM, [0, 0])), [bx, bz] = toWorld(...onLand(placeM, [s.dx || 0, s.dy || 0]));
  const group = new THREE.Group(); scene.add(group);
  const prints = s.photos.map((ph, k) => makePrint(ph, i * 131 + k * 17 + 5));
  for (const pr of prints) group.add(pr.obj);
  const r = rnd(i * 97 + 13); const rs = prints.map(() => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]);
  const leader = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3)), ink); scene.add(leader);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), new THREE.MeshStandardMaterial({ color: 0x37332e, roughness: 0.7 })); stem.castShadow = true; scene.add(stem);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), hitMat); scene.add(hit); hit.userData.stack = i;
  prints.forEach((pr, k) => { pr.mf.userData.stack = pr.mb.userData.stack = i; pr.mf.userData.print = pr.mb.userData.print = k; });
  STACKS.push({ s, i, group, prints, rs, mk: null, leader, stem, hit, px, pz, bx, bz, fx: 0, fz: 0, base: 0, gx: null, gz: 0, gy: 0, lineKey: '',
    hv: 0, hvV: 0, hvT: 0, en: 1, enV: 0, enT: 1, enAt: 0, ov: prints.map(() => 0), ovV: prints.map(() => 0), hpv: prints.map(() => 0),
    openAt: 0, hp: -1, mode: null, parts: [], top: 0, held: 0, flying: -1, lead: null, prevLead: null, members: [], m: 0, mV: 0, sx: 0, sy: 0, onScreen: false });
});
// each stack's own place name (the floating names of the engine): the same word, else the nearest town name
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
for (const st of STACKS) {
  const want = [norm(st.s.place), norm(st.s.title)];
  st.name = pm.NAMES.find((n) => want.includes(norm(n.sp.textContent || n.l.text))) || null;
  if (!st.name) { let bd = 0.35 ** 2; for (const n of pm.NAMES) { if (!n.point) continue; const d = (n.wx - st.px) ** 2 + (n.wz - st.pz) ** 2; if (d < bd) { bd = d; st.name = n; } } }
}
// the place markers (js/map3d/stop-marker.js): rebuilt when a knob that shapes them changes
const markers = createMarkers({ THREE, heightAt, camera });
function buildMarkers() {
  const styles = Object.keys(MARKER_STYLES);
  for (const st of STACKS) {
    if (st.mk) { scene.remove(st.mk.obj); st.mk.dispose(); }
    st.mk = markers.make(K.mkCompare ? styles[st.i % styles.length] : K.mkStyle, { seed: st.i * 31 + 7, n: st.prints.length, stack: st.i, K });
    st.mk.update({ x: st.px, z: st.pz, visible: !!K.marker }); scene.add(st.mk.obj);
  }
}
buildMarkers();
const BY_WEIGHT = [...STACKS].sort((a, b) => b.prints.length - a.prints.length || a.i - b.i); // the bigger stack leads a merged pile
// Where each stack stands (round 4; the user: "the light blue points are on their spot, the stacks far away from them"):
//   on the place    — the pile's foot is the place: it stands just behind its diamond (the diamond shows at its feet),
//                     and its name becomes its caption, under it
//   beside it       — a short gap to one side *on screen* (camera-relative, so it never hides behind or in front of
//                     the diamond); a short pencil line; the name takes the other side
//   flat map offset — photos.json dx/dy, made for the flat sheet: ~1 world unit (2½ prints) away, as before
// The base = the highest ground under the pile.
function seatOf(st) {
  if (K.seat === 'flat map offset') return [st.bx, st.bz];
  const p = camera.position, yaw = K.still ? HOME.yaw : Math.atan2(p.x - st.px, p.z - st.pz), rx = Math.cos(yaw), rz = -Math.sin(yaw), tx = Math.sin(yaw), tz = Math.cos(yaw); // r = screen right, t = toward the eye
  if (K.seat === 'beside it') {
    const side = K.besideSide === 'right' ? 1 : K.besideSide === 'left' ? -1 : ((st.s.dx || 0) >= 0 ? 1 : -1);
    const off = side * (K.markerSize + (K.gapBeside + 0.5) * K.size);
    return [st.px + rx * off, st.pz + rz * off];
  }
  if (state.option === 'pin') return [st.px, st.pz]; // the stem stands on the diamond
  const back = K.markerSize * (1 + K.mkCount * 0.45) * 1.15 + (state.option === 'lying' ? K.size * 0.5 : 0.01); // lying piles are centred on their foot: step back by half a print
  return [st.px - tx * back, st.pz - tz * back];
}
function fitAll() { // how much room each pile has: the nearest other place, in world units (fixed, never the camera)
  for (const st of STACKS) {
    let d = Infinity; for (const o of STACKS) if (o !== st && !(st.lead && (o === st.lead || st.lead.members.includes(o)))) d = Math.min(d, Math.hypot(o.px - st.px, o.pz - st.pz));
    st.fit = lerp(1, clamp(d / (K.size * K.fitGap), K.fitMin, 1), K.fit);
  }
}
function place() {
  fitAll();
  for (const st of STACKS) {
    const [x, z] = seatOf(st);
    if (Math.abs(x - st.fx) < 1e-4 && Math.abs(z - st.fz) < 1e-4 && st.base) continue;
    [st.fx, st.fz] = [x, z];
    let b = 0; const L = K.size * 0.5;
    for (const [dx, dz] of [[0, 0], [L, 0], [-L, 0], [0, L], [0, -L]]) b = Math.max(b, heightAt(st.fx + dx, st.fz + dz));
    st.base = b + 0.002; st.lineKey = '';
  }
}
place();

// ---------- poses: where each print is, in the stack's own frame (+z toward the camera, +y up, origin = the foot) ----------
// A pose = { x, y, z (the print's bottom edge), tilt (0 upright … 90 lying face up), yaw, roll (in its own plane), s }.
// r = its place in the pile (0 = on top); ctx: e = the camera's elevation seen from the stack (°), a = approach 0 far …
// 1 near, hv = hover (0 … 1, bounces), en = arrival (0 … 1), L = print size, sc = steady-size factor.
const REST = {
  lying(r, n, pr, rr, c) {
    const [w, h] = dims(pr, c.L), top = r === 0, m = Math.min(n, K.restMax);
    const cx = top ? 0 : rr[0] * K.slide * c.L, cz = top ? 0 : rr[1] * K.slide * c.L;
    let tilt = 90, x = cx, y = (m - Math.min(r, m - 1)) * T * 1.2, z = cz + h / 2, s = 1;
    const roll = top ? 0 : (r % 2 ? 1 : -1) * (3 + Math.abs(rr[2]) * (K.jitter - 3));
    if (top) tilt = 90 - K.nearTilt * c.a;
    if (top && c.hv) { tilt = lerp(tilt, K.pickTilt, c.hv); y += K.hoverLift * c.hv; z += K.pickFwd * c.hv; s *= lerp(1, K.hoverScale, c.hv); }
    if (r === 1 && c.hv) { x += c.hv * K.peek * w * (rr[0] < 0 ? -1 : 1); y += 0.01 * c.hv; }
    y += (1 - c.en) * 1.3; // arrival: dropped on
    return { x, y, z, tilt, yaw: 0, roll, s, hide: c.en < 0.02 || r >= K.restMax };
  },
  popup(r, n, pr, rr, c) {
    const lay = r, part = lerp(1, K.part, c.hv);
    const meet = c.e * K.popFace; // leaning back by the camera's elevation: the face meets the eye
    let tilt = lerp(90, meet, Math.max(c.a, c.hv)); // flat from afar, up as you come near — or as you hover
    tilt = lerp(90, tilt, clamp01(c.en)); // arrival: it pops up
    const side = lay === 0 ? 0 : (lay % 2 ? 1 : -1) * Math.ceil(lay / 2);
    return { x: side * K.layerSide * c.L * part, y: lay * K.layerUp * c.L * 2 * c.a * part + K.hoverLift * c.hv, z: -lay * K.layerGap * part, tilt, yaw: -side * 6 * c.hv,
      roll: lay === 0 ? 0 : rr[2] * K.jitter, s: lerp(1, K.hoverScale, c.hv) * lerp(0.6, 1, c.en), hide: c.en < 0.02 || r >= K.restMax };
  },
  standee(r, n, pr, rr, c) {
    const lay = r, m = (Math.min(n, K.restMax) - 1) / 2;
    const stand = K.standNear ? c.a : 1, fan = lerp(K.fan, K.hoverFan, c.hv), th = (lay - m) * fan;
    const tilt = lerp(90, K.lean, stand * c.en), R = c.L * 0.9;
    return { x: Math.sin(rad(th)) * R * stand, y: (Math.cos(rad(th)) - 1) * R * stand + K.hoverLift * c.hv + lay * 0.002, z: -lay * K.layerGap - (lay - m) * 0.002, tilt, yaw: 0, roll: -th * stand + rr[2] * 2,
      s: lerp(1, K.hoverScale, c.hv), hide: c.en < 0.02 || r >= K.restMax };
  },
  pin(r, n, pr, rr, c) {
    const lay = r, m = (Math.min(n, K.restMax) - 1) / 2;
    const fan = lerp(K.fan, K.hoverFan, c.hv), th = (lay - m) * fan, R = c.L * 0.9, sh = K.stemH * c.sc * lerp(1, K.stemHover, c.hv) * c.en;
    return { x: Math.sin(rad(th)) * R, y: sh + (Math.cos(rad(th)) - 1) * R + lay * 0.002, z: -lay * 0.01, tilt: c.e * K.tiltCard, yaw: 0, roll: -th + rr[2] * 1.5,
      s: lerp(1, K.hoverScale, c.hv) * c.en, hide: c.en < 0.02 || r >= K.restMax };
  },
};
// held up: the prints taking part (st.parts) in their layout, by mode
function layout(st, c) {
  const list = st.parts, n = list.length, out = new Map(), tilt = c.e * K.face;
  if (!n) return out;
  const Ls = K.size * K.openScale, sz = list.map((k) => dims(st.prints[k], Ls));
  if (st.mode === 'held') { out.set(list[0], { x: 0, y: K.openLift, z: 0.03, tilt, yaw: 0, roll: st.rs[list[0]][2] * 1.2, s: K.openScale }); return out; }
  const kind = st.mode === 'fan' ? 'hand' : K.spread;
  if (kind === 'row' || kind === 'arc') {
    let tot = sz.reduce((a, [w]) => a + w, 0) + K.gap * (n - 1); const f = Math.min(1, K.maxW / tot); tot *= f;
    let x = -tot / 2; const R = tot / rad(K.arcDeg);
    list.forEach((k, j) => {
      const w = sz[j][0] * f, cx = x + w / 2; x += w + K.gap * f;
      if (kind === 'row') out.set(k, { x: cx, y: K.openLift, z: 0, tilt, yaw: 0, roll: st.rs[k][2] * 1.5, s: f * K.openScale });
      else { const p = cx / R; out.set(k, { x: R * Math.sin(p), y: K.openLift, z: R * (1 - Math.cos(p)) - R * 0.25, tilt, yaw: -deg(p), roll: st.rs[k][2] * 1.5, s: f * K.openScale }); }
    });
  } else if (kind === 'hand') {
    const H = Math.max(...sz.map(([, h]) => h)), fan = Math.min(K.fanDeg, 100 / Math.max(1, n - 1)), R = H * 1.5, sc = st.mode === 'fan' ? 0.75 : 1;
    list.forEach((k, j) => { const th = (j - (n - 1) / 2) * fan; out.set(k, { x: Math.sin(rad(th)) * R * sc, y: K.openLift + (Math.cos(rad(th)) - 1) * R * sc, z: j * 0.004, tilt, yaw: 0, roll: -th, s: K.openScale * sc }); });
  } else { // wall (standing) or flat (dealt out on the land)
    const cols = Math.ceil(Math.sqrt(n * 1.6)), rows = Math.ceil(n / cols), cw = Math.max(...sz.map(([w]) => w)) + K.gap, ch = Math.max(...sz.map(([, h]) => h)) + K.gap;
    const f = Math.min(1, K.maxW / (cols * cw));
    list.forEach((k, j) => {
      const c2 = j % cols, r2 = Math.floor(j / cols), x = (c2 - (cols - 1) / 2) * cw * f;
      if (kind === 'wall') out.set(k, { x, y: K.openLift + (rows - 1 - r2) * ch * f, z: 0, tilt, yaw: 0, roll: st.rs[k][2] * 2, s: f * K.openScale });
      else out.set(k, { x, y: T * 2, z: (r2 - (rows - 1) / 2) * ch * f + (sz[j][1] * f) / 2, tilt: 90, yaw: 0, roll: st.rs[k][2] * 3, s: f * K.openScale });
    });
  }
  return out;
}
function layoutBox(st, c) { // extents of the held-up layout (stack frame): for the camera and the names
  const L = layout(st, c); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [k, p] of L) { const [w, h] = dims(st.prints[k], K.size * p.s), up = Math.cos(rad(p.tilt)); x0 = Math.min(x0, p.x - w / 2); x1 = Math.max(x1, p.x + w / 2); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y + h * up); }
  if (!L.size) return null;
  return { x0, x1, y0, y1, w: x1 - x0, h: Math.max(0.05, y1 - y0), cy: (y0 + y1) / 2 };
}
const pileOrder = (st) => { const n = st.prints.length, live = new Set(st.parts), out = []; for (let j = 0; j < n; j++) { const k = (st.top + j) % n; if (!live.has(k)) out.push(k); } return out; };

// ---------- springs: rise eased, fall under gravity with a little paper bounce ----------
function spring(v, vel, to, dt, ms, zeta) { const w = ((2 * Math.PI) / (ms / 1000)) * 0.55; const acc = w * w * (to - v) - 2 * zeta * w * vel; vel += acc * dt; v += vel * dt; return [v, vel]; }

// ---------- open · gather · walk the trip ----------
let open = null, hush = 0, hushV = 0, last = performance.now();
let focusK = 0, focusV = 0, focusSt = null, fDist = null, roomOn = false;
const namesEl = $('names');
function ctxOf(st) {
  const p = camera.position, dx = p.x - st.fx, dz = p.z - st.fz, hd = Math.hypot(dx, dz), dist = Math.hypot(hd, p.y - st.base);
  const busy = open && open !== st && open.mode !== 'lightbox';
  const fit = st === open ? 1 : (st.fit ?? 1);
  if (K.still && st !== open) { const q = busy ? lerp(1, 0.5, hush * K.hush) : 1; return { e: HOME.elev, yaw: HOME.yaw, a: busy ? 1 - hush * K.hush : 1, dist, sc: q, L: K.size * q * fit, hv: 0, en: 1 }; }
  const a = smooth(K.far, K.near, dist) * (busy ? 1 - hush * K.hush : 1);
  const quiet = busy ? lerp(1, 0.5, hush * K.hush) : 1; // the others step back while one is held up
  const sc = lerp(1, clamp(dist / 9.8, 0.35, 3), K.screenK) * quiet;
  return { e: deg(Math.atan2(p.y - st.base, hd)), yaw: Math.atan2(dx, dz), a, dist, sc, L: K.size * sc * fit * lerp(K.farScale, 1, smooth(K.far, K.near, dist)), hv: 0, en: 1 };
}
function arriveCam(st) { // the camera comes down to the place, framing what is held up
  const c = ctxOf(st); c.e = K.arriveElev;
  const box = layoutBox(st, c); if (!box) return;
  const tallest = st.mode === 'held' ? Math.max(...st.prints.map((pr) => dims(pr, K.size * K.openScale)[1])) : box.h; // one-at-a-time: the camera holds still from print to print
  const fov = rad(camera.fov / 2), asp = camera.aspect;
  const dist = Math.max(1.5, box.w / (2 * K.fill * Math.tan(fov) * asp), Math.max(box.h, tallest) / (2 * K.fill * Math.tan(fov)));
  const lookY = st.base + (st.mode === 'held' ? K.openLift + tallest / 2 : box.cy);
  let elev = K.arriveElev;
  if (K.clearView) for (; elev < 75; elev += 2) { // rise until no ridge stands between the camera and the prints
    const eR = rad(elev), aR = rad(tgt.azim), cx = st.fx + Math.sin(aR) * dist * Math.cos(eR), cy = lookY + dist * Math.sin(eR), cz = st.fz + Math.cos(aR) * dist * Math.cos(eR);
    let ok = true; for (let t = 0.12; t < 1; t += 0.06) { const x = lerp(st.fx, cx, t), y = lerp(lookY, cy, t), z = lerp(st.fz, cz, t); if (heightAt(x, z) + 0.03 > y) { ok = false; break; } }
    if (ok) break;
  }
  pm.setLookY(() => lookY);
  Object.assign(tgt, { lx: st.fx, lz: st.fz, dist, elev });
}
function openStack(st, from = 0) {
  if (open && open !== st) gather(false);
  open = st; st.mode = K.open; st.openAt = performance.now(); trip();
  const n = st.prints.length;
  if (st.mode === 'lightbox') {
    st.parts = [];
    if (K.camMove === 'glide') { pm.setLookY(null); Object.assign(tgt, { lx: st.fx, lz: st.fz, dist: Math.min(tgt.dist, 7) }); }
    closeUp(st, st.top);
    return;
  }
  if (st.mode === 'held') { st.held = from < 0 ? n - 1 : 0; st.top = st.held; st.parts = [st.held]; }
  else if (st.mode === 'fan') st.parts = (() => { const o = []; for (let j = 0; j < Math.min(n, K.fanMax); j++) o.push((st.top + j) % n); return o; })();
  else st.parts = st.prints.map((_, k) => k);
  arriveCam(st);
}
function gather(home = true) {
  if (!open) return; const st = open; open = null; st.hp = -1; pm.setLookY(null); trip();
  if (st.mode === 'held') st.top = st.held;
  if (home) pm.home();
}
function walk(d) { const i = open ? open.i : -1, j = clamp(i + d, 0, STACKS.length - 1); if (j !== i) openStack(STACKS[j], d); }
function step(d) { // one print at a time: put it back under the pile, lift the next — past the end, the next stop
  const st = open, n = st.prints.length, h = st.held + d;
  if (h < 0 || h >= n) { if (K.flowOn) walk(d); return; }
  st.held = h; st.top = h; st.parts = [h]; st.openAt = performance.now();
}
function leanInto(lead) { // a merged pile: lean in until its stacks come apart
  const all = [lead, ...lead.members];
  const cx = all.reduce((a, s) => a + s.fx, 0) / all.length, cz = all.reduce((a, s) => a + s.fz, 0) / all.length;
  let minPx = Infinity; for (const a of all) for (const b of all) if (a !== b) minPx = Math.min(minPx, Math.hypot(a.sx - b.sx, a.sy - b.sy));
  const ext = Math.max(...all.map((s) => Math.hypot(s.fx - cx, s.fz - cz))), fov = rad(camera.fov / 2);
  const dist = clamp(Math.max(cam.dist * (minPx / (K.cluster * 1.7)), ext / (0.36 * Math.tan(fov) * camera.aspect)), 2.2, cam.dist * 0.8);
  pm.setLookY(null); Object.assign(tgt, { lx: cx, lz: cz, dist });
}

// ---------- the close-up: a print flies between the land and the lightbox ----------
const v3 = new THREE.Vector3();
function quadOf(pr) { // the print's outline on screen: centre, width, height, turn
  pr.obj.updateWorldMatrix(true, false);
  const P = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([x, y]) => { v3.set(x, y, 0).applyMatrix4(pr.obj.matrixWorld).project(camera); return [((v3.x + 1) / 2) * canvas.clientWidth, ((1 - v3.y) / 2) * canvas.clientHeight]; });
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  return { cx: P.reduce((a, p) => a + p[0], 0) / 4, cy: P.reduce((a, p) => a + p[1], 0) / 4, w: Math.max(4, (d(P[0], P[1]) + d(P[3], P[2])) / 2), h: Math.max(4, (d(P[0], P[3]) + d(P[1], P[2])) / 2), rot: deg(Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0])) };
}
function figRect(fig) { // where the lightbox puts a print (its own transform, without the row's entrance)
  const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(fig.style.transform) || [0, 0, 0];
  const img = fig.querySelector('img'), W = fig.offsetWidth, H = fig.offsetHeight, iw = parseFloat(img.style.width) || W, ih = parseFloat(img.style.height) || H;
  return { x: +m[1], y: +m[2], W, H, inset: [(W - iw) / 2, (W - iw) / 2, iw, ih] };
}
function flyer(src, r) {
  const el = document.createElement('div'); el.className = 'fly'; el.style.width = `${r.W}px`; el.style.height = `${r.H}px`;
  const im = document.createElement('img'); im.src = src; Object.assign(im.style, { left: `${r.inset[0]}px`, top: `${r.inset[1]}px`, width: `${r.inset[2]}px`, height: `${r.inset[3]}px` });
  el.append(im); document.body.append(el); return el;
}
let lb = null; // { st, k } while the close-up is open
function closeUp(st, k) {
  const pr = st.prints[k], from = pr.obj.visible ? quadOf(pr) : null;
  lightbox.viewer(clean(st.s), k); lb = { st, k };
  const fig = lbBox.querySelector(`.pp-print[data-k="${k}"]`); if (!fig || !from) return;
  const r = figRect(fig), el = flyer(srcOf(pr.ph), r);
  fig.style.visibility = 'hidden'; st.flying = k;
  const a = el.animate([
    { transform: `translate(${from.cx - r.W / 2}px, ${from.cy - r.H / 2}px) rotate(${from.rot}deg) scale(${from.w / r.W}, ${from.h / r.H})`, boxShadow: '0 1px 2px rgba(30,20,10,.3)' },
    { transform: `translate(${from.cx - r.W / 2 + (r.x - from.cx + r.W / 2) * 0.35}px, ${Math.min(from.cy, r.y + r.H / 2) - r.H / 2 - 40}px) rotate(${from.rot * 0.3}deg) scale(${lerp(from.w / r.W, 1, 0.5)})`, offset: 0.45 },
    { transform: `translate(${r.x}px, ${r.y}px) rotate(0deg) scale(1)`, boxShadow: '0 18px 40px rgba(30,20,10,.35)' },
  ], { duration: K.flyTime, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
  a.onfinish = () => { fig.style.visibility = ''; el.remove(); };
}
new MutationObserver(() => { // the close-up was put down: the print you were looking at flies back to the land
  if (!lb || lbBox.classList.contains('on')) return;
  const { st } = lb; lb = null;
  const fig = lbBox.querySelector('.pp-print:not(.peek):not(.away)'); const k = fig ? +fig.dataset.k : st.top;
  if (st.mode === 'held' && open === st) { st.held = k; st.top = k; st.parts = [k]; } else if (!st.parts.includes(k)) st.top = k;
  if (!fig || !K.flyBack) { st.flying = -1; return; }
  const r = figRect(fig); fig.style.visibility = 'hidden';
  st.flying = k; const pr = st.prints[k];
  requestAnimationFrame(() => requestAnimationFrame(() => { // the pile has the print on top now: fly to where it lies
    const to = quadOf(pr), el = flyer(srcOf(pr.ph), r);
    el.animate([
      { transform: `translate(${r.x}px, ${r.y}px) scale(1)`, boxShadow: '0 18px 40px rgba(30,20,10,.35)' },
      { transform: `translate(${to.cx - r.W / 2}px, ${to.cy - r.H / 2}px) rotate(${to.rot}deg) scale(${to.w / r.W}, ${to.h / r.H})`, boxShadow: '0 1px 2px rgba(30,20,10,.3)' },
    ], { duration: K.flyTime * 0.8, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }).onfinish = () => { st.flying = -1; el.remove(); };
  }));
}).observe(lbBox, { attributes: true, attributeFilter: ['class'] });

// ---------- input: hover, click, drag gathers, Esc / double click back, ← → ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e) {
  const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const objs = [];
  for (const st of STACKS) { if (st.m > 0.5) continue; if (st !== open) objs.push(st.hit, ...(st.mk && K.marker ? st.mk.meshes : [])); for (const pr of st.prints) if (pr.obj.visible) objs.push(pr.mf, pr.mb); }
  const h = ray.intersectObjects(objs, false)[0]; if (!h) return null;
  const st = STACKS[h.object.userData.stack];
  return { st, print: h.object.userData.print ?? -1 };
}
let hover = null, hoverAt = 0, down = null;
canvas.addEventListener('pointermove', (e) => {
  if (down) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) { down.moved = true; if (open && open.mode !== 'lightbox') gather(false); } return; }
  const h = pick(e); if ((h?.st || null) !== hover) hoverAt = performance.now(); hover = h?.st || null;
  for (const s of STACKS) s.hvT = s === hover && (s !== open || s.mode === 'lightbox') ? 1 : 0;
  if (open) open.hp = h?.st === open && open.parts.includes(h.print) ? h.print : -1;
  canvas.classList.toggle('over', !!h);
});
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, moved: false }; });
canvas.addEventListener('pointerup', (e) => {
  const d = down; down = null; if (!d || d.moved || e.button !== 0) return;
  const h = pick(e);
  if (!h) { if (open) gather(); return; }
  const st = h.st;
  if (!K.still && st !== open && st.members.some((m) => m.m > 0.5)) { leanInto(st); return; } // a merged pile: come closer first
  if (st !== open) { openStack(st); return; }
  if (st.mode === 'lightbox') return closeUp(st, st.top);
  if (st.parts.includes(h.print)) return closeUp(st, h.print); // a held-up print: the close-up
  if (st.mode === 'held') step(1); // the pile: the next print
});
canvas.addEventListener('dblclick', (e) => { if (open && !pick(e)) gather(); }); // a stack held up: a double click on the land puts it back (the engine zooms in when nothing is open)
addEventListener('keydown', (e) => {
  if (lightbox.open || e.target.closest?.('input')) return;
  if (e.key === 'Escape' && open) { gather(); e.stopPropagation(); }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const d = e.key === 'ArrowRight' ? 1 : -1; if (open?.mode === 'held') step(d); else walk(d); }
  if (/^[1-4]$/.test(e.key)) pickOption(Object.keys(OPTIONS)[+e.key - 1]);
});
const num = (v) => (Number.isFinite(+v) ? +v : 0);
const clean = (s) => ({ id: String(s.id ?? ''), place: String(s.place ?? ''), title: String(s.title ?? ''),
  photos: s.photos.map((p) => ({ img: safeUrl(srcOf({ img: p.img })), thumb: safeUrl(srcOf({ thumb: p.thumb })), w: num(p.w), h: num(p.h), caption: String(p.caption ?? '') })) });

// ---------- crowding: stacks close together on screen become one pile ----------
function merge() {
  const W = canvas.clientWidth, H = canvas.clientHeight;
  for (const st of STACKS) { v3.set(st.fx, st.base, st.fz).project(camera); st.sx = ((v3.x + 1) / 2) * W; st.sy = ((1 - v3.y) / 2) * H; st.onScreen = v3.z < 1; st.members = []; }
  const leads = [];
  for (const st of BY_WEIGHT) {
    st.lead = null;
    if (K.still) { // fixed groups: places closer than groupDist on the land share one pile (the bigger stack leads), whatever the zoom
      if (K.groupDist > 0 && st !== open) { let best = null, bd = Infinity; for (const L of leads) { if (L === open) continue; const d = Math.hypot(st.px - L.px, st.pz - L.pz); if (d < K.groupDist && d < bd) { bd = d; best = L; } } st.lead = best; }
    } else if (K.cluster > 0 && st !== open && st.onScreen && !(open && open.mode === 'lightbox' && st === open)) {
      let best = null, bd = Infinity;
      for (const L of leads) { if (L === open) continue; const d = Math.hypot(st.sx - L.sx, st.sy - L.sy), lim = st.prevLead === L ? K.cluster * 1.3 : K.cluster; if (d < lim && d < bd) { bd = d; best = L; } }
      st.lead = best;
    }
    if (st.lead) st.lead.members.push(st); else leads.push(st);
    st.prevLead = st.lead;
  }
}

// the screen box of a stack's visible prints (css px), or null
const corner = new THREE.Vector3();
function printsBox(st) {
  st.group.updateMatrixWorld(true);
  const W = canvas.clientWidth, H = canvas.clientHeight; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pr of st.prints) {
    if (!pr.obj.visible) continue;
    for (const [cx, cy] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) {
      corner.set(cx, cy, 0).applyMatrix4(pr.mf.matrixWorld).project(camera); if (corner.z > 1) continue;
      const sx = ((corner.x + 1) / 2) * W, sy = ((1 - corner.y) / 2) * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
  }
  return x1 > x0 ? [x0, y0, x1, y1] : null;
}
// on the place: a stack's own name is its caption, under the pile (the engine places it there, or not at all)
pm.setNameAt((n) => {
  if (K.seat !== 'on the place' || !K.caption || state.option === 'pin') return null;
  const st = STACKS.find((x) => x.name === n && x.cap); return st ? st.cap : null;
});

// ---------- every frame (the engine calls us after it moves the camera, before it renders) ----------
pm.setFocus(() => fDist); // the tilt-shift focuses where we say (set in the frame handler)
pm.on('frame', ({ now }) => {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  const busy = open && open.mode !== 'lightbox';
  [hush, hushV] = spring(hush, hushV, busy ? 1 : 0, dt, 600, 1);
  if (K.seat !== 'flat map offset') place(); // on / beside the place depend on where the eye is
  merge();
  // focus: the stack under the mouse (after a moment), or the one held up — sharp, its name dark, the rest step back
  const fs = lb ? null : open && open.mode !== 'lightbox' ? open : hover && K.focusFollow && now - hoverAt > K.focusDelay ? hover : null;
  [focusK, focusV] = spring(focusK, focusV, fs ? 1 : 0, dt, 420, 1);
  if (fs) focusSt = fs;
  const fo = clamp01(focusK);
  let fTarget = cam.dist;
  if (focusSt && fo > 0.001) { v3.set(focusSt.gx ?? focusSt.fx, (focusSt.gy || focusSt.base) + K.size * 0.4, focusSt.gz || focusSt.fz).applyMatrix4(camera.matrixWorldInverse); fTarget = lerp(cam.dist, -v3.z, fo); }
  fDist = lerp(fDist ?? fTarget, fTarget, 1 - Math.exp(-dt / ((K.focusPull / 1000) * 0.3)));
  Object.assign(pm.P, { dofNear: K.dofNear, dofFar: K.dofFar, dofBlur: K.dofBlur });
  namesEl.classList.toggle('focusing', fo > 0.02); namesEl.style.setProperty('--dimN', (1 - K.dimNames * fo).toFixed(3));
  for (const st of STACKS) st.name?.el.classList.toggle('focus', !!K.darkName && st === focusSt && fo > 0.3);
  if (focusSt && fo > 0.001) { v3.set(focusSt.gx, focusSt.gy + 0.6, focusSt.gz); pm.room(K.dimRoom * fo, v3); roomOn = true; } else if (roomOn) { pm.room(0); roomOn = false; }
  if (!fs && fo < 0.001) focusSt = null;
  const out = [], H = canvas.clientHeight, tanF = Math.tan(rad(camera.fov / 2)), follow = 1 - Math.exp(-22 * dt);
  for (const st of STACKS) {
    const c = ctxOf(st), n = st.prints.length;
    [st.hv, st.hvV] = spring(st.hv, st.hvV, st.hvT, dt, st.hvT > st.hv ? K.rise : K.fall, st.hvT > st.hv ? 1 : K.bounce);
    if (st.enAt && now >= st.enAt) { st.enT = 1; st.enAt = 0; }
    [st.en, st.enV] = spring(st.en, st.enV, st.enT, dt, 520, 0.5);
    [st.m, st.mV] = spring(st.m, st.mV, st.lead ? 1 : 0, dt, 520, 0.8);
    const m = clamp01(st.m), lead = st.lead || st.prevLead;
    c.hv = Math.max(0, st.hv, lead ? lead.hv * m : 0); c.en = clamp(st.en, 0, 1.2);
    // where the group stands: its own foot, or tucked in behind the pile it merged into
    let gx = st.fx, gz = st.fz, gy = st.base;
    if (m > 0.001 && st.lead) {
      const j = st.lead.members.indexOf(st), yaw = K.still ? HOME.yaw : Math.atan2(camera.position.x - st.lead.fx, camera.position.z - st.lead.fz);
      const ox = (j % 2 ? 1 : -1) * (0.14 + 0.05 * j) * K.size, oz = -(0.05 + 0.035 * j);
      [gx, gz, gy] = [lerp(st.fx, st.lead.fx + ox * Math.cos(yaw) + oz * Math.sin(yaw), m), lerp(st.fz, st.lead.fz - ox * Math.sin(yaw) + oz * Math.cos(yaw), m), lerp(st.base, st.lead.base, m)];
    }
    if (st.gx === null) [st.gx, st.gz, st.gy] = [gx, gz, gy];
    st.gx = lerp(st.gx, gx, follow); st.gz = lerp(st.gz, gz, follow); st.gy = lerp(st.gy, gy, follow);
    st.group.position.set(st.gx, st.gy, st.gz); st.group.rotation.y = c.yaw; st.group.scale.setScalar(lerp(1, 0.85, m));
    // the prints
    const L = layout(st, c), pile = pileOrder(st);
    const top0 = K.neat && pile.length ? REST[state.option](0, n, st.prints[pile[0]], st.rs[pile[0]], c) : null; // neat: the rest squared up under the top print
    st.prints.forEach((pr, k) => {
      const part = st.parts.includes(k), r = part ? 0 : pile.indexOf(k);
      const rest = REST[state.option](r, n, pr, st.rs[k], c);
      if (m > 0.5 && r > 0) rest.hide = true; // merged: only its top print shows
      if (top0 && r > 0 && !part) { // squared up behind the top one, a paper edge each; hover still parts them
        const t = 1 - clamp01(c.hv), st2 = K.neatStep * c.L / K.size;
        Object.assign(rest, { x: lerp(rest.x, top0.x, t), y: lerp(rest.y, top0.y + r * st2 * 0.6, t), z: lerp(rest.z, top0.z - r * st2, t), tilt: lerp(rest.tilt, top0.tilt, t), yaw: lerp(rest.yaw, 0, t), roll: lerp(rest.roll, (st.rs[k][2]) * K.neatRoll, t), s: lerp(rest.s, top0.s, t) });
      }
      const j = part ? st.parts.indexOf(k) : 0, live = st === open && part && now - st.openAt > j * K.stagger;
      [st.ov[k], st.ovV[k]] = spring(st.ov[k], st.ovV[k], live ? 1 : 0, dt, K.openTime, live ? 0.62 : 0.9);
      st.hpv[k] = lerp(st.hpv[k], st === open && st.hp === k ? 1 : 0, 1 - Math.exp(-14 * dt));
      if (L.has(k)) pr.last = L.get(k);
      let p = rest; const o = st.ov[k];
      if (pr.last && Math.abs(o) > 0.001) { const s2 = pr.last; p = { x: lerp(rest.x, s2.x, o), y: lerp(rest.y, s2.y, o), z: lerp(rest.z, s2.z, o) + K.printFwd * st.hpv[k], tilt: lerp(rest.tilt, s2.tilt, o), yaw: lerp(rest.yaw, s2.yaw, o), roll: lerp(rest.roll, s2.roll * (1 - st.hpv[k]), o), s: lerp(rest.s, s2.s * (1 + 0.06 * st.hpv[k]), o), hide: rest.hide && o < 0.05 }; }
      if (st.flying === k) p.hide = true;
      const cur = pr.cur || (pr.cur = { ...p }); // a little smoothing, so a print changing places in the pile slides there
      for (const key of ['x', 'y', 'z', 'tilt', 'yaw', 'roll', 's']) cur[key] = lerp(cur[key], p[key], follow);
      const [w, h] = dims(pr, K.size), f = lerp(c.L / K.size, 1, clamp01(o)); // held up: true size, not the far / steady size
      const shade = 1 - K.dimStacks * fo * (focusSt && st !== focusSt && st.lead !== focusSt ? 1 : 0); pr.mf.material.color.setScalar(shade); pr.mb.material.color.setScalar(shade);
      pr.obj.visible = !p.hide; pr.obj.position.set(cur.x, cur.y, cur.z); pr.obj.rotation.set(-rad(cur.tilt), rad(cur.yaw), rad(cur.roll)); pr.obj.scale.set(w * cur.s * f, h * cur.s * f, 1);
    });
    if (!st.parts.length || (st !== open && st.ov.every((v) => Math.abs(v) < 0.002))) { if (st !== open) st.parts = []; }
    // the place: diamond, pencil line (also from a merged stack's place to the pile it joined), stem (pin)
    const onPile = K.seat === 'on the place' && m < 0.5, mkK = onPile ? { full: 1, small: 0.8, none: 0 }[K.mkOnPile] ?? 1 : 1; // round 8: no longer shrunk with the pile as well (the user: "way too tiny")
    st.mk.update({ fit: mkK, x: st.px, z: st.pz, hv: c.hv, open: open === st, dist: K.still ? 9.8 : c.dist, yaw: K.still ? HOME.yaw : undefined, elev: K.still ? rad(HOME.elev) : undefined, dt, visible: !!K.marker && mkK > 0.01, dim: 1 - K.dimStacks * fo * (focusSt && st !== focusSt && st.lead !== focusSt ? 1 : 0) });
    const showLine = (K.leader && K.seat !== 'on the place' && state.option !== 'pin') || m > 0.05;
    st.leader.visible = showLine;
    if (showLine) {
      const key = `${st.gx.toFixed(3)},${st.gz.toFixed(3)}`;
      if (key !== st.lineKey) { st.lineKey = key; const a = st.leader.geometry.attributes.position; for (let i = 0; i < 16; i++) { const t = i / 15, x = lerp(st.px, st.gx, t), z = lerp(st.pz, st.gz, t); a.setXYZ(i, x, heightAt(x, z) + 0.006, z); } a.needsUpdate = true; st.leader.geometry.computeBoundingSphere(); }
    }
    const isPin = state.option === 'pin', stemH = K.stemH * c.sc * lerp(1, K.stemHover, c.hv) * clamp(c.en, 0, 1) * (1 - clamp01(st.ov[0] || 0)) * (1 - m);
    st.stem.visible = isPin && stemH > 0.01; if (st.stem.visible) { st.stem.position.set(st.gx, st.gy + stemH / 2, st.gz); st.stem.scale.set(1, stemH, 1); }
    // hit area + the screen rect the names keep off
    const hy = isPin ? stemH + c.L * 0.5 : state.option === 'lying' ? c.L * 0.15 : c.L * 0.45 * c.a;
    st.hit.position.set(st.gx, st.gy + hy, st.gz); st.hit.scale.setScalar(c.L * (0.62 + 0.25 * st.members.length)); st.hit.visible = st !== open && m < 0.5;
    st.cap = null;
    if (st !== open && m < 0.5) { // the names keep off the prints themselves (their corners on screen), not a square round them
      const b = printsBox(st);
      if (b) {
        out.push([b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3]);
        v3.set(st.px, heightAt(st.px, st.pz), st.pz).project(camera);
        if (v3.z < 1) st.cap = { x: ((v3.x + 1) / 2) * canvas.clientWidth, y: Math.max(b[3], ((1 - v3.y) / 2) * H + 6) + 1, sides: 'b' }; // its caption: under the pile, centred on its place (else the engine puts it beside its diamond as usual)
      }
    }
  }
  if (open && open.ov.some((v) => v > 0.3)) { // the held-up prints: their screen box
    const b = layoutBox(open, ctxOf(open));
    if (b) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) { v3.set(x, y, 0); open.group.localToWorld(v3); v3.project(camera); const sx = ((v3.x + 1) / 2) * canvas.clientWidth, sy = ((1 - v3.y) / 2) * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
      out.push([x0 - 8, y0 - 8, x1 + 8, y1 + 8]);
    }
  }
  rects = out;
});

// ---------- arrival (replay): stacks come on in trip order, each option its own way ----------
function arrive() { const t = performance.now() + 250; STACKS.forEach((st, i) => { st.en = 0; st.enV = 0; st.enT = 0; st.enAt = t + i * 140; }); }

// ---------- panel ----------
function pickOption(k) {
  if (!OPTIONS[k]) return; gather(false);
  const keepOpen = K.open; state.option = k; K = state.by[k]; if (q.has('open')) K.open = keepOpen; save(); build(); place(); repaint(); shadows(); buildMarkers();
}
function pickOpen(k) { gather(false); K.open = k; save(); build(); }
function repaint() { for (const st of STACKS) for (const pr of st.prints) paintPrint(pr); }
function shadows() { for (const st of STACKS) for (const pr of st.prints) pr.mf.castShadow = pr.mb.castShadow = !!K.shadows; }
let repaintT = 0, markT = 0;
function changed(k) {
  save(); $('out').textContent = JSON.stringify({ option: state.option, ...K });
  if (k === 'edge' || k === 'border') { clearTimeout(repaintT); repaintT = setTimeout(repaint, 120); }
  if (['seat', 'besideSide', 'gapBeside', 'markerSize', 'size', 'still', 'fit', 'fitGap', 'fitMin', 'groupDist'].includes(k)) place();
  if (k === 'zoomNear' || k === 'zoomFar') { Object.assign(pm.P, { zoomNear: K.zoomNear, zoomFar: Math.max(K.zoomNear + 0.5, K.zoomFar) }); tgt.dist = clamp(tgt.dist, pm.P.zoomNear, pm.P.zoomFar); }
  if (k === 'shadows') shadows();
  if (['mkStyle', 'mkCompare', 'mkWidth', 'mkHand', 'mkColour', 'mkThick', 'mkBevel', 'mkRim', 'mkWash', 'mkTall', 'mkGloss'].includes(k)) { clearTimeout(markT); markT = setTimeout(buildMarkers, 60); }
  if (k === 'mkStyle' || k === 'mkCompare') $('mkBlurb') && ($('mkBlurb').textContent = K.mkCompare ? 'Compare: each stop has a different marker, in trip order (Kabul: tile · Wardak: painted · Khar Zar: stone · Bamiyan: pin …).' : MARKER_STYLES[K.mkStyle]);
  if (open && open.mode !== 'lightbox' && ['spread', 'openScale', 'gap', 'maxW', 'arriveElev', 'fill', 'openLift', 'fanDeg', 'arcDeg', 'clearView', 'fanMax'].includes(k)) { const st = open; gather(false); openStack(st); }
}
function knobRow(host, [key, label, a, b, step, unit = '']) {
  const row = document.createElement('div');
  if (a === 'check') {
    row.className = 'check'; const i = document.createElement('input'); i.type = 'checkbox'; i.checked = !!K[key]; i.id = `k-${key}`;
    const l = document.createElement('label'); l.htmlFor = i.id; l.textContent = label; i.onchange = () => { K[key] = i.checked ? 1 : 0; changed(key); }; row.append(i, l);
  } else if (Array.isArray(a)) {
    row.className = 'knob seg-knob'; const l = document.createElement('label'); l.textContent = label; const seg = document.createElement('div'); seg.className = 'seg';
    for (const ch of a) { const bt = document.createElement('button'); bt.textContent = ch; bt.classList.toggle('on', K[key] === ch); bt.onclick = () => { K[key] = ch; for (const x of seg.children) x.classList.toggle('on', x === bt); changed(key); }; seg.append(bt); }
    row.append(l, seg);
  } else {
    row.className = 'knob'; const l = document.createElement('label'); l.textContent = label; const i = document.createElement('input'); i.type = 'range'; i.min = a; i.max = b; i.step = step; i.value = K[key];
    const o = document.createElement('output'); const show = () => { o.textContent = `${+(+K[key]).toFixed(3)}${unit}`; }; show();
    i.oninput = () => { K[key] = +i.value; show(); changed(key); }; row.append(l, i, o);
  }
  host.append(row);
}
function build() {
  const opts = $('opts'); opts.textContent = '';
  Object.entries(OPTIONS).forEach(([k, [name]], i) => { const b = document.createElement('button'); b.textContent = name; b.title = `key ${i + 1}`; b.classList.toggle('on', k === state.option); b.onclick = () => pickOption(k); opts.append(b); });
  $('blurb').textContent = OPTIONS[state.option][1];
  const ob = $('opens'); ob.textContent = '';
  for (const [k, [name]] of Object.entries(OPENS)) { const b = document.createElement('button'); b.textContent = name; b.classList.toggle('on', k === K.open); b.onclick = () => pickOpen(k); ob.append(b); }
  $('openBlurb').textContent = OPENS[K.open][1];
  const host = $('knobs'); host.textContent = '';
  const group = (title, list) => { const h2 = document.createElement('h2'); h2.textContent = title; host.append(h2); for (const kn of list) knobRow(host, kn);
    if (title === 'The place marker') { const p = document.createElement('p'); p.id = 'mkBlurb'; p.textContent = K.mkCompare ? 'Compare: each stop has a different marker, in trip order.' : MARKER_STYLES[K.mkStyle]; host.insertBefore(p, h2.nextSibling.nextSibling); } };
  group(`${OPTIONS[state.option][0]} — its own`, OWN[state.option]);
  for (const [title, list] of Object.entries(COMMON)) group(title, list);
  $('out').textContent = JSON.stringify({ option: state.option, ...K });
}
function trip() {
  const st = open; $('tripName').textContent = st ? `${st.s.title || st.s.place}` : 'click a stack · or ›';
  $('tripN').textContent = st ? `×${st.prints.length}` : '';
}
$('prev').onclick = () => (open?.mode === 'held' ? step(-1) : walk(-1)); $('next').onclick = () => (open?.mode === 'held' ? step(1) : walk(1));
$('arrive').onclick = arrive;
$('home').onclick = () => { gather(false); pm.home(); };
$('whole').onclick = () => { gather(false); pm.whole(); };
$('lean').onclick = () => { gather(false); pm.leanIn(); };
$('reset').onclick = () => { state.by[state.option] = { ...DEFAULTS[state.option] }; K = state.by[state.option]; save(); build(); place(); repaint(); shadows(); buildMarkers(); };
$('copy').onclick = () => { navigator.clipboard?.writeText(JSON.stringify({ option: state.option, ...K }, null, 1)); $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy settings'; }, 1200); };
$('min').onclick = () => $('panel').classList.toggle('min');
pm.on('fps', (e) => { $('status').textContent = e.text.replace(/\d+ stacks/, `${STACKS.length} stacks · ${STACKS.reduce((a, s) => a + s.prints.length, 0)} prints`); });
build(); trip(); shadows();
window.__stacks = { pm, STACKS, state, buildMarkers, openStack, gather, walk, step, arrive, pickOption, pickOpen, closeUp, leanInto, get open() { return open; }, get K() { return K; } };
