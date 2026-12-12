// The seam between the handwritten title and the folded letter in the sky (js/site-3d.js): one world or two.
// The user, 2026-12-12: the title on its warm paper and the letter in a grey sky "are not gel together … different
// background, diff texture, and different 'space'"; the hard request: keep the paper texture over the whole opening.
// Tuned on spike/opening-sky.html (all of it, live over the site); SKY_DEFAULTS = the site as it was until a pick.
//
// The pieces it moves:
//   the title's page    its paper colour (.ov::before) and vignette (the overture's own)
//   the hand-off        'fly'    the sky flies in as a feathered picture, scaled up from flyFrom (as it was)
//                       'lift'   no picture: the page lifts off a sky behind it (best when the sky is the page's colour)
//                       'behind' the sky comes up behind the title while it holds (once it is written: the map's build
//                                hitches the pen); the page lifts off it, the title is unwritten on the air
//   the sky             the table's grey, the page's colour or its own; it turns back to the table's on the way down
//                       (skyBack0 … skyBack1 of the descent), so the land lands on its own table; the clouds' colours;
//                       the camera's pitch while it cruises (+ up: only air · − down: the cloud sea in view; the clouds
//                       are laid over the scene, so keep it up while the letter is out) and, 'behind', while the title
//                       holds (titlePitch), lifting to the cruise's over the letter's first pitchLift s
//   the veil            the title's vignette carried on over the sky (one layer over both, so nothing doubles)
//   the paper grain     js/map/paper.js's sheet over the whole story: when it lifts off ('page': with the title's page, so
//                       the sky is clean; at the hand-off as it was; on landing; when the map's opening is over; never) and how
//                       strong it lies over the sky; and the same grain baked into the letter's own paper (it moves and
//                       folds with the sheet: the paper has the texture, not the air)
//   the letter          where it flies in from and when it opens (FOLD_DEFAULTS' own keys, over them)
//
// const sky = createOpeningSky(settings, { html, overtureEl })
//   sky.S · sky.overture (overture settings) · sky.flight() (createLetterFlight's settings/clouds/sky) · sky.early
//   sky.fly (the stage flies in) · sky.mount() · sky.skyUp() · sky.handoff() · sky.bind(flight) · sky.set(patch) (live)
import { PAPER_DEFAULTS, toothTile, mottleTile } from '../map/paper.js';

export const SKY_DEFAULTS = {
  // the title's page
  page: '#ebe7dd', vignette: 0.2, inkDrop: true, titleHold: 2.2,
  // the hand-off
  entry: 'fly', flyFrom: 0.4, flySeconds: 2.8, pageLift: 0.7, behindHold: 1.2, // behindHold: s the title stays on the air
  // the sky
  skyMode: 'table', skyColor: '#e4ded1', skyBack0: 0.2, skyBack1: 0.75, pitch: 6, titlePitch: -8, pitchLift: 3.5,
  cloudLit: '#fbf8f1', cloudShade: '#8c857a',
  // the veil: the title's vignette kept over the sky
  vigSky: false,
  // the paper grain: when the screen's grain lifts off ('page' = with the title's page: the sky clean), and the same grain
  // on the letter's own paper (strength, size × the screen's)
  grain: 'handoff', grainSky: 1, grainLift: 1.6, letterGrain: 0, letterGrainSize: 1,
  // the letter (over FOLD_DEFAULTS)
  flyIn: 4.5, fromFar: 4, fromX: -0.35, fromY: 0.22, unfoldAt: 3.5, letterLight: 0.62,
  letterTint: '#ffffff', // a warmth laid on the letter's paper (the tone mapping greys it: cool beside a warm sky)
};
const TABLE = '#b8b5af'; // paper-map.js BG

