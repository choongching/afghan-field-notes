// The site with the 3D map (index.html, the front page): the same story as the flat map (flat.html), with the paper relief of js/map3d/paper-map.js
// (tuned on spike/paper-afghanistan.html) where the flat Leaflet sheet was.
//   preloader / overture (the handwritten title; no Skip since 2026-12-12) → the sky: the journal as a folded letter flies in, opens, waits
//   for "continue", folds; the camera sinks through the clouds and lands on the flat sheet (js/map3d/letter-flight.js,
//   2026-12-12, the user's picks on spike/paper-fold.html + spike/cloud-descent.html) → the map's own opening (the land
//   rises, rivers, pencil mountains, names, then the stacks pop up as a trail out of Kabul: js/map3d/stacks.js) → the
//   frame closes in, the seals settle, the music is cued.
//   ?journal = the journal written on the page as before (then the map flies in and its own camera dollies in).
// The paper grain lies over the story and lifts away as the map flies in (over a moving 3D table it would swim).
// The opening is the Preface (js/map3d/preface.js, the user's pick on spike/preface.html; the default since 2026-12-12).
// ?nopreface = the old opening (the ink drop, the title on its paper page, then the letter); so do the spikes' ?sky= / ?entry=.
// Flags as the site: ?nooverture · ?still (no motion) · ?nomusic · ?noframe · ?ot= · ?tune · ?paper
// · ?eager (draw every frame, even at rest: to tell a drawing bug from the engine's at-rest skipping)
import { rng } from './engine.js';
import { brush } from './map/pencil.js';
import { createLightbox } from './map/photos.js';
import { mountAlmanac } from './map/almanac.js';
import { mountPaper } from './map/paper.js';
import { mountFrame } from './map/deco-frame.js';
import { mountControls } from './map/frame-controls.js';
import { mountMusic } from './music.js';
import { track } from './analytics.js';
import { createOpeningSky, readSky } from './map3d/opening-sky.js';
import { readEntry, ENTRY_DEFAULTS } from './map3d/letter-entry.js';
// (the 3D engine itself, js/map3d/, is imported below by load3d(): the story must not wait for three.js)

// No WebGL 2 (an old machine, a blocked or missing GPU) or the 3D map fails to start: the flat sketch map instead, with
// the same flags (the user's call, 2026-12-11). Checked first, so the story never starts here and then jumps.
// The flat map lives at flat.html since the 3D map became the front page (2026-12-11).
const FLAT_PAGE = './flat.html';
const toFlat = (why) => { console.warn(`3D map unavailable (${why}): the flat map instead`); location.replace(FLAT_PAGE + location.search + location.hash); return new Promise(() => {}); };
const canGL = (() => { try { const g = document.createElement('canvas').getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } })();
if (!canGL) await toFlat('no WebGL 2');

const html = document.documentElement;
const qs = new URLSearchParams(location.search);
const paper = mountPaper({ tune: qs.has('paper') });
const border = qs.has('noframe') ? null : mountFrame(document);
paper.ready.then(() => border?.render());
const still = qs.has('still');
if (still) html.classList.add('still');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || still;
const saveData = navigator.connection?.saveData === true;
const withOpening = !reduced && !saveData;
if (withOpening) html.classList.add('opening');
const music = !still && !qs.has('nomusic') ? mountMusic(document.getElementById('music')) : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = performance.now();
const preload = document.getElementById('preload');
if (still) preload.hidden = true;

