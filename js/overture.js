// The overture: before the map, a traveller writes in their journal.
//
// Storyboard (2026-12-04): "FIELD NOTES FROM" is written (no underline — removed by the user),
// "AFGHANISTAN" is written large; it holds, then is rubbed out with an eraser, quickly (it used to fade). The journal entry writes
// itself, paragraph by paragraph, ending on two short lines. After a hold, an eraser rubs the whole page out,
// very fast; only on the clean sheet does the map start — it flies in from afar while its outline draws, and from
// there site.js plays the map's own opening, unchanged.
//
// The writing is real pen motion, not a mask. The journal: Tegaki (vendor/tegaki-1.1.0) draws each glyph stroke
// by stroke from the font's skeleton, with pen pressure, tapered ends and a little per-letter
// variation. The title (2026-12-05): the same strokes, but written by one scribbling hand (js/scribble.js — one pen,
// fast in mid-stroke and slow into corners, a slow wobble, every letter a little different; tuned by the user on
// spike/title-scribble.html); it leaves by being unwritten — the pen runs back over it. Font bundles live in
// fonts/hand/ (tools/hand-fonts.mjs).
//
// Everything is a pure function of one clock `t` (seconds), so the tuning panel (?tune,
// js/overture-tune.js) can scrub, pause and replay.
//
//   const ov = await createOverture({ root, stage, settings })
//   ov.play()          start the clock
//   ov.atHandoff       Promise — the story has reached its end; the clock waits there
//   ov.gate(t, p)      the clock waits at t (a still moment) until Promise p settles (the site: the written title waits
//                      while the folded letter is built — work that would hitch the title being unwritten); Skip opens it
//   ov.release()       fly the map in (the page is already erased) → Promise, resolves when the overture is gone
//   ov.skip()          straight to the hand-off (not wired to any input)
//   ov.skipOut()       the Skip button: the writing fades out, then straight to the hand-off (the map arrives as usual)
//
// journal: false (js/site-3d.js, 2026-12-12: the journal is a folded letter in the sky, js/map3d/letter-flight.js): only the
// ink drop and the title; the moment the title has been unwritten is the hand-off (no page, no eraser).

import { TegakiEngine, variationPlugin, taperPlugin, boilPlugin, glowPlugin } from '../vendor/tegaki-1.1.0/core/index.mjs';
import { createInkDrop } from './ink-drop.js';
import { buildScribble, measureLine } from './scribble.js';
import { createPeek } from './overture-peek.js';
import { createJournalCamera, inkFor } from './journal-camera.js';

