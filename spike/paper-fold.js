// Technical spike: the journal as a letter folded in three, flying through the air to the 3D map (js/map3d/fold-sheet.js).
// The user's picture (2026-12-12): "think of it like a flying paper in the air … moving slowly from one point to the
// other point which is the Afghanistan map itself … shifting on air, from further to closer at the same time" — and the
// map not visible at all when the paper first enters.
// One clock `t` (scrub it), one shot in the map's own scene:
//   the camera starts far out over the table, high, looking out level into open air (no map in view: it lies below
//   the frame, out past the scene's own far fog) → the folded letter flies in from a distance, small and off-centre,
//   coming closer over `flyIn` seconds while the camera travels on with it toward Afghanistan → it unfolds on the way
//   → is read (already written) or written as it hangs (the overture's Tegaki hand) → folds back up → the camera tilts
//   down: the map comes into view below, the land rising (the map's own playIntro: rise, rivers, pencil, names; its
//   camera is ours) → it settles on home (P.oEnd) while the letter is left in the sky above it. Depth of field stays on
//   the letter, then pulls to the land. (A haze over the flight was tried and dropped, 2026-12-12: "too much".)
// Two ways the map comes in (S.reveal): 'folded' (the user's direction, 2026-12-12: "only shows the map after paper fully
// folded") — the camera cruises level, looking a little up, at an even speed while the letter is out, and turns down onto
// the map only once it has folded, flying on to home (the speed carries over the turn); 'early' — the camera tilts down
// all through the flight, so the land shows under the open letter.
// The visitor moves it on (the user, 2026-12-12: "users must self click in order to proceed and continue the journey"):
// the letter flies in and opens by itself; open, the clock eases to a stop (T.holdEnd) and waits — the letter alive in
// the air (its sway and ripple run on a free clock) — until "continue" is pressed. "continue" is written on the paper
// itself by the same hand (js/map3d/fold-prompt.js: three places for it, picked here); hover = a pencil loop round it.
// The paper is wider than A4 (`paperW`; the user: "wider … so that the sentences and paragraphs can be shorter").
// Scrubbing past the stop counts as passing it. (A first stop — the folded letter waiting for "Open the letter" — was
// tried and dropped the same day: "let the paper flaps open itself automatically".)
// ?t=<s> holds a moment · ?mode=written|live · ?reveal=folded|early · ?ask=corner|line|seal · ?bare
import { createPaperMap } from '../js/map3d/paper-map.js';
import { mountSurround } from '../js/map3d/surround.js';
import { createFoldSheet, createLetterPage, SHEET_DEFAULTS } from '../js/map3d/fold-sheet.js';
import { createPageAsk, ASK_DEFAULTS, ASK_STYLES } from '../js/map3d/fold-prompt.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
if (q.has('bare')) document.documentElement.classList.add('bare');

const PARAS = [
  'So, the plan was to find snow leopards in Badakhshan, in the far northeast corner of Wakhan.',
  'But on the way up from Kabul, we had some trouble with the car, and then I had a few bouts of food poisoning. Eventually, the whole journey started to slow down.',
  'They say being unwell gives rushed days some room to breathe. As I slowly recovered, we picked up the pace again, over winding passes, through countless checkpoints and detours, and the worry began to fade.',
  'We spent long afternoons pulled over on weathered wooden takhts, sharing steaming pots of green and black chai and heavy plates of Kabuli pulao. Out in the open air, strangers quickly became hosts, and hosts became friends with stories of their own.',
  'I never did find my snow leopard.',
  'This is what I found instead.',
];