// ---- the overture (js/overture.js), as on index.html ----
const tune = qs.has('tune');
const overtureHold = qs.has('ot') ? +qs.get('ot') : null;
const withOverture = withOpening && !qs.has('nooverture');
const LETTER = withOverture && !qs.has('journal'); // the journal as the folded letter in the sky (else: on the page, as before)
let flight = null; // js/map3d/letter-flight.js, once the map is built
let builtResolve; const letterBuilt = new Promise((r) => { builtResolve = r; }); // the written title waits on it (no hitch as it is unwritten)
const overtureEl = document.getElementById('overture');
const stage = document.getElementById('map');
// the seam between the title and the sky (js/map3d/opening-sky.js; tuned on spike/opening-sky.html, which passes ?sky=)
const SKY = LETTER ? createOpeningSky(readSky(qs), { html, overtureEl }) : null;
SKY?.mount();
// the title written in the sky itself, in the letter's scene (?entry title 'sky' | 'card': spike/letter-entry.html,
// js/map3d/sky-title.js): no ink drop, no paper page, no picture flying in (the user, 2026-12-12: "remove this ink drop
// effect entirely, just make the sky scene appear then the big title comes in"). The screen waits in the sky's own colour
// while the sky is built; the clouds come up out of it; then the hand writes the title in the sky. The title's own canvas
// is the texture; its page stays out of sight.
const ENTRY = LETTER ? readEntry(qs) : null;
const TITLE_SKY = !!ENTRY?.title && ENTRY.title !== 'page';
let skyUpResolve; const skyUp = new Promise((r) => { skyUpResolve = r; });
if (TITLE_SKY) { overtureEl.classList.add('title-sky'); html.classList.add('title-sky'); }
const SKY_APPEARS = 1.4; // s the clouds take to come up out of the sky's colour (css: .ov.title-sky.sky-in)
// The Preface (the user's pick on spike/preface.html, B · crane straight down with their settings, 2026-12-12; the default since
// the same day, the user's yes; ?nopreface, ?sky=, ?entry=, ?journal = the old overture): the overture's place is taken by js/map3d/preface.js, its own small scene on its own canvas over the page —
// the title written in the sky by the hand and left hanging, the camera away down through the clouds to the folded
// letter, which opens, waits for "continue", folds, and the camera sinks into the sea of cloud under it. There, inside
// the cloud, the map's own flight takes over (js/map3d/letter-flight.js, start({ inCloud }): no letter, the camera
// already on its way down through the map's clouds) and the Preface's canvas melts away over it; then the map as ever.
// No ink drop, no paper page. The map is built while the open letter is read (the camera holds still there).
let PREFACE = LETTER && !qs.has('nopreface') && !qs.has('sky') && !qs.has('entry');
let pf = null, prefaceCanvas = null;
const PREFACE_IN_CLOUD = 0.8; // the map's flight starts with the camera this far above (+) the top of its clouds (its layers pass, then part)
const PREFACE_HANDOVER = -1; // s from the Preface's end (the camera sunk into its sea of cloud, a whiteout) that the map's flight takes over
// the land rises as the clouds part, not once the camera has landed (the user, 2026-12-13: "a blank state interval before
// contour rises up … the moment camera lands or, about to land, just trigger the contour rising part"): it rose on
// landing over 2.8 s, after ≈ 1.6 s of flat land in clear air and a slow ease-in; the frame, seals and title come with it.
// ?rise=at,dur tunes it (at: s from landing, − = before; dur: s the land takes to rise)
const [PREFACE_RISE_AT, PREFACE_RISE_DUR] = (() => { const v = (qs.get('rise') || '').split(',').map(Number); return [Number.isFinite(v[0]) && qs.get('rise') ? v[0] : -1.8, v[1] > 0 ? v[1] : 2]; })();
if (PREFACE) html.classList.add('preface', 'no-grain'); // (no-grain: the page's paper grain never shows, index.html)
const overtureReady = withOverture ? (PREFACE ? startPreface() : Promise.resolve(false)).then((had) => (had ? null : startOverture())).catch((err) => {
  console.error(err);
  overtureEl.hidden = true; preload.hidden = false;
  return null;
}) : Promise.resolve(null);

