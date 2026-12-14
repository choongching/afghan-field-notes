// The Preface: the big title in the sky, the start of everything (spike, 2026-12-12: spike/preface.html; not in the site).
// After the user's reference (a screen recording, 2026-12-11): a title hanging in a blue sky with a cumulus bank building
// below it; the camera tilts down, the bank (nearer than the words) rises faster and swallows them from below, the frame
// goes white inside the cloud, and the camera comes out under the cloud base into clear air. Ours: "Field Notes from /
// AFGHANISTAN" written by the overture's own scribbling hand (js/scribble.js, Kalam) in the air between soft layers of
// cloud; it is NOT unwritten — it is left hanging there, and the camera dollies and pans away downwards, through the bank,
// and comes out in the clear air under it where the folded letter hangs (js/map3d/fold-sheet.js), a sea of cloud below
// it. No land: the title is "way above the ground"; the map comes only after the letter.
//
// Its own small scene (no map): the sky, the clouds (a ray-marched volume, three decks: the bank under the title, wisps
// at the title's height, the sea under the letter; the field of js/map3d/clouds.js), the title (a plane in the air) and
// the letter. The clouds are marched twice, split at the title's plane, so a cloud nearer than the words is laid over
// them and one further off shows between the strokes; the letter's depth stops the march as an opaque thing.
//
// Then the letter (the site's: the journal already written inside, js/map3d/fold-sheet.js) unfolds by itself as the
// camera settles, the camera pushing in so it can be read; it waits, "continue" written in its corner by the same hand
// (js/map3d/fold-prompt.js); a click folds it back up and the camera pans and sinks straight down into the sea of cloud
// under it (the map's part is not here).
//
// const pf = await createPreface({ canvas, settings, paras, host })   paras: the journal's paragraphs (no paras: a blank
//   sheet); host: an element for laying the writing out
//   pf.S · pf.set(patch) (live; a change to the title's words or size rewrites it) · pf.t (s) · pf.seek(t) · pf.playing
//   pf.T() → { titleAt, titleDone, moveAt, moveEnd, openAt, openEnd, holdEnd, folded, downAt, downEnd }
//   pf.waiting (the open letter waits for "continue") · pf.press() (as the click on it) · pf.ask · pf.ready
//   pf.dispose()
import * as THREE from '../../vendor/three-0.187.0/three.module.js';
import { makeField } from './clouds.js';
import { createFoldSheet, createLetterPage, SHEET_DEFAULTS } from './fold-sheet.js';
import { createPageAsk } from './fold-prompt.js';
import { FOLD_DEFAULTS } from './letter-flight.js';
import { buildScribble, measureLine } from '../scribble.js';
import { loadHandFont, OVERTURE_DEFAULTS } from '../overture.js';