// the user's settings, pasted 2026-12-12 (verbatim; the second paste)
const FOLD_DEFAULTS = {
  mode: 'written',
  // the letter's own clock (s)
  unfoldAt: 3.5, unfoldDur: 2.8, writeSpeed: 6, afterWrite: 1.6, refoldDur: 2.2,
  paperW: 860,    // the page's width in px at the overture's writing size (A4-ish was 700): wider = shorter paragraphs
  // "continue", on the paper (js/map3d/fold-prompt.js)
  ask: 'corner', askText: 'continue', askSize: 0.85, askTilt: -4, askDelay: 1.4, askWrite: 1.1,
  leaveDur: 3.6,  // s the folded letter takes to fly up out of view (from late in the refold)
  // the flight: from far out over the table to home
  reveal: 'folded', // 'folded': the map only once the letter is fully folded — the camera cruises level until then
                    // (the user, 2026-12-12) · 'early': the camera tilts down all through the flight
                    // (a turn that starts with the refold, the map coming up behind the folding letter, on a
                    // shorter flight, was tried the same day; the user preferred this one)
  cruise: 0.55,   // 'folded': how much of the way the camera has flown when it turns down
  pitch: 6,       // 'folded': ° it looks up while it cruises (nothing of the table in frame)
  turnAt: 0.2,    // 'folded': s after the letter has folded that the camera turns down onto the map
  land: 4.9,      // s from the turn ('early': the letter drifting off) to the camera settling on home
  fromDist: 70,   // how far out it starts (world units back along the approach; the map is 16 wide)
  fromHigh: 32,   // how high it starts
  fromSide: -22,  // ° the approach comes in from, round the map (− = from the west)
  mapAt: 0,       // s after the camera has landed on home that the map's opening starts (the land rising, contours,
                  // rivers, pencil mountains, names); until then the flat sheet with only its border (the user, 2026-12-12:
                  // "only start … the mountain map contours and names after the camera dolly lands"; it was -4.7 s from the turn)
  rack: 2.4,      // focus pulls from the letter to the land
  // the letter in the air
  flyIn: 4.5,     // s the letter takes to fly in from far away to close in front
  dist: 0.26, size: 0.93, fromFar: 4, fromX: -0.35, fromY: 0.22, tilt: 6, sway: 0.2,
  // the paper (= SHEET_DEFAULTS in js/map3d/fold-sheet.js)
  bend: 0, memory: 0.5, flex: 0.045, flutter: 0.0015, curl: 0, overlap: 0, creaseInk: 0.07, showThrough: 0, light: 0.62,
};
const KEY = 'fieldnotes-paper-fold-11';
let S = { ...FOLD_DEFAULTS };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (q.get('mode') === 'live' || q.get('mode') === 'written') S.mode = q.get('mode');
if (q.get('reveal') === 'folded' || q.get('reveal') === 'early') S.reveal = q.get('reveal');
if (ASK_STYLES[q.get('ask')]) S.ask = q.get('ask');

const KNOBS = [
  ['"continue"', [['askSize', 'Size (× the writing)', 0.5, 1.4, 0.01, '×'], ['askTilt', 'Slant', -15, 10, 0.5, '°'], ['askDelay', 'Written after', 0, 8, 0.1, ' s'], ['askWrite', 'Writing it takes', 0.3, 4, 0.1, ' s']]],
  ['The letter', [['paperW', 'Paper width', 560, 1100, 10, ' px'], ['unfoldAt', 'Unfolds at', 0.5, 10, 0.1, ' s'], ['unfoldDur', 'Unfolding takes', 0.6, 6, 0.1, ' s'],
    ['writeSpeed', 'Hand speed', 1, 14, 0.5, '×', 'live'], ['afterWrite', 'Held after', 0, 6, 0.1, ' s', 'live'],
    ['refoldDur', 'Folding up', 0.6, 6, 0.1, ' s']]],
  ['The flight', [['cruise', 'Cruise covers', 0.1, 0.9, 0.01, '', 'folded'], ['pitch', 'Looks up while cruising', -10, 20, 0.5, '°', 'folded'], ['turnAt', 'Turns down after fold', -2, 4, 0.1, ' s', 'folded'],
    ['land', 'Landing takes', 1.5, 12, 0.1, ' s'], ['fromDist', 'Starts this far out', 10, 140, 1], ['fromHigh', 'Starts this high', 2, 80, 1], ['fromSide', 'Comes in from', -120, 120, 1, '°'],
    ['mapAt', 'Map draws after landing', -6, 4, 0.1, ' s'], ['rack', 'Focus pull', 0.2, 6, 0.1, ' s']]],
  ['In the air', [['flyIn', 'Flies in over', 0.5, 12, 0.1, ' s'], ['leaveDur', 'Flies out over', 0.3, 8, 0.1, ' s'], ['dist', 'Distance (close)', 0.12, 0.7, 0.01], ['size', 'Size (open)', 0.4, 1.2, 0.01], ['fromFar', 'Starts × farther', 1, 10, 0.1], ['fromX', 'Starts left/right', -1, 1, 0.01], ['fromY', 'Starts up/down', -1, 1, 0.01],
    ['tilt', 'Packet tilt', 0, 30, 0.5, '°'], ['sway', 'Sway', 0, 3, 0.05]]],
  ['Paper', [['bend', 'Crease radius', 0, 0.03, 0.0005], ['memory', 'Crease memory', 0, 25, 0.5, '°'], ['flex', 'Flap bow', 0, 0.2, 0.005], ['flutter', 'Ripple', 0, 0.02, 0.0005],
    ['curl', 'Edge curl', -0.05, 0.06, 0.001], ['overlap', 'Flaps overlap', 0, 1, 0.01], ['creaseInk', 'Crease lines', 0, 0.4, 0.01], ['showThrough', 'Show-through', 0, 0.3, 0.01], ['light', 'Paper glow', 0, 1.2, 0.01]]],
];