// ---- the 3D engine and its inputs, on their own ----
// three.js is ≈ 2 MB: imported with this file, the whole story waited for it (slow 4G: the overture started at 19 s, the flat
// map's at 6 s). Now the story starts on its own and the engine + the map's data are fetched once it plays (without the
// overture: at once; reduced motion also has them preloaded in 3d.html). The map is still built ~9 s in, as before.
let engine3d = null;
function load3d() {
  if (engine3d) return engine3d;
  const inputs = [['./data/afg-elevation.json', 'fetch'], ['./data/afghanistan.json', 'fetch'], ['./data/afg-provinces.json', 'fetch'],
    ...['outline', 'water', 'relief', 'marks'].map((p) => [`./tiles/intro/${p}.webp`, 'image'])];
  for (const [href, as] of inputs) { // the engine's own fetches then find them on their way (as a preload in the page would)
    const had = document.head.querySelector(`link[rel=preload][href="${href}"]`);
    if (had && (!had.media || matchMedia(had.media).matches)) continue;
    const l = document.createElement('link'); l.rel = 'preload'; l.href = href; l.as = as; if (as === 'fetch') l.crossOrigin = 'anonymous';
    document.head.append(l);
  }
  if (LETTER) import('./map3d/letter-flight.js').catch(() => {}); // the letter + the clouds: fetched alongside the engine (used once it is built)
  return (engine3d = Promise.all([import('./map3d/paper-map.js'), import('./map3d/stacks.js'), import('./map3d/surround.js'), import('./map3d/seal-face.js')]));
}
if (withOverture) overtureReady.then(() => load3d()); else load3d();
if (music && !saveData) overtureReady.then((ov) => setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => music.prepare(), { timeout: 3000 }), ov || pf ? 8000 : 0));
async function startOverture() {
  overtureEl.hidden = false; preload.hidden = true;
  let saved = {};
  if (tune) try { saved = JSON.parse(localStorage.getItem('fieldnotes-overture') || '{}'); } catch {}
  const { createOverture } = await import('./overture.js');
  const [ov] = await Promise.all([createOverture({ root: overtureEl, stage, settings: LETTER ? { ...saved, journal: false, ...SKY.overture, ...(TITLE_SKY ? { flyFrom: 1, flyTilt: 0, inkDrop: false, titleLeaveIn: ENTRY.titleLeave ?? ENTRY_DEFAULTS.titleLeave, ...(ENTRY.titleHold != null ? { titleHold: ENTRY.titleHold } : {}) } : {}) } : saved }), paper.ready]);
  const go = () => ov.play(); // (no Skip: the user's call, 2026-12-12 — the story plays, and waits for "continue")
  // the written title waits for the letter (and, the sky behind it, for the page to have lifted off the sky, and a breath)
  const skyBehind = () => (SKY?.early ? sleep((SKY.S.pageLift + SKY.S.behindHold) * 1000) : null);
  // (the title in the sky: the clock waits at 0 until the sky is there and its clouds have come up, and a breath)
  if (TITLE_SKY && overtureHold === null && ov.schedule) ov.gate(0, Promise.race([skyUp.then(() => { overtureEl.classList.add('sky-in'); return sleep(SKY_APPEARS * 1000 + 400); }), sleep(30000)]));
  else if (LETTER && overtureHold === null && ov.schedule) ov.gate(ov.schedule.exitAt, Promise.race([letterBuilt.then(skyBehind), sleep(20000)]));
  if (overtureHold !== null) ov.hold(overtureHold);
  else if (!document.hidden) go();
  else addEventListener('visibilitychange', go, { once: true });
  if (tune) import('./overture-tune.js').then((m) => m.mountTune(ov));
  window.__overture = ov;
  return ov;
}
async function startPreface() { // true: the Preface plays; false: it failed (the overture instead)
  preload.hidden = true;
  try {
    const { createPreface } = await import('./map3d/preface.js');
    prefaceCanvas = Object.assign(document.createElement('canvas'), { id: 'preface' }); prefaceCanvas.setAttribute('aria-hidden', 'true');
    document.body.append(prefaceCanvas);
    const host = Object.assign(document.createElement('div'), { id: 'prefaceLetter' }); host.setAttribute('aria-hidden', 'true'); document.body.append(host);
    const paras = [...overtureEl.querySelectorAll('.ov-page p')].map((p) => p.textContent.trim()).filter(Boolean);
    pf = await createPreface({ canvas: prefaceCanvas, paras, host });
    if (document.hidden) { pf.playing = false; addEventListener('visibilitychange', () => { pf.playing = true; }, { once: true }); }
    window.__preface = pf;
    return true;
  } catch (err) {
    console.error('the Preface:', err);
    prefaceCanvas?.remove(); pf = null; PREFACE = false; html.classList.remove('preface', 'no-grain');
    return false;
  }
}
// resolves once the Preface's clock has passed the moment key of pf.T() (+ lead s), or after cap ms
const prefaceAt = (key, lead = 0, cap = Infinity) => new Promise((ok) => {
  const t0 = performance.now();
  const look = () => (!pf || pf.t >= pf.T()[key] + lead || performance.now() - t0 > cap ? ok() : requestAnimationFrame(look));
  look();
});
// the music with the letter (the user, 2026-12-13: "play after 'Continue' finished appear on the paper"): once "continue"
// is written it fades in, if the browser allows sound yet (the visitor has clicked); else on the click on "continue"
// (browsers play nothing before a first click). Its ♪ seal comes later with the frame, as ever.
if (music && PREFACE) overtureReady.then(() => {
  // the click on "continue" itself starts it, inside the gesture (the poll below is the fallback)
  pf?.ask?.el?.addEventListener('click', () => music.early());
  let written = false;
  const look = () => {
    if (!pf) return;
    if (!written && (pf.ask?.state.k >= 1 || pf.t > pf.T().holdEnd)) { written = true; music.early(); }
    if (written && !pf.waiting) { music.early(); return; } // "continue" pressed: the click allows it now
    requestAnimationFrame(look);
  };
  look();
});
// analytics (js/analytics.js): the visitor read the letter through and went on to the map
if (PREFACE) overtureReady.then(() => pf?.ask?.el?.addEventListener('click', () => track('letter continued'), { once: true }));
Promise.race([document.fonts.load('30px "Architects Daughter"'), sleep(500)]).then(() => preload.classList.add('fonts-in'));

