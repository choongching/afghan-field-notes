// The frame controls: everything you can do on the map, built into the printed frame (js/map/deco-frame.js) instead of
// scattered over the sheet — music, the view (whole map ↔ 3×), "Afghanistan, today" and the trip (‹ ◆ Place ▾ ›).
// The user's pick on spike/frame-controls.html (2026-12-05): option B "Corner seals", tuned (CONTROLS below) —
//   top right    a seal with the sun: unrolls the today note (js/map/almanac.js); Kabul time lettered beside it
//   bottom right a seal with the lens: lean in / back to the whole map (one control: − and ⤢ did the same thing)
//   bottom left  a seal with ♪: music on / off (js/music.js); its petals turn slowly while it plays
//   top centre   the frame's tablet: blank at the whole map, zoomed in it reads ‹ ◆ Place ▾ › — the trip (the old
//                dark trip pill, js/map/trip-strip.js, now part of the frame); ▾ unrolls the stops, ← / → walk them
// Disclosure in steps: at rest a quiet piece of the frame → hover: a pencilled name → click: it acts or opens.
// The other options (crown tablet, foot cartouche, index tabs, opening band, route rail) stay here so the spike can
// show them over the live site; the site mounts only CONTROLS.option.
//
// Engraved like the band: each piece is an SVG (ink rules, the green wash, 45° hatching) behind its content, the
// paper's tooth over it, the frame's shadow. Layers: frame 790 · CONTROLS 795 · buttons 800 · lightbox 900.

import { frameGeometry } from './deco-frame.js';

// the user's pick (spike "Copy settings", 2026-12-05)
export const CONTROLS = { option: 'seals' };
export const COMMON = {
  scale: 1.1,        // overall size of the controls
  wash: 0.28,        // the band's green wash in every piece (the frame's own: .18)
  hatch: 6.2,        // engraving line gap, 0 = none
  ring: 7.5,         // px, the engraved border round each piece
  paper: 0.42,       // the paper's tooth over the pieces (the frame's own: .37)
  shadow: 0.35,      // soft shadow (the frame's own: .22)
  onColour: 'green', // music on: tile (Herat turquoise) | green | red
  labels: 'hover',   // whispered pencil labels: hover | always | never
  glint: true,       // first visit: light runs once across the engraving — "these are made to be touched"
  tuck: true,        // zoomed in: the weather steps aside (as the today note does now)
};

// per option: its own knobs (defaults) and the words for the panel
export const OPTIONS = {
  crown: { label: 'A · Crown tablet', note: 'one tablet: time → trip',
    o: { h: 34, steps: 2, rest: 'time+temp', open: 'hover' },
    find: 'The blank tablet on the top edge is the one console. At the whole map it carries live Kabul time (the one thing that changes, so the eye goes there); ♪ and the lens sit on its shoulders.',
    use: 'Whole map: hover the time → a slip unrolls with today. Lean in: the time slides away and the same tablet reads ‹ ◆ Kishim ▾ › — the trip bar is now the tablet. ▾ unrolls the list of stops. The lens turns into "whole map".' },
  seals: { label: 'B · Corner seals', note: 'corners for tools, tablet for the trip',
    o: { R: 25, inset: 0.4, rest: 'time', spin: true },
    find: 'Banknotes put their values in the corners: three rosettes grow into seals — today (top right), view (bottom right), music (bottom left). The top tablet stays blank at the whole map.',
    use: 'Click a seal: ♪ plays (petals turn while it plays), the lens leans in, the sun unrolls today. Lean in and the blank tablet fills in with where you are: ‹ ◆ Kishim ▾ ›.' },
  foot: { label: 'C · Foot cartouche', note: 'everything in one bottom tablet',
    o: { h: 36, steps: 2, words: true, hint: true, open: 'hover' },
    find: 'A mirror of the top tablet rising from the bottom edge, holding everything in one engraved line: ♪ Music · Kabul time · Lean in. On a first visit its middle says how to lean in, then turns into the clock.',
    use: 'Lean in: the middle turns into ‹ ◆ Kishim ▾ › and the list rises upward. The top of the screen stays free for the map at every zoom.' },
  tabs: { label: 'D · Index tabs', note: 'edge tabs + the tablet for the trip',
    o: { side: 'right', place: 'lower', size: 1, drawers: 'today' },
    find: 'Three stepped tabs stick out of the frame\'s edge like a notebook\'s index tabs — sun, ♪, lens. The top tablet stays blank until you lean in.',
    use: 'Hover: the tab pulls out a little and its name is pencilled. ♪ and lens act at once; the sun slides a drawer out of the frame. Lean in: the top tablet reads ‹ ◆ Kishim ▾ ›.' },
  band: { label: 'E · Opening band', note: 'bottom band opens; stays open at 3×',
    o: { h: 42, reach: 70, pull: 'time', peek: true },
    find: 'At rest only a small stepped pull on the bottom edge (showing Kabul time). On a first visit the band opens once by itself, so you see where things live.',
    use: 'Whole map: bring the pointer to the bottom edge (or tap the pull) — the band widens with ♪, today and the view. Lean in: the band opens by itself and its middle becomes ‹ ◆ Kishim ▾ › — the trip is what you need there.' },
  rail: { label: 'F · Route rail', note: 'the stops as beads in the bottom band',
    o: { h: 30, inset: 70, names: 'current', clock: true },
    find: 'The trip itself is set into the bottom edge: one lozenge per stop, in trip order, like beads on the band. ♪ and the lens close its two ends; Kabul time sits in the top tablet.',
    use: 'Hover a bead: its place is pencilled. Click one (at any zoom): the map glides there and deals the pile. Zoomed in, the current bead is turquoise with its name above, ‹ › beside it; ← → still walk the trip.' },
};

const COL = { ink: '#37332e', ground: '#ebe7dd', accent: '#5f8c4e', tile: '#1aa0b4', green: '#5f8c4e', red: '#b8432f' };

// ---------------- icons (stroked like the trip bar's) ----------------
const IC = {
  music: '<svg class="ic" viewBox="0 0 18 18" aria-hidden="true"><path d="M6.5 14.2V3.6l8-1.6v10.2"/><circle cx="4.6" cy="14.2" r="1.9"/><circle cx="12.6" cy="12.2" r="1.9"/></svg>',
  lens: '<svg class="ic ic-in" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5"/><path d="M11.3 11.3 15.6 15.6M7.6 5.4v4.4M5.4 7.6h4.4"/></svg>',
  whole: '<svg class="ic ic-out" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 6.5v-4h4M11.5 2.5h4v4M15.5 11.5v4h-4M6.5 15.5h-4v-4"/></svg>',
  sun: '<svg class="ic" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.2"/><path d="M9 1.8v2M9 14.2v2M1.8 9h2M14.2 9h2M3.9 3.9l1.4 1.4M12.7 12.7l1.4 1.4M3.9 14.1l1.4-1.4M12.7 5.3l1.4-1.4"/></svg>',
  up: '<svg class="ic ic-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 7.5 6 4l3.5 3.5"/></svg>',
  chev: '<svg class="ic ic-chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>',
  prev: '<svg class="ic ic-arr" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>',
  next: '<svg class="ic ic-arr" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>',
};
const lozenge = '<i class="fc-loz" aria-hidden="true"></i>';