// ---------- the map, as the site builds it (the engine's own flat piles off), the table round it ----------
const pm = await createPaperMap({ canvas: $('gl'), names: $('names'), base: '../', lazy: false, takeOver: false, settings: { stacks: 0 } });
await mountSurround(pm).catch((err) => console.warn('surround:', err));
const { THREE, scene, camera } = pm;

// ---------- the letter ----------
// the page is as tall as its writing needs (+ a line's room at its foot for "continue"); the paper width rebuilds it
const makePage = (host) => createLetterPage({ paras: PARAS, host, width: S.paperW, aspect: 0.5, foot: 60, speed: 6 });
let page = await makePage($('letter'));
let sheet = createFoldSheet(pm, { page: page.canvas, ...pick(SHEET_DEFAULTS), aspect: page.aspect });
scene.add(sheet.group);
const ask = createPageAsk(page, askSettings());
function askSettings() { return { style: S.ask, text: S.askText, size: S.askSize, tilt: S.askTilt, delay: S.askDelay, write: S.askWrite }; }
let building = null;
async function rebuild() { // a new page and sheet at the new width; swapped in whole (its own hidden column), then the old one goes
  const host = document.createElement('div'); document.body.append(host);
  const np = await makePage(host), ns = createFoldSheet(pm, { page: np.canvas, ...pick(SHEET_DEFAULTS), aspect: np.aspect });
  const old = { page, sheet, host: page.host || $('letter') };
  np.host = host; scene.remove(old.sheet.group); old.sheet.dispose(); scene.add(ns.group);
  page = np; sheet = ns; ask.setPage(page); writtenAt = null; base.set = false; plan();
  if (old.host !== $('letter')) old.host.remove(); else old.host.textContent = '';
  window.__fold.page = page; window.__fold.sheet = sheet;
}
function pick(keys) { return Object.fromEntries(Object.keys(keys).filter((k) => k in S).map((k) => [k, S[k]])); }

await pm.warm();

