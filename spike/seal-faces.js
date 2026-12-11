// The sun seal's face (spike/seal-faces.html): a scene × an effect, drawn by one three.js renderer into every face's
// box (scissored viewports on one fixed canvas). Scenes return a tone (0 ink … 1 paper) and a line field (the
// direction engraved lines follow); effects turn the tone into ink: engraved lines, stipple, ordered (Bayer) dither.
import * as THREE from '../vendor/three-0.187.0/three.module.js';
import { SEAL_FACE_DEFAULTS, FACE_VERT, FACE_FRAG, faceUniforms, applySettings, sunAltitude, faceFromAlt, moonPhase, afghanMonth, phaseName } from '../js/map3d/seal-face.js';

const KEY = 'fieldnotes-seal-faces-2';
const BASE = { density: 26, dot: 3.4, pix: 2, boil: 0, contrast: 1.1, tilt: 1, tones: 2, spin: 1, swell: 0.5, soft: 0.12, grain: 0.35, accent: 1, dash: 12, ink: 0 };
const OPTIONS = {
  P: { name: 'Your pick', ...Object.fromEntries(Object.entries(SEAL_FACE_DEFAULTS).filter(([k]) => k !== 'option')),
    symbol: 'The sun and moon as engraved spheres, in the frame\'s green ink (2026-12-11). This is what the site\'s sun seal shows (SEAL_FACE_DEFAULTS in js/map3d/seal-face.js).',
    look: 'Fine line engraving (density 60) at high contrast; the light follows the cursor strongly (1.95); the rays turn a little faster (1.2); no ink swell.',
    hover: 'The light swings far toward the cursor, so the lines slide round the sphere.',
    catch: 'At the site\'s size the lines are about one css px apart: check it on the strip and on the site.' },
  A: { name: 'Engraved sun', scene: 'sphere', effect: 'engrave', density: 26,
    symbol: 'The sun and moon as round bodies, lit like engraved globes: the midday sun with its rays, the sun going down into the plain, tonight\'s real moon (its phase worked out on the page).',
    look: 'Line engraving, as on the 1939 note: lines curve round each sphere, and their thickness is the shading. No dots, no pixels.',
    hover: 'The light swings toward your cursor, so the lines slide round the sphere; the rays turn a little faster.',
    catch: 'At the site\'s size the lines are 3 or 4 px apart: it reads as a fine grey, the engraving shows when the seal grows.' },
  B: { name: 'Stippled, boiling', scene: 'sphere', effect: 'stipple', dot: 3.2, boil: 8,
    symbol: 'The same sun and moon, in stipple: the engraver\'s dots, which is dithering done by hand.',
    look: 'Dots placed on a jittered grid, each as big as the shade needs. The dots are re-placed eight times a second, like a hand-drawn animation "boiling".',
    hover: 'The light follows the cursor; the dots swell as the ink presses in.',
    catch: 'The boil is always moving: lovely large, but at 50 px it can read as noise. A knob sets it to 0.' },
  C: { name: 'Window, dithered', scene: 'window', effect: 'bayer', pix: 2, tones: 3,
    symbol: 'A round window onto Afghanistan\'s sky now: the sun on its arc over a ridge of the Hindu Kush, the snow on the peaks, the stars and the moon at night.',
    look: 'Ordered (Bayer) dither in three inks: paper, the frame\'s green wash, ink. The most "digital" of the six, kept in the frame\'s colours.',
    hover: 'The two ridges slide against each other with the cursor (parallax), so the window has depth.',
    catch: 'Bayer\'s cross-hatch grid is a screen pattern, not a hand: it fights the "hand-made, never clinical" rule.' },
  D: { name: 'Window, engraved', scene: 'window', effect: 'engrave', density: 32,
    symbol: 'The same window, as an engraved vignette: horizontal lines for the sky, slanted hatching on the lit and shaded faces of the mountains.',
    look: 'Line engraving with cross-hatching in the darks, the way stamp engravers drew landscapes.',
    hover: 'Parallax between the ridges; the sun or moon shifts with the light.',
    catch: 'A landscape at 50 px is a lot of picture: the far ridge and stars only read once the seal is larger.' },
  E: { name: 'Shamsa, engraved', scene: 'shamsa', effect: 'engrave', density: 34, spin: 0.6,
    symbol: 'The shamsa, the "little sun" medallion of Herat manuscripts: 24 lobes round a ring of the twelve months, this month (Qaws) washed, and the day\'s face in the centre.',
    look: 'Engraved and embossed: the lobes are lit like raised metal, and a glint of light travels round them.',
    hover: 'The glint follows your cursor round the medallion.',
    catch: 'The busiest scene; at 50 px the months merge into a ring. It pairs with container E (the seal opening into the shamsa).' },
  F: { name: 'Shamsa, stippled', scene: 'shamsa', effect: 'stipple', dot: 2.6, boil: 0,
    symbol: 'The shamsa again, in stipple: softer, like a gold medallion printed in one colour.',
    look: 'Stipple without the boil: still, until you touch it.',
    hover: 'The glint follows the cursor and the dots swell under it.',
    catch: 'Stipple at small sizes loses the lobes\' edges first.' },
  G: { name: 'Grain window', scene: 'window', effect: 'grain', soft: 0.16, grain: 0.4, boil: 0, contrast: 1,
    symbol: 'The window onto the sky over the Hindu Kush, after your grain reference: soft fields of colour for the sky at that hour, and one crisp sun.',
    look: 'Every pixel samples the picture a little off its own place (a random blur), then a fine grain picks between neighbouring colours. Soft shapes, sharp grain, and the sun left clean on top, the one accent.',
    hover: 'The ridges slide with the cursor; the sun moves a little with the light.',
    catch: 'Colour: day, dusk and night each get their own four colours, beyond the site\'s ink and green. The grain is close to the airbrush look you once turned down for shading; here it is a texture, not shading.' },
  H: { name: 'Grain sun', scene: 'sphere', effect: 'grain', soft: 0.12, grain: 0.35, boil: 0, contrast: 1,
    symbol: 'The sun, the setting sun and the moon, as soft grainy colour with a crisp disc at the centre.',
    look: 'The same grain diffusion, on the simpler faces: it reads clearly at 50 px.',
    hover: 'The light follows the cursor; the grain gently shifts.',
    catch: 'It is the least engraved of the eight: next to the frame\'s line work it may look like it came from another book.' },
  I: { name: 'Dashed window', scene: 'window', effect: 'dashes', density: 30, dash: 12, ink: 1,
    symbol: 'The window onto the Hindu Kush sky, after your dashed reference: sky, ridges and snow drawn only with wavy horizontal lines broken into dashes.',
    look: 'Broken-line engraving: every line wavers a little, and breaks into dashes where the tone is light. Darker = longer dashes, closer together. Slate ink, like the reference.',
    hover: 'The ridges slide with the cursor, and the dashes travel with them.',
    catch: 'Horizontal lines are the sky\'s language: the sun and moon read as gaps in the lines, not as round bodies.' },
  J: { name: 'Dashed sun', scene: 'sphere', effect: 'dashes', density: 26, dash: 10, ink: 0,
    symbol: 'The sun, the setting sun and the moon, in broken lines: the sun is where the lines stop.',
    look: 'The same dashed engraving in the frame\'s ink. At 50 px it keeps reading as lines, not as noise.',
    hover: 'The light follows the cursor, so the dashes shift across the sphere.',
    catch: 'Quiet, maybe too quiet: the rays turn into short strokes.' },
};

