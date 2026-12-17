// The letter again: a mark in the frame's top tablet (where the blank — ◇ — sat, doing nothing) that brings the journal
// back. The user, 2026-12-12: "propose a nice classic Afghanistan / Central Asian looking symbol to replace this circle
// empty dot … click this new symbol and the paper folding will be sliding into the top of the map here, it's for users to
// re-read the story again"; "only for zoomed out state" (zoomed in, the tablet is the trip ‹ ◆ Place ▾ ›, as ever).
// The user's pick on spike/letter-reread.html (2026-12-12, their pasted settings = REREAD_DEFAULTS): A · Toranj, no word
// under it, the letter lowered on a thread ('hung'), the room dimmed a little, the land no softer than the tilt-shift.
// In the site (js/site-3d.js); the spike passes ?reread=<json> over these, live.
//
// The mark: one of SYMBOLS, engraved in the frame's ink, lines running out to the tablet's shoulders like the old
// ornament; hover = the frame's green wash comes up in it and a pencilled word under the tablet (as the seals do).
// The letter: the same folded sheet as the opening (js/map3d/fold-sheet.js, the journal already written inside), in the
// map's own scene, hung in front of the camera. It slides down out from under the tablet (the canvas is under the frame,
// so it comes out from behind it), opens where it stops, and waits; the room dims and the land goes soft behind it, the
// place names and the title step aside. "close" is written in its corner by the same hand (js/map3d/fold-prompt.js);
// a click there, on the mark again, anywhere off the letter, or Esc = it folds up and slides back up into the tablet.
// The camera never moves (the visitor's view stays where they left it).
//
//   const rr = await mountReread(pm, { controls, paras, settings, reduced, stacks, after })
//   after: a Promise — the letter is built (in idle time) only once it settles (the opening is over), and the mark does
//   nothing before it (no hitch in the opening, no letter over the map while it draws itself)
//   rr.open() · rr.close() · rr.set(patch) (live, from the spike) · rr.isOpen · rr.S
import { createFoldSheet, createLetterPage, SHEET_DEFAULTS } from './fold-sheet.js';
import { createPageAsk } from './fold-prompt.js';
import { track } from '../analytics.js';

// the user's settings from spike/letter-reread.html, pasted 2026-12-12 (verbatim over the spike's starting point)
export const REREAD_DEFAULTS = {
  // the mark in the tablet
  symbol: 'toranj',        // a key of SYMBOLS
  symSize: 1.15,           // × its drawn size (the tablet grows with it)
  lines: true,             // the fine lines out to the tablet's shoulders (as the old — ◇ —)
  word: '',                // pencilled under the tablet on hover ('' = none; 'read the letter again' was offered)
  // the letter
  way: 'hung',             // 'slide' (straight down, opens where it stops) · 'drawn' (tipped back, drawn out of the frame
                           // like a letter from a slot, tipping up face-on) · 'hung' (lowered on a thread, a small swing)
  slideDur: 0.9,           // s it takes to come down
  openAt: 0.6,             // it starts opening at this much of the slide (< 1: while still settling)
  unfoldDur: 1.2,          // s it takes to open
  size: 0.9,               // × the opening's letter size
  dist: 0.26,              // how far in front of the camera, × home's camera distance (the opening's: 0.26)
  restY: -0.04,            // where its middle rests on screen (0 = the middle, + up)
  lean: 1.5,               // ° its lean
  tipFrom: 72,             // 'drawn': ° it starts tipped back
  swing: 7,                // 'hung': ° of the first swing
  sway: 0.15,              // its slow sway while it hangs (× the opening's)
  dim: 0.45,               // the room dims behind it (0 … 1)
  soften: 1,               // the land's blur behind it, × the tilt-shift's (focused on the letter, the land is soft anyway)
  names: 0,                // the place names' opacity while it is open (the title block and the hint step aside too)
  // going away
  closeText: 'close',      // written in its corner (the user, 2026-12-13: was 'fold it away')
  closeMark: 'drawn',      // 'loop' · 'hatch' · 'drawn' (as the opening's "continue")
  refoldDur: 0.8,          // s it folds up
  away: 'up',              // 'up' = back up into the tablet · 'down' = it drops away out of the bottom
  awayDur: 0.6,            // s it takes to go
  // the writing
  rewrite: false,          // the hand writes the journal again as it opens (else: already written)
  writeSpeed: 9,           // × the overture's own pace, when it is written again
};