// ---------- the clock ----------
let T = null, riseLead = 0;
function plan() {
  const openEnd = S.unfoldAt + S.unfoldDur, writeAt = openEnd + 0.3;
  const holdEnd = S.mode === 'live' ? writeAt + page.total * (6 / S.writeSpeed) + S.afterWrite : openEnd + 0.2; // the second stop
  const refoldAt = holdEnd, leaveAt = refoldAt + S.refoldDur * 0.8;
  const folded = refoldAt + S.refoldDur, B = S.reveal === 'folded';
  const turn = B ? Math.max(leaveAt - 1, folded + S.turnAt) : leaveAt; // when the camera turns toward the map
  // (the map's opening waits riseLead s before the land starts rising: started that much earlier, the land rises right at mapAt)
  const arrive = turn + S.land, mapAt = Math.max(0, arrive + S.mapAt - riseLead);
  const freeze = B ? turn : leaveAt; // the letter stops riding with the camera: left in the sky
  T = { openEnd, writeAt, holdEnd, refoldAt, leaveAt, folded, turn, freeze, arrive, mapAt, end: Math.max(arrive, mapAt + 9) + 1 };
  $('scrub').max = T.end.toFixed(2);
}
plan();
let t = 0, playing = !q.has('t'), snap = 0;
// the stop: the open letter waits there until "continue" is pressed (or the clock is scrubbed past it)
let passed = false, go = 1, redraw = false;
const seek = (v) => {
  t = Math.max(0, Math.min(T.end, v)); snap = 3; go = 1;
  passed = t > T.holdEnd + 1e-3;
  if (passed ? ask.written() : ask.reset()) redraw = true;
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; };
const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
const easeIn = (x) => clamp01(x) ** 2.2;
const lerp = THREE.MathUtils.lerp;
const bez = (out, a, b, c, u) => out.set(0, 0, 0).addScaledVector(a, (1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u);

const home = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
const fly = { p0: new THREE.Vector3(), c: new THREE.Vector3(), l0: new THREE.Vector3(), lc: new THREE.Vector3(), pos: new THREE.Vector3(), look: new THREE.Vector3() };
const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), side = new THREE.Vector3();
// the flight's path: from far out (back along the approach, turned by fromSide, high up) to home's camera; the look
// point from level ahead (out into the air: the land lies below the frame) down to home's look point (tilting down onto it)
function path() {
  const az = THREE.MathUtils.degToRad(pm.P.oEnd.azim + S.fromSide);
  dir.set(Math.sin(az), 0, Math.cos(az)); side.set(dir.z, 0, -dir.x);
  fly.p0.copy(home.look).addScaledVector(dir, S.fromDist).addScaledVector(UP, S.fromHigh);
  fly.c.copy(home.pos).addScaledVector(dir, S.fromDist * 0.3).addScaledVector(UP, S.fromHigh * 0.75);
  fly.l0.copy(fly.p0).addScaledVector(dir, -S.fromDist * 0.6); // level
  fly.lc.copy(home.look).addScaledVector(UP, S.fromHigh * 0.3);
}
const base = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), set: false };
const local = new THREE.Vector3(), lq = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), tmp = new THREE.Vector3();
let introLen = 9, introDone = false, writtenAt = null, focusNow = 10;
pm.setFocus(() => focusNow);