// ---------------------------------------------------------------- settings
const qs = new URLSearchParams(location.search);
if (qs.has('bare')) document.documentElement.classList.add('bare');
let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { saved = {}; }
let opt = qs.get('opt') in OPTIONS ? qs.get('opt') : saved.opt in OPTIONS ? saved.opt : 'P';
const fresh = (o) => ({ ...BASE, ...Object.fromEntries(Object.entries(OPTIONS[o]).filter(([k]) => k in BASE || k === 'scene' || k === 'effect')) });
let S = { ...fresh(opt), ...(saved.opt === opt && saved.S ? saved.S : {}) };
const NOW = { hour: -1, moon: -1 };                                      // -1 = the real time / tonight's real moon
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- the renderer: one canvas, a viewport per face
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
const dpr = Math.min(devicePixelRatio || 1, 2);
renderer.setPixelRatio(dpr);
renderer.setClearColor(0x000000, 0);
renderer.autoClear = false;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const geo = new THREE.PlaneGeometry(2, 2);

const RING = `<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="#37332e"><circle cx="60" cy="60" r="58" fill="#dbe3d5" stroke-width="2"/><circle cx="60" cy="60" r="51.5" stroke-width=".9"/><circle cx="60" cy="60" r="48.5" stroke-width=".6" stroke-dasharray="1.5 3"/><g stroke-width=".9" opacity=".6"><path d="M60 2v6M60 112v6M2 60h6M112 60h6M19 19l4 4M97 97l4 4M101 19l-4 4M23 97l-4 4"/></g></g></svg>`;