// the user's pick, pasted 2026-12-12 from spike/preface.html (verbatim): B · Crane straight down, tuned (was A · tilt and sink)
export const PREFACE_DEFAULTS = {
  // ---- the title (the overture's typography: Kalam, its hand, its ink) ----
  kicker: 'Field Notes from', name: 'AFGHANISTAN', kickerSize: 0.4, // × the name's size
  align: 'left', //      'left' (as the overture lays it out) | 'centre'
  titleW: 15, //         its width in the air (world units; the letter is 1 wide)
  titleDist: 26, //      from the camera at the start
  aimBelow: 3, //        the camera looks this far below the title at the start (the title sits in the upper third)
  titleX: 0, //          sideways in the opening shot
  ink: '#37332e', inkAir: 0.06, // the sky's air laid over the ink (it is far off)
  titleAt: 0.9, titleWrite: 3.2, titleHold: 1.1, // s: the hand starts · writes it in · it hangs, written, before the move
  // ---- the move: the camera dollies and pans away downwards ----
  dur: 3.1, //           s, from the title to the letter
  ease: 'soft', //       inOut | soft | quick (fast middle) | glide (sets off briskly, long settle)
  dropBias: 0.9, //     < 1 drops early (the title leaves fast), > 1 drops late (it moves forward first)
  lookBias: 1, //      < 1 the eyes lead down to the letter, > 1 they stay on the title longer
  dive: 0, diveAt: 0.5, // ° the camera noses down, past the line to its target, and where in the move it peaks
  bank: 0, //            ° it rolls into the move (a drone's bank), back level by the end
  arc: 0, //             units it swings out sideways on the way down
  push: 0, //            units it flies forward (toward / under the words) mid-move
  orbit: 0, //           ° it circles round the letter on the way down (a descending spiral)
  creep: 0.15, //         units/s it drifts in toward the title while it is written (never quite still)
  breath: 1, //          a hand-held breath, all the time
  letterDist: 2.2, restY: 0.08, // where it ends: the letter's distance, and the letter a little below the middle
  fov: 40, fovEnd: 40,
  // ---- the colour of it all (a white balance over the whole picture: sky, clouds, title, letter) ----
  // (the defaults lean it toward the map's warm, quiet table and paper: the sky "way too blue and bright", 2026-12-12)
  temp: 0.35, tint: 0.05, expo: -0.18, sat: 0.62, con: 0.95, sepia: 0.12, sepiaCol: '#f1e3c9',
  vignette: 0.25, vigSize: 0.45, vigSoft: 0.75, vigCol: '#8a7a66', // how dark the corners · where it starts · how soft · toward
  // ---- the sky ----
  skyTop: '#93abbf', skyHorizon: '#dde2e2', skyBelow: '#cdd2d3', sunGlow: 0.08,
  underTint: 0.18, under: '#8f979e', // the air under the bank: a shade darker and cooler
  sunAz: 235, sunAlt: 30, lit: '#fbf8f1', shade: '#8d9097', // (sun azimuth: 0 = the way the camera looks at the start, + clockwise)
  // ---- the clouds ----
  cloudsIn: 0.8, //      s for the clouds to come up out of the sky's colour at the start (0 = there from the first frame)
  camAbove: -2, //       the camera starts this far above the bank's typical tops (− = among the highest domes: skimming them, the reference)
  titleUp: 2, //         the title hangs this far above the camera's eye
  bankDepth: 14, bankCover: 0.58, bankTowers: 0.6, // its thickness (to its typical top); how cloudy; towers rising above the tops (× the thickness)
  bankBelow: 5, //       its base, this far above the letter
  wisp: 0.32, wispDepth: 5, wispStretch: 3, // thin layers at the title's height, in front of and behind it
  seaGap: 6, seaDepth: 8, seaCover: 0.72, //  the sea of cloud under the letter
  scale: 0.018, billow: 0.75, erode: 0.8, soften: 0.4, floor: 0.42, whiteout: 0.45, dome: 0.5,
  // (soften: the bellies' shade · floor: the light deep inside a cloud · whiteout: lighter inside the bank while the camera
  // passes through · dome: how round the tops are, 0 = cut flat)
  density: 4.5, lightK: 1.2, bright: 1.15, haze: 0.5, wind: 0.6, windDir: 140,
  boil: 0.35, //         the clouds slowly change shape in place, as well as drifting (the user, 2026-12-13: "frozen")
  // (the clouds' drift and boil run on their own clock, all the time: the story's clock stops while the letter waits)
  near0: 0.3, near1: 1.8, far0: 70, far1: 190,
  steps: 96, stepLen: 0.45, res: 0.5,
  // ---- the letter ----
  letterLight: 0.62, letterSun: 2.15, letterLean: -10, letterTurn: 11.5, letterSway: 1,
  // ---- the mouse (the user, 2026-12-13: "react to mouse cursor, but very subtle, very soft and not obvious") ----
  follow: 1.1, //        ° the paper turns toward the cursor
  followCam: 0.5, //     ° the camera leans round the letter toward the cursor (the clouds behind slide a touch)
  followEase: 1.4, //    s to catch up with the cursor (soft: it trails, then settles and holds still)
  // ---- the letter opens, waits, folds; the camera goes on down (the site's letter: FOLD_DEFAULTS for the rest) ----
  openAt: -0.7, //       s from the camera's arrival (− = it opens as the camera settles)
  unfoldDur: 1.9, //       s
  readFill: 0.86, readY: 0, readStill: 1, // readStill: how still it all holds while the letter is open (1 = dead still) // as it opens the camera pushes in: the open letter fills this much of the view's height
  askMark: 'loop', askSize: 0.92, // "continue": how it shows it can be pressed ('loop' · 'hatch' · 'drawn'), its size
  refoldDur: 0.8, //     s, after "continue"
  downAt: -0.1, //      s from the letter folded: the camera pans down (− = as the last fold closes)
  downDur: 3.2, downPitch: 59, downDrop: 9, // s · ° it turns down · how far it sinks (into the sea of cloud)
};