pm.on('frame', ({ now, dt }) => {
  const life = now / 1000; // the letter's own sway and ripple: alive while the story waits
  // the clock: eases to a stop at the open letter, waits there for the visitor, sets off again gently
  const G = T.holdEnd, wait = !passed && t >= G - 1e-4;
  if (playing && !wait) {
    go = Math.min(1, go + dt / 0.6);
    const k = go * (!passed ? Math.max(0.1, Math.min(1, (G - t) / 1.1)) : 1);
    t += dt * k;
    if (!passed && t >= G) t = G;
    if (t >= T.end) { t = T.end; playing = false; syncPlay(); }
  }
  // the map's opening (rise, water, pencil, names), bound to our clock; its camera is ours, parked on home
  const it = t - T.mapAt;
  // (the engine's own timer is parked far in the future, so it never ends the opening by itself between two frames;
  // every frame the opening is set from OUR clock, after the engine's tick and before the render)
  if (it < introLen) {
    if (!pm.intro) pm.playIntro();
    const I = pm.intro;
    if (I) { I.t0 = now + 1e9; I.cam = false; introLen = I.end; if (I.st.rise !== riseLead) { riseLead = I.st.rise; plan(); } pm.introAt(Math.max(0, it)); }
    introDone = false;
  } else if (!introDone) { pm.introAt(Infinity); introDone = true; } // over: all of it, once
  Object.assign(pm.tgt, pm.P.oEnd); Object.assign(pm.cam, pm.P.oEnd, { ly: pm.tgt.ly }); if (snap > 0) snap--;
  // home: where the engine just put the camera (parked); the flight ends exactly there
  home.pos.copy(camera.position);
  home.look.set(pm.cam.lx, pm.cam.ly, pm.cam.lz);
  path();
  if (S.reveal === 'early') { // the flight: slow all the way, gentlest at the end, tilting down as it goes
    const x = clamp01(t / T.arrive), u = 0.35 * x + 0.65 * easeInOut(x);
    const uu = 1 - (1 - u) ** 1.6;
    bez(fly.pos, fly.p0, fly.c, home.pos, uu);
    bez(fly.look, fly.l0, fly.lc, home.look, uu);
    camera.position.copy(fly.pos); camera.lookAt(fly.look);
  } else { // cruise level (a little up: only air in frame) at an even speed; once the letter has folded, turn down onto
    // the map, flying on along the same path and easing to a stop on home (the speed carries over the turn)
    const sc = S.cruise, v = sc / Math.max(0.1, T.turn);
    let s = v * t, g = 0;
    if (t >= T.turn) {
      const D = Math.max(0.1, T.arrive - T.turn), x = clamp01((t - T.turn) / D), m = Math.min(3, (v * D) / (1 - sc));
      s = sc + (1 - sc) * ((x ** 3 - 2 * x ** 2 + x) * m + (3 * x ** 2 - 2 * x ** 3)); g = easeInOut(x);
    }
    bez(fly.pos, fly.p0, fly.c, home.pos, s);
    camera.position.copy(fly.pos);
    camera.lookAt(tmp.copy(fly.pos).addScaledVector(dir, -50).addScaledVector(UP, 50 * Math.tan(THREE.MathUtils.degToRad(S.pitch)))); qa.copy(camera.quaternion);
    camera.lookAt(home.look); qb.copy(camera.quaternion); camera.quaternion.slerpQuaternions(qa, qb, g);
    fly.look.copy(home.look);
  }
  camera.updateMatrixWorld();

  // the letter: in the camera's frame while it flies with it (from far and off-centre to close), then left in the sky
  if (t < T.freeze || !base.set) { base.pos.copy(camera.position); base.quat.copy(camera.quaternion); base.set = true; }
  const d = S.dist * home.pos.distanceTo(home.look), vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), vw = vh * camera.aspect;
  // the writing stays the same size whatever the paper's width (`size` = the open letter's height at the A4-ish 700 px)
  sheet.group.scale.setScalar((S.size * vh * page.width) / (700 * 1.5714));
  const o = t < T.refoldAt ? easeInOut((t - S.unfoldAt) / S.unfoldDur) : 1 - easeInOut((t - T.refoldAt) / S.refoldDur);
  sheet.fold(o); sheet.tick(life);
  const near = easeOut(t / S.flyIn), l = easeIn((t - T.leaveAt) / S.leaveDur);
  const far = lerp(S.fromFar, 1, near), dd = d * far, vhf = vh * far, vwf = vw * far;
  local.set(S.fromX * vwf * (1 - near) * 0.5, S.fromY * vhf * (1 - near) * 0.5, -dd);
  local.x += S.sway * 0.012 * vw * Math.sin(life * 0.55); local.y += S.sway * 0.012 * vh * Math.sin(life * 0.83 + 1);
  local.lerp(tmp.set(0.55 * vw, 1.1 * vh, -d * 1.3), l);
  const tilt = THREE.MathUtils.degToRad(S.tilt) * (1 - o);
  e.set(tilt + 0.5 * (1 - near) - 0.4 * l + S.sway * 0.03 * Math.sin(life * 0.7),
    -0.6 * (1 - near) * Math.sign(S.fromX || 1) + 0.5 * l + S.sway * 0.035 * Math.cos(life * 0.53),
    0.35 * (1 - near) - 0.35 * l + 0.012 + S.sway * 0.015 * Math.sin(life * 0.41));
  lq.setFromEuler(e);
  sheet.group.position.copy(local).applyQuaternion(base.quat).add(base.pos);
  sheet.group.quaternion.copy(base.quat).multiply(lq);
  sheet.group.visible = l < 1;
  sheet.group.updateMatrixWorld();

  const wt = S.mode === 'live' ? (t - T.writeAt) * (S.writeSpeed / 6) : Infinity;
  if (wt !== writtenAt) { if (page.at(wt)) sheet.refresh(); writtenAt = wt; }
  // "continue": written on the page at the stop; the invisible button laid over it on screen
  if (ask.tick(dt, wait) || redraw) { page.draw(); sheet.refresh(); redraw = false; }
  ask.place(pageToScreen);

  // focus: the letter, then the land
  const r = smooth((t - T.freeze) / S.rack);
  focusNow = lerp(camera.position.distanceTo(sheet.group.position), camera.position.distanceTo(fly.look), r);

  $('clock').textContent = `${t.toFixed(2)} / ${T.end.toFixed(1)} s`;
  if (document.activeElement !== $('scrub')) $('scrub').value = t;
});
pm.on('fps', (ev) => { $('status').textContent = ev.text; });