// ---- the 3D map ----
// Built behind the story, but not while the ink drop and the title are written (they want the frames to themselves):
// it waits ~9 s into the overture (or the hand-off, whichever is first). Without the overture: at once.
const lightbox = createLightbox({ reduced });
// (the letter needs the map at the hand-off, right after the title: it is built once the title is written, while it holds)
// (the sky behind the title, SKY.early, comes up under it as it holds: built while it is written, the build's hitches
// showed in the pen strokes, 84–119 ms frames)
const buildAfter = withOverture && PREFACE ? overtureReady.then(() => (pf ? prefaceAt('openEnd', 0.3, 40000) : null)) // the Preface: once its letter is open
  : withOverture && TITLE_SKY ? overtureReady // the sky first: the title is written in it
  : withOverture
  ? overtureReady.then((ov) => ov && overtureHold === null ? Promise.race([sleep(LETTER ? (ov.schedule?.titleDone ?? 4) * 1000 : 9000), ov.atHandoff]) : null)
  : Promise.resolve();
let stacks = null; // js/map3d/stacks.js, mounted once the map is built
const mapReady = buildAfter.then(() => load3d()).then(([{ createPaperMap }]) => createPaperMap({
  canvas: document.getElementById('gl'), names: document.getElementById('names'), base: './', still: reduced, takeOver: false, lazy: !qs.has('eager'),
  settings: { stacks: 0 }, // the engine's own flat piles off: the stacks are js/map3d/stacks.js (the user's pick, "Pop-up")
  // the page's own layers take Esc first: the photos held up close, then an open stop list in the frame's tablet, then an open stack
  escOk: () => !html.classList.contains('rr-reading') && !document.querySelector('.pp-lightbox:not([hidden])') && !document.querySelector('.fc-slip-w.list.open') && (stacks?.escOk() ?? true),
  dblOk: (e) => stacks?.dblOk(e) ?? true, // a double click on the land zooms in there (not on a stack, not while one is open)
  avoid: () => (stacks ? keepOut().concat(stacks.rects()) : keepOut()),
}));
// the names keep off the page's lettering and the frame's band and seals (measured at most twice a second)
let keepRects = [], keptAt = 0;
function keepOut() {
  const now = performance.now();
  if (now - keptAt < 500) return keepRects;
  keptAt = now;
  const W = innerWidth, H = innerHeight, b = parseFloat(getComputedStyle(html).getPropertyValue('--df-i')) || 0;
  keepRects = [[-1e4, -1e4, W + 1e4, b], [-1e4, H - b, W + 1e4, H + 1e4], [-1e4, -1e4, b, H + 1e4], [W - b, -1e4, W + 1e4, H + 1e4]];
  for (const el of document.querySelectorAll('.title-block, #hint, .fc-seal, .fc-seal-line, .fc-top')) {
    if (getComputedStyle(el).opacity < 0.05) continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.height) keepRects.push([r.left - 6, r.top - 4, r.right + 6, r.bottom + 4]);
  }
  return keepRects;
}
const pm = await mapReady.catch((err) => toFlat(err?.message || err));
window.__paper = pm; // for testing
// the photo stacks (B · Pop-up, picked on spike/photo-stacks-3d.html): a click goes straight to the close-up (the lightbox)
const [, { mountStacks }] = await load3d();
stacks = await mountStacks(pm, { lightbox, base: './', arriving: withOpening, reduced });
window.__stacks = stacks;
// the table round the country: coastal hatching, a soft shadow, the neighbours, a graticule (js/map3d/surround.js, the user's
// pick on spike/map-surround.html, 2026-12-11). Built in slices behind the story; a failure leaves the bare table.
const [, , { mountSurround }] = await load3d();
window.__surround = await mountSurround(pm).catch((err) => { console.warn('the table round the map:', err); return null; });
await pm.warm(); // shaders and textures ready before the first frame, without stalling the story
// the sun seal's face: the sun and moon as engraved spheres, chosen by the real sun over Afghanistan (js/map3d/seal-face.js,
// the user's pick on spike/seal-faces.html, 2026-12-11). It waits for the frame controls' sun seal and draws inside its ring.
const [, , , { mountSealFace }] = await load3d();
try { window.__sealFace = mountSealFace(window, undefined, { reduced }); } catch (err) { console.warn('the sun seal\'s face:', err); }