// ---------- the marks (viewBox height 24; drawn in currentColor; .rr-wash = the green that comes up on hover) ----------
const f1 = (v) => Math.round(v * 100) / 100;
const P = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join('');
// a lobed (scalloped) outline through points on a closed curve, the lobes bulging out (the curve runs clockwise on screen)
function lobed(curve, n, bulge = 0.62) {
  const pts = Array.from({ length: n }, (_, i) => curve((i / n) * Math.PI * 2));
  let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i <= n; i++) {
    const a = pts[i - 1], b = pts[i % n], r = Math.hypot(b[0] - a[0], b[1] - a[1]) * bulge;
    d += `A${f1(r)} ${f1(r)} 0 0 1 ${f1(b[0])} ${f1(b[1])}`;
  }
  return d + 'Z';
}
const smoothPath = (curve, n = 72) => P(Array.from({ length: n + 1 }, (_, i) => curve((i / n) * Math.PI * 2))) + 'Z';
// a pointed oval (the toranj's body): cusps at the ends, full in the middle
const mandorla = (cx, cy, a, b) => (t) => [cx + a * Math.cos(t), cy + b * Math.sin(t) * Math.sqrt(1 - Math.abs(Math.cos(t)) * 0.92)];
const circle = (cx, cy, r) => (t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
const lineL = (x0, x1, y = 12) => `<path class="rr-line" d="M${x0} ${y}H${x1}"/>`;
// a small fleur (the toranj's pendant): a bud on a stem, pointing out to `dir` (±1)
const fleur = (x, y, dir) => {
  const s = dir;
  return `<path d="M${x} ${y}h${3 * s}"/><path class="rr-wash" d="M${x + 3 * s} ${y}c${1.4 * s} -2.6 ${4.2 * s} -3 ${5.6 * s} 0c${-1.4 * s} 3 ${-4.2 * s} 2.6 ${-5.6 * s} 0Z"/>`
    + `<path d="M${x + 4.6 * s} ${y - 2.1}c${-0.6 * s} -1.6 ${-0.2 * s} -2.6 ${0.9 * s} -3.1M${x + 4.6 * s} ${y + 2.1}c${-0.6 * s} 1.6 ${-0.2 * s} 2.6 ${0.9 * s} 3.1"/>`;
};
function petals8(cx, cy, r0, r1, n = 8, rot = 0) {
  let d = '';
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * Math.PI * 2, b = (Math.PI / n) * 0.6, p = (r, x) => [cx + r * Math.cos(a + x), cy + r * Math.sin(a + x)];
    const [x0, y0] = p(r0, 0), [x1, y1] = p((r0 + r1) / 2, b), [x2, y2] = p(r1, 0), [x3, y3] = p((r0 + r1) / 2, -b);
    d += `M${f1(x0)} ${f1(y0)}Q${f1(x1)} ${f1(y1)} ${f1(x2)} ${f1(y2)}Q${f1(x3)} ${f1(y3)} ${f1(x0)} ${f1(y0)}Z`;
  }
  return d;
}
const buta = (cx, cy, s) => { // a paisley teardrop, its tip curling up and over toward the middle (s = +1: on the left, facing right)
  const x = (v) => cx + v * s;
  return `<path class="rr-wash" d="M${x(-6.5)} ${cy + 1.2}C${x(-6.8)} ${cy - 4.8} ${x(-1.2)} ${cy - 6.4} ${x(2.6)} ${cy - 5.2}C${x(5.4)} ${cy - 4.3} ${x(6.2)} ${cy - 7.2} ${x(4.4)} ${cy - 8.6}`
    + `C${x(7.8)} ${cy - 8.2} ${x(8.4)} ${cy - 3.4} ${x(5.8)} ${cy + 0.8}C${x(3.4)} ${cy + 4.8} ${x(-1.6)} ${cy + 6.8} ${x(-4.4)} ${cy + 5.2}C${x(-5.8)} ${cy + 4.4} ${x(-6.4)} ${cy + 3} ${x(-6.5)} ${cy + 1.2}Z"/>`
    + `<path d="M${x(-3.8)} ${cy + 1}C${x(-3.8)} ${cy - 2.6} ${x(0.4)} ${cy - 3.2} ${x(2.6)} ${cy - 2.4}C${x(4.2)} ${cy - 1.8} ${x(4)} ${cy + 0.8} ${x(2.6)} ${cy + 2.2}C${x(0.6)} ${cy + 3.8} ${x(-3.6)} ${cy + 3.4} ${x(-3.8)} ${cy + 1}Z" opacity=".55"/>`
    + `<circle cx="${x(-0.6)}" cy="${cy + 0.4}" r=".9" class="rr-dot"/>`;
};

