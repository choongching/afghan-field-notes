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
//   fl.start({ skipped })  play (skipped: the story was skipped before the letter: no letter, straight down)
//   fl.skip()              Skip: the letter folds away fast, a quick fall through the clouds, the map as usual
//   fl.mapStart / fl.landed / fl.done   Promises: the map's drawing begins · the camera is home · the opening is over
import { createFoldSheet, createLetterPage, SHEET_DEFAULTS } from './fold-sheet.js';
import { createPageAsk } from './fold-prompt.js';
import { createClouds, CLOUD_DEFAULTS } from './clouds.js';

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

export async function createLetterFlight(pm, { paras, host, settings = {}, clouds: cloudSettings = {} }) {
  const { THREE, scene, camera } = pm;
  const S = { ...FOLD_DEFAULTS, ...settings }, C = { ...CLOUD_DEFAULTS, ...cloudSettings };
  const pick = (keys) => Object.fromEntries(Object.keys(keys).filter((k) => k in S).map((k) => [k, S[k]]));

  // ---------- the letter, "continue", the clouds ----------
  const page = await createLetterPage({ paras, host, width: S.paperW, aspect: 0.5, foot: 60, speed: 6 });
  const sheet = createFoldSheet(pm, { page: page.canvas, ...pick(SHEET_DEFAULTS), aspect: page.aspect });
  sheet.group.visible = false; scene.add(sheet.group);
  const ask = createPageAsk(page, { style: S.ask, text: S.askText, size: S.askSize, tilt: S.askTilt, delay: S.askDelay, write: S.askWrite });
  const clouds = await createClouds(pm, C);
  clouds.visible = false;
  page.at(Infinity); sheet.refresh(); // the journal already written inside
  // shaders and textures ready before the hand-off (else the sky's first frame hitched ~200 ms compiling them)
  sheet.group.visible = true;
  sheet.group.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map) pm.renderer.initTexture(m.map); });
  try { await clouds.warm(); } catch { /* compiled on first use instead */ }
  sheet.group.visible = false;

  // ---------- the clock ----------
  let T = null, riseLead = 0, holdAt = null;
  const unfold = (x) => easeInOut((x - S.unfoldAt) / S.unfoldDur);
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
  const local = new THREE.Vector3(), lq = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), e = new THREE.Euler(), tmp = new THREE.Vector3();
  const center = new THREE.Vector3(pm.P.oEnd.lx, 0, pm.P.oEnd.lz);
  const baseFov = camera.fov, baseBlur = pm.P.dofBlur, focusBefore = pm.getFocus?.() ?? null;
  let t = 0, playing = false, paused = false, passed = false, go = 1, skipped = false, noLetter = false;
  let introLen = 9, introDone = false, introPlayed = false, focusNow = 10, mapStarted = false, hasLanded = false;
  let resolveMap, resolveLanded, resolveDone;
  const mapStart = new Promise((r) => { resolveMap = r; }), landed = new Promise((r) => { resolveLanded = r; }), done = new Promise((r) => { resolveDone = r; });

  function onFrame({ now, dt }) {
    if (!playing) return;
    const life = now / 1000; // the letter's own sway and ripple: alive while the story waits
    // the clock: eases to a stop at the open letter, waits there for the visitor, sets off again gently; Skip runs it fast
    const G = T.holdEnd, wait = !passed && t >= G - 1e-4;
    if (!wait && !paused) {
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
    const sc = S.cruise, v = sc / Math.max(0.1, T.turn);
    let s = v * t, g = 0;
    if (t >= T.turn) {
      const D = Math.max(0.1, T.arrive - T.turn), x = clamp01((t - T.turn) / D), m = Math.min(3, (v * D) / (1 - sc));
      s = sc + (1 - sc) * ((x ** 3 - 2 * x ** 2 + x) * m + (3 * x ** 2 - 2 * x ** 3)); g = easeInOut(x);
    }
    bez(fly.pos, fly.p0, fly.c, home.pos, Math.min(1, s));
    camera.position.copy(fly.pos);
    camera.lookAt(tmp.copy(fly.pos).addScaledVector(dir, -50).addScaledVector(UP, 50 * Math.tan(THREE.MathUtils.degToRad(S.pitch)))); qa.copy(camera.quaternion);
    camera.lookAt(home.look); qb.copy(camera.quaternion); camera.quaternion.slerpQuaternions(qa, qb, g);
    fly.look.copy(home.look);
    // the clouds: the lens breathes in them, the depth of field lets go (it knows only the land's depth), they part
    const u = clamp01((t - T.turn) / Math.max(0.1, T.arrive - T.turn));
    const fov = baseFov + C.fovPunch * (t > T.turn ? Math.sin(Math.PI * u ** 0.6) ** 2 : 0);
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const inClouds = smooth((t - T.turn + 0.8) / 0.8) * (1 - smooth((u - 0.7) / 0.3));
    pm.P.dofBlur = baseBlur * (1 - C.sharp * inClouds);
    camera.updateMatrixWorld();
    clouds.visible = t < T.arrive + 0.5;
    clouds.tick(now, { hole: smooth((u - C.holeAt) / Math.max(0.05, C.holeDur)), center, sky: 1 - smooth((u - 0.55) / 0.45) });

    // the letter: in the camera's frame while it flies with it (from far and off-centre to close), then left in the sky
    if (t < T.freeze || !base.set) { base.pos.copy(camera.position); base.quat.copy(camera.quaternion); base.set = true; }
    const d = S.dist * home.pos.distanceTo(home.look), vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), vw = vh * camera.aspect;
    sheet.group.scale.setScalar((S.size * vh * page.width) / (700 * 1.5714));
    const o = t < T.refoldAt ? unfold(t) : unfold(T.refoldAt) * (1 - easeInOut((t - T.refoldAt) / S.refoldDur));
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
    sheet.group.visible = !noLetter && l < 1;
    sheet.group.updateMatrixWorld();
    // "continue": written on the page at the stop; the invisible button laid over it on screen
    if (ask.tick(dt, wait)) { page.draw(); sheet.refresh(); }
    ask.place(pageToScreen);
    // focus: the letter, then the land
    const r = smooth((t - T.freeze) / S.rack);
    focusNow = lerp(camera.position.distanceTo(sheet.group.position), camera.position.distanceTo(fly.look), r);

    if (!hasLanded && t >= T.arrive) { hasLanded = true; resolveLanded(); }
    if (introDone && t >= T.arrive + 0.6) finish();
  }
  function finish() { // the opening is over: the camera is the visitor's, the engine's focus and lens as they were
    playing = false;
    pm.off('frame', onFrame);
    clouds.dispose(); scene.remove(sheet.group); sheet.dispose(); ask.dispose?.();
    camera.fov = baseFov; camera.updateProjectionMatrix(); pm.P.dofBlur = baseBlur;
    pm.setFocus(focusBefore);
    resolveDone();
  }
  const pv = new THREE.Vector3();
  function toScreen(x, y) { pv.set(x, y, 0); sheet.mesh.localToWorld(pv).project(camera); return [((pv.x + 1) / 2) * innerWidth, ((1 - pv.y) / 2) * innerHeight]; }
  function pageToScreen(px, py) { return toScreen((px / page.width - 0.5) * sheet.W, (0.5 - py / page.height) * sheet.H); }
  ask.onPress(() => { if (passed) return; passed = true; go = 0; });

  return {
    T: () => T, get t() { return t; }, mapStart, landed, done,
    start({ skipped: sk = false } = {}) {
      if (playing) return;
      pm.setFocus(() => focusNow); pm.on('frame', onFrame); playing = true;
      if (sk) { noLetter = true; this.skip(); }
    },
    skip() { // the letter folds up from wherever it is, fast; the camera falls through the clouds; the map as usual
      if (skipped) return;
      skipped = true; go = 1;
      if (!passed) { passed = true; holdAt = Math.min(t, T.holdEnd); plan(); }
    },
    get waiting() { return playing && !passed && t >= T.holdEnd - 1e-4; },
    get skipped() { return skipped; },
    get started() { return playing || hasLanded; },
    seek(v) { t = Math.max(0, v); if (t > T.holdEnd) passed = true; }, // tests: hold a moment
    set paused(v) { paused = v; }, // tests: the clock stands still (the frame still runs)
  };
}