const EASE = {
  inOut: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  soft: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
  quick: (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2),
  glide: (x) => 0.55 * (1 - (1 - x) ** 3) + 0.45 * (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const TITLE_KEYS = ['kicker', 'name', 'kickerSize', 'align', 'titleWrite'];

// ---------- GLSL ----------
const QUAD_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const SKY_GLSL = /* glsl */ `
  uniform vec3 uTop, uHor, uBelow, uSunDir, uUnderCol; uniform float uSunGlow, uUnder;
  vec3 skyAt(vec3 rd) {
    float y = rd.y;
    vec3 c = y > 0.0 ? mix(uHor, uTop, pow(smoothstep(0.0, 0.35, y), 0.6)) : mix(uHor, uBelow, smoothstep(0.0, 0.2, -y));
    c += vec3(1.0, 0.96, 0.88) * pow(max(0.0, dot(rd, uSunDir)), 10.0) * uSunGlow;
    return mix(c, uUnderCol, uUnder);
  }
  vec3 rayDir(vec2 uv) { vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0); v /= v.w; return normalize((uCamWorld * vec4(v.xyz, 0.0)).xyz); }
`;
const SKY_FRAG = /* glsl */ `
  uniform mat4 uInvProj, uCamWorld;
  ${SKY_GLSL}
  varying vec2 vUv;
  void main() { gl_FragColor = vec4(skyAt(rayDir(vUv)), 1.0); }
`;
const VOL_FRAG = /* glsl */ `
  uniform highp sampler3D tField; uniform sampler2D tDepth;
  uniform mat4 uInvProj, uCamWorld; uniform vec3 uCam, uCamFwd;
  ${SKY_GLSL}
  uniform vec4 uDeck[3];   // lo, hi (the tallest towers), cover, the typical top (× the slab)
  uniform vec4 uDeckK[3];  // on, stretch (the field squashed in height), density ×, seed
  uniform vec3 uSun, uLit, uShade, uTitleP, uTitleN;
  uniform vec2 uWind; uniform float uBoil;
  uniform float uInside, uDome, uFloor, uScale, uBillow, uErode, uSoften, uDensity, uLightK, uBright, uHaze, uTime, uIn, uPass, uNear, uFar;
  uniform float uNear0, uNear1, uFar0, uFar1, uSteps, uStepLen;
  varying vec2 vUv;
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  float cloudAt(vec3 p, vec4 D, vec4 K) {
    float h = (p.y - D.x) / max(0.01, D.y - D.x);
    if (h < 0.0 || h > 1.0) return -1.0;
    vec3 q = p * uScale; q.y *= K.y; q += vec3(uWind.x, uBoil, uWind.y) * uTime + vec3(K.w, K.w * 0.37, K.w * 0.71);
    vec2 n = texture(tField, q).rg;
    float base = mix(n.r, n.g, uBillow);
    // towers: the tops rise and fall over the deck (low-frequency), flat bottoms, rounded tops
    float tn = texture(tField, vec3(p.xz * uScale * 0.33 + K.w, 0.37 + K.w)).r;
    float top = D.w + (1.0 - D.w) * smoothstep(0.5, 0.85, tn); // most tops at D.w, a few towers to the slab's top
    float prof = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(top * uDome, top, h));
    float cov = D.z * prof;
    float d = (base - (1.0 - cov)) / max(0.05, cov);
    if (d > -0.4) { float det = texture(tField, q * 3.7 + vec3(0.31, 0.17, 0.53) + vec3(uWind.x, 0.0, uWind.y) * uTime * 1.6).g; d -= uErode * (det - 0.35) * 0.6; }
    return d * K.z;
  }
  void main() {
    vec3 rd = rayDir(vUv), ro = uCam;
    // split at the title's plane (pass 0: beyond it, pass 1: before it) and stop at the letter
    float tT = 1e9, dn = dot(rd, uTitleN);
    if (abs(dn) > 1e-5) { float tt = dot(uTitleP - ro, uTitleN) / dn; if (tt > 0.0) tT = tt; }
    float dz = texture(tDepth, vUv).x, tO = 1e9;
    if (dz < 0.99999) { float vz = (uNear * uFar) / ((uFar - uNear) * dz - uFar); tO = -vz / max(1e-4, dot(rd, uCamFwd)); }
    float a0 = uPass < 0.5 ? tT : 0.0, a1 = min(uPass < 0.5 ? tO : min(tT, tO), uFar1);
    if (a1 <= a0) { gl_FragColor = vec4(0.0); return; }
    float ry = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;
    // the decks along the ray, nearest first
    vec2 seg[3];
    for (int i = 0; i < 3; i++) {
      vec4 D = uDeck[i];
      float ta = (D.x - ro.y) / ry, tb = (D.y - ro.y) / ry;
      float s0 = max(a0, min(ta, tb)), s1 = min(a1, max(ta, tb));
      seg[i] = (uDeckK[i].x > 0.5 && s1 > s0) ? vec2(s0, s1) : vec2(1e9);
    }
    int o0 = 0, o1 = 1, o2 = 2, tmp;
    if (seg[o1].x < seg[o0].x) { tmp = o0; o0 = o1; o1 = tmp; }
    if (seg[o2].x < seg[o1].x) { tmp = o1; o1 = o2; o2 = tmp; }
    if (seg[o1].x < seg[o0].x) { tmp = o0; o0 = o1; o1 = tmp; }
    float T = 1.0; vec3 acc = vec3(0.0); vec3 sky = skyAt(rd);
    for (int k = 0; k < 3; k++) {
      int i = k == 0 ? o0 : (k == 1 ? o1 : o2);
      vec2 s = seg[i];
      if (s.x > 1e8 || T < 0.01) continue;
      vec4 D = uDeck[i], K = uDeckK[i];
      float len = s.y - s.x, n = clamp(ceil(len / uStepLen), 6.0, uSteps), dt = len / n;
      float t = s.x + dt * ign(gl_FragCoord.xy + float(k) * 17.0);
      for (int j = 0; j < 128; j++) {
        if (float(j) >= n || T < 0.01) break;
        vec3 p = ro + rd * t;
        float d = cloudAt(p, D, K);
        if (d > 0.0) {
          d = min(d, 1.0) * smoothstep(uNear0, uNear1, t) * (1.0 - smoothstep(uFar0, uFar1, t)) * uIn;
          float od = 0.0;
          for (int m = 1; m <= 3; m++) od += max(0.0, cloudAt(p + uSun * 0.6 * float(m), D, K));
          float tl = exp(-od * uDensity * 0.6 * uLightK);
          float h = clamp((p.y - D.x) / max(0.01, D.y - D.x), 0.0, 1.0);
          float lit = mix(1.0 - uSoften, 1.0, smoothstep(0.02, 0.6, h)) * mix(min(1.0, uFloor + uInside), 1.0, tl);
          vec3 c = mix(uShade, uLit, lit) * uBright;
          c = mix(c, sky, uHaze * smoothstep(uFar0 * 0.3, uFar1, t));
          float a = 1.0 - exp(-d * uDensity * dt);
          acc += T * a * c; T *= 1.0 - a;
        }
        t += dt;
      }
    }
    gl_FragColor = vec4(acc, 1.0 - T);
  }
`;
const COMP_FRAG = /* glsl */ `
  uniform sampler2D tVol; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec2 o = uTexel * 0.6;
    gl_FragColor = 0.25 * (texture2D(tVol, vUv + vec2(o.x, o.y)) + texture2D(tVol, vUv + vec2(-o.x, o.y)) + texture2D(tVol, vUv + vec2(o.x, -o.y)) + texture2D(tVol, vUv - o));
  }
`;
// the whole picture's colour, as a camera's white balance and grade (linear light, before the screen's sRGB):
// temperature (+ warmer), tint (+ toward magenta, − toward green), exposure (stops), saturation, contrast (round
// mid-grey), a sepia hint (toward a warm monochrome), and a vignette
const BLIT_FRAG = /* glsl */ `
  uniform sampler2D tScene; varying vec2 vUv;
  uniform float uTemp, uTint, uExpo, uSat, uCon, uSepia, uVig, uVigSize, uVigSoft, uAspect; uniform vec3 uSepiaCol, uVigCol;
  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    c *= vec3(1.0 + 0.18 * uTemp + 0.04 * uTint, 1.0 - 0.02 * uTemp - 0.07 * uTint, 1.0 - 0.26 * uTemp + 0.04 * uTint);
    c *= exp2(uExpo);
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, uSat);
    c = mix(c, l * uSepiaCol, uSepia);
    c = max(vec3(0.0), 0.18 * pow(max(c, vec3(1e-5)) / 0.18, vec3(uCon)));
    // the vignette: the corners darken toward a warm shade (an oval that follows the screen's shape, eased)
    vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAspect, 0.5), 1.0) * 2.0;
    float v = smoothstep(uVigSize, uVigSize + uVigSoft, length(q) / mix(1.0, uAspect, 0.5) * 0.85);
    c = mix(c, c * uVigCol, uVig * v);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

const CLOUD_DPR = 1.5; // the clouds' pixel ratio, whatever the screen's

export async function createPreface({ canvas, settings = {}, paras = null, host = null }) {
  const S = { ...PREFACE_DEFAULTS, ...settings };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // the screen's full resolution (≤ 2×), so the letter's handwriting is crisp on a retina screen (the user, 2026-12-13: at
  // 1.5× it was stretched and soft); the clouds keep the 1.5× budget they were tuned at (CLOUD_DPR, size())
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NoToneMapping;
  const camera = new THREE.PerspectiveCamera(S.fov, 1, 0.05, 600);
  const col = (h) => new THREE.Color(h);

  // ---- the field (js/map3d/clouds.js's, the same clouds) ----
  let last = performance.now();
  const slice = async () => { if (performance.now() - last > 10) { await new Promise((r) => setTimeout(r)); last = performance.now(); } };
  const fieldP = makeField({ slice });
  const fontP = loadHandFont(OVERTURE_DEFAULTS.titleFont);

  // ---- passes ----
  const quad = new THREE.PlaneGeometry(2, 2);
  const shared = { uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
    uTop: { value: col('#fff') }, uHor: { value: col('#fff') }, uBelow: { value: col('#fff') }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uUnderCol: { value: col('#888') }, uSunGlow: { value: 0 }, uUnder: { value: 0 } };
  const skyMat = new THREE.ShaderMaterial({ uniforms: shared, vertexShader: QUAD_VERT, fragmentShader: SKY_FRAG, depthTest: false, depthWrite: false });
  const skyScene = new THREE.Scene(); skyScene.add(new THREE.Mesh(quad, skyMat));
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const volU = { ...shared, tField: { value: null }, tDepth: { value: null }, uCam: { value: new THREE.Vector3() }, uCamFwd: { value: new THREE.Vector3() },
    uDeck: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uDeckK: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uSun: { value: new THREE.Vector3() }, uLit: { value: col('#fff') }, uShade: { value: col('#888') }, uTitleP: { value: new THREE.Vector3() }, uTitleN: { value: new THREE.Vector3(0, 0, 1) },
    uWind: { value: new THREE.Vector2() }, uBoil: { value: 0 }, uInside: { value: 0 }, uDome: { value: 0.5 }, uFloor: { value: 0.5 }, uScale: { value: 0 }, uBillow: { value: 0 }, uErode: { value: 0 }, uSoften: { value: 0 }, uDensity: { value: 1 }, uLightK: { value: 1 },
    uBright: { value: 1 }, uHaze: { value: 0 }, uTime: { value: 0 }, uIn: { value: 1 }, uPass: { value: 0 }, uNear: { value: camera.near }, uFar: { value: camera.far },
    uNear0: { value: 0 }, uNear1: { value: 1 }, uFar0: { value: 50 }, uFar1: { value: 100 }, uSteps: { value: 64 }, uStepLen: { value: 0.7 } };
  const volMat = new THREE.ShaderMaterial({ uniforms: volU, vertexShader: QUAD_VERT, fragmentShader: VOL_FRAG, depthTest: false, depthWrite: false });
  const volScene = new THREE.Scene(); volScene.add(new THREE.Mesh(quad, volMat));
  const premult = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
  const comp = [0, 1].map(() => {
    const m = new THREE.ShaderMaterial({ uniforms: { tVol: { value: null }, uTexel: { value: new THREE.Vector2() } }, vertexShader: QUAD_VERT, fragmentShader: COMP_FRAG, ...premult });
    const sc = new THREE.Scene(); sc.add(new THREE.Mesh(quad, m)); return { m, sc, rt: null };
  });
  const grade = { uTemp: { value: 0 }, uTint: { value: 0 }, uExpo: { value: 0 }, uSat: { value: 1 }, uCon: { value: 1 }, uSepia: { value: 0 }, uSepiaCol: { value: col('#fff') },
    uVig: { value: 0 }, uVigSize: { value: 0.5 }, uVigSoft: { value: 0.7 }, uVigCol: { value: col('#000') }, uAspect: { value: 1 } };
  const blitMat = new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, ...grade }, vertexShader: QUAD_VERT, fragmentShader: BLIT_FRAG, depthTest: false, depthWrite: false });
  const blitScene = new THREE.Scene(); blitScene.add(new THREE.Mesh(quad, blitMat));
  let sceneRT = null;
  function size() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const dpr = renderer.getPixelRatio(), W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (!sceneRT || sceneRT.width !== W || sceneRT.height !== H) {
      sceneRT?.dispose();
      sceneRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: dpr > 1.5 ? 2 : 4, depthTexture: new THREE.DepthTexture(W, H) }); // (at 2× the pixels smooth the edges: 2 samples keep the memory under the old 1.5× × 4)
      blitMat.uniforms.tScene.value = sceneRT.texture; volU.tDepth.value = sceneRT.depthTexture;
    }
    const cd = Math.min(CLOUD_DPR, dpr), vw = Math.max(16, Math.round(w * cd * S.res)), vh = Math.max(16, Math.round(h * cd * S.res));
    for (const c of comp) if (!c.rt || c.rt.width !== vw || c.rt.height !== vh) {
      c.rt?.dispose(); c.rt = new THREE.WebGLRenderTarget(vw, vh, { type: THREE.HalfFloatType, depthBuffer: false });
      c.m.uniforms.tVol.value = c.rt.texture; c.m.uniforms.uTexel.value.set(1 / vw, 1 / vh);
    }
  }

  // ---- the objects: the letter (opaque, its depth stops the clouds) and the title (in the air) ----
  const objScene = new THREE.Scene(), titleScene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 1.6), hemi = new THREE.HemisphereLight(0xffffff, 0xb9bcc0, 0.9);
  objScene.add(sun, sun.target, hemi);
  // the letter: the site's page (the journal written inside, on the site's paper width) and its sheet settings
  const F = FOLD_DEFAULTS;
  let page = null, ask = null;
  if (paras?.length && host) {
    page = await createLetterPage({ paras, host, width: F.paperW, aspect: 0.5, foot: 60, speed: 6 });
    page.at(Infinity);
  }
  const blank = Object.assign(document.createElement('canvas'), { width: 64, height: 80 });
  { const g = blank.getContext('2d'); g.fillStyle = '#ebe7dd'; g.fillRect(0, 0, 64, 80); }
  const sheetKeys = Object.fromEntries(Object.keys(SHEET_DEFAULTS).filter((k) => k in F).map((k) => [k, F[k]]));
  const sheet = createFoldSheet({ THREE, renderer }, { ...sheetKeys, page: page ? page.canvas : blank, aspect: page ? page.aspect : 1.25 });
  sheet.fold(0); sheet.refresh();
  objScene.add(sheet.group);
  const askLook = () => ({ mark: S.askMark, size: S.askSize });
  if (page) {
    ask = createPageAsk(page, { style: F.ask, text: F.askText, tilt: F.askTilt, delay: F.askDelay, write: F.askWrite, ...askLook() });
    ask.onPress(() => press());
  }

  const ink = document.createElement('canvas'), ig = ink.getContext('2d');
  const titleTex = new THREE.CanvasTexture(ink); titleTex.colorSpace = THREE.SRGBColorSpace;
  titleTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const titleMat = new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const titleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), titleMat);
  titleScene.add(titleMesh);
  let hand = null, built = '';
  async function buildTitle() {
    const key = TITLE_KEYS.map((k) => S[k]).join('|');
    if (key === built) return; built = key;
    const font = await fontP, O = OVERTURE_DEFAULTS;
    const ns = 220, ks = ns * S.kickerSize, M = Math.ceil(ns * 0.5);
    const wk = measureLine(S.kicker, font, ks, O.kickerSpacing), wn = measureLine(S.name, font, ns, O.titleSpacing);
    const w = Math.ceil(Math.max(wk, wn)), h = Math.ceil(ks * 1.3 + ns * 0.9);
    const cx = (lw) => (S.align === 'centre' ? M + (w - lw) / 2 : M);
    const piece = buildScribble([
      { text: S.kicker, font, size: ks, x: cx(wk), y: M + ks * 0.82, spacing: O.kickerSpacing },
      { text: S.name, font, size: ns, x: cx(wn) - (S.align === 'centre' ? 0 : ns * 0.04), y: M + ks * 1.3 + ns * 0.74, spacing: O.titleSpacing },
    ], { ...O.titleHand, seconds: S.titleWrite });
    ink.width = w + 2 * M; ink.height = h + 2 * M;
    hand = { piece, aspect: ink.width / ink.height, wFrac: w / ink.width, last: NaN };
    titleTex.dispose(); titleTex.image = ink; titleTex.needsUpdate = true;
  }
  function drawTitle(v) {
    if (!hand || v === hand.last) return;
    hand.last = v;
    ig.setTransform(1, 0, 0, 1, 0, 0); ig.clearRect(0, 0, ink.width, ink.height);
    if (v > 0) hand.piece.draw(ig, v, { ink: S.ink });
    titleTex.needsUpdate = true;
  }

  // ---- where everything is (the letter at the origin, facing +z) ----
  const L = new THREE.Vector3(0, 0, 0);
  function world() {
    const aLo = S.bankBelow, aHi = aLo + S.bankDepth, y0 = aHi + S.camAbove, yT = y0 + S.titleUp;
    const zT = -20;
    const rot = (v, deg) => v.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(deg));
    const C0 = new THREE.Vector3(0, y0, zT + S.titleDist), Tp = new THREE.Vector3(S.titleX, yT, zT);
    return { aLo, aHi, yT, C0, Tp, rot, Tw: rot(Tp, S.orbit), C1: new THREE.Vector3(0, S.restY * 0.4, S.letterDist) };
  }
  const T = () => {
    const titleAt = S.titleAt, titleDone = titleAt + (hand ? hand.piece.duration : S.titleWrite);
    const moveAt = titleDone + S.titleHold, moveEnd = moveAt + S.dur;
    const openAt = moveEnd + S.openAt, openEnd = openAt + S.unfoldDur, holdEnd = openEnd + 0.2;
    const folded = holdEnd + S.refoldDur, downAt = folded + S.downAt;
    return { titleAt, titleDone, moveAt, moveEnd, openAt, openEnd, holdEnd, folded, downAt, downEnd: downAt + S.downDur };
  };
  // the letter's opening: a sine in-out (as the site's 'dolly'), so it flows out of the camera settling
  const unfold = (t) => { const P = T(); return EASE.soft(clamp((t - P.openAt) / Math.max(0.1, S.unfoldDur))); };
  const openness = (t) => { const P = T(); return t < P.holdEnd ? unfold(t) : unfold(P.holdEnd) * (1 - EASE.inOut(clamp((t - P.holdEnd) / S.refoldDur))); };

  // the camera at time t: before the move it drifts in toward the title; the move eases from there to the letter
  const tmpQ = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  function placeCamera(t) {
    const W = world(), { moveAt } = T();
    const toward = W.Tp.clone().sub(W.C0).setY(0).normalize();
    const P0 = W.C0.clone().addScaledVector(toward, S.creep * Math.min(t, moveAt));
    const u = clamp((t - moveAt) / Math.max(0.1, S.dur)), e = (EASE[S.ease] || EASE.inOut)(u);
    const ey = (EASE[S.ease] || EASE.inOut)(u ** Math.max(0.2, S.dropBias));
    const pos = new THREE.Vector3(P0.x + (W.C1.x - P0.x) * e, P0.y + (W.C1.y - P0.y) * ey, P0.z + (W.C1.z - P0.z) * e);
    const bump = Math.sin(Math.PI * e);
    pos.addScaledVector(toward, S.push * bump);
    pos.x += S.arc * bump;
    pos.applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(S.orbit * (1 - e)));
    const g = (EASE[S.ease] || EASE.inOut)(u ** Math.max(0.2, S.lookBias));
    const aimT = W.Tw.clone().add(new THREE.Vector3(0, -S.aimBelow, 0));
    const aimL = L.clone().add(new THREE.Vector3(0, S.restY, 0));
    const target = aimT.lerp(aimL, g);
    // as the letter opens the camera pushes in to read it (and stays there while it folds back up)
    const P = T(), o = t < P.holdEnd ? unfold(t) : unfold(P.holdEnd);
    if (o > 0) {
      const aspect = page ? page.aspect : 1.25, readDist = aspect / S.readFill / (2 * Math.tan(THREE.MathUtils.degToRad(S.fovEnd / 2)));
      pos.lerp(new THREE.Vector3(0, S.readY, readDist), o); target.lerp(new THREE.Vector3(0, S.readY, 0), o);
    }
    // after "continue": once it has folded, the camera pans down and sinks into the sea of cloud (the whole rig drops)
    const xd = clamp((t - P.downAt) / Math.max(0.1, S.downDur)), sink = S.downDrop * xd ** 3 * (xd * (6 * xd - 15) + 10);
    pos.y -= sink; target.y -= sink;
    // the hand-held breath (slow, small: it never sits dead still) — except while the letter is open and read: then the
    // camera holds still (the user, 2026-12-12: "continue"'s pencil outline "keeps blinking and flickering" — its thin lines
    // shimmered as the page drifted by fractions of a pixel, and the drift moved the button under a resting cursor)
    const hush = 1 - S.readStill * openness(t), br = S.breath * hush;
    const dist = pos.distanceTo(target), b = br * dist * 0.004;
    // it leans round what it looks at, toward the cursor (a touch: the letter stays put, the sky behind slides)
    if (mouse.x || mouse.y) {
      const fw = target.clone().sub(pos).normalize(), rt = fw.clone().cross(camera.up.set(0, 1, 0)).normalize(), upv = rt.clone().cross(fw);
      const k = dist * Math.tan(THREE.MathUtils.degToRad(S.followCam));
      pos.addScaledVector(rt, mouse.x * k).addScaledVector(upv, mouse.y * k);
    }
    pos.x += b * (Math.sin(t * 0.37) * 0.6 + Math.sin(t * 0.83 + 1.3) * 0.25);
    pos.y += b * (Math.sin(t * 0.29 + 2.1) * 0.5 + Math.sin(t * 0.71 + 0.4) * 0.2);
    camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(target);
    const k = Math.log(0.5) / Math.log(clamp(S.diveAt, 0.05, 0.95)), bell = Math.sin(Math.PI * clamp(u) ** k) ** 2;
    camera.quaternion.multiply(tmpQ.setFromAxisAngle(X, -THREE.MathUtils.degToRad(S.dive * bell)));
    camera.quaternion.multiply(tmpQ.setFromAxisAngle(Z, THREE.MathUtils.degToRad(S.bank * Math.sin(Math.PI * clamp(u) ** k))));
    camera.quaternion.multiply(tmpQ.setFromAxisAngle(Z, THREE.MathUtils.degToRad(br * 0.25 * Math.sin(t * 0.21))));
    camera.quaternion.multiply(tmpQ.setFromAxisAngle(X, -THREE.MathUtils.degToRad(S.downPitch * (0.5 - 0.5 * Math.cos(Math.PI * xd ** 0.75)))));
    const fov = S.fov + (S.fovEnd - S.fov) * e;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    return W;
  }

  function uniforms(t, W) {
    shared.uTop.value.set(S.skyTop); shared.uHor.value.set(S.skyHorizon); shared.uBelow.value.set(S.skyBelow); shared.uUnderCol.value.set(S.under);
    shared.uSunGlow.value = S.sunGlow;
    shared.uUnder.value = S.underTint * clamp((W.aLo - camera.position.y) / 6);
    // the sun's azimuth is turned with the scene's start (0 = straight ahead at the start)
    const a = THREE.MathUtils.degToRad(S.sunAz + S.orbit), e = THREE.MathUtils.degToRad(S.sunAlt);
    const sd = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
    shared.uSunDir.value.copy(sd); volU.uSun.value.copy(sd);
    sun.position.copy(sd).multiplyScalar(10); sun.intensity = S.letterSun * (1 - shared.uUnder.value * 1.5);
    shared.uInvProj.value.copy(camera.projectionMatrixInverse); shared.uCamWorld.value.copy(camera.matrixWorld);
    volU.uCam.value.copy(camera.position); camera.getWorldDirection(volU.uCamFwd.value);
    volU.uLit.value.set(S.lit); volU.uShade.value.set(S.shade);
    grade.uTemp.value = S.temp; grade.uTint.value = S.tint; grade.uExpo.value = S.expo; grade.uSat.value = S.sat; grade.uCon.value = S.con;
    grade.uSepia.value = S.sepia; grade.uSepiaCol.value.set(S.sepiaCol);
    grade.uVig.value = S.vignette; grade.uVigSize.value = S.vigSize; grade.uVigSoft.value = S.vigSoft; grade.uVigCol.value.set(S.vigCol); grade.uAspect.value = camera.aspect;
    { const k = grade.uSepiaCol.value, l = k.r * 0.2126 + k.g * 0.7152 + k.b * 0.0722; k.multiplyScalar(1 / Math.max(1e-3, l)); } // (a tone, not a brightness)
    const D = volU.uDeck.value, K = volU.uDeckK.value;
    const up = S.bankTowers * S.bankDepth * 0.6; // towers rise this far above the bank's typical top
    D[0].set(W.aLo, W.aHi + up, S.bankCover, S.bankDepth / (S.bankDepth + up)); K[0].set(1, 1, 1, 0.0);
    D[1].set(W.yT - S.wispDepth / 2, W.yT + S.wispDepth / 2, S.wisp, 1); K[1].set(S.wisp > 0.01 ? 1 : 0, S.wispStretch, 0.55, 0.43);
    D[2].set(-S.seaGap - S.seaDepth, -S.seaGap, S.seaCover, 0.85); K[2].set(1, 1, 1, 0.71);
    Object.assign(volU.uScale, { value: S.scale }); volU.uBillow.value = S.billow; volU.uErode.value = S.erode; volU.uSoften.value = S.soften; volU.uFloor.value = S.floor; volU.uDome.value = 1 - S.dome;
    volU.uDensity.value = S.density; volU.uLightK.value = S.lightK; volU.uBright.value = S.bright; volU.uHaze.value = S.haze;
    volU.uNear0.value = S.near0; volU.uNear1.value = S.near1; volU.uFar0.value = S.far0; volU.uFar1.value = S.far1;
    volU.uSteps.value = Math.round(S.steps); volU.uStepLen.value = S.stepLen;
    volU.uTime.value = life; volU.uBoil.value = S.boil * 0.01; volU.uIn.value = S.cloudsIn > 0 ? EASE.soft(clamp(t / S.cloudsIn)) : 1;
    const wd = THREE.MathUtils.degToRad(S.windDir); volU.uWind.value.set(Math.cos(wd), Math.sin(wd)).multiplyScalar(S.wind * 0.01);
    volU.uNear.value = camera.near; volU.uFar.value = camera.far;
    // inside the bank the light comes from everywhere (it scatters): the whiteout is white, not grey
    const inB = clamp((camera.position.y - W.aLo) / 2) * clamp((W.aHi - 3 - camera.position.y) / 3); // (not while skimming the domes)
    volU.uInside.value = S.whiteout * inB;
  }

  function placeObjects(t, W) {
    // the title: a plane in the air facing the camera's start, turned with the spiral
    if (hand) {
      const h = S.titleW / hand.wFrac / hand.aspect;
      titleMesh.scale.set(S.titleW / hand.wFrac, h, 1);
      titleMesh.position.copy(W.Tw); titleMesh.rotation.set(0, THREE.MathUtils.degToRad(S.orbit), 0);
      titleMesh.updateMatrixWorld();
      volU.uTitleP.value.copy(W.Tw); volU.uTitleN.value.set(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(S.orbit));
    }
    titleMat.opacity = 1 - S.inkAir;
    // the letter: hanging still in clear air, a slow breath of its own
    // (open, it faces the camera square on: the lean and the turn ease out as it opens)
    const o = openness(t), sq = 1 - o, sw = S.letterSway * (1 - S.readStill * o); // (still while it is read)
    sheet.fold(o);
    sheet.group.position.set(0, Math.sin(life * 0.8) * 0.012 * sw, 0);
    const fl = THREE.MathUtils.degToRad(S.follow); // (it turns a touch toward the cursor)
    sheet.group.rotation.set(THREE.MathUtils.degToRad(S.letterLean) * sq + Math.sin(life * 0.7) * 0.01 * sw - mouse.y * fl,
      THREE.MathUtils.degToRad(S.letterTurn) * sq + Math.sin(life * 0.5) * 0.03 * sw + mouse.x * fl, Math.sin(life * 0.6 + 1) * 0.015 * sw);
    sheet.set({ light: S.letterLight }); // (its own light kept under the bank: paper stays paper; only the sun on it dims)
    sheet.tick(life);
    sheet.group.updateMatrixWorld();
  }

  function render(t, dt) {
    size();
    const W = placeCamera(t);
    uniforms(t, W);
    placeObjects(t, W);
    // "continue": written on the page at the stop; the invisible button laid over it on screen
    if (ask) { if (ask.tick(dt, waiting())) { page.draw(); sheet.refresh(); } ask.place(pageToScreen); }
    const { titleAt } = T();
    drawTitle(hand ? Math.min(hand.piece.duration, Math.max(0, t - titleAt)) : 0);
    // 1. the sky and the letter
    renderer.setRenderTarget(sceneRT); renderer.setClearColor(0x000000, 1); renderer.clear(true, true, true);
    renderer.render(skyScene, ortho); renderer.render(objScene, camera);
    // 2. the clouds beyond the title, and before it (both stop at the letter)
    if (volU.tField.value) for (const pass of [0, 1]) {
      volU.uPass.value = pass;
      renderer.setRenderTarget(comp[pass].rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
      renderer.render(volScene, ortho);
    }
    // 3. laid together: the far clouds, the title, the near clouds
    renderer.setRenderTarget(sceneRT);
    if (volU.tField.value) renderer.render(comp[0].sc, ortho);
    renderer.render(titleScene, camera);
    if (volU.tField.value) renderer.render(comp[1].sc, ortho);
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(blitScene, ortho);
  }

  const pv = new THREE.Vector3();
  function pageToScreen(px, py) {
    pv.set((px / page.width - 0.5) * sheet.W, (0.5 - py / page.height) * sheet.H, 0); sheet.mesh.localToWorld(pv).project(camera);
    const r = canvas.getBoundingClientRect();
    return [r.left + ((pv.x + 1) / 2) * r.width, r.top + ((1 - pv.y) / 2) * r.height];
  }

  // ---- the clock: it eases to a stop at the open letter and waits there for "continue" (as the site's) ----
  // the cursor, −1 … 1 across the window (up = +), eased: it trails the cursor softly and comes to rest exactly (no
  // endless sub-pixel creep: the thin pencil lines of "continue" shimmered when the page drifted, 2026-12-12)
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e) => { mouse.tx = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1); mouse.ty = clamp(1 - (e.clientY / innerHeight) * 2, -1, 1); };
  const onLeave = (e) => { if (!e.relatedTarget) mouse.tx = mouse.ty = 0; };
  addEventListener('pointermove', onMove, { passive: true }); document.addEventListener('pointerout', onLeave);
  function easeMouse(dt) {
    const k = 1 - Math.exp(-dt / Math.max(0.05, S.followEase / 3));
    mouse.x += (mouse.tx - mouse.x) * k; mouse.y += (mouse.ty - mouse.y) * k;
    if (Math.abs(mouse.tx - mouse.x) < 2e-4) mouse.x = mouse.tx;
    if (Math.abs(mouse.ty - mouse.y) < 2e-4) mouse.y = mouse.ty;
  }
  let t = 0, life = 0, playing = true, prev = performance.now(), raf = 0, dead = false, passed = false, go = 1;
  const waiting = () => !passed && t >= T().holdEnd - 1e-4;
  function press() { if (passed) return; passed = true; go = 0; window.posthog?.capture('intro_letter_continued'); }
  function frame(now) {
    if (dead) return;
    const dt = Math.min(0.1, (now - prev) / 1000); prev = now;
    life += dt; easeMouse(dt);
    if (playing && !waiting()) {
      const G = T().holdEnd;
      go = Math.min(1, go + dt / 0.6);
      t += dt * go * (passed ? 1 : Math.max(0.1, Math.min(1, (G - t) / 1.1)));
      if (!passed && t >= G) t = G;
    }
    render(t, dt);
    raf = requestAnimationFrame(frame);
  }
  const ready = Promise.all([fieldP.then((field) => {
    const tex = new THREE.Data3DTexture(field.data, field.N, field.N, field.N);
    tex.format = THREE.RGFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
    volU.tField.value = tex;
  }), buildTitle()]);
  await ready;
  prev = performance.now(); raf = requestAnimationFrame(frame);

  return {
    S, ready, renderer, camera,
    get t() { return t; }, get playing() { return playing; }, set playing(v) { playing = v; prev = performance.now(); },
    seek(v) { // (past the stop = "continue" pressed; before it = not, and "continue" unwritten)
      t = Math.max(0, v); go = 1;
      const was = passed; passed = t > T().holdEnd;
      if (was && !passed || t < T().holdEnd) if (ask?.reset()) { page.draw(); sheet.refresh(); }
    },
    T, page, ask, press, get waiting() { return waiting(); },
    async set(patch = {}) { Object.assign(S, patch); if (TITLE_KEYS.some((k) => k in patch)) await buildTitle(); if (ask && ('askMark' in patch || 'askSize' in patch)) ask.set?.(askLook()); },
    dispose() { dead = true; cancelAnimationFrame(raf); removeEventListener('pointermove', onMove); document.removeEventListener('pointerout', onLeave); renderer.dispose(); sceneRT?.dispose(); for (const c of comp) c.rt?.dispose(); sheet.dispose(); titleTex.dispose(); ask?.dispose?.(); },
  };
}
