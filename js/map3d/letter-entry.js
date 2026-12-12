// How the folded letter comes into the sky (js/map3d/letter-flight.js), and the clouds right behind it.
// The user, 2026-12-12, with a storyboard of four frames (01 … 04): "camera dolly" — the letter does not fly in; it hangs
// still in the air just below the frame, and the camera comes to it: it moves down (a crane / boom) or tilts down, and
// pushes in (the dolly), so the letter rises in from the bottom edge, bigger as it comes (01 → 03), and is framed a
// little below the middle; the camera stops; then the letter opens where it is (04). And from 01 to 04, clouds behind the
// paper: "not too distant away, but close enough to be noticeable".
// Tuned on spike/letter-entry.html (the live site in a frame, ?entry=<json>); ENTRY_DEFAULTS = the site as it is now.
//
// The camera's move is an offset from the flight's own cruise (the letter is placed in the cruise's frame, so it stays
// put while the camera moves): at the start the camera is pushed back and up (crane) and/or pitched up (tilt) by just
// enough to put the letter at (startX, startY) on screen at startSize of its size at rest; the offset eases to nothing
// over dollyDur s. At rest the camera looks a touch above the letter (restY: it sits a little below the middle, as in
// frame 03), and centres it as it opens (04).
// The title in the sky ('sky' | 'card'): hung in the cruise's frame where the camera's opening pose looks (titleX, titleY),
// titleDist × the letter's distance off, as big as it was on the page (titleSize); the camera's move then leaves it above.
// The clouds behind it: a second cloud deck (js/map3d/clouds.js, the site's own E · Volume look) at the letter's height,
// smaller clouds, starting deckFrom units behind the letter and gone by deckFar; drawn under the letter (its composite
// goes over the scene, so the letter is drawn after it).
export const ENTRY_DEFAULTS = {
  way: 'fly',        // 'fly' = the letter flies in from far and off-centre (the site until a pick) · 'dolly' = the camera comes to it
  // the camera's move ('dolly')
  dollyDur: 1.4,     // s, the whole move (the user, 2026-12-12: 3× faster than the first 4.2 s — "too slow")
  ease: 'inOut',     // 'inOut' (sets off and settles) · 'out' (already moving, settles) · 'soft' (a gentler in-out)
  startY: -1.15,     // where the letter's middle starts on screen (−1 = the bottom edge, 0 = the middle)
  startX: -0.04,     // … left ↔ right
  startSize: 0.6,    // its size at the start, × its size at rest (the push in)
  crane: 1,          // how the letter rises into frame: 1 = the camera moves down · 0 = it tilts down · between = both
  camRoll: 2.5,      // ° the camera's roll at the start, settling level
  restY: -0.22,      // where it rests on screen, folded (frame 03); centred as it opens
  lean: 4,           // ° the letter's own lean in the frame (frames 01 … 04)
  pitch: null,       // ° the cruise's pitch (+ up), over the flight's (6: open air above); null = the flight's
  unfoldAt: null,    // s it opens, over the flight's (3.5); null = the flight's, or for 'dolly' openAt of the way through the move
  openAt: 0.7,       // 'dolly': it starts to open while the camera is still settling (the user, 2026-12-12: "unfold sooner …
                     // I need to stare at it for a long time … seamlessly smooth"; it waited till 0.4 s after the move)
  unfoldDur: 2,      // 'dolly': s it takes to open (the flight's own: 2.8), on a gentler ease that gets going sooner
  // after "continue" ('dolly'; the user, 2026-12-12: "make these re-folding back scene faster and just pan and dolly
  // down, do not need to 'pause' … make everything scene smooth"; the camera's turn used to ease in from a standstill,
  // level for ≈ 1.2 s after the letter had folded)
  riseAt: -1,        // s from landing that the land starts to rise (and the frame, seals and title come in with it, as
                     // ever): − = while the camera is still settling (the user, 2026-12-12: "I need to stare at the flat
                     // plane surface for a long time … sooner … all at the same time in parallel"; it was 0: on landing)
  riseDur: 2,        // s the land takes to rise (the map's own oRise: 2.8); the rivers, pencil and names follow it sooner
  standAt: 0.35,     // where the camera stands in the sky for the dolly (× the cruise's way down: 1 = where it used to turn)
  refoldDur: 1.2,    // s it folds back up (the flight's own: 2.2)
  turnAt: -0.15,     // s after it has folded that the camera turns down (−: as the last fold closes; the flight's: +0.2)
  land: 3.8,         // s from the turn to landing (the flight's own: 4.9)
  down: 'quick',     // the turn down: 'quick' = under way at once, settling on the land · 'inOut' = as the flight's
  // the clouds behind the letter
  deck: false,       // a cloud bank at the letter's height, close behind it
  deckTop: 1.5,      // its top, above (+) or below (−) the letter, world units (the map is 16 across; the letter ≈ 2.5 from the camera)
  deckDepth: 9,      // its thickness
  deckFrom: 3,       // the clouds begin this far behind the letter
  deckFar: 45,       // … and are gone by this far
  deckCover: 0.55,   // how much of it is cloud
  deckSize: 3,       // its clouds, × smaller than the sea below's
  deckLayers: 2,     // strata in it
  deckSoft: 0.6,     // how far it melts into the sky with distance (0 = crisp to the end)
  deckOut: 'stay',   // once the letter has folded: 'stay' (one more layer to sink through) · 'fade' (it thins away)
  // the handwritten title (2026-12-12: "part of the paper folding scene … same universe and same sky")
  title: 'page',     // 'page' = on its own paper page, the sky flying in after (the site until a pick) · 'sky' = written in the
                     // sky, ink in the air · 'card' = on a sheet of the letter's paper in the sky (js/map3d/sky-title.js).
                     // Both: the sky is up under the ink drop, the drop opens onto it, the title is written and unwritten
                     // there, and the camera's move starts from it (the letter waits below the frame)
  titleDist: 1.6,    // how far off it hangs, × the letter's distance at rest
  titleSize: 1,      // its size at the start, × its size on the page
  titleX: -0.04,     // where it sits in the opening shot (−1 … 1, as on the page: a touch left …)
  titleY: 0.06,      // … and up
  titleLeave: 0.3,   // s the hand takes to unwrite it (the overture's titleLeaveIn: 0.6 on the page; "faster", 2026-12-12)
  titleHold: null,   // s it holds once written (null = the overture's, 2.2)
  goAt: -0.35,       // s: the camera sets off this long before (−) or after (+) the unwriting starts — already moving
                     // as "AFGHANISTAN" (the last word written, the first unwritten) is erased (the user, 2026-12-12)
  // "continue" on the letter (js/map3d/fold-prompt.js): how it shows it can be pressed — 'loop' (a pencil loop on hover,
  // the site until a pick) · 'hatch' (+ pencil hatching scribbled in on hover) · 'drawn' (the loop and light hatching
  // there as soon as it is written, darker on hover)
  askMark: 'loop', askHatch: 0.85, askHatchRest: 0.55, askHatchGap: 0.2,
  askSize: null,     // × the writing's size (null = the flight's, 0.85)
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const EASE = {
  inOut: (x) => { x = clamp01(x); return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; },
  out: (x) => 1 - (1 - clamp01(x)) ** 3,
  soft: (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); },
};