// ---------- "continue" ----------
ask.onPress(() => { if (passed) return; passed = true; go = 0; playing = true; syncPlay(); });
const pv = new THREE.Vector3();
function toScreen(x, y) { pv.set(x, y, 0); sheet.mesh.localToWorld(pv).project(camera); return [((pv.x + 1) / 2) * innerWidth, ((1 - pv.y) / 2) * innerHeight]; }
// page px → the sheet's own units (the canvas's top is the sheet's top) → screen
function pageToScreen(px, py) { return toScreen((px / page.width - 0.5) * sheet.W, (0.5 - py / page.height) * sheet.H); }
pm.playIntro(); pm.start();
if (q.has('t')) { const v = +q.get('t'); requestAnimationFrame(() => requestAnimationFrame(() => seek(v))); }

// ---------- panel ----------
const syncPlay = () => { $('play').textContent = playing ? 'Pause' : 'Play'; };
$('play').onclick = () => { if (!playing && t >= T.end) seek(0); playing = !playing; syncPlay(); };
$('restart').onclick = () => { seek(0); playing = true; syncPlay(); };
$('scrub').oninput = () => { seek(+$('scrub').value); };
$('min').onclick = () => $('panel').classList.toggle('min');
for (const [k, label] of [['folded', 'Map only after it folds'], ['early', 'Map shows while it\'s read']]) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.k = k;
  b.onclick = () => { S.reveal = k; apply(); }; $('reveal').append(b);
}
for (const [k] of Object.entries(ASK_STYLES)) {
  const b = document.createElement('button'); b.textContent = { corner: 'A · In the corner', line: 'B · Closing line', seal: 'C · Seal' }[k] || k; b.dataset.k = k; b.title = ASK_STYLES[k];
  b.onclick = () => { S.ask = k; apply(); }; $('ask').append(b);
}
$('askText').oninput = () => { S.askText = $('askText').value; apply(); };
for (const [k, label] of [['written', 'Already written inside'], ['live', 'Written as it hangs']]) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.k = k;
  b.onclick = () => { S.mode = k; writtenAt = null; apply(); }; $('mode').append(b);
}
const inputs = [];
for (const [title, knobs] of KNOBS) {
  const h = document.createElement('h2'); h.textContent = title; $('knobs').append(h);
  for (const [k, label, min, max, step, unit = '', only] of knobs) {
    const row = document.createElement('div'); row.className = 'knob';
    const lb = document.createElement('label'); lb.textContent = label;
    const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step }), out = document.createElement('output');
    row.append(lb, i, out); $('knobs').append(row);
    i.oninput = () => { S[k] = +i.value; apply(); if (k === 'paperW') { clearTimeout(building); building = setTimeout(rebuild, 250); } };
    inputs.push(() => { i.value = S[k]; out.textContent = `${+(+S[k]).toFixed(4)}${unit}`; row.style.display = only && only !== S.mode && only !== S.reveal ? 'none' : ''; });
  }
}
function apply() {
  localStorage.setItem(KEY, JSON.stringify(S));
  sheet.set(pick(SHEET_DEFAULTS));
  plan();
  for (const b of $('mode').children) b.classList.toggle('on', b.dataset.k === S.mode);
  for (const b of $('reveal').children) b.classList.toggle('on', b.dataset.k === S.reveal);
  for (const b of $('ask').children) b.classList.toggle('on', b.dataset.k === S.ask);
  if (document.activeElement !== $('askText')) $('askText').value = S.askText;
  $('askDesc').textContent = ASK_STYLES[S.ask] || '';
  ask.set(askSettings()); redraw = true;
  for (const f of inputs) f();
  $('out').textContent = JSON.stringify(S);
}
$('copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify(S, null, 1));
$('reset').onclick = () => { const w = S.paperW; S = { ...FOLD_DEFAULTS }; writtenAt = null; apply(); if (S.paperW !== w) rebuild(); };
$('askText').addEventListener('keydown', (ev) => ev.stopPropagation());
apply(); syncPlay();
window.__fold = { pm, sheet, page, ask, seek, get waiting() { return !passed && t >= T.holdEnd - 1e-4; }, set: (o) => { Object.assign(S, o); apply(); }, get t() { return t; }, get T() { return T; }, set playing(v) { playing = v; syncPlay(); } };