pm.on('zoomed', (e) => html.classList.toggle('zoomed', e.zoomed)); // the title block and hint step aside (no note on the 3D map: the user removed it, 2026-12-11)
pm.on('photostop', (e) => html.classList.toggle('at-stop', !!e.layer));

// the frame controls: the same seals, wired to the 3D view (lens = lean in ↔ home), the trip = the stacks
const controlDeps = {
  map: stacks.map, stacks: stacks.stops, frame: border,
  view: () => (stacks?.open ? stacks.gather() : pm.view()), // the lens: a held stack drops back and the map goes home
  almanac: (host) => mountAlmanac(host),
  music: music ? { el: document.getElementById('music'), toggle: () => music.toggle() } : null,
};
let controls = null;
let openingOverResolve; const openingOver = new Promise((r) => { openingOverResolve = r; }); // (the letter again waits for it)
const startControls = (delay = 0, topDelay = delay) => {
  controls ??= mountControls(window, undefined, {}, {}, { ...controlDeps, delay, topDelay }); window.__controls = controls;
  // the letter again: the toranj in the top tablet brings the journal back down (js/map3d/letter-reread.js, the user's pick
  // on spike/letter-reread.html, 2026-12-12; the spike passes ?reread=<json>). Built once the opening is over.
  if (!window.__reread) {
    window.__reread = import('./map3d/letter-reread.js').then(({ mountReread, readReread }) => mountReread(pm, {
      controls, stacks, reduced, settings: readReread(qs) ?? {}, after: openingOver,
      paras: [...overtureEl.querySelectorAll('.ov-page p')].map((p) => p.textContent.trim()),
    })).then((rr) => (window.__reread = rr)).catch((err) => console.error('the letter again:', err));
  }
};
window.__controlDeps = controlDeps;
{ // the title block's pencil rules
  const tr = rng('title-block');
  document.querySelector('.tb-rule.thin').innerHTML = brush([[1, 3], [80, 2.4], [160, 3.6], [228, 2.8]], tr, { w: 1.1, o: 0.6, taperIn: 0.05, taperOut: 0.3 });
  document.querySelector('.tb-rule.heavy').innerHTML = brush([[1, 5], [120, 4], [240, 6], [358, 4.6]], tr, { w: 3.4, o: 0.85, taperIn: 0.04, taperOut: 0.18 }) + brush([[6, 7.5], [150, 6.6], [300, 8]], tr, { w: 1.4, o: 0.4, taperIn: 0.1, taperOut: 0.4 });
}

