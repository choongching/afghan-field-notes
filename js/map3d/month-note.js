// This month in Afghanistan: the sun seal's note as a leaf from a traveller's journal (J3 · the date in the margin, the
// user's pick on the "sun seal" ideas page, 2026-12-11). The month sits in a ruled margin, printed like a page-a-day
// diary (the month everyone knows first, then the Afghan month and its meaning); the overture's pen writes the entry
// beside it, and underlines the Afghan words the way a traveller underlines a foreign word. The leaf lies under the sun
// seal like a letter under its seal, and comes out from under it in one of four ways (OPENINGS). Closing: the pen runs
// back over the entry (unwritten, as the overture's title leaves), then the leaf goes back under the seal.
//
// Everything is a function of one position p along the opening (0 = under the seal … end = written), so it can play
// forwards, run back from anywhere, and be scrubbed on the spike (spike/month-note.html).
//
//   const note = mountMonthNote(win, settings, { reduced })   waits for the frame controls' sun seal
//   note.toggle() / open() / close() / replay() / set(patch) / stop() · note.S · note.state

import { buildScribble, measureLine } from '../scribble.js';
// the Afghan solar month (Hamal = 0 … Qaws = 8 … Hut = 11), as in seal-face.js (kept here so the note doesn't load three.js)
function afghanMonth(date) {
  const y = date.getUTCFullYear(); let start = Date.UTC(y, 2, 21); if (date < start) start = Date.UTC(y - 1, 2, 21);
  let days = Math.floor((date - start) / 864e5); const len = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29]; let m = 0;
  while (m < 11 && days >= len[m]) { days -= len[m]; m++; }
  return m;
}

export const MONTH_NOTE_DEFAULTS = {
  option: 'unfold', // how the leaf comes out from under the seal: see OPENINGS
  width: 340,       // the leaf, css px
  size: 17,         // the entry's handwriting, px
  leading: 1.5,     // line height × size
  margin: 'printed', // the month in the margin: 'printed' (a page-a-day diary) or 'written' (the pen writes it first)
  rule: 'drawn',    // the margin's rule: 'drawn' by the pen before the entry, or 'printed'
  underline: 1,     // the pen underlines the Afghan words (0 = no)
  again: 'write',   // opened a second time: 'write' (the pen writes it again) or 'written' (already there)
  after: 0.15,      // s from the click (the seal's ink ripple) to the leaf moving
  open: 1.0,        // s: the leaf coming out
  pause: 0.2,       // s: before the pen touches the paper
  write: 5,         // s: the whole entry
  close: 0.5,       // s: the leaf going back
  unwrite: 0.55,    // s: the pen running back over the entry
  settle: 1,        // the paper's bounce as it lands (0 = none)
  shadow: 1,        // its shadow on the table
  creases: 0.5,     // Unfolds: the fold lines left on the paper
  ink: '#37332e',
};

export const OPENINGS = {
  unfold: 'Unfolds like a map: the folded leaf under the seal opens downward, then to the left, and keeps its creases.',
  turn: 'The page turns: hinged under the seal, it swings over from the band and drops onto the table with a small bounce.',
  spread: 'Spreads like ink: the leaf soaks out from under the seal like the overture\'s ink drop, its edge ragged and wet.',
  drawer: 'Out of the band: the leaf slides out from under the seal like a drawer, and settles.',
};