// each: [label, what it is, its width (viewBox units), its drawn edges [x0, x1], svg inner (lines out to the shoulders are
// added round it, from its edges)]
export const SYMBOLS = {
  toranj: ['A · Toranj', 'The medallion on the cover of a Persian/Herati book binding (toranj, "citron"), with its pendants (sar-toranj) running out to the ends — laid on its side to sit in the tablet. The cover of the book: open it again.', 44, [1.6, 42.4],
    () => `<path class="rr-wash" d="${lobed(mandorla(22, 12, 12, 7.6), 18, 0.6)}"/><path d="${smoothPath(mandorla(22, 12, 8.6, 5.2))}" opacity=".6"/>`
      + `<path d="M22 8.4l2.4 3.6-2.4 3.6-2.4-3.6Z"/><path d="M16.6 12h2.2M25.2 12h2.2" opacity=".6"/>${fleur(34, 12, 1)}${fleur(10, 12, -1)}`],
  muhr: ['B · Muhr on the letter', 'The letter itself, folded in three, its flap closed with a muhr — the round seal Afghan letters were stamped with — here plain, no script: a lobed ring and a rosette.', 36, [2.6, 34],
    () => `<path d="M2.6 5.2 33.6 4.6l.4 14.6-31 .6Z" opacity=".85"/><path d="M2.8 11.4c9.6.5 20.6.3 31-.5" opacity=".6"/><path d="M3.2 16.2c4 .1 7.6 0 10.6-.2M22.4 15.9c3.8.1 7.6 0 11.4-.3" opacity=".3"/>`
      + `<path class="rr-wash rr-seal" d="${lobed(circle(18, 11.6, 6), 12, 0.62)}"/><circle cx="18" cy="11.6" r="3.6" opacity=".6"/><path d="${petals8(18, 11.6, 0.6, 3.1, 6)}" opacity=".75"/>`],
  shamsa: ['C · Shamsa', 'The rayed rosette that opens a Timurid manuscript (Herat, 15th century): shamsa, "little sun" — the first page of the book. A lobed medallion with fine illuminator\'s rays. (Close to the sun seal\'s idea, but flat and ornamental.)', 28, [2.4, 25.6],
    () => {
      let rays = ''; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, r0 = 7.6, r1 = k % 2 ? 10 : 11.6; rays += `M${f1(14 + r0 * Math.cos(a))} ${f1(12 + r0 * Math.sin(a))}L${f1(14 + r1 * Math.cos(a))} ${f1(12 + r1 * Math.sin(a))}`; }
      return `<path d="${rays}" opacity=".55" stroke-width=".8"/><path class="rr-wash" d="${lobed(circle(14, 12, 6.6), 12, 0.6)}"/><circle cx="14" cy="12" r="4.2" opacity=".6"/><path d="${petals8(14, 12, 0.8, 3.6, 8, Math.PI / 8)}"/>`;
    }],
  buta: ['D · Buta pair', 'Two buta (paisley, the teardrop of Central Asian suzani and Kashmir shawls) curling toward each other round a small lozenge, as they face each other on a suzani border. A drop of ink, a pen\'s curl.', 40, [3, 37],
    () => `${buta(9.5, 12.8, 1)}${buta(30.5, 12.8, -1)}<path d="M20 9.4l2 2.6-2 2.6-2-2.6Z" class="rr-wash"/>`],
  gul: ['E · Gul', 'The gul of an Afghan (Ersari Turkmen) carpet: a long octagon quartered, a hooked motif in each quarter, a lozenge at the heart — the most Afghan of patterns, read on every floor the journey sat on.', 40, [7, 33],
    () => `<path class="rr-wash" d="M7 12 12.4 5h15.2L33 12l-5.4 7H12.4Z"/><path d="M10.6 12 14.6 7.6h10.8l4 4.4-4 4.4H14.6Z" opacity=".55"/><path d="M20 7.6v8.8M10.6 12h18.8" opacity=".4"/>`
      + `<path d="M20 9.6l2.2 2.4-2.2 2.4-2.2-2.4Z"/><path d="M14.6 10.2h1.6v-1M14.6 13.8h1.6v1M25.4 10.2h-1.6v-1M25.4 13.8h-1.6v1" opacity=".8"/>`],
  lale: ['F · Lale', 'The tulip (lale) of Herat tilework and of Mazar\'s spring Gul-i Surkh festival, in a lozenge-shaped frame — a flower pressed in the letter.', 30, [4, 26],
    () => `<path d="M15 3 26 12 15 21 4 12Z" opacity=".55"/><path class="rr-wash" d="M11.6 8.4c.2 3.2 1.4 5 3.4 5.4 2-.4 3.2-2.2 3.4-5.4l-1.6 1.4L15 7.4l-1.8 2.4Z"/>`
      + `<path d="M15 13.8v4.6M15 17.4c-1-.2-2.6-1-3-2.6 1.6 0 2.6.8 3 2.6ZM15 16.6c1-.2 2.4-.9 2.8-2.4-1.5 0-2.4.8-2.8 2.4Z"/>`],
};
export const symbolSVG = (key, { lines = true, size = 1, height = 22 } = {}) => {
  const [, , w, [x0, x1], inner] = SYMBOLS[key] || SYMBOLS.toranj, L = lines ? 16 : 0, W = w + 2 * L, h = height * size;
  return `<svg class="rr-sym" viewBox="${-L} 0 ${W} 24" width="${f1((W / 24) * h)}" height="${f1(h)}" aria-hidden="true">`
    + (lines ? `${lineL(-L, x0 - 0.8)}${lineL(x1 + 0.8, w + L)}` : '') + inner() + '</svg>';
};

