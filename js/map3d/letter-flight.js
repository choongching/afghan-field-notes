// The journal as a folded letter in the sky, then down through the clouds onto the map: the site's opening after the
// handwritten title (js/site-3d.js, 2026-12-12; the user's picks on spike/paper-fold.html and spike/cloud-descent.html).
// One shot, in the map's own scene, on one clock `t`:
//   the camera far out over the table, high, looking out level into open air, clouds far below → the folded letter flies
//   in from a distance, unfolds by itself (the journal already written inside) → it waits: "continue" is written on the
//   paper by the same hand (js/map3d/fold-prompt.js); the visitor's click goes on → it folds back up and is left in the
//   sky → the camera turns down and sinks through the clouds (js/map3d/clouds.js, E · Volume), which part round the
//   landing point → it settles on home, the flat sheet with only its outline → only then the map's own opening plays
//   (rise, rivers, pencil, names, the photo trail: paper-map.js playIntro, bound to this clock).
// This is spike/paper-fold.js's flight, as a module (the spike still has its own copy, for tuning: a pick made there is
// pasted into FOLD_DEFAULTS here).
//
// const fl = await createLetterFlight(pm, { paras, host })   pm = createPaperMap(); host = a laid-out element for the writing
//   fl.start({ skipped, held, inCloud })  play (skipped: the story was skipped before the letter: no letter, straight down;
//                          held: the sky is there but its clock waits at 0 with no letter, until fl.go();
//                          inCloud: no letter — the Preface had it — and the camera already on its way down, inCloud units
//                          from the top of the clouds: js/site-3d.js hands over from js/map3d/preface.js there)
//   fl.go()                the held sky sets off (the letter flies in)
//   fl.sky                 { color, back0, back1, heldPitch, lift }: the sky's own colour (null = the table's), turning
//                          back to the table's between back0 … back1 of the way down; the camera's pitch behind the title
//                          (null = the cruise's), eased to the cruise's over the letter's first lift s (js/map3d/opening-sky.js; live)
//   fl.skip()              Skip: the letter folds away fast, a quick fall through the clouds, the map as usual
//   fl.mapStart / fl.landed / fl.done   Promises: the map's drawing begins · the camera is home · the opening is over
//   fl.entry · fl.setEntry(patch)  how the letter comes in, and the clouds behind it (js/map3d/letter-entry.js; ?entry=, live)
//   title: the overture's title canvas — with entry title 'sky' | 'card' it is written in the sky (js/map3d/sky-title.js)
import { createFoldSheet, createLetterPage, SHEET_DEFAULTS } from './fold-sheet.js';
import { createPageAsk } from './fold-prompt.js';
import { createClouds, CLOUD_DEFAULTS } from './clouds.js';
import { ENTRY_DEFAULTS, flightPatch, cameraOffset, deckSettings } from './letter-entry.js';
import { createSkyTitle } from './sky-title.js';

// the user's settings from spike/paper-fold.html, pasted 2026-12-12 (verbatim, as FOLD_DEFAULTS there)
export const FOLD_DEFAULTS = {
  mode: 'written',
  unfoldAt: 3.5, unfoldDur: 2.8, writeSpeed: 6, afterWrite: 1.6, refoldDur: 2.2,
  paperW: 860,
  ask: 'corner', askText: 'continue', askSize: 0.85, askTilt: -4, askDelay: 1.4, askWrite: 1.1,
  leaveDur: 3.6,
  reveal: 'folded',
  cruise: 0.55, pitch: 6, turnAt: 0.2, land: 4.9, fromDist: 70, fromHigh: 32, fromSide: -22,
  mapAt: 0, rack: 2.4,
  flyIn: 4.5, dist: 0.26, size: 0.93, fromFar: 4, fromX: -0.35, fromY: 0.22, tilt: 6, sway: 0.2,
  bend: 0, memory: 0.5, flex: 0.045, flutter: 0.0015, curl: 0, overlap: 0, creaseInk: 0.07, showThrough: 0, light: 0.62,
};
// Skip: how much faster the clock runs, until the turn down / through the clouds
const SKIP_RATE = { air: 4, down: 1.8 };