// The sky is drawn through the engine's ACES filmic tone mapping (paper-map.js: exposure 1.16), which greys and darkens a
// colour (#ebe7dd came out ≈ 225,224,221). untone(c, exposure) turns a linear colour into the one that comes out of the
// tone mapping as c, so the sky is the page's paper to the pixel. three.js's ACESFilmicToneMapping, inverted: its output
// matrix, its RRT+ODT fit (a quadratic per channel), its input matrix, the exposure.
const ACES_IN = [[0.59719, 0.35458, 0.04823], [0.07600, 0.90834, 0.01566], [0.02840, 0.13383, 0.83777]];
const ACES_OUT = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
function inv3(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [[A, c * h - b * i, b * f - c * e], [B, a * i - c * g, c * d - a * f], [C, b * g - a * h, a * e - b * d]].map((r) => r.map((x) => x / det));
}
const IN_INV = inv3(ACES_IN), OUT_INV = inv3(ACES_OUT);
const mul = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
function unfit(y) { // v such that (v(v + .0245786) − .000090537) / (v(.983729v + .432951) + .238081) = y
  y = Math.min(y, 0.99);
  const A = 1 - 0.983729 * y, B = 0.0245786 - 0.432951 * y, C = -(0.000090537 + 0.238081 * y);
  return (-B + Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
}
export function untone(c, exposure = 1) {
  const v = mul(IN_INV, mul(OUT_INV, [c.r, c.g, c.b]).map(unfit)).map((x) => Math.max(0, (x * 0.6) / exposure));
  c.r = v[0]; c.g = v[1]; c.b = v[2];
  return c;
}

// ?sky=<json> (the spike page passes its settings this way; nothing else does)
export function readSky(qs) {
  if (!qs.has('sky')) return null;
  try { return JSON.parse(qs.get('sky') || '{}'); } catch { return {}; }
}

export function createOpeningSky(settings, { html, overtureEl }) {
  const S = { ...SKY_DEFAULTS, ...(settings || {}) };
  const custom = !!settings; // without ?sky the overture keeps its own (and ?tune's saved) settings
  let flight = null, veil = null;
  const skyHex = () => (S.skyMode === 'page' ? S.page : S.skyMode === 'custom' ? S.skyColor : null);
  const css = () => {
    const r = html.style, withPage = S.grain === 'page';
    r.setProperty('--grain-sky', S.grainSky); r.setProperty('--page-lift', `${S.pageLift}s`);
    r.setProperty('--grain-lift', `${withPage ? S.pageLift : S.grainLift}s`); r.setProperty('--grain-delay', withPage ? '0s' : '.4s');
    r.setProperty('--sky-vig', S.vignette);
    if (custom) overtureEl.style.setProperty('--paper', S.page);
    if (custom) overtureEl.style.setProperty('--ov-vig', S.vigSky ? 0 : S.vignette);
    const stage = document.getElementById('map'); if (stage && skyHex()) stage.style.background = skyHex();
  };
  // the screen's paper grain (js/map/paper.js: the tooth + the mottle, soft-light) baked into the letter's paper, at about the
  // size it has on screen (the page is drawn at 2.4 px per page px, and shown at ≈ 0.6 screen px per page px)
  let tiles = null, grained = -1;
  const grainLetter = () => {
    const page = flight?.page; if (!page) return;
    const key = S.letterGrain * 1000 + S.letterGrainSize; if (key === grained) return; grained = key;
    if (S.letterGrain <= 0) { page.repaper(null); flight.sheet.refresh(); return; }
    tiles ??= { tooth: toothTile(PAPER_DEFAULTS, 2), mottle: mottleTile(PAPER_DEFAULTS) };
    const k = (page.scale / 0.6) * S.letterGrainSize; // canvas px per screen px, × the knob
    page.repaper((g, w, h) => {
      g.globalCompositeOperation = PAPER_DEFAULTS.blend; g.globalAlpha = Math.min(1, S.letterGrain);
      const lay = (tile, css) => { const p = g.createPattern(tile, 'repeat'); const m = new DOMMatrix().scale((css * k) / tile.width); p.setTransform(m); g.fillStyle = p; g.fillRect(0, 0, w, h); };
      lay(tiles.mottle, 1400 * PAPER_DEFAULTS.mottleSize * 0.5);
      lay(tiles.tooth, 512);
      if (S.letterGrain > 1) { g.globalAlpha = S.letterGrain - 1; lay(tiles.tooth, 512); }
    });
    flight.sheet.refresh();
  };
  const tint = () => { const m = flight?.sheet?.material; if (m) { m.color.set(S.letterTint); m.emissive.set(S.letterTint); } };
  const api = {
    S,
    get early() { return S.entry === 'behind'; },
    get fly() { return S.entry === 'fly'; },
    // the overture's own settings (only with ?sky: else ?tune's saved ones stand)
    overture: custom ? { inkDrop: !!S.inkDrop, titleHold: S.titleHold, vignette: S.vigSky ? 0 : S.vignette,
      flyFrom: S.entry === 'fly' ? S.flyFrom : 1, flySeconds: S.entry === 'fly' ? S.flySeconds : Math.max(S.flySeconds, S.pageLift) } : {},
    flight: () => ({
      settings: custom ? { pitch: S.pitch, flyIn: S.flyIn, fromFar: S.fromFar, fromX: S.fromX, fromY: S.fromY, unfoldAt: S.unfoldAt, light: S.letterLight } : {},
      clouds: custom ? { lit: S.cloudLit, shade: S.cloudShade } : {},
      sky: { color: skyHex(), back0: S.skyBack0, back1: S.skyBack1, untone, heldPitch: S.entry === 'behind' ? S.titlePitch : null, lift: S.pitchLift },
    }),
    mount() { // at once, before the story plays
      css();
      if (S.grain !== 'handoff' && S.grain !== 'page') html.classList.add('sky-grain');
      if (S.vigSky) {
        veil = Object.assign(document.createElement('div'), { id: 'skyVeil' }); veil.setAttribute('aria-hidden', 'true');
        document.body.append(veil);
      }
    },
    skyUp() { overtureEl.classList.add('sky-under'); }, // 'behind': the sky is rendering: the page lifts off it
    handoff() { if (S.entry !== 'fly') overtureEl.classList.add('sky-under'); },
    bind(fl) { // the grain (and the veil) lift off at the chosen moment
      flight = fl; tint(); grainLetter();
      const lift = () => { html.classList.remove('sky-grain'); veil?.classList.add('off'); };
      if (S.grain === 'landed') fl.landed.then(lift);
      else if (S.grain === 'drawn') fl.done.then(lift);
      else if (S.grain === 'handoff') fl.landed.then(() => veil?.classList.add('off'));
    },
    set(patch) { // live, from the spike: what can change while it plays
      Object.assign(S, patch);
      css();
      veil?.style.setProperty('--sky-vig', S.vignette);
      if (flight) {
        Object.assign(flight.sky, { color: skyHex(), back0: S.skyBack0, back1: S.skyBack1, heldPitch: S.entry === 'behind' ? S.titlePitch : null, lift: S.pitchLift });
        for (const k of ['pitch', 'flyIn', 'fromFar', 'fromX', 'fromY']) flight.S[k] = S[k];
        flight.clouds.set({ lit: S.cloudLit, shade: S.cloudShade });
        flight.sheet.set({ light: S.letterLight }); tint(); grainLetter();
      }
    },
    TABLE,
  };
  return api;
}