// ?entry=<json> (the spike page passes its settings this way; nothing else does)
export function readEntry(qs) {
  if (!qs.has('entry')) return null;
  try { return JSON.parse(qs.get('entry') || '{}'); } catch { return {}; }
}

// the flight's own settings this entry changes
export function flightPatch(E) {
  const p = {};
  if (E.pitch != null) p.pitch = E.pitch;
  if (E.unfoldAt != null) p.unfoldAt = E.unfoldAt;
  else if (E.way === 'dolly') p.unfoldAt = E.dollyDur * E.openAt; // it opens as the camera settles: one movement
  if (E.way === 'dolly') for (const k of ['unfoldDur', 'refoldDur', 'turnAt', 'land']) if (E[k] != null) p[k] = E[k];
  if (E.way === 'dolly' && E.riseAt != null) p.mapAt = E.riseAt;
  return p;
}

// the camera's offset from the cruise at time t: { boom, push } in world units (up, back), { pitch, yaw, roll } in radians
// d = the letter's distance at rest, th = tan(fov / 2), aspect = the screen's, opened = 0 … 1 how far it has opened
export function cameraOffset(E, { t, d, th, aspect, opened }) {
  const e = 1 - (EASE[E.ease] || EASE.inOut)(t / Math.max(0.1, E.dollyDur));
  const D0 = d / Math.max(0.05, E.startSize);                  // the camera's distance at the start
  const a0 = -Math.atan(E.startY * th);                        // how far below the axis the letter must start (+ = below)
  const c = clamp01(E.crane), boom0 = D0 * Math.tan(c * a0), tilt0 = (1 - c) * a0;
  const rest = -Math.atan(E.restY * th) * (1 - clamp01(opened));
  const yaw0 = Math.atan(E.startX * th * aspect);
  return {
    boom: boom0 * e, push: (D0 - d) * e,
    pitch: tilt0 * e + rest * (1 - e), yaw: yaw0 * e, roll: (E.camRoll * Math.PI / 180) * e,
  };
}

// the cloud bank's settings over the sea's (CLOUD_DEFAULTS), its middle at the letter's height y; d = the letter's distance
export function deckSettings(E, C, y, d) {
  const top = y + E.deckTop;
  return {
    lo: top - E.deckDepth, hi: top, layers: Math.max(1, Math.round(E.deckLayers)), cover: E.deckCover,
    scale: C.scale * E.deckSize, thin: 0.15, bandK: C.bandK * 0.8,
    near0: d + E.deckFrom * 0.6, near1: d + E.deckFrom * 1.4,
    far0: E.deckFar * (1 - 0.6 * E.deckSoft), far1: E.deckFar, haze: C.haze * (0.4 + E.deckSoft),
    holeTop: 1, order: 1, // drawn after the sea below (it is nearer), before the letter
  };
}