// ?reread=<json> (the spike) — null when not asked for
export function readReread(qs) {
  if (!qs.has('reread')) return null;
  try { return { ...REREAD_DEFAULTS, ...JSON.parse(qs.get('reread') || '{}') }; } catch { return { ...REREAD_DEFAULTS }; }
}

const CSS = `
.fc-reread { height: 100%; padding: 0 2px !important; color: var(--ink); }
.fc-reread .rr-sym { display: block; fill: none; stroke: currentColor; stroke-width: 1.1; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
.fc-reread .rr-line { opacity: .45; }
.fc-reread .rr-wash { fill: #5f8c4e; fill-opacity: 0; transition: fill-opacity .3s; }
.fc-reread .rr-seal { fill: #ebe7dd; fill-opacity: 1; }
.fc-reread .rr-dot { fill: currentColor; stroke: none; opacity: .7; }
.fc-reread:hover .rr-wash, .fc-reread:focus-visible .rr-wash, .fc-reread.on .rr-wash { fill-opacity: .34; }
.fc-reread:hover .rr-seal, .fc-reread:focus-visible .rr-seal, .fc-reread.on .rr-seal { fill: #b9c8ad; fill-opacity: 1; }
.fc-reread .rr-sym { opacity: .82; transition: opacity .25s; }
.fc-reread:hover .rr-sym, .fc-reread.on .rr-sym { opacity: 1; }
.rr-veil { position: fixed; inset: 0; z-index: 4; cursor: default; }
.rr-veil[hidden] { display: none; }
html.rr-reading #names { transition: opacity .5s ease; opacity: var(--rr-names, 0); }
#names { transition: opacity .5s ease; }
html.rr-reading .title-block, html.rr-reading #hint { opacity: 0 !important; transition: opacity .4s ease; }
html.rr-reading .fc-top .fc-say { opacity: 0 !important; }
`;