export const OVERTURE_DEFAULTS = { // tuned by the user in the writing studio (2026-12-04)
  // the ink drop (js/ink-drop.js): ink covers the screen, a blot of paper opens and spreads, then the title is written.
  // Tried in the writing studio first; the user's settings from there (2026-12-04) switched it on for the real page.
  inkDrop: true, dropSeconds: 1.9, dropStart: 0.03, dropRough: 3, dropBoil: 1.6, dropOverlap: 1.8, dropColor: '#1c1a17',
  // the snow leopard easter egg (js/overture-peek.js): peeks up from behind "snow leopards" for a moment, then rubbed out
  peek: false, peekSize: 0.85, peekHold: 0.95, peekInk: 1,
  dropSoft: 1.4, dropWash: 0.6, dropTide: 0.5, dropBloom: 1.1, // watercolour: wet blurry front, pale wash, tide line, blooms (user: "watery and blurry", hard edges were "too harsh")
  // lettering
  titleFont: 'kalam', bodyFont: 'patrick-hand', // the user's picks on spike/fonts.html (2026-12-04); Reenie Beanie was too hard to read
  kickerSize: 34, titleSize: 118, bodySize: 29, lineHeight: 1.64, column: 580,
  kickerSpacing: -0.03, titleSpacing: -0.1, bodySpacing: 0.01, paraSpacing: 1.15, // letter spacing in em; paragraph gap in em
  kerning: false, // the fonts' own kerning pairs (HarfBuzz, vendor/harfbuzzjs — 430 KB, loaded only when on)
  ink: '#37332e',
  // the pen
  pressure: 0.6, taper: 0.18, variation: 1, slant: 3, boil: 0.2, bleed: 0.15,
  // timing (seconds)
  // the title: written by one scribbling hand in titleWrite seconds, holds, then leaves in titleLeaveIn — 'unwrite' (the pen
  // runs back over it, the user's pick 2026-12-05) or 'erase' (rubbed out, as before). (New names: settings saved for
  // Tegaki's title as titleSeconds / titleExit no longer apply.)
  titleWrite: 3.2, titleHold: 2.2, titleLeaveIn: 0.6, afterTitle: -0.15, titleLeave: 'unwrite',
  // afterTitle < 0: the journal starts before the title is quite gone — no blank sheet in between (user, 2026-12-05)
  // the hand (js/scribble.js SCRIBBLE_DEFAULTS), as the user tuned it on spike/title-scribble.html (2026-12-05)
  titleHand: { strokeTime: 0.12, tempo: 0.9, corner: 83, lift: 0.035, liftSpeed: 3200, wordPause: 0.06, linePause: 0.57,
    hairline: 0, wobble: 0.9, jitter: 1.2, slant: 3, overshoot: 0.4, thin: 0, pool: 0.12, weight: 1.25, nibs: 1, seed: 7 },
  bodySeconds: 52, // the whole entry at 1× speed, pauses not included
  // paragraph by paragraph: speedN = × the journal's pace; afterN = the pause after it (after6 = the hold on the last line)
  speed1: 0.95, after1: 1.4, speed2: 1.05, after2: 2.9, speed3: 1.15, after3: 2.1, // after2: "…started to slow down." — the hand slows too
  speed4: 1.05, after4: 2.7, speed5: 1, after5: 2.7, speed6: 1, after6: 3.8,  // after4: before "I never did find my snow leopard."
  sentencePause: 0.25, commaPause: 0.08, // inside a paragraph: the pen rests after a full stop / a comma
  glyphGap: 0.05, wordGap: 0.13,
  easing: 'expo', // how each stroke moves: see EASINGS
  overlap: 0, // 0 = one letter after another; up to 0.7 = the next letter starts before the last is finished (fluent, quick hand)
  // camera & paper
  drift: 0.2, push: 1.065, vignette: 0.2, // (the paper's grain is the map's sheet, js/map/paper.js)
  // the journal camera (js/journal-camera.js, picked on spike/journal-camera.html 2026-12-05): close on the entry, moving
  // down it paragraph by paragraph. On, it replaces the page's drift, pen-follow and lean-in (drift still sways the title).
  camera: true,
  // the eraser: once the last line has held, the whole page is rubbed out — very fast — and only then the map starts
  eraseSeconds: 0.7, afterErase: 0.8,
  journal: true, // false: no journal on the page (the folded letter carries it): the hand-off follows the title
  inkRes: 0, // × the screen's resolution for the writing's canvases; 0 = as sharp as the camera's close-up needs
  // the map arriving
  flyFrom: 0.4, flyTilt: 0, flySeconds: 2.8,
};