// ---------------- engraving: an SVG drawn behind a piece, redrawn when it changes size ----------------
// shape(w, h) → { outer, inner (closed point lists), open: stroke as open lines (the edge on the band) }
const f1 = (v) => Math.round(v * 10) / 10;
const poly = (pts, closed) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join('') + (closed ? 'Z' : '');
const rectShape = (t, openEdge) => (w, h) => {
  const o = [[0, 0], [w, 0], [w, h], [0, h]];
  const i = [[t, t], [w - t, t], [w - t, h - t], [t, h - t]];
  if (openEdge === 'bottom') { i[2][1] = h; i[3][1] = h; }
  return { outer: o, inner: i, openEdge };
};
// a tablet on stepped shoulders, built along (a) and in depth (d) from the band, then turned to its side
function tabShape(dir, n, sw, t) {
  return (w, h) => {
    const LA = dir === 'down' || dir === 'up' ? w : h, LD = dir === 'down' || dir === 'up' ? h : w;
    const sr = LD / (n + 1), L = [[0, 0]];
    let y = 0;
    for (let k = 0; k <= n; k++) { y += sr; L.push([k * sw, y]); if (k < n) L.push([(k + 1) * sw, y]); }
    const mirror = (P) => P.map(([a, d]) => [LA - a, d]).reverse();
    const inL = L.map(([a, d], k) => [a + t, k === 0 ? 0 : d - t]);
    const to = { down: ([a, d]) => [a, d], up: ([a, d]) => [a, LD - d], left: ([a, d]) => [LD - d, a], right: ([a, d]) => [d, a] }[dir];
    return { outer: [...L, ...mirror(L)].map(to), inner: [...inL, ...mirror(inL)].map(to), open: true };
  };
}
const circleShape = (t) => (w, h) => {
  const R = Math.min(w, h) / 2, c = (r) => Array.from({ length: 64 }, (_, k) => [w / 2 + r * Math.cos((k / 64) * Math.PI * 2), h / 2 + r * Math.sin((k / 64) * Math.PI * 2)]);
  return { outer: c(R - 0.6), inner: c(R - 0.6 - t), petals: R - t - 2 };
};
function petals(cx, cy, r0, r1, n = 8) { // the rosette between the ring and the heart
  let d = '';
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, b = (Math.PI / n) * 0.62, p = (r, x) => [cx + r * Math.cos(a + x), cy + r * Math.sin(a + x)];
    const [x0, y0] = p(r0, 0), [x1, y1] = p((r0 + r1) / 2, b), [x2, y2] = p(r1, 0), [x3, y3] = p((r0 + r1) / 2, -b);
    d += `M${f1(x0)} ${f1(y0)}Q${f1(x1)} ${f1(y1)} ${f1(x2)} ${f1(y2)}Q${f1(x3)} ${f1(y3)} ${f1(x0)} ${f1(y0)}Z`;
  }
  return d;
}

let uid = 0;
function engrave(win, el, shape, C) {
  const ink = COL.ink, draw = () => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const s = shape(w, h), id = `fch${++uid}`, gap = C.hatch;
    const ring = poly(s.outer, true) + poly(s.inner, true);
    let lineO = s.open ? poly(s.outer, false) : poly(s.outer, true);
    const lineI = s.open ? poly(s.inner, false) : poly(s.inner, true);
    if (s.openEdge === 'bottom') lineO = poly([[0, h], [0, 0], [w, 0], [w, h]], false);
    let svg = `<svg class="fc-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      ${gap ? `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="${gap}" height="${gap}" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="${gap}" stroke="${ink}" stroke-width=".55" stroke-opacity=".5"/></pattern></defs>` : ''}
      <path d="${poly(s.outer, true)}" fill="${COL.ground}"/>
      <path class="fc-wash" d="${ring}" fill-rule="evenodd" fill="${COL.accent}" fill-opacity="${C.wash}"/>
      ${gap ? `<path d="${ring}" fill-rule="evenodd" fill="url(#${id})"/>` : ''}
      <path d="${lineO}" fill="none" stroke="${ink}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="${lineI}" fill="none" stroke="${ink}" stroke-width=".65" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (s.petals) svg += `<g class="fc-petals"><path d="${petals(w / 2, h / 2, s.petals * 0.5, s.petals)}" fill="none" stroke="${ink}" stroke-width=".55" stroke-opacity=".55"/></g>`;
    svg += '</svg>';
    el.querySelector(':scope > .fc-svg')?.remove();
    el.insertAdjacentHTML('afterbegin', svg);
    el.style.setProperty('--fc-mask', `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${poly(s.outer, true)}"/></svg>`)}")`);
  };
  const ro = new win.ResizeObserver(draw);
  ro.observe(el);
  draw();
  return { redraw: draw, stop: () => ro.disconnect() };
}

// ---------------- the site: its state in, its actions out ----------------
// deps.music = { el: the #music root (classes on / invite), toggle() } or null; deps.view() = lean in ↔ whole map;
// src = the mounted almanac (its [data-k] values are copied to the time lettered elsewhere)
function bridge(win, deps, src, onChange) {
  const doc = win.document, html = doc.documentElement, st = {}, m = deps.music?.el;
  const read = () => {
    st.zoomed = html.classList.contains('zoomed');
    st.mOn = !!m?.classList.contains('on'); st.mInvite = !!m?.classList.contains('invite');
    for (const k of ['time', 'date', 'temp', 'hum']) st[k] = src?.querySelector(`[data-k="${k}"]`)?.textContent ?? '';
    onChange(st);
  };
  const mo = new win.MutationObserver(read);
  mo.observe(html, { attributes: true, attributeFilter: ['class'] });
  if (m) mo.observe(m, { attributes: true, attributeFilter: ['class', 'hidden'] });
  if (src) mo.observe(src, { subtree: true, childList: true, characterData: true });
  read();
  return { st, read, view: () => deps.view?.(), music: () => deps.music?.toggle(), stop: () => mo.disconnect() };
}

// the trip: where you are (the open pile, else the pile nearest the middle), and going there — each stack's own deal()
// glides the camera and deals the pile out. With a pile open (and no print held up), ← / → walk the trip.
function tripCtl(win, M, S, onUpdate) {
  let openIdx = -1, cur = -1;
  const isIn = () => M.getZoom() > M.getMaxZoom() - 0.02;
  const nearest = () => {
    if (openIdx >= 0) return openIdx;
    if (!isIn()) return -1; // the whole map: nowhere in particular
    const mid = M.getSize().divideBy(2);
    let best = 0, bd = Infinity;
    S.forEach((ly, i) => { const d = M.latLngToContainerPoint(ly.centre()).distanceTo(mid); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const update = () => { cur = nearest(); onUpdate(cur); };
  const onStop = (e) => { openIdx = e.layer ? S.indexOf(e.layer) : -1; update(); };
  M.on('photostop', onStop); M.on('moveend zoomend', update);
  const api = {
    S, get cur() { return cur; },
    name: (i) => (S[i] ? S[i].s.place || S[i].s.title : ''),
    go(i) { if (i < 0 || i >= S.length) return; openIdx = i; update(); S[i].deal(); },
    step(d) { api.go((cur < 0 ? (d > 0 ? -1 : S.length) : cur) + d); },
    update, onZoomStart: (fn) => { M.on('zoomstart', fn); return () => M.off('zoomstart', fn); },
    stop() { M.off('photostop', onStop); M.off('moveend zoomend', update); win.removeEventListener('keydown', keys, true); },
  };
  const keys = (e) => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !isIn() || openIdx < 0) return;
    if (win.document.querySelector('.pp-lightbox:not([hidden])')) return; // the lightbox has the arrows then
    e.preventDefault(); e.stopPropagation();
    api.step(e.key === 'ArrowRight' ? 1 : -1);
  };
  win.addEventListener('keydown', keys, true);
  return api;
}

// ---------------- shared bits of markup ----------------
const say = (txt, cls = '') => `<span class="fc-say ${cls}" aria-hidden="true">${txt}</span>`;
const musicSay = () => say('<span class="w-off">music</span><span class="w-on">music on</span><span class="w-ask">play music?</span>', 'fc-say-music');
const viewSay = () => say('<span class="w-in">lean in</span><span class="w-out">whole map</span>', 'fc-say-view');
const musicWord = '<span class="fc-wd fc-mw"><span class="w-off">Music</span><span class="w-on">Music on</span><span class="w-ask">Play music?</span></span>';
const viewWord = '<span class="fc-wd fc-vw"><span class="w-in">Lean in</span><span class="w-out">Whole map</span></span>';
const btnMusic = (inner = IC.music + musicSay(), cls = '') => `<button type="button" class="fc-b fc-music ${cls}" aria-pressed="false" aria-label="Music">${inner}</button>`;
const btnView = (inner = IC.lens + IC.whole + viewSay(), cls = '') => `<button type="button" class="fc-b fc-view ${cls}" aria-label="Lean in">${inner}</button>`;
const almanac = () => '<div class="fc-alm"></div>'; // js/map/almanac.js is mounted into it
// the faces a tablet can show: today (time, opens the today slip), trip (‹ ◆ Place ▾ ›, opens the list), ornament (blank)
const FACE = {
  today: (rest = 'time+temp', label = false) => `<button type="button" class="fc-b fc-todayb" aria-label="Today in Kabul"><span class="fc-now">${label ? '<span class="fc-k">Kabul</span>' : ''}<span data-k="time"></span></span>${rest === 'time+temp' ? '<span class="fc-now fc-tuck" style="opacity:.75">· <span data-k="temp"></span></span>' : ''}${say('today in Kabul')}</button>`,
  trip: () => `<span class="fc-trip"><button type="button" class="fc-b fc-arr fc-prev" aria-label="Previous stop">${IC.prev}</button><button type="button" class="fc-b fc-cur" aria-haspopup="true" aria-label="All the stops"><i class="fc-dia"></i><span class="fc-name"></span>${IC.chev}</button><button type="button" class="fc-b fc-arr fc-next" aria-label="Next stop">${IC.next}</button></span>`,
  ornament: () => '<span class="fc-orn" aria-hidden="true"><i></i>' + lozenge + '<i></i></span>',
};
const faces = (rest, zoom) => (rest === zoom ? `<span class="fc-faces one"><span class="fc-face">${rest}</span></span>`
  : `<span class="fc-faces"><span class="fc-face f-rest">${rest}</span><span class="fc-face f-zoom">${zoom}</span></span>`);

// ---------------- styles (injected into the site) ----------------
const CSS = `
.fc { position: fixed; inset: 0; z-index: 795; pointer-events: none; color: var(--ink); --fcS: var(--fc-s, 1);
  font: calc(15px * var(--fcS)) "Architects Daughter", cursive; }