// the Gregorian month (familiar first) and the Afghan solar month with its sign
const GREG = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
const GREG_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const AFGHAN_MONTHS = [
  ['Hamal', 'the Ram'], ['Sawr', 'the Bull'], ['Jawza', 'the Twins'], ['Saratan', 'the Crab'], ['Asad', 'the Lion'],
  ['Sunbula', 'the Ear of Wheat'], ['Mizan', 'the Scales'], ['Aqrab', 'the Scorpion'], ['Qaws', 'the Bow'], ['Jadi', 'the Goat'],
  ['Dalw', 'the Bucket'], ['Hut', 'the Fish'],
];
// one entry per Afghan month, about 35 words; _underlined_ = an Afghan word. Only Qaws is written so far (to check and
// edit with the user, as are the other eleven).
export const ENTRIES = {
  Qaws: 'On Fridays the horsemen of the north play _buzkashi_. Before the month is out comes the longest night of the year, _Shab-e Chella_, and snow has already closed the high passes.',
};

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (u) => 1 - (1 - u) ** 3;
const easeIn = (u) => u * u * u;
const easeInOut = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
// falls under gravity (t²) and lands with a small paper bounce
const fall = (u, settle) => {
  const a = 0.74;
  if (u < a) return (u / a) ** 2;
  const v = (u - a) / (1 - a);
  return 1 - 0.09 * settle * Math.sin(Math.PI * v) * (1 - v) ** 0.6;
};
const backOut = (u, s) => { const c = 1.2 * s; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
const rng = (seed) => { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

const CSS = `
.mn { position: fixed; z-index: 794; pointer-events: none; visibility: hidden; }
.mn.show { visibility: visible; }
.mn.live { pointer-events: auto; }
.mn-stage { position: absolute; inset: 0; }
.mn-clip { position: absolute; inset: -40px 0 -40px -60px; overflow: hidden; }
.mn-clip > .mn-move { position: absolute; left: 60px; top: 40px; }
.mn-face { position: absolute; left: 0; top: 0; }
.mn-face > svg { position: absolute; inset: 0; overflow: visible; }
.mn-tooth { position: absolute; background-size: 512px; mix-blend-mode: soft-light; opacity: .42; pointer-events: none; } /* the frame's paper tooth (as .fc-eng), moving with the leaf */
.mn-mg { position: absolute; text-align: right; color: #37332e; }
.mn-mg b { display: block; font: 400 calc(30px * var(--mn-s)) / 1 "IM Fell English", Georgia, serif; }
.mn-mg span { display: block; font: italic calc(15px * var(--mn-s)) / 1.2 "IM Fell English", Georgia, serif; color: #4d4740; margin-top: calc(5px * var(--mn-s)); }
.mn-mg em { display: block; font: normal calc(9.5px * var(--mn-s)) / 1.3 "IM Fell English", Georgia, serif; letter-spacing: .16em; text-transform: uppercase; color: #6f685e; margin-top: calc(5px * var(--mn-s)); }
.mn-shade { position: absolute; inset: 0; background: #2b241c; opacity: 0; pointer-events: none; }
.mn canvas { position: absolute; left: 0; top: 0; pointer-events: none; }
.mn-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.mn-flap { position: absolute; transform-origin: 0 0; backface-visibility: visible; }
.fc-seals .fc-sealbox > .fc-slip-w.today { display: none !important; }
`;

export function mountMonthNote(win, settings = {}, { reduced = false, selector = '.fc-seal.fc-todayb', date } = {}) {
  const doc = win.document, html = doc.documentElement;
  const S = { ...MONTH_NOTE_DEFAULTS, ...settings };
  const style = doc.createElement('style'); style.textContent = CSS; doc.head.append(style);
  const now = date || new Date();
  const am = AFGHAN_MONTHS[afghanMonth(now)];
  const M = { short: GREG[now.getMonth()], full: GREG_FULL[now.getMonth()], af: am[0], sign: am[1] };
  const text = ENTRIES[M.af] || `This month's entry, for ${M.af}, is still to be written.`;

  const root = doc.createElement('div'); root.className = 'mn'; root.id = 'month-note';
  root.setAttribute('role', 'note'); root.setAttribute('aria-label', `This month in Afghanistan: ${M.full}, ${M.af}, ${M.sign}`);
  doc.body.append(root);
  const vh = doc.createElement('p'); vh.className = 'mn-vh'; vh.textContent = `${M.full}. In Afghanistan, ${M.af}, the month of ${M.sign.replace(/^the /, '')}. ${text.replace(/_/g, '')}`;

  let font = null, seal = null, L = null, ink = null, mink = null, canvas = null, g = null, dpr = 1;
  let p = 0, dir = 0, raf = 0, last = 0, wait = 0, opened = 0, fromFull = false, skipInk = false, stopped = false;
  const cleanup = [];
  const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); cleanup.push(() => el.removeEventListener(ev, fn, opt)); };

  // ---------------------------------------------------------------- layout: sizes, lines, the face
  function layout() {
    if (!seal || !font) return;
    const s = S.width / 340, r = seal.getBoundingClientRect(), R = r.width / 2, cx = r.left + R, cy = r.top + R;
    const W = Math.round(S.width), pad = { t: 30 * s, r: 26 * s, b: 22 * s, l: 26 * s }, mw = 66 * s;
    const ruleX = pad.l + mw + 8 * s, x0 = ruleX + 13 * s, ew = W - x0 - pad.r, size = S.size * s, lh = size * S.leading;
    // the entry, wrapped word by word; _words_ are Afghan, underlined
    const words = []; let u = false;
    for (const tok of text.split(' ')) { const st = tok.startsWith('_'); if (st) u = true; words.push({ w: tok.replace(/_/g, ''), u }); if (tok.replace(/[.,;:]+$/, '').endsWith('_')) u = false; }
    const lines = [[]];
    for (const wd of words) {
      const cur = lines[lines.length - 1], test = [...cur.map((x) => x.w), wd.w].join(' ');
      if (cur.length && measureLine(test, font, size) > ew) lines.push([wd]); else cur.push(wd);
    }
    const y0 = pad.t + size * 0.95, H = Math.round(Math.max(pad.t + (lines.length - 1) * lh + size * 0.5 + pad.b + 6 * s, 150 * s));
    const unders = [];
    const scribLines = lines.map((ln, i) => {
      const y = y0 + i * lh; let x = x0;
      // underline runs: consecutive Afghan words on the line
      let run = null;
      ln.forEach((wd, k) => {
        const w = measureLine(wd.w.replace(/[.,;:]+$/, ''), font, size), full = measureLine(wd.w, font, size);
        if (wd.u) { if (run) run.x1 = x + w; else run = { x0: x, x1: x + w, y: y + size * 0.2 }; } else if (run) { unders.push(run); run = null; }
        x += full + size * 0.28;
        if (k === ln.length - 1 && run) { unders.push(run); run = null; }
      });
      return { text: ln.map((x) => x.w).join(' '), font, size, x: x0, y };
    });
    const hand = { strokeTime: 0.12, tempo: 0.6, corner: 60, lift: 0.03, liftSpeed: 2400, wordPause: 0.04, linePause: 0.2, hairline: 0, wobble: 0.6, jitter: 0.8, slant: 3, overshoot: 0.3, thin: 0.12, pool: 0.12, weight: 1.05, nibs: 1 };
    ink = buildScribble(scribLines, { ...hand, seconds: S.write, seed: 11 });
    // the margin, written: the month, the Afghan month, its sign, right-aligned against the rule
    mink = null;
    if (S.margin === 'written') {
      const ml = [[M.short, 27 * s], [M.af, 17 * s], [M.sign, 13 * s]]; let y = pad.t + 21 * s;
      mink = buildScribble(ml.map(([t, sz], i) => { if (i) y += sz * 1.35; return { text: t, font, size: sz, x: ruleX - 9 * s - measureLine(t, font, sz), y }; }), { ...hand, seconds: 1.1, seed: 5 });
    }
    L = { s, W, H, R, cx, cy, ruleX, pad, mw, unders, left: Math.round(cx + R * 0.55 - W), top: Math.round(cy + R * 0.3) };
    // the timeline (s): motion → pause → margin → rule → entry → underlines
    const T = { M: S.open, A: S.open + S.pause };
    T.mg = T.A; T.mgEnd = T.mg + (mink ? mink.duration + 0.15 : 0);
    T.rule = T.mgEnd; T.ruleEnd = T.rule + (S.rule === 'drawn' ? 0.4 : 0);
    T.ink = T.ruleEnd + 0.05; T.inkEnd = T.ink + ink.duration;
    T.un = T.inkEnd + 0.15; T.end = T.un + (S.underline ? unders.length * 0.3 : 0);
    L.T = T;
    build();
  }

  // the stepped tablet of the frame, open to nothing: hatched green band, paper inside (as the frame's slips)
  const stepped = (x0, y0, x1, y1, st) => `M${x0 + 2 * st} ${y0} H${x1 - 2 * st} V${y0 + st} H${x1 - st} V${y0 + 2 * st} H${x1} V${y1 - 2 * st} H${x1 - st} V${y1 - st} H${x1 - 2 * st} V${y1} H${x0 + 2 * st} V${y1 - st} H${x0 + st} V${y1 - 2 * st} H${x0} V${y0 + 2 * st} H${x0 + st} V${y0 + st} H${x0 + 2 * st} Z`;
  let tooth = '';
  function face(printedRule, withMargin = true) {
    const { W, H, s, ruleX, pad } = L, el = doc.createElement('div');
    el.className = 'mn-face'; el.style.width = `${W}px`; el.style.height = `${H}px`;
    const id = `mnh${Math.random().toString(36).slice(2, 7)}`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#dbe3d5"/><path d="M0 0 V5" stroke="#37332e" stroke-width=".5" opacity=".42"/></pattern></defs>
      <path d="${stepped(0.7, 0.7, W - 0.7, H - 0.7, 6 * s)}" fill="url(#${id})" stroke="#37332e" stroke-width="1.25"/>
      <path d="${stepped(8 * s, 8 * s, W - 8 * s, H - 8 * s, 5 * s)}" fill="#f1eee6" stroke="#37332e" stroke-width=".8"/>
      <path d="${stepped(12 * s, 12 * s, W - 12 * s, H - 12 * s, 4 * s)}" fill="none" stroke="#37332e" stroke-width=".4" opacity=".55"/>
      ${printedRule ? `<path d="M${ruleX} ${pad.t - 6 * s} V${H - pad.b}" stroke="#37332e" stroke-width=".9" opacity=".55"/>` : ''}</svg>`;
    if (tooth && tooth !== 'none') { const t = doc.createElement('div'); t.className = 'mn-tooth'; t.style.backgroundImage = tooth; t.style.inset = `${12 * s}px`; el.append(t); }
    if (withMargin && S.margin === 'printed') {
      const mg = doc.createElement('div'); mg.className = 'mn-mg'; mg.setAttribute('aria-hidden', 'true');
      Object.assign(mg.style, { right: `${W - ruleX + 10 * s}px`, top: `${pad.t - 4 * s}px` });
      const b = doc.createElement('b'), sp = doc.createElement('span'), em = doc.createElement('em');
      b.textContent = M.short; sp.textContent = M.af; em.textContent = M.sign;
      mg.append(b, sp, em); el.append(mg);
    }
    const sh = doc.createElement('div'); sh.className = 'mn-shade'; el.append(sh);
    return el;
  }
  const plain = (w, h) => { const el = doc.createElement('div'); el.className = 'mn-face'; Object.assign(el.style, { width: `${w}px`, height: `${h}px`, background: '#ebe7de', boxShadow: 'inset 0 0 0 .8px rgba(55,51,46,.5)' }); const sh = doc.createElement('div'); sh.className = 'mn-shade'; el.append(sh); return el; };

  let P = {}; // the pieces of the current option
  function build() {
    const { W, H, s, left, top } = L;
    root.replaceChildren();
    root.style.setProperty('--mn-s', s);
    Object.assign(root.style, { left: `${left}px`, top: `${top}px`, width: `${W}px`, height: `${H}px` });
    const stage = doc.createElement('div'); stage.className = 'mn-stage'; root.append(stage);
    const printedRule = S.rule === 'printed';
    P = { stage };
    if (S.option === 'unfold') {
      // folded: left half over the right, then the bottom half up: a quarter under the seal, the backs of the paper up
      const hw = W / 2, hh = H / 2;
      P.base = face(printedRule); stage.append(P.base);
      P.crease = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      P.crease.setAttribute('width', W); P.crease.setAttribute('height', H); P.crease.style.cssText = 'position:absolute;inset:0;pointer-events:none';
      P.crease.innerHTML = `<path d="M${hw} ${8 * s} V${H - 8 * s}" stroke="#2b241c" stroke-width="1.6" opacity=".10"/><path d="M${hw + 1} ${8 * s} V${H - 8 * s}" stroke="#fff" stroke-width="1" opacity=".5"/><path d="M${8 * s} ${hh} H${W - 8 * s}" stroke="#2b241c" stroke-width="1.6" opacity=".10"/><path d="M${8 * s} ${hh + 1} H${W - 8 * s}" stroke="#fff" stroke-width="1" opacity=".5"/>`;
      stage.append(P.crease);
      // the left half: its front is the left of the page, its back plain paper; hinged on the middle fold
      P.left = doc.createElement('div'); P.left.className = 'mn-flap';
      Object.assign(P.left.style, { left: '0px', top: '0px', width: `${hw}px`, height: `${H}px`, transformOrigin: `${hw}px 0` });
      P.leftFront = face(printedRule); P.leftFront.style.clipPath = `inset(0 ${W - hw}px 0 0)`;
      P.leftBack = plain(hw, H);
      P.left.append(P.leftFront, P.leftBack); stage.append(P.left);
      // the bottom half of the folded stack (plain on both sides while it swings), hinged on the cross fold
      P.bottom = doc.createElement('div'); P.bottom.className = 'mn-flap';
      Object.assign(P.bottom.style, { left: `${hw}px`, top: `${hh}px`, width: `${hw}px`, height: `${hh}px`, transformOrigin: '0 0' });
      P.bottom.append(plain(hw, hh)); stage.append(P.bottom);
    } else if (S.option === 'drawer') {
      const clip = doc.createElement('div'); clip.className = 'mn-clip';
      const mv = doc.createElement('div'); mv.className = 'mn-move'; mv.style.width = `${W}px`; mv.style.height = `${H}px`;
      P.base = face(printedRule); mv.append(P.base); clip.append(mv); stage.append(clip); P.move = mv;
      clip.style.right = `${-L.R * 0.55}px`; // it comes out from under the seal's middle
    } else {
      P.base = face(printedRule); stage.append(P.base);
      if (S.option === 'turn') { stage.style.perspective = `${W * 2.4}px`; P.base.style.transformOrigin = `${W}px ${H * 0.4}px`; }
    }
    // the drawn rule and the ink, over the page (they move with it in the drawer)
    const host = P.move || stage;
    P.rule = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    P.rule.setAttribute('width', W); P.rule.setAttribute('height', H); P.rule.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;overflow:visible';
    if (S.rule === 'drawn') {
      const r = rng(23), y0 = L.pad.t - 6 * s, y1 = H - L.pad.b; let d = `M${L.ruleX} ${y0}`;
      for (let y = y0 + 12; y < y1; y += 12) d += ` L${(L.ruleX + (r() - 0.5) * 0.9).toFixed(2)} ${y}`;
      d += ` L${L.ruleX + 0.3} ${y1}`;
      P.rule.innerHTML = `<path d="${d}" fill="none" stroke="#37332e" stroke-width="1" stroke-linecap="round" opacity=".6" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1"/>`;
    }
    host.append(P.rule);
    dpr = Math.min(2, win.devicePixelRatio || 1);
    canvas = doc.createElement('canvas'); canvas.width = Math.ceil(W * dpr); canvas.height = Math.ceil(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas); g = canvas.getContext('2d');
    root.append(vh);
    lastInk = -1;
    render(true);
  }

  // ---------------------------------------------------------------- one frame, from p
  let lastInk = -1;
  const shadow = (lift) => { // lift 0 = lying on the table, 1 = in the air
    const k = S.shadow; if (!k) return 'none';
    return `drop-shadow(0 ${(1.5 + 9 * lift) * k}px ${(4 + 16 * lift) * k}px rgb(40 32 22 / ${(0.34 - 0.12 * lift) * Math.min(1, k)}))`;
  };
  function render(force) {
    if (!L) return;
    const { T, W, H, s } = L;
    const m = clamp(p / T.M), closing = dir < 0 && fromFull;
    root.classList.toggle('show', p > 0.0001);
    root.classList.toggle('live', p >= T.M);
    let lift = 0;
    if (S.option === 'unfold') {
      // first the bottom half swings down (0 → .5), then the left half opens (.5 → 1)
      const ka = closing ? easeInOut(clamp(m * 2)) : fall(clamp(m * 2), S.settle * 0.6), kb = closing ? easeInOut(clamp(m * 2 - 1)) : fall(clamp(m * 2 - 1), S.settle);
      const aB = 180 * (1 - ka), aL = 180 * (1 - kb), pers = `perspective(${W * 2.2}px)`;
      P.bottom.style.display = m < 0.5 ? '' : 'none';
      P.bottom.style.transform = `${pers} rotateX(${aB}deg)`;
      P.bottom.firstChild.lastChild.style.opacity = (0.22 * Math.sin((aB * Math.PI) / 180)).toFixed(3);
      // until the bottom has come down, the left half shows only its top quarter (the bottom flap carries the rest)
      P.left.style.clipPath = m < 0.5 ? `inset(0 0 ${H / 2}px 0)` : 'none';
      P.left.style.transform = `${pers} rotateY(${-aL}deg)`;
      const backUp = aL > 90;
      P.leftBack.style.display = backUp ? '' : 'none'; P.leftFront.style.display = backUp ? 'none' : '';
      P.leftBack.style.transform = 'scaleX(-1)';
      (backUp ? P.leftBack : P.leftFront).lastChild.style.opacity = (0.24 * Math.sin((aL * Math.PI) / 180)).toFixed(3);
      P.base.style.visibility = m < 0.5 ? 'hidden' : '';
      P.base.style.clipPath = m < 1 ? `inset(0 0 0 ${W / 2}px)` : 'none'; // its left half is the flap's front until it lands
      P.crease.style.display = m < 0.5 ? 'none' : '';
      P.crease.style.opacity = String(S.creases);
      lift = m < 1 ? 0.5 * Math.sin(Math.PI * clamp(m)) : 0;
    } else if (S.option === 'turn') {
      const k = closing ? easeIn(m) : fall(m, S.settle), a = 92 * (1 - k);
      P.base.style.transform = `rotateY(${-a}deg)`;
      P.base.lastChild.style.opacity = (0.22 * Math.sin((Math.abs(a) * Math.PI) / 180)).toFixed(3);
      lift = Math.sin((Math.abs(a) * Math.PI) / 180);
    } else if (S.option === 'drawer') {
      const k = closing ? easeIn(m) : backOut(m, S.settle * 0.5);
      P.move.style.transform = `translateX(${((1 - k) * (W + L.R * 0.6)).toFixed(2)}px)`;
    } else { // spread: a ragged wet blot from under the seal's middle
      const k = closing ? 1 - easeOut(1 - m) : easeOut(m), sx = W - L.R * 0.55, sy = -L.R * 0.3, rmax = Math.hypot(W, H) * 1.08;
      if (k >= 1) P.stage.style.clipPath = 'none';
      else {
        const rad = rmax * k, n = 72, pts = [], t = k * 3;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const wob = 0.07 * Math.sin(a * 5 + 1.3 + t) + 0.05 * Math.sin(a * 11 + 4 * t) + 0.03 * Math.sin(a * 23 - 2 * t);
          pts.push(`${(sx + Math.cos(a) * rad * (1 + wob)).toFixed(1)}px ${(sy + Math.sin(a) * rad * (1 + wob)).toFixed(1)}px`);
        }
        P.stage.style.clipPath = `polygon(${pts.join(',')})`;
      }
    }
    root.style.filter = shadow(lift);
    // the rule
    const rp = P.rule.firstChild;
    if (rp) rp.setAttribute('stroke-dashoffset', String(1 - easeInOut(clamp((p - T.rule) / Math.max(0.01, T.ruleEnd - T.rule)))));
    // the ink: margin, entry, underlines; drawn only when it changes
    const it = Math.max(0, p - T.mg);
    if (force || it !== lastInk) {
      lastInk = it;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      if (mink) mink.draw(g, clamp(p - T.mg, 0, mink.duration), { ink: S.ink });
      if (p > T.ink) ink.draw(g, Math.min(ink.duration, p - T.ink), { ink: S.ink });
      if (S.underline) L.unders.forEach((un, i) => { const u = clamp((p - T.un - i * 0.3) / 0.26); if (u > 0) underline(un, easeInOut(u), i); });
    }
  }
  function underline(un, u, i) {
    const r = rng(41 + i * 7), x0 = un.x0 - 2, x1 = un.x1 + 1, len = (x1 - x0) * u, n = Math.max(2, Math.ceil(len / 4));
    g.save(); g.strokeStyle = S.ink; g.lineCap = 'round';
    let px = x0, py = un.y + (r() - 0.5) * 0.6;
    for (let k = 1; k <= n; k++) {
      const x = x0 + (len * k) / n, f = (x - x0) / (x1 - x0), y = un.y + Math.sin(f * 3.1 + i) * 0.7 - f * 1.2 + (r() - 0.5) * 0.3;
      g.lineWidth = 0.6 + 0.9 * Math.sin(Math.PI * clamp(f * 1.05)) ** 0.5 * L.s;
      g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y;
    }
    g.restore();
  }

  // ---------------------------------------------------------------- playing
  function speed() { // the timeline's pace here: closing runs the ink back in `unwrite` s, the leaf in `close` s
    const T = L.T;
    if (dir > 0) return 1;
    if (p > T.A) return (T.end - T.A) / Math.max(0.05, S.unwrite);
    if (p > T.M) return 1e3; // no pause on the way back
    return T.M / Math.max(0.05, S.close);
  }
  function tick(ms) {
    raf = 0;
    if (stopped || !L) return;
    const t = ms / 1000, dt = last ? Math.min(0.05, t - last) : 0; last = t;
    p = clamp(p + dir * dt * speed(), 0, L.T.end);
    if (dir > 0 && skipInk && p >= L.T.A) p = L.T.end; // opened again, already written
    render();
    if ((dir > 0 && p < L.T.end) || (dir < 0 && p > 0)) raf = win.requestAnimationFrame(tick);
    else { if (dir < 0) { root.classList.remove('show'); } dir = 0; last = 0; }
  }
  const play = () => { if (!raf) { last = 0; raf = win.requestAnimationFrame(tick); } };
  function open() {
    if (!L) return;
    win.clearTimeout(wait);
    seal?.setAttribute('aria-expanded', 'true');
    opened++;
    if (reduced) { p = L.T.end; dir = 0; render(true); return; } // reduced motion: there at once, already written
    skipInk = opened > 1 && S.again === 'written';
    const go = () => { dir = 1; fromFull = false; play(); };
    if (p === 0 && S.after > 0) wait = win.setTimeout(go, S.after * 1000); else go();
  }
  function close() {
    if (!L) return;
    win.clearTimeout(wait);
    seal?.setAttribute('aria-expanded', 'false');
    if (p === 0) return;
    if (reduced) { p = 0; dir = 0; render(true); root.classList.remove('show'); return; }
    fromFull = p >= L.T.M - 1e-6 || dir === 0; dir = -1; play();
  }
  const isOpen = () => dir > 0 || (dir === 0 && p > 0);
  const toggle = () => (isOpen() ? close() : open());

  // ---------------------------------------------------------------- the sun seal
  (async () => {
    const b = await fetch(new URL('../../fonts/hand/patrick-hand.json', import.meta.url)).then((r) => r.json());
    font = b;
    for (let i = 0; i < 600 && !stopped && !(seal = doc.querySelector(selector)); i++) await new Promise((r) => win.setTimeout(r, 100));
    if (!seal || stopped) return;
    tooth = win.getComputedStyle(seal.closest('.fc') || seal).getPropertyValue('--fc-tooth').trim();
    seal.setAttribute('aria-label', 'This month in Afghanistan');
    seal.setAttribute('aria-controls', root.id); seal.setAttribute('aria-expanded', 'false');
    // at rest: the month everyone knows, pencilled beside the seal (in place of Kabul's clock)
    const line = doc.querySelector('.fc-seal-line'); if (line) line.textContent = M.full;
    const say = seal.querySelector('.fc-say'); if (say) say.textContent = 'this month';
    on(seal, 'click', (e) => { e.stopPropagation(); toggle(); });
    on(doc, 'pointerdown', (e) => { if (isOpen() && !root.contains(e.target) && !seal.contains(e.target)) close(); }, true);
    on(doc, 'keydown', (e) => { if (e.key === 'Escape' && isOpen()) close(); });
    on(win, 'resize', () => win.requestAnimationFrame(layout));
    const mo = new win.MutationObserver(() => { if (html.classList.contains('zoomed') && isOpen()) close(); });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] }); cleanup.push(() => mo.disconnect());
    await doc.fonts?.ready;
    layout();
  })();

  return {
    S, M, get state() { return { p, dir, end: L?.T.end ?? 0, T: L?.T, open: isOpen() }; },
    open, close, toggle,
    replay() { win.clearTimeout(wait); p = 0; dir = 0; render(true); root.classList.remove('show'); opened = 0; open(); },
    scrub(v) { dir = 0; p = clamp(v, 0, L?.T.end ?? 0); render(true); },
    set(patch) { Object.assign(S, patch); const was = p, wasEnd = L?.T.end; layout(); if (L) { p = wasEnd && was >= wasEnd ? L.T.end : Math.min(was, L.T.end); render(true); } },
    stop() { stopped = true; win.clearTimeout(wait); if (raf) win.cancelAnimationFrame(raf); cleanup.forEach((f) => f()); root.remove(); style.remove(); },
  };
}