export async function mountReread(pm, { controls, paras, settings = {}, reduced = false, stacks = null, after = Promise.resolve() }) {
  const { THREE, camera, scene } = pm;
  const S = { ...REREAD_DEFAULTS, ...settings };
  const html = document.documentElement;
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);

  // ---------- the mark, in the tablet's rest face ----------
  let btn = null;
  function renderMark() {
    const face = controls?.root?.querySelector('.fc-top .f-rest');
    if (!face) return;
    if (!btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fc-b fc-reread';
      btn.addEventListener('click', (e) => { e.stopPropagation(); if (e.detail) btn.blur(); isOpen ? close() : open(); });
      face.textContent = ''; face.append(btn);
    }
    btn.setAttribute('aria-label', 'Read the letter again');
    btn.setAttribute('aria-pressed', String(isOpen));
    btn.innerHTML = symbolSVG(S.symbol, { lines: S.lines, size: S.symSize }) + (S.word ? '<span class="fc-say" aria-hidden="true"></span>' : '');
    const say = btn.querySelector('.fc-say'); if (say) say.textContent = S.word;
    dispatchEvent(new Event('resize')); // the tablet's width follows its face (frame-controls.js sizeFaces)
  }

  // ---------- the letter (built once, in idle time, so the first click is at once) ----------
  let page = null, sheet = null, ask = null, building = null;
  const host = Object.assign(document.createElement('div'), { id: 'letterAgain' }); host.setAttribute('aria-hidden', 'true'); document.body.append(host);
  function build() {
    building ??= (async () => {
      page = await createLetterPage({ paras, host, width: 860, aspect: 0.5, foot: 60, speed: 6 });
      sheet = createFoldSheet(pm, { page: page.canvas, ...SHEET_DEFAULTS, aspect: page.aspect });
      Object.assign(sheet.mesh, { renderOrder: 1002 }); Object.assign(sheet.material, { transparent: true, forceSinglePass: true });
      pm.onTop?.(sheet.mesh); // drawn after the tilt-shift, at the screen's full resolution: the handwriting crisp on retina
      sheet.group.visible = false; scene.add(sheet.group);
      page.at(Infinity); sheet.refresh();
      ask = createPageAsk(page, { style: 'corner', text: S.closeText, size: 0.8, tilt: -4, delay: 0.15, write: 0.7, mark: S.closeMark });
      ask.el.setAttribute('aria-label', `${S.closeText} — back to the map`);
      ask.onPress(() => close());
      pm.renderer.initTexture(sheet.texture);
    })();
    return building;
  }
  let settled = false;
  after.then(() => { settled = true; (window.requestIdleCallback ?? setTimeout)(() => build(), { timeout: 4000 }); });

  // ---------- the veil: while it is open the map takes no input; a click off the letter folds it away ----------
  const veil = Object.assign(document.createElement('div'), { className: 'rr-veil', hidden: true });
  document.body.append(veil);
  veil.addEventListener('click', () => close());
  veil.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) { e.stopPropagation(); close(); } }, true);

  // ---------- the clock ----------
  let isOpen = false, phase = 'shut', t = 0, tc = 0, focusBefore = null, baseBlur = pm.P.dofBlur, dimNow = 0, ti = 0;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
  const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
  const easeIn = (x) => clamp01(x) ** 2.2;
  const sineIO = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
  const local = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion(), pv = new THREE.Vector3();
  const R = THREE.MathUtils.degToRad;

  async function open() {
    if (isOpen || !settled) return;
    await build();
    if (stacks?.open) stacks.gather();
    isOpen = true; phase = 'in'; t = 0; tc = 0; ti = 0;
    track('letter read again');
    ask.reset();
    if (S.rewrite) { page.at(0); sheet.refresh(); } else { page.at(Infinity); sheet.refresh(); }
    focusBefore = pm.getFocus(); baseBlur = pm.P.dofBlur;
    pm.setFocus(() => camera.position.distanceTo(sheet.group.position));
    html.classList.add('rr-reading'); html.style.setProperty('--rr-names', S.names);
    veil.hidden = false; btn?.classList.add('on'); btn?.setAttribute('aria-pressed', 'true');
    pm.room(S.dim);
    pm.on('frame', onFrame);
  }
  function close() {
    if (!isOpen || phase === 'out') return;
    phase = 'out'; tc = 0;
    veil.hidden = true; btn?.classList.remove('on'); btn?.setAttribute('aria-pressed', 'false');
    pm.room(0);
  }
  function shut() {
    isOpen = false; phase = 'shut'; html.classList.remove('rr-reading');
    sheet.group.visible = false;
    pm.off('frame', onFrame);
    pm.setFocus(focusBefore); pm.P.dofBlur = baseBlur;
    ask.reset(); html.classList.remove('fp-wait');
  }

  function onFrame({ now, dt }) {
    const life = now / 1000;
    const d = S.dist * pm.P.oEnd.dist, vh = 2 * d * Math.tan(R(camera.fov / 2));
    const k = (S.size * 0.93 * vh * page.width) / (700 * 1.5714); // (the opening's size formula, × S.size)
    sheet.group.scale.setScalar(k);
    const foldedH = (k * sheet.H) / 3, openH = k * sheet.H;
    // coming in: from above the top edge (behind the frame's tablet) down to rest; opening on the way
    if (phase === 'in') t += dt; else if (phase === 'out') tc += dt;
    const slideIn = reduced ? 1 : S.way === 'hung' ? sineIO(t / S.slideDur) : easeOut(t / S.slideDur);
    const oAt = S.slideDur * S.openAt;
    let o = reduced ? 1 : sineIO((t - oAt) / S.unfoldDur);
    const restY = S.restY * vh / 2, topY = vh / 2 + foldedH * 0.75 + (S.way === 'drawn' ? foldedH * 0.4 : 0);
    let y = topY + (restY - topY) * slideIn, rx = 0, rz = R(S.lean);
    if (S.way === 'drawn') rx = R(S.tipFrom) * (1 - easeOut(t / (S.slideDur * 1.15)));
    if (S.way === 'hung') rz += R(S.swing) * Math.exp(-2.2 * t) * Math.sin(t * 5.2) * clamp01(t / 0.2);
    // going away: it folds, then up into the tablet (or drops away)
    if (phase === 'out') {
      const o0 = o; o = o0 * (1 - sineIO(tc / S.refoldDur));
      const g = clamp01((tc - S.refoldDur * 0.7) / S.awayDur);
      if (S.away === 'down') y += (-vh / 2 - openH - y) * easeIn(g);
      else y += (topY - y) * (g * g * (3 - 2 * g));
      if (S.way === 'drawn') rx = R(S.tipFrom) * easeIn(g) * 0.8;
      if (g > 0.5) html.classList.remove('rr-reading'); // the names and the title come back as it leaves (not over it)
      if (reduced || g >= 1) { shut(); return; }
    }
    // the open sheet stays on screen, clear of the frame: as it opens its middle moves as far as it must, no further
    const m = vh * 0.05, lo = -vh / 2 + openH / 2 + m, hi = vh / 2 - openH / 2 - m;
    const fit = lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, restY));
    y += (fit - restY) * smooth(o) * (phase === 'out' ? 1 : clamp01(t / S.slideDur));
    local.set(S.sway * 0.012 * vh * Math.sin(life * 0.55), y + S.sway * 0.012 * vh * Math.sin(life * 0.83 + 1), -d);
    e.set(rx + S.sway * 0.03 * Math.sin(life * 0.7), S.sway * 0.035 * Math.cos(life * 0.53), rz + S.sway * 0.015 * Math.sin(life * 0.41));
    sheet.group.position.copy(local).applyQuaternion(camera.quaternion).add(camera.position);
    sheet.group.quaternion.copy(camera.quaternion).multiply(q.setFromEuler(e));
    sheet.group.visible = true;
    sheet.fold(o); sheet.tick(life);
    // the room dims, the land softens; the paper keeps its own light as the room goes down
    const target = phase === 'out' ? 0 : 1;
    dimNow += (target - dimNow) * (1 - Math.exp(-7 * dt));
    pm.P.dofBlur = baseBlur * (1 + (S.soften - 1) * dimNow);
    sheet.set({ light: SHEET_DEFAULTS.light + 0.38 * S.dim * dimNow });
    // the writing, again (rewrite), then "close" in the corner
    let redraw = false;
    if (S.rewrite && phase === 'in' && o > 0.35) { ti += dt * (S.writeSpeed / 6); if (page.at(ti)) redraw = true; }
    const done = phase === 'in' && o >= 1 && (!S.rewrite || ti >= page.total);
    if (ask.tick(dt, done)) redraw = true;
    if (redraw) { page.draw(); sheet.refresh(); }
    sheet.group.updateMatrixWorld();
    ask.place(pageToScreen);
  }
  function pageToScreen(px, py) {
    pv.set((px / page.width - 0.5) * sheet.W, (0.5 - py / page.height) * sheet.H, 0);
    sheet.mesh.localToWorld(pv).project(camera);
    return [((pv.x + 1) / 2) * innerWidth, ((1 - pv.y) / 2) * innerHeight];
  }

  renderMark();
  return {
    S, open, close, get isOpen() { return isOpen; }, get phase() { return phase; }, build,
    set(patch) {
      const was = { ...S }; Object.assign(S, patch);
      if (['symbol', 'symSize', 'lines', 'word'].some((k) => k in patch)) renderMark();
      if (ask && (S.closeText !== was.closeText || S.closeMark !== was.closeMark)) { ask.set({ text: S.closeText, mark: S.closeMark }); ask.el.setAttribute('aria-label', `${S.closeText} — back to the map`); }
      if (isOpen && 'dim' in patch && phase !== 'out') pm.room(S.dim);
      if ('names' in patch) html.style.setProperty('--rr-names', S.names);
    },
  };
}