export async function createLetterFlight(pm, { paras, host, settings = {}, clouds: cloudSettings = {}, sky: skySettings = {}, entry: entrySettings = null, title: titleCanvas = null }) {
  const { THREE, scene, camera } = pm;
  const sky = { color: null, back0: 0.2, back1: 0.75, ...skySettings };
  const tableSky = scene.background.clone(), skyNow = new THREE.Color(), skyCol = new THREE.Color();
  const E = { ...ENTRY_DEFAULTS, ...(entrySettings || {}) };
  const S = { ...FOLD_DEFAULTS, ...settings, ...flightPatch(E) }, C = { ...CLOUD_DEFAULTS, ...cloudSettings };
  const pick = (keys) => Object.fromEntries(Object.keys(keys).filter((k) => k in S).map((k) => [k, S[k]]));

  // ---------- the letter, "continue", the clouds ----------
  const page = await createLetterPage({ paras, host, width: S.paperW, aspect: 0.5, foot: 60, speed: 6 });
  const sheet = createFoldSheet(pm, { page: page.canvas, ...pick(SHEET_DEFAULTS), aspect: page.aspect });
  sheet.group.visible = false; scene.add(sheet.group);
  const askLook = () => ({ mark: E.askMark, hatch: E.askHatch, hatchRest: E.askHatchRest, hatchGap: E.askHatchGap, ...(E.askSize != null ? { size: E.askSize } : {}) });
  const ask = createPageAsk(page, { style: S.ask, text: S.askText, size: S.askSize, tilt: S.askTilt, delay: S.askDelay, write: S.askWrite, ...askLook() });
  const clouds = await createClouds(pm, C);
  clouds.visible = false;
  // the clouds close behind the letter (a second, nearer deck; placed at the letter's height on the first frame)
  const deck = E.deck ? await createClouds(pm, { ...C, ...deckSettings(E, C, 20, 2.5) }) : null;
  if (deck) deck.visible = false;
  let deckY = null, deckOut = 0;
  // the title in the sky (entry title 'sky' | 'card'): the overture's own canvas on a plane in the opening shot
  const skyTitle = titleCanvas && E.title !== 'page' ? createSkyTitle(pm, { canvas: titleCanvas, mode: E.title, light: S.light, rough: sheet.S.rough }) : null;
  if (skyTitle) scene.add(skyTitle.group);
  let titleGone = false;
  // the clouds' composite goes over the whole scene: with clouds behind the letter, the letter is drawn after them
  // (transparent only to be sorted after them; in one pass, as before: a double-sided transparent sheet is otherwise drawn
  // back faces first with the winding flipped, and its blank back showed the writing, mirrored)
  if (E.deck || E.way === 'dolly') Object.assign(sheet.mesh, { renderOrder: 1002 }) && Object.assign(sheet.material, { transparent: true, forceSinglePass: true });
  page.at(Infinity); sheet.refresh(); // the journal already written inside
  // shaders and textures ready before the hand-off (else the sky's first frame hitched ~200 ms compiling them)
  sheet.group.visible = true;
  sheet.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map) pm.renderer.initTexture(m.map); });
  try { await clouds.warm(); await deck?.warm(); } catch { /* compiled on first use instead */ }
  sheet.group.visible = false;

  // ---------- the clock ----------
  let T = null, riseLead = 0, holdAt = null;
  // ('dolly': a sine in-out, under way sooner than the cubic, so the letter opening flows out of the camera settling)
  const unfold = (x) => { const u = (x - S.unfoldAt) / S.unfoldDur; return E.way === 'dolly' ? 0.5 - 0.5 * Math.cos(Math.PI * clamp01(u)) : easeInOut(u); };
  function plan() {
    const openEnd = S.unfoldAt + S.unfoldDur;
    const holdEnd = holdAt ?? openEnd + 0.2; // the stop: the open letter waits for "continue" (Skip: wherever it is)
    const refoldAt = holdEnd, leaveAt = refoldAt + S.refoldDur * 0.8, folded = refoldAt + S.refoldDur;
    const turn = Math.max(leaveAt - 1, folded + S.turnAt); // the map only once the letter has folded (the user's pick)
    const arrive = turn + S.land, mapAt = Math.max(0, arrive + S.mapAt - riseLead);
    T = { openEnd, holdEnd, refoldAt, leaveAt, folded, turn, freeze: turn, arrive, mapAt };
  }
  plan();

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
  function easeInOut(x) { x = clamp01(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; }
  const easeOut = (x) => 1 - (1 - clamp01(x)) ** 3;
  const easeIn = (x) => clamp01(x) ** 2.2;
  const lerp = THREE.MathUtils.lerp;
  const bez = (out, a, b, c, u) => out.set(0, 0, 0).addScaledVector(a, (1 - u) ** 2).addScaledVector(b, 2 * u * (1 - u)).addScaledVector(c, u * u);

  const home = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const fly = { p0: new THREE.Vector3(), c: new THREE.Vector3(), pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  function path() { // from far out (back along the approach, turned by fromSide, high up) to home's camera
    const az = THREE.MathUtils.degToRad(pm.P.oEnd.azim + S.fromSide);
    dir.set(Math.sin(az), 0, Math.cos(az));
    fly.p0.copy(home.look).addScaledVector(dir, S.fromDist).addScaledVector(UP, S.fromHigh);
    fly.c.copy(home.pos).addScaledVector(dir, S.fromDist * 0.3).addScaledVector(UP, S.fromHigh * 0.75);
  }
  const base = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), set: false };
  const dolly = E.way === 'dolly', eo = new THREE.Euler();
  const local = new THREE.Vector3(), lq = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), tmp = new THREE.Vector3();
  const center = new THREE.Vector3(pm.P.oEnd.lx, 0, pm.P.oEnd.lz);
  if (dolly && E.riseDur != null) pm.P.oRise = E.riseDur; // (the map's opening: its rise, before playIntro reads it)
  const baseFov = camera.fov, baseBlur = pm.P.dofBlur, focusBefore = pm.getFocus?.() ?? null;
  let t = 0, playing = false, paused = false, held = false, passed = false, go = 1, skipped = false, noLetter = false, fromCloud = null, seatFrames = 0;
  let introLen = 9, introDone = false, introPlayed = false, focusNow = 10, mapStarted = false, hasLanded = false;
  let resolveMap, resolveLanded, resolveDone;
  const mapStart = new Promise((r) => { resolveMap = r; }), landed = new Promise((r) => { resolveLanded = r; }), done = new Promise((r) => { resolveDone = r; });

  function onFrame({ now, dt }) {
    if (!playing) return;
    const life = now / 1000; // the letter's own sway and ripple: alive while the story waits
    // the clock: eases to a stop at the open letter, waits there for the visitor, sets off again gently; Skip runs it fast
    const G = T.holdEnd, wait = !passed && t >= G - 1e-4;
    if (!wait && !paused && !held) {
      go = Math.min(1, go + dt / 0.6);
      const rate = skipped ? (t < T.turn ? SKIP_RATE.air : t < T.arrive ? SKIP_RATE.down : 1) : 1;
      const k = go * (!passed ? Math.max(0.1, Math.min(1, (G - t) / 1.1)) : 1);
      t += dt * k * rate;
      if (!passed && t >= G) t = G;
    }
    // the map's opening (rise, water, pencil, names, the photo trail), bound to this clock; its camera is ours, parked
    // on home. The engine's own intro clock is kept in step with ours (it runs before the page's frame handlers: a
    // clock parked elsewhere flattened the land for them each frame, and the stacks sat down on flat paper); it may end
    // the opening itself, a frame early: it is played once only.
    const it = t - T.mapAt;
    if (!introDone && it < introLen) {
      if (!introPlayed) { introPlayed = true; if (!pm.intro) pm.playIntro(); }
      const I = pm.intro;
      if (I) {
        I.t0 = now - Math.max(0, it) * 1000; I.cam = false; introLen = I.end;
        if (I.st.rise !== riseLead) { riseLead = I.st.rise; plan(); }
        pm.introAt(Math.max(0, it));
        if (!I.stacked && it >= I.st.stacks) I.stacked = true; // the photo trail (js/map3d/stacks.js waits for this)
      } else introDone = true; // the engine ended it
    } else if (!introDone) { introDone = true; if (pm.intro) pm.introAt(Infinity); }
    // the map's drawing (and the page's frame, seals and lettering with it) begins as the land starts to rise: on landing
    if (!mapStarted && it >= riseLead) { mapStarted = true; resolveMap(); }
    Object.assign(pm.tgt, pm.P.oEnd); Object.assign(pm.cam, pm.P.oEnd, { ly: pm.tgt.ly });
    home.pos.copy(camera.position); // where the engine just put the camera (parked on home): the flight ends exactly there
    home.look.set(pm.cam.lx, pm.cam.ly, pm.cam.lz);
    path();
    // cruise level (a little up: only air in frame) at an even speed; once the letter has folded, turn down onto the
    // map, flying on along the same path and easing to a stop on home (the speed carries over the turn)
    // ('dolly': no cruise — the camera stands in the sky where the turn begins, coming to the letter by its own move and
    // stopping there; the turn down sets off from rest, so the letter, left where it hangs, slides up out of the frame
    // with the camera's move and is never pulled out at the cruise's speed — the user, 2026-12-12: "the paper stays …
    // it is the camera dolly movement that moves downwards")
    // (from the Preface: the flight starts already on its way down, the camera just inside the top of the clouds)
    // (on its second frame: on the first the engine's camera is not yet parked on home, and home.pos is wherever it was; the
    // first frame is under the Preface's picture)
    if (fromCloud !== null && ++seatFrames >= 2) {
      let at = T.turn + 0.6 * (T.arrive - T.turn);
      for (let x = T.turn; x < T.arrive; x += 0.01) { bez(tmp, fly.p0, fly.c, home.pos, Math.min(1, along(x)[0])); if (tmp.y <= C.hi + fromCloud) { at = x; break; } }
      t = at; fromCloud = null;
    }
    const [s, g] = along(t);
    bez(fly.pos, fly.p0, fly.c, home.pos, Math.min(1, s));
    camera.position.copy(fly.pos);
    // (sky.heldPitch: while the sky waits behind the title the camera may look down on the clouds, lifting its gaze to
    // the cruise's pitch as the letter flies in: the clouds are laid over the scene, and would cover a letter below the horizon)
    const pitch = sky.heldPitch == null ? S.pitch : lerp(sky.heldPitch, S.pitch, smooth(t / Math.max(0.1, sky.lift ?? 3)));
    camera.lookAt(tmp.copy(fly.pos).addScaledVector(dir, -50).addScaledVector(UP, 50 * Math.tan(THREE.MathUtils.degToRad(pitch)))); qa.copy(camera.quaternion);
    camera.lookAt(home.look); qb.copy(camera.quaternion); camera.quaternion.slerpQuaternions(qa, qb, g);
    fly.look.copy(home.look);
    // the letter's frame: the cruise's, while it flies with it; then it is left in the sky
    if (t < T.freeze || !base.set) { base.pos.copy(camera.position); base.quat.copy(camera.quaternion); base.set = true; }
    const d = S.dist * home.pos.distanceTo(home.look);
    // 'dolly': the letter waits in the cruise's frame; the camera comes to it (letter-entry.js), then looks a touch
    // above it until it opens (or the story goes on)
    if (dolly && t < T.turn) {
      const opened = Math.max(t >= T.openEnd ? 1 : unfold(t), smooth((t - T.holdEnd) / 1.5));
      const off = cameraOffset(E, { t, d, th: Math.tan(THREE.MathUtils.degToRad(baseFov / 2)), aspect: camera.aspect, opened });
      camera.position.copy(base.pos).add(tmp.set(0, off.boom, off.push).applyQuaternion(base.quat));
      eo.set(off.pitch, off.yaw, off.roll, 'YXZ'); camera.quaternion.copy(base.quat).multiply(lq.setFromEuler(eo));
    }
    if (skyTitle) placeTitle(d);
    // the clouds: the lens breathes in them, the depth of field lets go (it knows only the land's depth), they part
    const u = clamp01((t - T.turn) / Math.max(0.1, T.arrive - T.turn));
    const fov = baseFov + C.fovPunch * (t > T.turn ? Math.sin(Math.PI * u ** 0.6) ** 2 : 0);
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const inClouds = smooth((t - T.turn + 0.8) / 0.8) * (1 - smooth((u - 0.7) / 0.3));
    pm.P.dofBlur = baseBlur * (1 - C.sharp * inClouds);
    camera.updateMatrixWorld();
    clouds.visible = t < T.arrive + 0.5;
    let skyBase = null; // a sky of its own colour (a paper sky) turns back to the table's on the way down
    if (sky.color) { skyCol.set(sky.color); sky.untone?.(skyCol, pm.renderer.toneMappingExposure); skyBase = skyNow.copy(skyCol).lerp(tableSky, smooth((u - sky.back0) / Math.max(0.01, sky.back1 - sky.back0))); }
    const cloudsNow = { hole: smooth((u - C.holeAt) / Math.max(0.05, C.holeDur)), center, sky: 1 - smooth((u - 0.55) / 0.45), base: skyBase };
    clouds.tick(now, cloudsNow);
    if (deck) { // the bank behind the letter: at its height (where it rests), there from the first frame
      if (deckY === null) { bez(tmp, fly.p0, fly.c, home.pos, S.cruise * E.standAt); deckY = tmp.y + d * Math.sin(THREE.MathUtils.degToRad(S.pitch)); deck.set(deckSettings(E, C, deckY, d)); }
      const out = E.deckOut === 'fade' ? smooth((t - T.folded) / 1.6) : 0;
      if (Math.abs(out - deckOut) > 1e-3) { deckOut = out; deck.set({ cover: E.deckCover * (1 - out) }); }
      deck.visible = t < T.arrive + 0.5 && out < 1;
      deck.tick(now, cloudsNow);
    }

    // the letter: in the camera's frame while it flies with it (from far and off-centre to close), then left in the sky
    // ('dolly': it waits there, still, and the camera comes to it)
    const vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), vw = vh * camera.aspect;
    sheet.group.scale.setScalar((S.size * vh * page.width) / (700 * 1.5714));
    const o = t < T.refoldAt ? unfold(t) : unfold(T.refoldAt) * (1 - easeInOut((t - T.refoldAt) / S.refoldDur));
    sheet.fold(o); sheet.tick(life);
    const near = dolly ? 1 : easeOut(t / S.flyIn), l = dolly ? 0 : easeIn((t - T.leaveAt) / S.leaveDur); // ('dolly': it stays; the camera leaves it)
    const far = lerp(S.fromFar, 1, near), dd = d * far, vhf = vh * far, vwf = vw * far;
    local.set(S.fromX * vwf * (1 - near) * 0.5, S.fromY * vhf * (1 - near) * 0.5, -dd);
    local.x += S.sway * 0.012 * vw * Math.sin(life * 0.55); local.y += S.sway * 0.012 * vh * Math.sin(life * 0.83 + 1);
    local.lerp(tmp.set(0.55 * vw, 1.1 * vh, -d * 1.3), l);
    const tilt = THREE.MathUtils.degToRad(S.tilt) * (1 - o);
    e.set(tilt + 0.5 * (1 - near) - 0.4 * l + S.sway * 0.03 * Math.sin(life * 0.7),
      -0.6 * (1 - near) * Math.sign(S.fromX || 1) + 0.5 * l + S.sway * 0.035 * Math.cos(life * 0.53),
      0.35 * (1 - near) - 0.35 * l + (dolly ? THREE.MathUtils.degToRad(E.lean) : 0.012) + S.sway * 0.015 * Math.sin(life * 0.41));
    lq.setFromEuler(e);
    sheet.group.position.copy(local).applyQuaternion(base.quat).add(base.pos);
    sheet.group.quaternion.copy(base.quat).multiply(lq);
    sheet.group.visible = !noLetter && !held && l < 1;
    sheet.group.updateMatrixWorld();
    // "continue": written on the page at the stop; the invisible button laid over it on screen
    if (ask.tick(dt, wait)) { page.draw(); sheet.refresh(); }
    ask.place(pageToScreen);
    // focus: the letter, then the land
    const r = smooth((t - T.freeze) / S.rack);
    let onLetter = camera.position.distanceTo(sheet.group.position);
    if (skyTitle) onLetter = lerp(camera.position.distanceTo(skyTitle.group.position), onLetter, smooth(t / 1.5)); // the title first
    focusNow = lerp(onLetter, camera.position.distanceTo(fly.look), r);

    if (!hasLanded && t >= T.arrive) { hasLanded = true; resolveLanded(); }
    if (introDone && t >= T.arrive + 0.6) finish();
  }
  // how far along the way down the camera is at t (0 … 1, the cruise's share first), and how far it has turned to look at home
  function along(t) {
    const sc = dolly ? S.cruise * E.standAt : S.cruise, v = dolly ? 0 : sc / Math.max(0.1, T.turn);
    let s = dolly ? sc : v * t, g = 0;
    if (t >= T.turn) {
      const D = Math.max(0.1, T.arrive - T.turn), x = clamp01((t - T.turn) / D), m = Math.min(3, (v * D) / (1 - sc));
      const quickDown = dolly && E.down === 'quick'; // (v = 0 for 'dolly': m = 0, from rest)
      // ('quick': the tilt is under way at once — a sine in-out on time warped x^0.75 — so the letter slides up out of the
      // frame as the camera pans down; the drop builds up behind it (smootherstep) and both settle on the land)
      const G = quickDown ? x ** 3 * (x * (6 * x - 15) + 10) : 3 * x ** 2 - 2 * x ** 3;
      s = sc + (1 - sc) * ((x ** 3 - 2 * x ** 2 + x) * m + G); g = quickDown ? 0.5 - 0.5 * Math.cos(Math.PI * x ** 0.75) : easeInOut(x);
    }
    return [s, g];
  }
  // the title: where the camera's opening pose looks, titleDist × the letter's distance off, in the cruise's frame (it
  // stays put with the letter while the camera moves); as big as it was on the page
  const tq = new THREE.Quaternion(), te = new THREE.Euler(), tl = new THREE.Vector3(), tRoll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(1.2));
  function placeTitle(d) {
    const th = Math.tan(THREE.MathUtils.degToRad(baseFov / 2));
    const o0 = dolly ? cameraOffset(E, { t: 0, d, th, aspect: camera.aspect, opened: 0 }) : { boom: 0, push: 0, pitch: 0, yaw: 0, roll: 0 };
    tq.setFromEuler(te.set(o0.pitch, o0.yaw, o0.roll, 'YXZ'));
    const Dt = E.titleDist * d, hv = 2 * Dt * th;
    tl.set(E.titleX * hv * camera.aspect * 0.5, E.titleY * hv * 0.5, -Dt).applyQuaternion(tq).add(tmp.set(0, o0.boom, o0.push));
    skyTitle.group.position.copy(tl).applyQuaternion(base.quat).add(base.pos);
    skyTitle.group.quaternion.copy(base.quat).multiply(tq).multiply(tRoll); // (the page's −1.2° lean)
    const h = (skyTitle.cssH / innerHeight) * hv * E.titleSize;
    skyTitle.mesh.scale.set(h * skyTitle.aspect, h, 1);
    skyTitle.group.visible = !titleGone && t < T.turn;
    if (skyTitle.group.visible) skyTitle.update();
  }
  function finish() { // the opening is over: the camera is the visitor's, the engine's focus and lens as they were
    playing = false;
    pm.off('frame', onFrame);
    clouds.dispose(); deck?.dispose(); if (skyTitle) { scene.remove(skyTitle.group); skyTitle.dispose(); } scene.remove(sheet.group); sheet.dispose(); ask.dispose?.();
    camera.fov = baseFov; camera.updateProjectionMatrix(); pm.P.dofBlur = baseBlur;
    pm.setFocus(focusBefore);
    resolveDone();
  }
  const pv = new THREE.Vector3();
  function toScreen(x, y) { pv.set(x, y, 0); sheet.mesh.localToWorld(pv).project(camera); return [((pv.x + 1) / 2) * innerWidth, ((1 - pv.y) / 2) * innerHeight]; }
  function pageToScreen(px, py) { return toScreen((px / page.width - 0.5) * sheet.W, (0.5 - py / page.height) * sheet.H); }
  ask.onPress(() => { if (passed) return; passed = true; go = 0; });

  return {
    T: () => T, get t() { return t; }, mapStart, landed, done, sky, clouds, S, sheet, page, entry: E, deck, skyTitle, ask, camera, // (camera: tests)
    setEntry(patch) { // live, from spike/letter-entry.html (the way and the deck itself: on the next replay)
      Object.assign(E, patch); Object.assign(S, flightPatch(E)); plan(); ask.set(askLook());
      if (deck && deckY !== null) { deck.set(deckSettings(E, C, deckY, S.dist * home.pos.distanceTo(home.look))); deckOut = -1; }
    },
    start({ skipped: sk = false, held: h = false, inCloud = null } = {}) {
      if (playing) { if (!h) this.go(); if (sk) { noLetter = true; this.skip(); } return; }
      held = h && !sk;
      if (inCloud !== null) { // the Preface has had the letter: no letter here; on the first frame the clock is set to where
        // the camera, on its way down, is inCloud units above (+) or below (−) the top of the clouds (js/map3d/preface.js hands over there)
        noLetter = true; passed = true; titleGone = true; holdAt = 0; plan(); fromCloud = inCloud;
      }
      pm.setFocus(() => focusNow); pm.on('frame', onFrame); playing = true;
      if (sk) { noLetter = true; this.skip(); }
    },
    go() { held = false; },
    get held() { return held; },
    skip() { // the letter folds up from wherever it is, fast; the camera falls through the clouds; the map as usual
      if (skipped) return;
      skipped = true; go = 1; titleGone = true;
      if (!passed) { passed = true; holdAt = Math.min(t, T.holdEnd); plan(); }
    },
    get waiting() { return playing && !passed && t >= T.holdEnd - 1e-4; },
    get skipped() { return skipped; },
    get started() { return playing || hasLanded; },
    seek(v) { t = Math.max(0, v); if (t > T.holdEnd) passed = true; }, // tests: hold a moment
    set paused(v) { paused = v; }, // tests: the clock stands still (the frame still runs)
  };
}