const overture = await overtureReady;
if (LETTER && overture) { // the letter, the clouds: built now, in the map's own scene (a failure: the map flies in as before)
  try {
    const { createLetterFlight } = await import('./map3d/letter-flight.js');
    const host = Object.assign(document.createElement('div'), { id: 'letter' }); host.setAttribute('aria-hidden', 'true'); document.body.append(host);
    flight = await createLetterFlight(pm, { paras: overture.paragraphs, host, ...SKY.flight(), entry: ENTRY, title: overtureEl.querySelector('.ov-title-ink') }); // (?entry: spike/letter-entry.html)
    window.__flight = flight; SKY.bind(flight); window.__sky = SKY;
    if (TITLE_SKY && !overture.released) { // the title in the sky: the sky up now, under the ink; its clock held until the hand-off
      flight.start({ held: true }); html.classList.add('m3d-live'); pm.start();
      requestAnimationFrame(() => requestAnimationFrame(() => skyUpResolve()));
      // the camera sets off just before the title is unwritten (goAt s), not after: one move from the title down to the
      // letter, already under way as "AFGHANISTAN" is erased (the user, 2026-12-12: "in-between … smooth")
      const at = (overture.schedule?.exitAt ?? 0) + (ENTRY.goAt ?? ENTRY_DEFAULTS.goAt); // (s from the start of the unwriting)
      const watch = () => { if (!flight.held) return; if (overture.t >= at) flight.go(); else requestAnimationFrame(watch); };
      requestAnimationFrame(watch);
    } else if (SKY.early && !overture.released) { // the sky behind the title: up now, its clock held until the hand-off
      flight.start({ held: true }); html.classList.add('m3d-live'); pm.start();
      requestAnimationFrame(() => requestAnimationFrame(() => SKY.skyUp()));
    }
  } catch (err) { console.error('the letter:', err); flight = null; overtureEl.classList.remove('title-sky'); html.classList.remove('title-sky'); skyUpResolve(); }
  builtResolve();
} else if (pf) { // the Preface had the letter: the map's flight is only the way down, from inside the clouds
  try {
    const { createLetterFlight } = await import('./map3d/letter-flight.js');
    const host = Object.assign(document.createElement('div'), { id: 'letter' }); host.setAttribute('aria-hidden', 'true'); document.body.append(host);
    const fs = SKY.flight();
    flight = await createLetterFlight(pm, { paras: [...overtureEl.querySelectorAll('.ov-page p')].map((p) => p.textContent.trim()), host, ...fs, settings: { ...fs.settings, mapAt: PREFACE_RISE_AT } });
    pm.P.oRise = PREFACE_RISE_DUR; // (read by the map's playIntro, on the flight's first frame)
    window.__flight = flight; SKY.bind(flight); window.__sky = SKY;
  } catch (err) { console.error('the way down:', err); flight = null; }
  // the hand-over, deep in the cloud: the map's flight starts there, and the Preface's picture melts away over it
  await prefaceAt('downEnd', PREFACE_HANDOVER);
  if (flight) { flight.start({ inCloud: PREFACE_IN_CLOUD }); html.classList.add('m3d-live'); pm.start(); } // (no flight: the map's own opening, below)
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); // (its first frame drawn under the Preface)
  prefaceCanvas.classList.add('out');
  setTimeout(() => { pf.dispose(); prefaceCanvas.remove(); document.getElementById('prefaceLetter')?.remove(); html.classList.remove('preface'); window.__preface = null; }, 900);
}
if (withOpening && !flight) pm.pose(); // the opening's first frame waits behind the story (shown small as the page is rubbed out)
if (overture && (!SKY || SKY.fly) && !(TITLE_SKY && flight)) stage.classList.add('waiting'); // its edges feathered into the paper until it has flown in
if (!overture) {
  await sleep(Math.max(0, 900 - (performance.now() - started)));
  preload.classList.add('out');
  setTimeout(() => { preload.hidden = true; }, 600);
}
if (document.hidden && overtureHold === null) await new Promise((ok) => addEventListener('visibilitychange', ok, { once: true }));
if (overture) { // the story's last line: the map flies in, its feathered edges melting away as it lands
  await overture.atHandoff;
  const fly = overture.settings?.flySeconds ?? 2.8;
  if (TITLE_SKY && flight) { /* the sky has been there all along */ } else if (!SKY || SKY.fly) {
    stage.style.setProperty('--fly', `${fly}s`); stage.classList.replace('waiting', 'flying');
    setTimeout(() => stage.classList.remove('flying'), fly * 1000 + 100);
  } else SKY.handoff(); // no picture flying in: the title's page lifts off the sky behind it
  if (flight) { // the sky, from the first frame the stage shows
    flight.start();
    html.classList.add('m3d-live'); pm.start();
  }
  overture.release();
}
else if (withOpening) await sleep(250);