/* the controls settle in as the map is drawn (--fc-delay from site.js); the top tablet belongs to the frame: it comes
   in once the frame has closed in */
.fc > * { animation: fc-in .9s ease var(--fc-delay, 0s) both; }
.fc > .fc-top { animation-delay: var(--fc-top-delay, 0s); animation-duration: .5s; }
html.op-frozen .fc > * { animation-play-state: paused; }
.fc.no-music :is(.fc-music, .fc-mtab) { display: none !important; }
@keyframes fc-in { from { opacity: 0; } to { opacity: 1; } }
.fc * { box-sizing: border-box; }
.fc button { font: inherit; color: inherit; background: none; border: 0; margin: 0; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.fc button:focus { outline: none; }
.fc button:focus-visible { outline: 1.5px solid currentColor; outline-offset: 3px; border-radius: 3px; }
.fc button:disabled { opacity: .3; cursor: default; }
.fc .ic { width: calc(18px * var(--fcS)); height: calc(18px * var(--fcS)); fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; flex: none; display: block; }
.fc .ic-chev { width: calc(11px * var(--fcS)); height: calc(11px * var(--fcS)); stroke-width: 1.7; transition: rotate .3s; opacity: .7; }
.fc .ic-arr { width: calc(14px * var(--fcS)); height: calc(14px * var(--fcS)); stroke-width: 1.8; }
.fc .ic-out, html.zoomed .fc .ic-in { display: none; }
html.zoomed .fc .ic-out { display: block; }
/* a piece of engraving: its SVG behind, the paper's tooth over it (masked to the piece), the frame's shadow */
.fc-eng { position: relative; isolation: isolate; pointer-events: auto; filter: drop-shadow(0 calc(var(--fc-sh) * 2px) calc(var(--fc-sh) * 10px) rgb(40 32 22 / calc(var(--fc-sh) * .9))); }
.fc-eng > .fc-svg { position: absolute; left: 0; top: 0; z-index: -1; display: block; }
.fc-eng::after { content: ''; position: absolute; inset: 0; z-index: 2; pointer-events: none; background-image: var(--fc-tooth); background-size: 512px; background-attachment: fixed;
  mix-blend-mode: soft-light; opacity: var(--fc-paper); -webkit-mask-image: var(--fc-mask); mask-image: var(--fc-mask); -webkit-mask-size: 100% 100%; mask-size: 100% 100%; }
/* first visit: light runs once across the engraving */
.fc-eng::before { content: ''; position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0; mix-blend-mode: soft-light;
  background: linear-gradient(105deg, transparent 35%, rgb(255 250 235 / .95) 50%, transparent 65%) no-repeat; background-size: 300% 100%; background-position: 120% 0;
  -webkit-mask-image: var(--fc-mask); mask-image: var(--fc-mask); -webkit-mask-size: 100% 100%; mask-size: 100% 100%; }
.fc.glint .fc-eng::before { animation: fc-glint 1.5s cubic-bezier(.4,.1,.3,1) calc(var(--gi, 0) * .18s) both; }
@keyframes fc-glint { 0% { opacity: 1; background-position: 120% 0; } 100% { opacity: 1; background-position: -20% 0; } }
.fc-wash { transition: fill .3s, fill-opacity .3s; }
.fc-on .fc-wash, .fc-music.on .fc-wash, .fc-seal.on .fc-wash { fill: var(--fc-on); fill-opacity: .32; }
.fc-loz { display: block; flex: none; width: calc(6px * var(--fcS)); height: calc(6px * var(--fcS)); rotate: 45deg; border: 1px solid currentColor; opacity: .55; }
/* buttons inside a piece */
.fc-b { display: flex; align-items: center; gap: calc(7px * var(--fcS)); position: relative; border-radius: 4px; transition: opacity .2s, translate .25s cubic-bezier(.2,.7,.2,1), background .2s; }
.fc-b:not(:disabled):hover { translate: 0 -1px; }
.fc-music.on .ic { color: var(--fc-on); }
.fc-music .ic { transition: color .3s; }
.fc-sw { position: relative; width: calc(26px * var(--fcS)); height: calc(14px * var(--fcS)); border-radius: 8px; border: 1.3px solid currentColor; opacity: .75; transition: background .3s, border-color .3s; flex: none; }
.fc-sw::after { content: ''; position: absolute; top: 1.5px; left: 1.5px; width: calc(8px * var(--fcS)); height: calc(8px * var(--fcS)); border-radius: 50%; background: currentColor; transition: translate .3s cubic-bezier(.3,.7,.3,1); }
.fc-music.on .fc-sw { background: var(--fc-on); border-color: var(--fc-on); opacity: 1; }
.fc-music.on .fc-sw::after { translate: calc(12px * var(--fcS)) 0; background: #fff; }
.fc-wd { font-size: calc(14.5px * var(--fcS)); white-space: nowrap; }
/* whispered pencil labels */
.fc-say { position: absolute; white-space: nowrap; pointer-events: none; font: calc(21px * var(--fcS))/1 "Reenie Beanie", cursive; color: var(--ink);
  opacity: 0; transition: opacity .25s ease, translate .25s ease; rotate: -2deg; }
.fc-say > span, .fc-mw > span, .fc-vw > span { display: none; }
:is(.fc-say-music, .fc-mw) .w-off, .fc.m-on :is(.fc-say-music, .fc-mw) .w-on, .fc.m-invite :is(.fc-say-music, .fc-mw) .w-ask, :is(.fc-say-view, .fc-vw) .w-in, .fc.z-in :is(.fc-say-view, .fc-vw) .w-out { display: inline; }
.fc.m-on :is(.fc-say-music, .fc-mw) .w-off, .fc.m-invite :is(.fc-say-music, .fc-mw) .w-off, .fc.m-invite :is(.fc-say-music, .fc-mw) .w-on, .fc.z-in :is(.fc-say-view, .fc-vw) .w-in { display: none; }
.fc :is(button, .fc-eng):hover > .fc-say, .fc :is(button, .fc-eng):focus-visible > .fc-say, .fc.lab-always .fc-say { opacity: .82; }
.fc.lab-never .fc-say { display: none; }
.fc.m-invite .fc-say-music { opacity: .85; animation: fc-ask 2.6s ease-in-out infinite; }
.fc.m-invite .fc-music .ic { animation: fc-wob 2.6s ease-in-out infinite; }
.fc.m-invite .fc-mw { animation: fc-ask 2.6s ease-in-out infinite; }
@keyframes fc-ask { 0%, 100% { opacity: .5; } 50% { opacity: 1; } }
@keyframes fc-wob { 0%, 100% { rotate: 0deg; } 40% { rotate: -10deg; } 60% { rotate: 6deg; } }
.fc-host:has(.fc-slip-w.open) .fc-say, html.zoomed .fc-top .fc-say { opacity: 0 !important; animation: none !important; }
/* the today note, lettered like a map legend (the almanac's own look) */
.fc-alm { width: calc(270px * var(--fcS)); }
.fc-alm .alm-rule { width: 200px; }
.fc-k { font-size: calc(11px * var(--fcS)); letter-spacing: .14em; text-transform: uppercase; white-space: nowrap; }
.fc-now { font: calc(22px * var(--fcS))/1 "Reenie Beanie", cursive; white-space: nowrap; }
.fc-now .fc-k { font: calc(11px * var(--fcS)) "Architects Daughter", cursive; letter-spacing: .14em; margin-right: .35em; vertical-align: .12em; }
.fc-todayb { align-items: baseline; gap: .45em; }
.fc-seal.fc-todayb, .fc-tab.fc-todayb { align-items: center; }
/* the trip: ‹ ◆ Place ▾ › — title case, the current stop a soft background, never an underline (trip bar rules) */
.fc-trip { display: flex; align-items: center; gap: calc(4px * var(--fcS)); white-space: nowrap; }
.fc-arr { display: grid; place-items: center; width: calc(24px * var(--fcS)); height: calc(24px * var(--fcS)); border-radius: 50%; }
.fc-arr:not(:disabled):hover { background: rgb(55 51 46 / .08); }
.fc-cur { gap: calc(7px * var(--fcS)); height: calc(26px * var(--fcS)); padding: 0 calc(10px * var(--fcS)) !important; border-radius: 13px; font-size: calc(15.5px * var(--fcS)); letter-spacing: .03em; }
.fc-cur:hover, .fc-cur[aria-expanded="true"] { background: rgb(55 51 46 / .07); }
.fc-cur[aria-expanded="true"] .ic-chev { rotate: 180deg; }
.fc-dia { flex: none; width: calc(7px * var(--fcS)); height: calc(7px * var(--fcS)); rotate: 45deg; background: var(--tile); border: 1.1px solid rgb(55 51 46 / .7); }
.fc-list { display: flex; flex-direction: column; gap: 2px; width: calc(230px * var(--fcS)); max-height: 52vh; overflow-y: auto; scrollbar-width: thin; margin: -4px -6px; }
.fc-list button { display: flex; align-items: center; gap: 8px; height: calc(32px * var(--fcS)); padding: 0 10px; border-radius: 6px; white-space: nowrap; opacity: .75; font-size: calc(15px * var(--fcS)); letter-spacing: .03em; transition: opacity .2s, background .2s; }
.fc-list button:hover { opacity: 1; background: rgb(55 51 46 / .06); }
.fc-list button.here { opacity: 1; background: rgb(55 51 46 / .1); }
.fc-list .fc-dia { background: none; border-color: currentColor; opacity: .7; }
.fc-list .here .fc-dia { background: var(--tile); border-color: rgb(55 51 46 / .7); opacity: 1; }
.fc-n { margin-left: auto; padding-left: 12px; font: .82em system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: 0; opacity: .55; }
/* a tablet's faces: at the whole map one (the time, or blank), zoomed in the other (the trip); the width follows */
.fc-faces { position: relative; display: block; height: 100%; flex: none; transition: width .45s cubic-bezier(.2,.7,.2,1); }
.fc-face { position: absolute; left: 50%; top: 50%; translate: -50% -50%; display: flex; align-items: center; transition: opacity .3s ease; }
.fc-faces .f-zoom, html.zoomed .fc-faces .f-rest { opacity: 0; pointer-events: none; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s; }
html.zoomed .fc-faces .f-zoom { opacity: 1; pointer-events: auto; visibility: visible; transition-delay: .12s; }
.fc-orn { display: flex; align-items: center; gap: 5px; opacity: .8; }
.fc-orn i:not(.fc-loz) { display: block; width: calc(14px * var(--fcS)); border-top: 1px solid currentColor; opacity: .5; }
/* a slip: the today note (or the stops) on a paper sheet, unrolled from behind a piece */
.fc-slip-w { position: absolute; pointer-events: none; filter: drop-shadow(0 calc(var(--fc-sh) * 3px) calc(var(--fc-sh) * 14px) rgb(40 32 22 / calc(var(--fc-sh) * 1.1))); }
.fc-slip { padding: calc(16px * var(--fcS)) calc(18px * var(--fcS)) calc(14px * var(--fcS)); filter: none; pointer-events: none; transition: clip-path .5s cubic-bezier(.2,.7,.2,1), translate .5s cubic-bezier(.2,.7,.2,1); }
.fc-slip.from-top { clip-path: inset(0 0 100% 0); translate: 0 -6px; }
.fc-slip.from-bottom { clip-path: inset(100% 0 0 0); translate: 0 6px; }
.fc-slip.from-right { clip-path: inset(0 0 0 100%); translate: 8px 0; }
.fc-slip.from-left { clip-path: inset(0 100% 0 0); translate: -8px 0; }
.fc-slip-w.open .fc-slip { clip-path: inset(-2px); translate: 0 0; pointer-events: auto; }
html.zoomed .fc.tuck .fc-slip-w.today .fc-slip { clip-path: inset(0 0 100% 0); pointer-events: none; }
html.zoomed .fc.tuck .fc-tuck { opacity: 0; pointer-events: none; }
html.zoomed .fc.tuck .fc-faces.one .fc-tuck { display: none; }
.fc-tuck { transition: opacity .4s ease; }

/* ---- a tablet on the band: top (hangs down) or foot (rises up) ---- */
.fc-tablet { position: absolute; left: 50%; translate: -50% 0; display: flex; flex-direction: column; align-items: center; }
.fc-tablet.at-foot { flex-direction: column-reverse; }
.fc-tablet > .fc-tab { display: flex; align-items: center; gap: calc(12px * var(--fcS)); z-index: 2; }
.fc-tablet .fc-say { left: 50%; }
.fc-tablet.at-top .fc-say { top: calc(100% + 16px); translate: -50% -3px; }
.fc-tablet.at-foot .fc-say { bottom: calc(100% + 12px); translate: -50% 3px; }
.fc-tablet button:hover > .fc-say { translate: -50% 0; }
.fc-tablet .fc-slip-w { left: 50%; translate: -50% 0; z-index: 1; }
.fc-tablet.at-top .fc-slip-w { top: calc(100% - 6px); }
.fc-tablet.at-top .fc-slip { padding-top: calc(22px * var(--fcS)); }
.fc-tablet.at-foot .fc-slip-w { bottom: calc(100% - 6px); }
.fc-tablet.at-foot .fc-slip { padding-bottom: calc(22px * var(--fcS)); }
.fc-tablet .fc-hint { font: calc(22px * var(--fcS))/1 "Reenie Beanie", cursive; white-space: nowrap; }
.fc-tablet.hinting .f-rest { opacity: 0; }
.fc-tablet:not(.hinting) .fc-hintf { opacity: 0; }
.fc-hintf { position: absolute; left: 50%; top: 50%; translate: -50% -50%; pointer-events: none; transition: opacity .6s; }

/* ---- B · corner seals ---- */
.fc-seal { position: absolute; display: grid; place-items: center; border-radius: 50%; transition: scale .3s cubic-bezier(.2,.7,.2,1); }
.fc-seal:hover { scale: 1.06; translate: 0 0 !important; }
.fc-seal .ic { position: relative; z-index: 1; }
.fc-seal .fc-petals { transform-origin: 50% 50%; transform-box: view-box; }
.fc.spin .fc-seal.on .fc-petals { animation: fc-spin 28s linear infinite; }
@keyframes fc-spin { to { rotate: 360deg; } }
.fc-seal .fc-say { top: 50%; }
.fc-seal.sx-r .fc-say { right: calc(100% + 10px); translate: 4px -50%; }
.fc-seal.sx-l .fc-say { left: calc(100% + 10px); translate: -4px -50%; }
.fc-seal:hover .fc-say { translate: 0 -50%; }
.fc-seal-line { position: absolute; pointer-events: none; text-align: right; translate: 0 -50%; }
.fc-sealbox .fc-slip-w { position: absolute; z-index: -1; }
.fc-seals.has-line .fc-sealbox .fc-say { display: none; }
.fc.z-in .fc-seal.fc-view .fc-say { display: none; } /* zoomed in, the back note says it */

/* ---- D · index tabs ---- */
.fc-tabs { position: absolute; display: flex; flex-direction: column; gap: calc(7px * var(--fcS)); }
.fc-tabs .fc-tab { display: grid; place-items: center; transition: translate .25s cubic-bezier(.2,.7,.2,1); }
.fc-tabs.side-r .fc-tab:hover, .fc-tabs.side-r .fc-tab.fc-on { translate: -4px 0 !important; }
.fc-tabs.side-l .fc-tab:hover, .fc-tabs.side-l .fc-tab.fc-on { translate: 4px 0 !important; }
.fc-tabs .fc-say { top: 50%; }
.fc-tabs.side-r .fc-say { right: calc(100% + 9px); translate: 4px -50%; }
.fc-tabs.side-l .fc-say { left: calc(100% + 9px); translate: -4px -50%; }
.fc-tabs .fc-tab:hover .fc-say { translate: 0 -50%; }
.fc-tabs .fc-slip-w { position: absolute; top: 0; z-index: -1; }
.fc-tabs.side-r .fc-slip-w { right: calc(100% - 3px); }
.fc-tabs.side-l .fc-slip-w { left: calc(100% - 3px); }
.fc-tabs .fc-drawer-music { display: flex; flex-direction: column; gap: 8px; width: calc(230px * var(--fcS)); }
.fc-alm-t { font-size: calc(13px * var(--fcS)); letter-spacing: .22em; text-transform: uppercase; -webkit-text-stroke: .03em currentColor; }
.fc-tabs .fc-drawer-music b { font: 400 calc(22px * var(--fcS))/1 "Reenie Beanie", cursive; }

/* ---- E · opening band ---- */
.fc-band { position: absolute; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0 calc(22px * var(--fcS));
  clip-path: inset(100% 0 0 0); transition: clip-path .45s cubic-bezier(.2,.7,.2,1); }
.fc-bandw.open .fc-band { clip-path: inset(-60vh -2px 0 -2px); }
.fc-band > :first-child { justify-self: start; }
.fc-band > .fc-segs { justify-self: end; display: flex; gap: calc(6px * var(--fcS)); }
.fc-band .fc-faces { justify-self: center; }
.fc-band .fc-wide { display: flex; align-items: baseline; gap: .6em; white-space: nowrap; }
.fc-band .fc-wide .sep { opacity: .45; }
.fc-band .seg { display: flex; align-items: center; gap: 6px; padding: calc(4px * var(--fcS)) calc(10px * var(--fcS)); border-radius: 14px; opacity: .6; font-size: calc(14px * var(--fcS)); white-space: nowrap; }
.fc-band .seg:hover { opacity: 1; }
.fc-band .seg.cur { opacity: 1; background: rgb(95 140 78 / .16); }
.fc-band .seg .ic { width: calc(15px * var(--fcS)); height: calc(15px * var(--fcS)); display: block !important; }
.fc-band .fc-slip-w { bottom: calc(100% - 4px); left: 50%; translate: -50% 0; z-index: -1; }
.fc-band .fc-slip { padding-bottom: calc(20px * var(--fcS)); }
.fc-pull { position: absolute; left: 50%; translate: -50% 0; display: flex; align-items: center; justify-content: center; gap: 7px; padding-top: 3px !important; font: calc(18px * var(--fcS))/1 "Reenie Beanie", cursive; white-space: nowrap;
  transition: bottom .45s cubic-bezier(.2,.7,.2,1); }
.fc-bandw.open .fc-pull .ic-chev { rotate: 180deg; }
.fc-pull .fc-pin { width: 5px; height: 5px; border-radius: 50%; background: currentColor; opacity: 0; transition: opacity .2s; }
.fc-bandw.pinned .fc-pull .fc-pin { opacity: 1; }

/* ---- F · route rail ---- */
.fc-rail { position: absolute; display: flex; align-items: center; gap: calc(10px * var(--fcS)); padding: 0 calc(26px * var(--fcS)); }
.fc-beads { position: relative; flex: 1; display: flex; align-items: center; justify-content: space-between; height: 100%; padding: 0 4px; }
.fc-beads::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px dotted currentColor; opacity: .35; }
.fc-bead { position: relative; display: grid; place-items: center; width: calc(14px * var(--fcS)); height: calc(22px * var(--fcS)); }
.fc-bead i { width: calc(7px * var(--fcS)); height: calc(7px * var(--fcS)); rotate: 45deg; border: 1.1px solid currentColor; background: var(--paper); transition: scale .25s, background .25s; }
.fc-bead:hover i { scale: 1.35; background: rgb(26 160 180 / .35); }
.fc-bead.here i { scale: 1.6; background: var(--tile); border-color: rgb(55 51 46 / .75); }
.fc-bead .fc-say { bottom: calc(100% + 6px); left: 50%; translate: -50% 3px; }
.fc-bead:hover .fc-say { translate: -50% 0; }
.fc.z-in .fc-bead.here .fc-say { display: none; }
.fc-rail-here { position: absolute; bottom: calc(100% + 8px); display: flex; align-items: center; gap: 2px; translate: -50% 0; transition: left .45s cubic-bezier(.2,.7,.2,1), opacity .3s; white-space: nowrap; }
.fc-rail-here .fc-name { font: calc(24px * var(--fcS))/1 "Reenie Beanie", cursive; padding: 0 4px; -webkit-text-stroke: .015em currentColor; }
.fc-rail-here:not(.on) { opacity: 0; pointer-events: none; }
.fc-rail > .fc-b .fc-say { bottom: calc(100% + 12px); left: 50%; translate: -50% 3px; }
.fc-rail > .fc-b:hover .fc-say { translate: -50% 0; }
.fc-rail-here, .fc-bead .fc-say { text-shadow: 0 0 3px var(--paper), 0 0 6px var(--paper), 0 0 9px var(--paper); }
.fc-rail.names-all .fc-bead .fc-say { opacity: .7; font-size: calc(15px * var(--fcS)); rotate: -50deg; translate: -10% 0; transform-origin: 0 100%; left: 50%; }

@media (prefers-reduced-motion: reduce) { .fc, .fc * { animation: none !important; transition: none !important; } }
`;

// the site's lettered notes make room: the hint (whole map) and the back note (zoomed in) beside the pieces
const SITE_CSS = `
html.fc-mounted.fc-nohint #hint { display: none !important; }
html.fc-mounted:not(.fc-bn) .back-note { display: none !important; }
html.fc-bn .back-note { right: var(--fc-bn-r) !important; bottom: var(--fc-bn-b) !important; margin: 0 !important; }
@media (max-width: 600px) { html.fc-top-on .title-block { top: calc(var(--fc-t) - var(--df-i, 0px) + 22px); } } /* a phone: the title steps down under the top tablet */
`;

// mountControls(win, kind, opts, common, deps) → { destroy(), forceOpen(v), glint() }
// deps = { map, stacks (photos.js layers), frame (mountFrame's), music ({ el, toggle } | null), view(), almanac(host),
//          delay (s: when the pieces settle in; may be negative = already partway), topDelay (s: the top tablet) }
export function mountControls(win, kind = CONTROLS.option, opts = {}, common = {}, deps = {}) {
  if (!OPTIONS[kind]) kind = CONTROLS.option;
  const doc = win.document, html = doc.documentElement, C = { ...COMMON, ...common }, o = { ...OPTIONS[kind].o, ...opts };
  const style = doc.createElement('style'); style.textContent = CSS + SITE_CSS; doc.head.append(style);
  html.classList.add('fc-mounted');
  const root = doc.createElement('div');
  root.className = `fc fc-k-${kind} lab-${C.labels}${C.tuck ? ' tuck' : ''}${o.spin ? ' spin' : ''}${deps.music ? '' : ' no-music'}`;
  root.style.setProperty('--fc-delay', `${deps.delay ?? 0}s`);
  root.style.setProperty('--fc-top-delay', `${deps.topDelay ?? deps.delay ?? 0}s`);
  root.setAttribute('role', 'region'); root.setAttribute('aria-label', 'Map controls');
  doc.body.append(root);
  const narrow = win.innerWidth < 600, s = C.scale * (narrow ? 0.86 : 1);
  root.style.setProperty('--fc-s', s);
  root.style.setProperty('--fc-sh', C.shadow);
  root.style.setProperty('--fc-paper', C.paper);
  root.style.setProperty('--fc-on', COL[C.onColour] || COL.tile);
  const tooth = doc.querySelector('.paper-layer.pl-tooth');
  root.style.setProperty('--fc-tooth', tooth ? win.getComputedStyle(tooth).backgroundImage : 'none');

  const frame = deps.frame, saved = frame ? { tablet: frame.options.tablet } : null;
  const geo = () => {
    const g = frameGeometry(frame?.options ?? { phone: 0.37, band: 13, margin: 2, piece: 'rosette', pieceSize: 1.4 }, win.innerWidth, win.innerHeight);
    return { W: win.innerWidth, H: win.innerHeight, I: frame ? g.y0 + g.B : 0, g };
  };
  const engs = [], cleanup = [], layouts = [];
  const eng = (el, shape) => { engs.push(engrave(win, el, shape, C)); };
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); cleanup.push(() => el.removeEventListener(ev, fn, opt)); };
  const T = (t) => t * s; // knob px × scale
  const slips = new Map(); // slip wrapper → { set }
  let force = null; // compare grid: show the option opened
  let placeHere = () => {}; // F: the current stop's name over its bead

  // a slip opens on hover (with a grace period) or click; one slip at a time; Escape and a click elsewhere close
  function opener(slipW, trigger, mode) {
    let pinned = false, timer = 0;
    const set = (v) => {
      if (v) slips.forEach((x, w) => w !== slipW && x.set(false));
      slipW.classList.toggle('open', v); trigger.setAttribute('aria-expanded', String(v));
      if (!v) pinned = false;
    };
    trigger.setAttribute('aria-expanded', 'false');
    on(trigger, 'click', () => { const open = slipW.classList.contains('open'); pinned = !open || !pinned; set(pinned); });
    if (mode === 'hover') for (const el of [trigger, slipW.querySelector('.fc-slip')]) {
      on(el, 'pointerenter', (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); timer = setTimeout(() => set(true), 140); });
      on(el, 'pointerleave', (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); if (!pinned) timer = setTimeout(() => set(false), 380); });
    }
    on(doc, 'pointerdown', (e) => { if (!slipW.contains(e.target) && !trigger.contains(e.target)) set(false); }, true);
    on(doc, 'keydown', (e) => { if (e.key === 'Escape') set(false); });
    slips.set(slipW, { set });
    return { set };
  }
  const slip = (from, inner, cls) => `<div class="fc-slip-w ${cls}"><div class="fc-slip fc-eng from-${from}">${inner}</div></div>`;
  const listSlip = (from) => slip(from, '<div class="fc-list" role="menu"></div>', 'list');
  const todaySlip = (from) => slip(from, almanac(), 'today');
  const engSlips = (host) => host.querySelectorAll('.fc-slip').forEach((el) => eng(el, rectShape(T(C.ring))));
  // wire a host's faces: the today button opens the today slip, the current stop opens the list
  const wireSlips = (host, mode) => {
    const tb = host.querySelector('.fc-todayb'), tw = host.querySelector('.fc-slip-w.today');
    const cb = host.querySelector('.fc-cur'), lw = host.querySelector('.fc-slip-w.list');
    if (tb && tw) opener(tw, tb, mode);
    if (cb && lw) opener(lw, cb, 'click');
  };
  // a tablet on the band (top or foot), with optional buttons on its shoulders and two faces
  function tablet({ at, h, steps, left = '', right = '', rest, zoom, mode = 'hover', gi = 0 }) {
    const n = Math.round(steps), sw = T(9), dir = at === 'top' ? 'down' : 'up', from = at === 'top' ? 'top' : 'bottom';
    root.insertAdjacentHTML('beforeend', `<div class="fc-tablet fc-host at-${at}${at === 'top' ? ' fc-top' : ''}">
      <div class="fc-tab fc-eng" style="--gi:${gi}">${left ? left + lozenge : ''}${faces(rest, zoom)}${right ? lozenge + right : ''}</div>
      ${rest.includes('fc-todayb') || zoom.includes('fc-todayb') ? todaySlip(from) : ''}${zoom.includes('fc-trip') ? listSlip(from) : ''}</div>`);
    const host = root.lastElementChild, tab = host.querySelector('.fc-tab');
    // the engraved border runs along the far edge only (the near one is under the band): the tablet grows by the border
    // and the text keeps clear of it, whatever the border width
    const ring = T(C.ring), side = n * sw + T(16), H = T(h) + ring;
    tab.style.height = `${H}px`;
    tab.style.padding = at === 'top' ? `0 ${side}px ${ring}px` : `${ring}px ${side}px 0`;
    eng(tab, tabShape(dir, n, sw, ring));
    engSlips(host); wireSlips(host, mode);
    layouts.push(({ I }) => { host.style[at === 'top' ? 'top' : 'bottom'] = `${I - 1}px`; if (at === 'top') html.style.setProperty('--fc-t', `${I - 1 + H}px`); });
    return host;
  }
  const topTablet = (o2) => { // takes the frame's own blank tablet's place
    if (frame) { frame.options.tablet = 0; frame.render(); }
    return tablet({ at: 'top', ...o2 });
  };

  // ---------------- A · crown tablet ----------------
  if (kind === 'crown') {
    html.classList.add('fc-top-on');
    topTablet({ h: o.h, steps: o.steps, left: btnMusic(), right: btnView(), rest: FACE.today(o.rest), zoom: FACE.trip(), mode: o.open });
  }

  // ---------------- B · corner seals (+ the top tablet for the trip) ----------------
  if (kind === 'seals') {
    const R = T(o.R);
    topTablet({ h: 30, steps: 2, rest: FACE.ornament(), zoom: FACE.trip(), gi: 3 });
    root.insertAdjacentHTML('beforeend', `<div class="fc-seals${o.rest !== 'none' ? ' has-line' : ''}">
      <div class="fc-seal-line fc-now fc-tuck"${o.rest === 'none' ? ' hidden' : ''}><span class="fc-k">Kabul</span><span data-k="time"></span>${o.rest === 'time+temp' ? ' · <span data-k="temp"></span>' : ''}</div>
      <div class="fc-sealbox fc-host">${todaySlip('top')}<button type="button" class="fc-b fc-seal fc-eng fc-todayb sx-r" style="--gi:0" aria-label="Today in Kabul">${IC.sun}${say('today in Kabul')}</button></div>
      <button type="button" class="fc-b fc-seal fc-eng fc-view sx-r" style="--gi:1" aria-label="Lean in">${IC.lens + IC.whole}${viewSay()}</button>
      <button type="button" class="fc-b fc-seal fc-eng fc-music sx-l" style="--gi:2" aria-pressed="false" aria-label="Music">${IC.music}${musicSay()}</button>
    </div>`);
    html.classList.add('fc-bn');
    const host = root.querySelector('.fc-seals'), box = host.querySelector('.fc-sealbox'), line = host.querySelector('.fc-seal-line');
    host.querySelectorAll('.fc-seal').forEach((el) => { el.style.width = el.style.height = `${2 * R}px`; eng(el, circleShape(T(C.ring))); });
    engSlips(box); wireSlips(box, 'click');
    box.style.position = 'absolute';
    layouts.push(({ W, H, I }) => {
      const d = I + R * (o.inset * 2 - 1) + R; // seal centre from the screen edge: inset 0 = on the window corner
      const put = (el, cx, cy) => { el.style.left = `${cx - R}px`; el.style.top = `${cy - R}px`; };
      box.style.left = `${W - d - R}px`; box.style.top = `${d - R}px`; box.style.width = box.style.height = `${2 * R}px`;
      put(box.querySelector('.fc-seal'), R, R);
      put(host.querySelector('.fc-view'), W - d, H - d);
      put(host.querySelector('.fc-music'), d, H - d);
      line.style.right = `${d + R + 12}px`; line.style.top = `${d}px`;
      html.style.setProperty('--fc-bn-r', `${d + R + 10}px`); html.style.setProperty('--fc-bn-b', `${d - 11}px`); // the back note points at the lens
      const sw = box.querySelector('.fc-slip-w'); sw.style.right = `${R * 0.35}px`; sw.style.top = `${R * 1.25}px`;
    });
  }

  // ---------------- C · foot cartouche ----------------
  if (kind === 'foot') {
    const w = o.words && !narrow; // a phone: icons only, or it won't fit
    const host = tablet({ at: 'foot', h: o.h, steps: o.steps, mode: o.open,
      left: btnMusic(IC.music + (w ? musicWord + '<span class="fc-sw"></span>' : musicSay())),
      right: btnView(IC.lens + IC.whole + (w ? viewWord : viewSay())),
      rest: FACE.today('time+temp', true), zoom: FACE.trip() });
    if (o.hint) {
      host.classList.add('hinting');
      host.querySelector('.fc-faces').insertAdjacentHTML('beforeend', '<span class="fc-hintf"><span class="fc-hint">click, scroll or pinch to lean in</span></span>');
      const stop = () => { host.classList.remove('hinting'); sizeFaces(); };
      const t = setTimeout(stop, 9000); cleanup.push(() => clearTimeout(t));
      const mo = new win.MutationObserver(() => html.classList.contains('zoomed') && stop()); mo.observe(html, { attributes: true, attributeFilter: ['class'] });
      cleanup.push(() => mo.disconnect());
      html.classList.add('fc-nohint');
    }
  }

  // ---------------- D · index tabs (+ the top tablet for the trip) ----------------
  if (kind === 'tabs') {
    topTablet({ h: 30, steps: 2, rest: FACE.ornament(), zoom: FACE.trip(), gi: 3 });
    const D = T(30 * o.size), A = T(40 * o.size), side = o.side === 'left' ? 'l' : 'r', dir = side === 'r' ? 'left' : 'right', from = side === 'r' ? 'right' : 'left';
    const drawerMusic = `<div class="fc-drawer-music"><div class="fc-alm-t">Music</div><b>Rubab from Afghanistan · Suleiman Gharanai</b>
      <button type="button" class="fc-b fc-music" aria-pressed="false">${IC.music}${musicWord}<span class="fc-sw"></span></button></div>`;
    root.insertAdjacentHTML('beforeend', `<div class="fc-tabs side-${side}">
      <div class="fc-dw fc-host" style="position:relative">${todaySlip(from)}<button type="button" class="fc-tab fc-eng fc-b fc-todayb" style="--gi:0" aria-label="Today in Kabul">${IC.sun}${say('today in Kabul')}</button></div>
      ${o.drawers === 'all'
        ? `<div class="fc-dw fc-host" style="position:relative">${slip(from, drawerMusic, 'mdrawer')}<button type="button" class="fc-tab fc-eng fc-b fc-mtab" style="--gi:1" aria-label="Music">${IC.music}${musicSay()}</button></div>`
        : `<button type="button" class="fc-tab fc-eng fc-b fc-music" style="--gi:1" aria-pressed="false" aria-label="Music">${IC.music}${musicSay()}</button>`}
      <button type="button" class="fc-tab fc-eng fc-b fc-view" style="--gi:2" aria-label="Lean in">${IC.lens + IC.whole}${viewSay()}</button>
    </div>`);
    const host = root.querySelector('.fc-tabs');
    host.querySelectorAll('.fc-tab').forEach((el) => { el.style.width = `${D}px`; el.style.height = `${A}px`; eng(el, tabShape(dir, 1, T(7 * o.size), T(C.ring * 0.8))); });
    host.querySelectorAll('.fc-dw').forEach((dw) => {
      engSlips(dw);
      const btn = dw.querySelector('.fc-tab'), sw = dw.querySelector('.fc-slip-w');
      opener(sw, btn, 'click');
      const mo = new win.MutationObserver(() => btn.classList.toggle('fc-on', sw.classList.contains('open')));
      mo.observe(sw, { attributes: true, attributeFilter: ['class'] }); cleanup.push(() => mo.disconnect());
    });
    layouts.push(({ H, I }) => {
      host.style[side === 'r' ? 'right' : 'left'] = `${I - 1}px`;
      const h = 3 * A + 2 * T(7);
      host.style.top = `${o.place === 'middle' ? (H - h) / 2 : H - I - h - T(70)}px`;
    });
  }

  // ---------------- E · opening band ----------------
  if (kind === 'band') {
    const wide = `<span class="fc-wide"><span class="fc-now"><span class="fc-k">Kabul</span><span data-k="time"></span></span><span class="sep">·</span><span class="fc-now" data-k="date"></span><span class="sep">·</span><span class="fc-now" data-k="temp"></span><span class="sep">·</span><span class="fc-now"><span data-k="hum"></span> <small style="opacity:.6;font-size:.7em">humidity</small></span></span>`;
    root.insertAdjacentHTML('beforeend', `<div class="fc-bandw fc-host">
      <div class="fc-band fc-eng" style="--gi:1">
        ${btnMusic(IC.music + musicWord + '<span class="fc-sw"></span>')}
        ${faces(wide, FACE.trip())}
        <div class="fc-segs"><button type="button" class="fc-b seg seg-out">${IC.whole.replace('ic ic-out', 'ic')}Whole map</button><button type="button" class="fc-b seg seg-in">${IC.lens.replace('ic ic-in', 'ic')}Lean in</button></div>
        ${listSlip('bottom')}
      </div>
      <button type="button" class="fc-pull fc-eng" style="--gi:0" aria-label="Show the map controls">${o.pull === 'time' ? '<span data-k="time"></span><span style="opacity:.7">· <span data-k="temp"></span></span>' : ''}${IC.up}<i class="fc-pin"></i></button>
    </div>`);
    const host = root.querySelector('.fc-bandw'), band = host.querySelector('.fc-band'), pull = host.querySelector('.fc-pull');
    const BH = T(o.h), PH = T(21);
    band.style.height = `${BH}px`;
    pull.style.height = `${PH}px`; pull.style.padding = `0 ${T(23)}px`;
    eng(band, rectShape(T(C.ring), 'bottom')); eng(pull, tabShape('up', 1, T(9), T(3)));
    engSlips(band); wireSlips(band, 'click');
    let pinned = false, timer = 0, forced = false;
    const zoomed = () => html.classList.contains('zoomed');
    // zoomed in, the band stays open: the trip is what you need there
    const set = (v) => { v = v || forced || zoomed(); host.classList.toggle('open', v); pull.setAttribute('aria-expanded', String(v)); pull.style.bottom = `${geo().I - 1 + (v ? BH - 1 : 0)}px`; };
    on(pull, 'click', () => { pinned = !pinned; host.classList.toggle('pinned', pinned); set(pinned); });
    on(doc, 'pointermove', (e) => {
      if (e.pointerType !== 'mouse' || pinned || zoomed()) return;
      const near = e.clientY > win.innerHeight - geo().I - (host.classList.contains('open') ? BH + PH + 16 : o.reach);
      clearTimeout(timer);
      if (near !== host.classList.contains('open')) timer = setTimeout(() => set(near), near ? 120 : 500);
    });
    on(doc, 'keydown', (e) => { if (e.key === 'Escape' && !zoomed()) { pinned = false; host.classList.remove('pinned'); set(false); } });
    let wasZ = zoomed();
    const mo = new win.MutationObserver(() => { if (zoomed() !== wasZ) { wasZ = zoomed(); set(pinned); } });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] }); cleanup.push(() => mo.disconnect());
    host.querySelector('.seg-out').onclick = () => zoomed() && B.view();
    host.querySelector('.seg-in').onclick = () => !zoomed() && B.view();
    if (o.peek) { const t1 = setTimeout(() => set(true), 1500), t2 = setTimeout(() => !pinned && set(false), 4600); cleanup.push(() => { clearTimeout(t1); clearTimeout(t2); }); }
    force = (v) => { forced = v; set(v); if (zoomed()) slips.get(band.querySelector('.fc-slip-w.list'))?.set(v); };
    layouts.push(({ I }) => { band.style.left = `${I}px`; band.style.right = `${I}px`; band.style.bottom = `${I - 1}px`; set(pinned); });
    html.classList.add('fc-nohint');
  }

  // ---------------- F · route rail ----------------
  if (kind === 'rail') {
    if (o.clock) { html.classList.add('fc-top-on'); topTablet({ h: 30, steps: 2, rest: FACE.today('time+temp'), zoom: FACE.today('time+temp'), mode: 'hover' }); }
    root.insertAdjacentHTML('beforeend', `<div class="fc-rail fc-eng names-${o.names}" style="--gi:1">
      ${btnMusic()}${lozenge}<div class="fc-beads"></div>${lozenge}${btnView()}
      <div class="fc-rail-here"><button type="button" class="fc-b fc-arr fc-prev" aria-label="Previous stop">${IC.prev}</button><span class="fc-name"></span><button type="button" class="fc-b fc-arr fc-next" aria-label="Next stop">${IC.next}</button></div>
    </div>`);
    const rail = root.querySelector('.fc-rail'), beads = rail.querySelector('.fc-beads');
    rail.style.height = `${T(o.h)}px`;
    eng(rail, tabShape('up', 1, T(10), T(C.ring)));
    placeHere = () => {
      const here = rail.querySelector('.fc-rail-here'), b = beads.querySelector('.fc-bead.here');
      here.classList.toggle('on', !!b && html.classList.contains('zoomed'));
      if (b) here.style.left = `${b.offsetLeft + beads.offsetLeft + b.offsetWidth / 2}px`;
    };
    layouts.push(({ I }) => { rail.style.left = `${I + T(o.inset)}px`; rail.style.right = `${I + T(o.inset)}px`; rail.style.bottom = `${I - 1}px`; placeHere(); });
    html.classList.add('fc-nohint');
  }

  // ---------------- the trip (every option) ----------------
  const trip = deps.map && deps.stacks?.length ? tripCtl(win, deps.map, deps.stacks, (cur) => paintTrip(cur)) : null;
  function paintTrip(cur) {
    if (!trip) return;
    root.querySelectorAll('.fc-name').forEach((el) => { el.textContent = trip.name(cur < 0 ? 0 : cur); });
    root.querySelectorAll('.fc-prev').forEach((b) => { b.disabled = cur <= 0; });
    root.querySelectorAll('.fc-next').forEach((b) => { b.disabled = cur >= trip.S.length - 1; });
    root.querySelectorAll('.fc-list button, .fc-bead').forEach((b) => { const h = +b.dataset.i === cur; b.classList.toggle('here', h); b.toggleAttribute('aria-current', h); });
    sizeFaces(); placeHere();
  }
  if (trip) {
    const label = (i) => { const k = trip.S[i].s.photos.length; return `${trip.name(i)}, ${k} photo${k === 1 ? '' : 's'}`; };
    root.querySelectorAll('.fc-list').forEach((list) => {
      list.innerHTML = trip.S.map((ly, i) => `<button type="button" role="menuitem" data-i="${i}"><i class="fc-dia"></i><span class="nm"></span><span class="fc-n">×${ly.s.photos.length}</span></button>`).join('');
      list.querySelectorAll('button').forEach((b) => { b.querySelector('.nm').textContent = trip.name(+b.dataset.i); b.setAttribute('aria-label', label(+b.dataset.i)); });
    });
    root.querySelectorAll('.fc-beads').forEach((bd) => {
      bd.innerHTML = trip.S.map((_, i) => `<button type="button" class="fc-bead" data-i="${i}"><i></i>${say('')}</button>`).join('');
      bd.querySelectorAll('.fc-bead').forEach((b) => { b.querySelector('.fc-say').textContent = trip.name(+b.dataset.i); b.setAttribute('aria-label', label(+b.dataset.i)); });
    });
    on(root, 'click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.i) { slips.forEach((x) => x.set(false)); trip.go(+b.dataset.i); }
      else if (b.classList.contains('fc-prev')) trip.step(-1);
      else if (b.classList.contains('fc-next')) trip.step(1);
      if (e.detail) b.blur();
    });
    cleanup.push(trip.onZoomStart(() => root.querySelectorAll('.fc-slip-w.list').forEach((w) => slips.get(w)?.set(false))));
    cleanup.push(() => trip.stop());
  }

  // a tablet's width follows the face it shows
  function sizeFaces() {
    const z = html.classList.contains('zoomed');
    root.querySelectorAll('.fc-faces').forEach((f) => {
      const hint = f.closest('.hinting') ? f.querySelector('.fc-hintf') : null;
      const face = hint || f.querySelector(f.classList.contains('one') ? '.fc-face' : z ? '.f-zoom' : '.f-rest');
      if (face) f.style.width = `${Math.ceil(face.offsetWidth) + 2}px`;
    });
  }

  // ---------------- wiring shared by every option ----------------
  // today: the real note (js/map/almanac.js) in the today slip — or kept hidden as the source of the time lettered elsewhere
  let src = root.querySelector('.fc-slip-w.today .fc-alm');
  if (!src) { src = doc.createElement('div'); src.hidden = true; root.append(src); }
  const alm = deps.almanac?.(src);
  root.querySelectorAll('.fc-music').forEach((b) => on(b, 'click', () => B.music()));
  root.querySelectorAll('.fc-view').forEach((b) => on(b, 'click', () => B.view()));
  const B = bridge(win, deps, src, (st) => {
    root.classList.toggle('z-in', st.zoomed); root.classList.toggle('m-on', st.mOn); root.classList.toggle('m-invite', st.mInvite);
    root.querySelectorAll('.fc-music').forEach((b) => { b.classList.toggle('on', st.mOn); b.setAttribute('aria-pressed', String(st.mOn)); });
    root.querySelectorAll('.fc-mtab').forEach((b) => b.classList.toggle('fc-on', st.mOn));
    root.querySelectorAll('.fc-view').forEach((b) => b.setAttribute('aria-label', st.zoomed ? 'Whole map' : 'Lean in'));
    root.querySelectorAll('.seg-out').forEach((b) => b.classList.toggle('cur', !st.zoomed));
    root.querySelectorAll('.seg-in').forEach((b) => b.classList.toggle('cur', st.zoomed));
    for (const k of ['time', 'date', 'temp', 'hum']) root.querySelectorAll(`[data-k="${k}"]`).forEach((el) => { if (!src.contains(el) && el.textContent !== st[k]) el.textContent = st[k]; });
    sizeFaces(); placeHere();
  });
  const relayout = () => { const g = geo(); layouts.forEach((f) => f(g)); sizeFaces(); };
  relayout();
  trip?.update();
  doc.fonts?.ready.then(() => { sizeFaces(); placeHere(); });
  on(win, 'resize', () => win.requestAnimationFrame(relayout));
  const glint = () => { root.classList.remove('glint'); void root.offsetWidth; root.classList.add('glint'); };
  if (C.glint && !html.classList.contains('op-frozen')) { const t = setTimeout(glint, Math.max(0, (deps.delay ?? 0) + 0.9) * 1000); cleanup.push(() => clearTimeout(t)); }
  force ??= (v) => { // the list when zoomed in, else today
    const z = html.classList.contains('zoomed'), w = root.querySelector(z ? '.fc-slip-w.list' : '.fc-slip-w.today') || root.querySelector('.fc-slip-w');
    if (w) slips.get(w)?.set(v);
  };

  return {
    root, glint,
    forceOpen(v) { force(v); },
    destroy() {
      B.stop(); alm?.stop?.(); engs.forEach((e) => e.stop()); cleanup.forEach((f) => f());
      root.remove(); style.remove();
      html.classList.remove('fc-mounted', 'fc-nohint', 'fc-top-on', 'fc-bn'); ['--fc-t', '--fc-bn-r', '--fc-bn-b'].forEach((p) => html.style.removeProperty(p));
      if (frame && saved && frame.options.tablet !== saved.tablet) { frame.options.tablet = saved.tablet; frame.render(); }
    },
  };
}