const views = [...document.querySelectorAll('[data-face]')].map((el) => {
  const seal = el.closest('.seal');
  seal.insertAdjacentHTML('afterbegin', RING);
  const uniforms = faceUniforms(dpr);
  const mat = new THREE.ShaderMaterial({ vertexShader: FACE_VERT, fragmentShader: FACE_FRAG, uniforms, transparent: true, depthTest: false });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(geo, mat));
  const v = { el, seal, scene, u: uniforms, face: el.dataset.face, hover: 0, hoverT: 0, mx: 0, my: 0, pressT: -10 };
  const pos = (e) => { const r = el.getBoundingClientRect(); v.mx = ((e.clientX - r.left) / r.width) * 2 - 1; v.my = 1 - ((e.clientY - r.top) / r.height) * 2; };
  seal.addEventListener('pointerenter', (e) => { v.hoverT = 1; pos(e); });
  seal.addEventListener('pointermove', pos);
  seal.addEventListener('pointerleave', () => { v.hoverT = 0; });
  seal.addEventListener('focus', () => { v.hoverT = 1; });
  seal.addEventListener('blur', () => { v.hoverT = 0; });
  const press = () => { v.pressT = performance.now() / 1000; v.u.uPressAt.value.set(v.mx, v.my); };
  seal.addEventListener('click', press);
  seal.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); v.mx = 0; v.my = 0; press(); } });
  return v;
});