if (!withOpening) { // reduced motion, Data Saver, ?still: the finished map at home
  pm.playIntro(); pm.home(); Object.assign(pm.cam, pm.tgt); pm.start();
  html.classList.add('m3d-live');
  border?.show(); startControls(0); music?.cue();
} else if (flight) {
  // the letter's flight plays the map's opening on its own clock once it has landed: the notes and seals settle in then
  await flight.mapStart;
  html.classList.add('op-play');
  document.getElementById('titleBlock').style.setProperty('--xd', '1.7s');
  document.getElementById('hint').style.setProperty('--xd', '4.7s');
  border?.enter();
  startControls(4.3, 1.3);
  music?.cue();
  await flight.done;
  html.classList.remove('opening', 'op-play');
} else {
  // the opening: the map's own (paper-map.js playIntro) — the notes and seals settle in on the flat map's schedule
  html.classList.add('m3d-live', 'op-play');
  document.getElementById('titleBlock').style.setProperty('--xd', '1.7s');
  document.getElementById('hint').style.setProperty('--xd', '4.7s');
  pm.playIntro(); pm.start();
  border?.enter();
  startControls(4.3, 1.3);
  music?.cue();
  await new Promise((ok) => pm.on('introend', ok));
  html.classList.remove('opening', 'op-play');
}
openingOverResolve();