// the handwriting bundles (tools/hand-fonts.mjs), found from this module so any page can use them (spike/fonts.html)
export const HAND_FONTS = new URL('../fonts/hand/', import.meta.url);
const inkAlpha = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
// the pen: how the ink goes down (shared with the font specimen page)
export function penPlugins(S, bleedScale = 1) {
  // ink bleed: a faint halo of the ink soaking into the paper under each stroke, painted as it's written
  // (an SVG filter over the text did this too, but re-filtering every frame dropped playback to 6–15 fps)
  const glow = S.bleed > 0 && bleedScale > 0 ? [glowPlugin({ radius: +(0.045 * S.bleed * bleedScale).toFixed(4), color: inkAlpha(S.ink, 0.32) })] : [];
  return [
    variationPlugin({ amount: S.variation, slant: S.slant ?? 4 }), // no two letters alike: size, slant, drift, a slow warp
    ...(S.boil > 0 ? [boilPlugin({ amount: 0.012 * S.boil })] : []),
    ...glow,
    taperPlugin({ startLength: S.taper, endLength: S.taper * 1.4 }), // pen lands and lifts
  ];
}
// how a single stroke moves from start to end
export const EASINGS = {
  expo: { label: 'Flick (fast start, slow finish)', fn: (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)) },
  smooth: { label: 'Smooth (ease in and out)', fn: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2) },
  steady: { label: 'Steady (even speed)', fn: (t) => t },
  careful: { label: 'Careful (slow start)', fn: (t) => t * t },
};
// kerning: the fonts' own pair spacing needs text shaping (HarfBuzz) — loaded on first use only
let shaperReady = null;
function ensureShaper() {
  shaperReady ||= import('../vendor/tegaki-1.1.0/shaper-harfbuzz/index.mjs').then((m) => { TegakiEngine.registerShaper(m.default); return true; })
    .catch((err) => { console.warn('kerning unavailable (HarfBuzz did not load):', err); return false; });
  return shaperReady;
}
const fontCache = new Map();
export function loadHandFont(slug) {
  if (!fontCache.has(slug)) {
    fontCache.set(slug, fetch(new URL(`${slug}.json`, HAND_FONTS)).then((r) => r.json()).then(async (b) => {
      const bundle = { ...b, fontUrl: new URL(b.file, HAND_FONTS).href };
      await TegakiEngine.preload(bundle); // its first frame is drawn with the real font, never a fallback
      return bundle;
    }));
  }
  return fontCache.get(slug);
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = (x) => 1 - (1 - x) ** 3;
const easeInOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

// settings saved before the per-paragraph controls (2026-12-04) carry over
function migrate(o) {
  const m = { ...o }, legacy = { after1: 'paraPause', after2: 'slowPause', after3: 'paraPause', after4: 'endPause', after5: 'paraPause', after6: 'finalHold' };
  for (const [k, old] of Object.entries(legacy)) if (!(k in m) && old in o) m[k] = o[old];
  return m;
}

// where a writing engine is (its own time) at overture time t — it runs at e.speed, resting at e.holds (the pauses
// after full stops and commas); and the reverse, when it reaches engine time v
export function engineTime(e, t) {
  let left = t - e.at, prev = 0;
  if (left <= 0) return 0;
  for (const h of e.holds || []) {
    const run = (h.v - prev) / e.speed;
    if (left <= run) return Math.min(e.dur, prev + left * e.speed);
    left -= run; prev = h.v;
    if (left <= h.d) return h.v;
    left -= h.d;
  }
  return Math.min(e.dur, prev + left * e.speed);
}
const timeOf = (e, v) => e.at + v / e.speed + (e.holds || []).reduce((a, h) => a + (h.v < v ? h.d : 0), 0);
const spanOf = (e) => e.dur / e.speed + (e.holds || []).reduce((a, h) => a + h.d, 0);

export async function createOverture({ root, stage, settings = {} }) {
  let S = { ...OVERTURE_DEFAULTS, ...migrate(settings) };
  const cam = root.querySelector('.ov-cam');
  const titleEl = root.querySelector('.ov-title'), pageEl = root.querySelector('.ov-page');
  const kickEl = root.querySelector('.ov-kicker'), nameEl = root.querySelector('.ov-name');
  const paras = [...pageEl.querySelectorAll('p')];
  const loader = root.querySelector('.ov-loader');
  // the words live in the page markup (readable without the animation); the engines take them over
  const words = new Map([kickEl, nameEl, ...paras].map((el) => [el, el.textContent.trim()]));

  let engines = [], sched = null, built = 0;
  // the title is one canvas, written by the scribbling hand; the words stay in the markup for screen readers
  const titleInk = titleEl.appendChild(Object.assign(document.createElement('canvas'), { className: 'ov-title-ink' }));
  titleInk.setAttribute('aria-hidden', 'true');
  let hand = null; // { piece (buildScribble), M, w, h, dpr, last }
  const drop = createInkDrop(root);
  const peek = createPeek(pageEl, new URL('../img/snow-leopard.webp', import.meta.url).href);
  const camera = createJournalCamera({ root, cam, pageEl, engines: () => engines, settings: () => S, schedule: () => sched });
  drop.draw(0, 0, S); // covered from the first frame, before the fonts are in
  if (!S.inkDrop) drop.draw(1, 0, S);

  async function build() {
    const id = ++built;
    const [titleFont, bodyFont, shaper] = await Promise.all([loadHandFont(S.titleFont), loadHandFont(S.bodyFont), S.kerning ? ensureShaper() : false]);
    if (id !== built) return; // a newer build (panel change) superseded this one
    engines.forEach((e) => e.engine.destroy());
    root.style.setProperty('--ov-ink', S.ink);
    root.style.setProperty('--ov-kick', `${S.kickerSize}px`);
    root.style.setProperty('--ov-name', `${S.titleSize}px`);
    root.style.setProperty('--ov-body', `${S.bodySize}px`);
    root.style.setProperty('--ov-lh', S.lineHeight);
    root.style.setProperty('--ov-col', `${S.column}px`);
    root.style.setProperty('--ov-vig', S.vignette);
    root.style.setProperty('--ov-kick-ls', `${S.kickerSpacing}em`);
    root.style.setProperty('--ov-name-ls', `${S.titleSpacing}em`);
    root.style.setProperty('--ov-body-ls', `${S.bodySpacing}em`);
    root.style.setProperty('--ov-para', `${S.paraSpacing}em`);
    const timing = { glyphGap: S.glyphGap, wordGap: S.wordGap, lineGap: S.wordGap, strokeEasing: (EASINGS[S.easing] || EASINGS.expo).fn,
      ...(S.overlap > 0 ? { stagger: { advance: `${Math.round((1 - S.overlap) * 100)}%` } } : {}) };
    let retime = 0; // with kerning on, shaping finishes a moment later and can change the durations: schedule again
    const onChangeTimeline = () => { cancelAnimationFrame(retime); retime = requestAnimationFrame(() => { if (id !== built || !sched) return; for (const e of engines) e.dur = e.engine.duration; schedule(); render(clock.t, true); }); };
    const plugins = penPlugins(S);
    const mk = (el, font, seed) => {
      const host = el;
      el.textContent = '';
      const engine = new TegakiEngine(host, { text: words.get(el), font, time: 0, pressure: S.pressure, plugins, seed,
        timing, quality: { smoothing: true, pixelRatio: S.inkRes || (S.camera ? inkFor(camera.options.zoom) : 1) }, shaper: !!shaper, onChangeTimeline });
      return { el: host, engine, dur: engine.duration, last: -1, text: words.get(el) };
    };
    engines = S.journal ? paras.map((p, i) => mk(p, bodyFont, 20 + i)) : [];
    buildTitle(titleFont);
    await new Promise(requestAnimationFrame); // let them lay out
    for (const e of engines) e.dur = e.engine.duration;
    schedule();
    layout();
    snap = titleSnap = null;
    render(clock.t, true);
  }

  // ---- the title: both lines on one canvas, laid out as the markup's two lines were ----
  function buildTitle(font) {
    const ks = S.kickerSize, ns = S.titleSize, M = Math.ceil(ns * 0.6);
    const w = Math.ceil(Math.max(measureLine(words.get(kickEl), font, ks, S.kickerSpacing), measureLine(words.get(nameEl), font, ns, S.titleSpacing)));
    const h = Math.ceil(ks * 1.3 + ns * 0.9), dpr = Math.min(2, devicePixelRatio || 1);
    const piece = buildScribble([
      { text: words.get(kickEl), font, size: ks, x: M, y: M + ks * 0.82, spacing: S.kickerSpacing },
      { text: words.get(nameEl), font, size: ns, x: M - ns * 0.04, y: M + ks * 1.3 + ns * 0.74, spacing: S.titleSpacing },
    ], { ...S.titleHand, seconds: S.titleWrite });
    Object.assign(titleEl.style, { width: `${w}px`, height: `${h}px` });
    Object.assign(titleInk, { width: Math.ceil((w + 2 * M) * dpr), height: Math.ceil((h + 2 * M) * dpr) });
    Object.assign(titleInk.style, { left: `${-M}px`, top: `${-M}px`, width: `${w + 2 * M}px`, height: `${h + 2 * M}px` });
    hand = { piece, M, w, h, dpr, last: NaN };
  }
  function drawTitle(v, force) {
    if (!force && v === hand.last) return;
    hand.last = v;
    const g = titleInk.getContext('2d');
    g.setTransform(hand.dpr, 0, 0, hand.dpr, 0, 0);
    g.clearRect(0, 0, titleInk.width, titleInk.height);
    hand.piece.draw(g, v, { ink: S.ink });
  }

  // ---- the timeline: when each piece is written, at what pace ----
  function schedule() {
    const body = engines;
    // with the ink drop, the title starts as the blot finishes spreading (a little before, by dropOverlap)
    const dropDur = S.inkDrop ? S.dropSeconds : 0, titleAt = S.inkDrop ? Math.max(0, S.dropSeconds - S.dropOverlap) : 0;
    const titleDone = titleAt + hand.piece.duration;
    const exitAt = titleDone + S.titleHold;
    if (!S.journal) { // the title alone: the hand-off as soon as it has been unwritten
      const handoff = exitAt + S.titleLeaveIn + 0.1;
      sched = { paraAt: [], peekAt: null, dropDur, titleAt, titleDone, exitAt, pageAt: Infinity, endAt: Infinity, eraseAt: Infinity, eraseDur: S.eraseSeconds, handoff, end: handoff + S.flySeconds };
      return;
    }
    const bodyRaw = body.reduce((a, e) => a + e.dur, 0);
    const bodySpeed = bodyRaw / Math.max(1, S.bodySeconds);
    let t = exitAt + S.titleLeaveIn + S.afterTitle;
    const pageAt = t;
    body.forEach((e, i) => {
      e.at = t; e.speed = bodySpeed * (S[`speed${i + 1}`] ?? 1);
      // the pen rests after each full stop and comma inside the paragraph (not after its last mark)
      const marks = e.engine.timeline.entries.filter((x) => /[.!?,;:]/.test(x.char));
      e.holds = marks.map((x) => ({ v: x.offset + x.duration, d: x.char === ',' || x.char === ';' || x.char === ':' ? S.commaPause : S.sentencePause }))
        .filter((h) => h.d > 0 && h.v < e.dur - 0.05).sort((a, b) => a.v - b.v);
      t += spanOf(e) + (i < body.length - 1 ? (S[`after${i + 1}`] ?? 0.7) : 0);
    });
    const eraseAt = t + (S[`after${body.length}`] ?? 2.6); // the hold on the last line
    const handoff = eraseAt + S.eraseSeconds + S.afterErase; // the map only starts on a clean sheet
    const endAt = body[body.length - 2].at; // "I never did find my snow leopard."
    peek.find(engines); peek.reset();
    sched = { paraAt: body.map((e) => e.at), peekAt: peek.timing(timeOf), dropDur, titleAt, titleDone, exitAt, pageAt, endAt, eraseAt, eraseDur: S.eraseSeconds, handoff, end: handoff + S.flySeconds };
  }


  // ---- the eraser ----
  // The finished page is copied onto one canvas (each paragraph is its own Tegaki canvas), then an eraser is
  // scrubbed across it, top to bottom, in quick overlapping zig-zags that cut the ink out (destination-out).
  // Rough-edged: a few offset passes of slightly different widths, so it clears unevenly and then fully.
  // A pure function of the clock, like everything else here: scrubbing back simply redraws.
  // The title gets the same treatment when it leaves: rubbed out in a few broad strokes (its own copy and path).
  let snap = null, titleSnap = null;
  const eraserFor = (host) => host.appendChild(Object.assign(document.createElement('canvas'), { className: 'ov-erase' }));
  const eraseCanvas = eraserFor(pageEl), titleErase = eraserFor(titleEl);
  function snapshot(host = pageEl, canvases = 'p canvas', lh = S.bodySize * S.lineHeight, target = eraseCanvas, M = 40) {
    const dpr = Math.min(2, devicePixelRatio || 1); // a margin: strokes overhang their boxes
    const prev = host.style.transform; host.style.transform = 'none'; // measure in the box's own (unscaled) space
    const pr = host.getBoundingClientRect(), W = host.offsetWidth, H = host.offsetHeight, k = pr.width / W || 1; // k: the camera's zoom
    const c = Object.assign(document.createElement('canvas'), { width: Math.ceil((W + 2 * M) * dpr), height: Math.ceil((H + 2 * M) * dpr) });
    const g = c.getContext('2d');
    for (const cv of host.querySelectorAll(canvases)) {
      const r = cv.getBoundingClientRect();
      if (r.width && r.height) g.drawImage(cv, ((r.left - pr.left) / k + M) * dpr, ((r.top - pr.top) / k + M) * dpr, (r.width / k) * dpr, (r.height / k) * dpr);
    }
    host.style.transform = prev;
    Object.assign(target, { width: c.width, height: c.height });
    Object.assign(target.style, { left: `${-M}px`, top: `${-M}px`, width: `${W + 2 * M}px`, height: `${H + 2 * M}px` });
    // the eraser's path: sweeps left ↔ right, each a little lower, overlapping, a hand in a hurry
    const wide = lh * 1.35, step = lh * 0.62;
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pts = [];
    for (let y = -lh * 0.2, k = 0; y < H + lh * 0.9; y += step, k++) {
      const l = -wide * 0.4 + rnd() * 18, r = W + wide * 0.4 - rnd() * 18;
      pts.push(k % 2 ? [r, y + (rnd() - 0.5) * 6] : [l, y + (rnd() - 0.5) * 6]);
      pts.push(k % 2 ? [l, y + step * 0.5 + (rnd() - 0.5) * 6] : [r, y + step * 0.5 + (rnd() - 0.5) * 6]);
    }
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { c, M, dpr, pts, len, wide, target };
  }
  function drawErase(p, sn = snap) {
    const { c, M, dpr, pts, len, wide, target } = sn, g = target.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'copy'; g.drawImage(c, 0, 0);
    if (p <= 0) return;
    g.globalCompositeOperation = 'destination-out';
    g.setTransform(dpr, 0, 0, dpr, M * dpr, M * dpr);
    g.lineCap = g.lineJoin = 'round';
    const upto = p * len[len.length - 1];
    for (const [w, off, a] of [[wide, 0, 0.75], [wide * 0.8, wide * 0.14, 0.9], [wide * 0.85, -wide * 0.12, 0.9], [wide * 0.6, 0, 1]]) {
      g.lineWidth = w; g.globalAlpha = a; g.beginPath();
      g.moveTo(pts[0][0], pts[0][1] + off);
      for (let i = 1; i < pts.length; i++) {
        if (len[i] <= upto) { g.lineTo(pts[i][0], pts[i][1] + off); continue; }
        const f = (upto - len[i - 1]) / (len[i] - len[i - 1]);
        g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f + off);
        break;
      }
      g.stroke();
    }
    if (p >= 1) { g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, target.width, target.height); } // nothing left
  }

  // ---- where things sit: title centred; the page a column a little left of centre, vertically centred ----
  let pageGeo = null;
  function layout() {
    const vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight; // the studio page docks a panel beside it
    titleEl.style.left = `${Math.round((vw - hand.w) / 2 - vw * 0.02)}px`;
    titleEl.style.top = `${Math.round((vh - titleEl.offsetHeight) / 2 - vh * 0.03)}px`;
    // the whole entry must fit on the sheet with a margin (the storyboard's frames): scale it down if it doesn't
    const ph = pageEl.offsetHeight, pw = pageEl.offsetWidth;
    const fit = Math.min(1, (vh * 0.76) / ph, (vw * 0.84) / pw);
    pageEl.style.left = `${Math.round((vw - pw) / 2 - vw * 0.03)}px`;
    pageEl.style.top = `${Math.round((vh - ph) / 2)}px`;
    pageGeo = { h: ph, fit, paras: engines.map((e) => ({ y: e.el.offsetTop, h: e.el.offsetHeight })) };
  }
  addEventListener('resize', () => { if (sched) { snap = titleSnap = null; peek.reset(); layout(); render(clock.t, true); } });

  // where the pen is on the page (css px from the page top) at time t — line by line, from progress
  function penY(t) {
    const body = engines;
    let y = pageGeo.paras[0].y;
    body.forEach((e, i) => {
      const p = clamp(engineTime(e, t) / e.dur);
      if (t >= e.at) y = pageGeo.paras[i].y + pageGeo.paras[i].h * p;
    });
    return y;
  }

  // ---- one frame ----
  const vignette = root.querySelector('.ov-vignette');
  function render(t, force = false) {
    if (!sched) return;
    const s = sched;
    // the ink drop opening onto the paper
    drop.draw(s.dropDur ? clamp(t / s.dropDur) : 1, t, S);
    peek.draw(t, S);
    // the writing: each engine runs on its own share of the clock
    for (const e of engines) {
      const v = clamp(engineTime(e, t), 0, e.dur);
      if (force || Math.abs(v - e.last) > 1e-4) { e.engine.update({ time: v }); e.last = v; }
    }

    // title: written by the scribbling hand, a slow lean in while written and held; then it leaves — unwritten (the
    // pen runs back over it) or rubbed out with quick eraser strokes; never a fade
    const tx = clamp((t - s.exitAt) / S.titleLeaveIn), unwrite = S.titleLeave !== 'erase';
    drawTitle(unwrite && t > s.exitAt ? hand.piece.duration * (1 - tx ** 0.8) : clamp(t - s.titleAt, -1, hand.piece.duration), force);
    const tPush = 1 + 0.025 * S.drift * easeInOut(clamp((t - s.titleAt) / (s.exitAt - s.titleAt)));
    titleEl.style.transform = `scale(${tPush.toFixed(4)}) rotate(-1.2deg)`;
    const rubbing = !unwrite && t >= s.exitAt;
    if (rubbing && !titleSnap) titleSnap = snapshot(titleEl, '.ov-title-ink', S.titleSize * 0.5, titleErase, Math.ceil(S.titleSize * 0.6));
    titleEl.classList.toggle('erasing', rubbing);
    if (rubbing) drawErase(tx, titleSnap);
    titleEl.style.visibility = tx >= 1 ? 'hidden' : '';

    // the page: drifts slowly, follows the pen down the page, leans in a little as the entry goes on
    const inPage = t >= s.pageAt - 0.2;
    pageEl.style.visibility = inPage ? '' : 'hidden';
    if (inPage) {
      const k = clamp((t - s.pageAt) / (s.handoff - s.pageAt));
      // the pen's height, averaged over the last ~1.5 s: a camera operator following, not a tracker
      // (with the journal camera on, the camera does all of this: the page itself only settles)
      const drift = S.camera ? 0 : S.drift;
      let avg = 0; if (drift) { for (let i = 0; i < 6; i++) avg += penY(t - i * 0.3); avg /= 6; }
      const follow = drift ? (pageGeo.h / 2 - avg) * 0.1 * drift * pageGeo.fit : 0;
      const scale = pageGeo.fit * (1 + (S.camera ? 0 : S.push - 1) * easeInOut(k));
      const dx = Math.sin(t * 0.11) * 5 * drift, rot = -0.6 + 0.35 * Math.sin(t * 0.05) * drift;
      const settle = easeOut(clamp((t - s.pageAt + 0.2) / 1.2)); // the page eases into place as the first words go down
      pageEl.style.transform = `translate(${dx.toFixed(2)}px, ${(follow + (1 - settle) * 10).toFixed(2)}px) scale(${scale.toFixed(4)}) rotate(${rot.toFixed(3)}deg)`;
      // the eraser: the whole page rubbed out, fast — the map waits for a clean sheet
      const erasing = t >= s.eraseAt;
      if (erasing && !snap) snap = snapshot();
      pageEl.classList.toggle('erasing', erasing);
      if (erasing) drawErase(clamp((t - s.eraseAt) / s.eraseDur));
    }
    if (S.camera && inPage) camera.shoot(t); else camera.reset();
    // paper and vignette lift away so the map's own sheet takes over
    const h = clamp((t - s.handoff) / 0.7);
    root.style.setProperty('--ov-bg', (1 - easeInOut(h)).toFixed(3));
    vignette.style.opacity = (1 - easeInOut(clamp((t - s.handoff) / S.flySeconds))).toFixed(3);
    // the map flies in from afar — a drone heading into the sheet (site.js starts its drawing at the hand-off)
    if (stage && t >= s.handoff) {
      const f = easeOut(clamp((t - s.handoff) / S.flySeconds));
      const sc = S.flyFrom + (1 - S.flyFrom) * f, tilt = S.flyTilt * (1 - f);
      stage.style.transform = f >= 1 ? '' : `perspective(1400px) rotateX(${tilt.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    } else if (stage) stage.style.transform = `scale(${S.flyFrom})`;
  }

  // ---- the clock ----
  const clock = { t: 0, playing: false, held: false, last: 0, rate: 1 }; // rate: playback speed (spike pages)
  let handoffResolve, released = false, releaseResolve, raf = 0, holdSince = 0, gate = null;
  const atHandoff = new Promise((r) => { handoffResolve = r; });
  const done = new Promise((r) => { releaseResolve = r; });
  function tick(now) {
    raf = 0;
    if (!clock.playing) return;
    const dt = Math.min(0.1, (now - clock.last) / 1000) * clock.rate; clock.last = now;
    let t = clock.t + dt;
    if (gate && t >= gate.at && clock.t <= gate.at + 1e-6) { // held at the gate: the same small pencil line after a moment
      t = gate.at; holdSince ||= now;
      loader.classList.toggle('on', !!stage && now - holdSince > 900);
    }
    if (!released && t >= sched.handoff) {
      t = sched.handoff; handoffResolve();
      // waiting on the map: after a moment, the small pencil line says it's still coming
      holdSince ||= now;
      loader.classList.toggle('on', !!stage && now - holdSince > 900); // (the studio has no map: nothing to wait for)
    }
    clock.t = t;
    render(t);
    if (released && t >= sched.end) { finish(); return; }
    raf = requestAnimationFrame(tick);
  }
  function play() { if (clock.playing) return; clock.playing = true; clock.last = performance.now(); raf ||= requestAnimationFrame(tick); }
  function pause() { clock.playing = false; }
  function seek(t) { clock.t = clamp(t, 0, released ? sched.end : sched.handoff); render(clock.t, true); }
  function finish() {
    clock.playing = false;
    if (stage) stage.style.transform = '';
    root.hidden = true;
    engines.forEach((e) => e.engine.destroy());
    releaseResolve();
  }
  let stopAtEnd = false, pendingRelease = false;
  function release() {
    if (stopAtEnd) { pendingRelease = true; return done; } // the tuning panel is holding the last line
    if (!released) { released = true; loader.classList.remove('on'); if (clock.t < sched.handoff) clock.t = sched.handoff; play(); }
    return done;
  }
  // the Skip button: the writing fades away, then the clock jumps to the hand-off — from there the map
  // arrives exactly as it does after the last line (fly-in, then site.js draws it)
  let skipping = false;
  function skipOut(ms = 600) {
    if (skipping || released || !sched || clock.t >= sched.handoff) return;
    skipping = true;
    cam.style.transition = `opacity ${ms}ms ease`; cam.style.opacity = '0';
    setTimeout(() => { skip(); cam.style.transition = cam.style.opacity = ''; play(); }, ms);
  }
  function openGate() { if (!gate) return; gate = null; holdSince = 0; loader.classList.remove('on'); }
  function skip() { openGate(); if (!released && sched && clock.t < sched.handoff) { clock.t = sched.handoff; render(clock.t, true); } }

  await build();
  root.classList.add('ov-live'); // the words are pen engines now: the page may show (css/overture.css)
  return {
    play, pause, seek, skip, skipOut, release, atHandoff, done,
    gate(at, p) { if (clock.t > at) return; const g = (gate = { at }); Promise.resolve(p).finally(() => { if (gate === g) openGate(); }); },
    get t() { return clock.t; }, get schedule() { return sched; }, get playing() { return clock.playing; }, get released() { return released; },
    get settings() { return S; },
    get rate() { return clock.rate; }, set rate(v) { clock.rate = v; },
    camera, // the journal camera (spike/journal-camera.html sets it live)
    get engines() { return engines; }, // each paragraph's writing engine + when it runs (at, speed, holds) — spike/journal-camera.html
    get paragraphs() { return paras.map((p) => words.get(p)); },
    // pace readouts for the panels: letters written per second
    get pace() {
      if (!sched) return null;
      const n = (els) => els.reduce((a, el) => a + words.get(el).replace(/\s/g, '').length, 0), body = engines;
      const out = { title: n([kickEl, nameEl]) / (sched.titleDone - sched.titleAt), body: n(paras) / body.reduce((a, e) => a + e.dur / e.speed, 0) };
      body.forEach((e, i) => { out[`p${i + 1}`] = spanOf(e); }); // seconds each paragraph takes, its pauses included
      return out;
    },
    async set(next) { S = { ...S, ...migrate(next) }; await build(); }, // the tuning panel
    hold(t) { pause(); seek(t); }, // ?ot= — a still frame for screenshots
    get stopAtEnd() { return stopAtEnd; },
    set stopAtEnd(v) { stopAtEnd = v; if (!v && pendingRelease) { pendingRelease = false; release(); } },
  };
}