function resize() { renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', resize); resize();

function nowState() {
  const d = new Date();
  if (NOW.hour >= 0) { d.setUTCHours(Math.floor(NOW.hour) - 4, Math.round((NOW.hour % 1) * 60) - 30, 0, 0); }   // Afghanistan = UTC+4:30
  const alt = sunAltitude(d);
  return { face: faceFromAlt(alt), alt, moon: NOW.moon >= 0 ? NOW.moon : moonPhase(new Date()), month: afghanMonth(new Date()) };
}

let last = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000; const dt = Math.min(0.05, t - last); last = t;
  const now = nowState();
  renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
  const H = innerHeight;
  for (const v of views) {
    const r = v.el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > H || r.width < 2) continue;
    v.hover += (v.hoverT - v.hover) * (1 - Math.exp(-dt * 8));
    const u = v.u, since = t - v.pressT;
    u.uRes.value.set(r.width * dpr, r.height * dpr);
    u.uTime.value = reduced ? 0 : t;
    u.uHover.value = v.hover;
    u.uMouse.value.lerp(new THREE.Vector2(v.mx, v.my), 1 - Math.exp(-dt * 10));
    u.uFace.value = v.face === 'now' ? now.face : Number(v.face);
    u.uMoon.value = now.moon; u.uMonth.value = now.month;
    applySettings(u, S, r.width, reduced);
    u.uPress.value = since < 2 ? Math.exp(-since * 2.2) : 0; u.uRing.value = since * 1.6;
    renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
    renderer.setScissor(r.left, H - r.bottom, r.width, r.height);
    renderer.render(v.scene, cam);
  }
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- the panel
const $ = (id) => document.getElementById(id);
const KNOBS = [
  ['density', 'Line density', 10, 60, 0.5, ['engrave', 'dashes']],
  ['dot', 'Stipple cell px', 1.5, 8, 0.1, ['stipple']],
  ['pix', 'Dither px', 1, 5, 0.5, ['bayer']],
  ['tones', 'Inks (2 / 3)', 2, 3, 1, ['engrave', 'stipple', 'bayer']],
  ['soft', 'Grain softness', 0, 0.4, 0.01, ['grain']],
  ['grain', 'Grain amount', 0, 1, 0.01, ['grain']],
  ['accent', 'Crisp sun (0/1)', 0, 1, 1, ['grain']],
  ['dash', 'Dash breaks', 3, 30, 0.5, ['dashes']],
  ['ink', 'Ink: ink/slate/green', 0, 2, 1, ['engrave', 'stipple', 'bayer', 'dashes']],
  ['boil', 'Boil (fps)', 0, 12, 1, ['engrave', 'stipple', 'bayer', 'grain', 'dashes']],
  ['contrast', 'Contrast', 0.6, 1.8, 0.05, null],
  ['tilt', 'Light follows', 0, 2, 0.05, null],
  ['swell', 'Ink swell', 0, 1.5, 0.05, null],
  ['spin', 'Rays / glint turn', 0, 3, 0.1, null],
];
function save() { try { localStorage.setItem(KEY, JSON.stringify({ opt, S })); } catch { /* private mode */ } }
function out() { $('out').textContent = JSON.stringify({ option: opt, ...S }); }
function buildSeg(id, keys, cur, on) {
  $(id).innerHTML = keys.map(([k, label]) => `<button data-k="${k}" class="${k === cur ? 'on' : ''}">${label}</button>`).join('');
  $(id).querySelectorAll('button').forEach((b) => b.addEventListener('click', () => on(b.dataset.k)));
}
function buildKnobs() {
  $('knobs').innerHTML = KNOBS.map(([k, label, min, max, step, only]) =>
    `<div class="knob${only && !only.includes(S.effect) ? ' off' : ''}"><label for="k-${k}">${label}</label><input id="k-${k}" type="range" min="${min}" max="${max}" step="${step}" value="${S[k]}"><output>${S[k]}</output></div>`).join('');
  for (const [k] of KNOBS) {
    const i = $(`k-${k}`);
    i.addEventListener('input', () => { S[k] = Number(i.value); i.nextElementSibling.textContent = i.value; save(); out(); });
  }
}
function buildNow() {
  $('nowKnobs').innerHTML = `<div class="knob"><label for="k-hour">Kabul hour</label><input id="k-hour" type="range" min="-1" max="24" step="0.25" value="${NOW.hour}"><output>${NOW.hour < 0 ? 'now' : NOW.hour}</output></div>
    <div class="knob"><label for="k-moon">Moon phase</label><input id="k-moon" type="range" min="-0.02" max="1" step="0.01" value="${NOW.moon}"><output>${NOW.moon < 0 ? 'real' : NOW.moon}</output></div>`;
  for (const k of ['hour', 'moon']) {
    const i = $(`k-${k}`);
    i.addEventListener('input', () => { NOW[k] = Number(i.value) < 0 ? -1 : Number(i.value); i.nextElementSibling.textContent = NOW[k] < 0 ? (k === 'hour' ? 'now' : 'real') : i.value; caption(); });
  }
}
function caption() {
  const n = nowState();
  $('moonCap').textContent = `tonight's moon · ${phaseName(n.moon)}`;
  $('nowTag').textContent = NOW.hour < 0 ? 'now' : `${Math.floor(NOW.hour)}:${String(Math.round((NOW.hour % 1) * 60)).padStart(2, '0')}`;
}
function about() {
  const o = OPTIONS[opt];
  $('optTitle').textContent = `${opt} · ${o.name}`;
  const rows = [['Symbol', o.symbol], ['Effect', o.look], ['Hover and click', `${o.hover} A click sends a ripple of ink out from the press.`], ['Catch', o.catch]];
  $('about').innerHTML = rows.map(([k, t]) => `<div><b>${k}</b>${t}</div>`).join('');
}
function render() {
  buildSeg('opts', Object.entries(OPTIONS).map(([k, o]) => [k, `${k} · ${o.name}`]), opt, (k) => { opt = k; S = fresh(k); save(); render(); });
  buildSeg('scenes', [['sphere', 'Sun & moon'], ['window', 'Window'], ['shamsa', 'Shamsa']], S.scene, (k) => { S.scene = k; save(); render(); });
  buildSeg('effects', [['engrave', 'Engraved'], ['stipple', 'Stipple'], ['bayer', 'Dither'], ['grain', 'Grain'], ['dashes', 'Dashes']], S.effect, (k) => { S.effect = k; save(); render(); });
  buildKnobs(); about(); out();
}
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('out').textContent); $('status').textContent = 'copied'; } catch { $('status').textContent = 'copy failed: select the text above'; }
});
$('reset').addEventListener('click', () => { S = fresh(opt); save(); render(); });
render(); buildNow(); caption();
window.__seal = { views, get S() { return S; }, nowState };
