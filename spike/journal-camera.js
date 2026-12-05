// spike/journal-camera.html — a camera on the journal entry (the overture's handwritten page, nothing else).
//
// The question: instead of the whole page sitting still while it writes itself, could a camera be close on the
// words as they appear — panning along each line with the pen, then easing down to the next line, part by part?
//
// How it works: the real overture (js/overture.js — same markup, fonts, pen, timing; the user's saved writing-studio
// settings) plays with its journal camera (js/journal-camera.js — the same code the site runs); this page only sets
// the camera's knobs live and draws guides and the overview. The user's pick (2026-12-05) is the site's
// CAMERA_DEFAULTS and the "Your pick" shot here.
//
// Presets are starting points; every knob is live; "Copy settings" puts the camera on the clipboard.

import { createOverture } from '../js/overture.js';
import { CAMERA_DEFAULTS as SITE_CAMERA } from '../js/journal-camera.js';
import { KEY as OVERTURE_KEY } from '../js/overture-tune.js';
import { mountPaper } from '../js/map/paper.js';

const STORE = 'fieldnotes-journal-camera';
const CAMERA_DEFAULTS = { ...SITE_CAMERA, inkRes: 0 }; // inkRes 0 = as sharp as the close-up needs
const PRESETS = {
  pick: { name: 'Your pick', note: 'on the site now', ...SITE_CAMERA },
  line: { name: 'Line by line', note: 'pans along, glides down', zoom: 2.2, frame: 'line', followX: 0.7, anchorX: 0.47, anchorY: 0.46, lag: 0.5, smooth: 1.1, preroll: 0.9, handheld: 0.6, dutch: 0, dof: 1.8 },
  follow: { name: 'Close follow', note: 'rides with the pen', zoom: 2.9, frame: 'pen', followX: 1, anchorX: 0.44, anchorY: 0.5, lag: 0.3, smooth: 0.7, preroll: 0.6, handheld: 0.4, dutch: 0, dof: 3 },
  para: { name: 'Part by part', note: 'one paragraph at a time', zoom: 1.55, frame: 'para', followX: 0.2, anchorX: 0.5, anchorY: 0.5, lag: 0.2, smooth: 1.6, preroll: 1.2, handheld: 0.5, dutch: 0, dof: 1.5 },
  drift: { name: 'Slow drift', note: 'documentary, dreamy', zoom: 1.9, frame: 'pen', followX: 0.45, anchorX: 0.5, anchorY: 0.48, lag: 1.4, smooth: 2.6, preroll: 1.5, handheld: 1.1, dutch: -1.5, dof: 2 },
  macro: { name: 'Macro', note: 'nib on the paper', zoom: 4.2, frame: 'pen', followX: 1, anchorX: 0.42, anchorY: 0.52, lag: 0.22, smooth: 0.5, preroll: 0.5, handheld: 0.3, dutch: 0, dof: 4.5 },
  still: { name: 'No camera', note: 'the page as it is now', zoom: 1, frame: 'para', followX: 0, anchorX: 0.5, anchorY: 0.5, lag: 0, smooth: 1, preroll: 0, handheld: 0, dutch: 0, dof: 0 },
};
const KNOBS = [
  ['Framing', [
    ['zoom', 'Close-up (× the whole page)', 1, 5, 0.05, '×'],
    ['frame', 'Goes down the page', 'select', [['pen', 'with the pen, exactly'], ['line', 'line by line'], ['para', 'paragraph by paragraph']]],
    ['followX', 'Pans along the line', 0, 1, 0.05],
    ['anchorX', 'Pen sits across the shot', 0.2, 0.8, 0.01],
    ['anchorY', 'Pen sits down the shot', 0.2, 0.8, 0.01],
  ]],
  ['Movement', [
    ['lag', 'Camera lags behind the pen', -1, 2.5, 0.05, 's'],
    ['smooth', 'Each move takes about', 0.1, 4, 0.05, 's'],
    ['preroll', 'Heads to the next part before it starts', 0, 3, 0.05, 's'],
    ['handheld', 'Handheld breathing', 0, 3, 0.05],
    ['dutch', 'Camera tilt', -6, 6, 0.1, '°'],
  ]],
  ['Opening & ending', [
    ['establish', 'Opens on the whole page, pushes in over', 0, 8, 0.1, 's'],
    ['reveal', 'Pulls back to the whole page at the end', 'check'],
    ['revealLead', '… starting before the eraser', 0.5, 4, 0.1, 's'],
    ['revealDur', '… taking', 0.5, 6, 0.1, 's'],
  ]],
  ['Lens', [
    ['dof', 'Soft edges (depth of field)', 0, 8, 0.1, 'px'],
    ['dofSize', 'Sharp area', 0.2, 1.2, 0.01],
    ['inkRes', 'Ink sharpness (canvas resolution; 0 = to suit the close-up)', 0, 4, 0.5, '×'],
  ]],
];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smoother = (x) => x * x * x * (x * (6 * x - 15) + 10);

let C = { ...CAMERA_DEFAULTS, preset: 'pick' };
try { C = { ...C, ...JSON.parse(localStorage.getItem(STORE) || '{}') }; } catch {}
const save = () => localStorage.setItem(STORE, JSON.stringify(C));
// ?preset=line|follow|para|drift|macro|still, and any knob (?zoom=3&dof=0) — for links and screenshots; not saved
const q = new URLSearchParams(location.search);
if (PRESETS[q.get('preset')]) { const { name, note, ...v } = PRESETS[q.get('preset')]; void name; void note; C = { ...C, ...v, preset: q.get('preset') }; }
for (const k of Object.keys(CAMERA_DEFAULTS)) if (q.has(k)) C[k] = typeof CAMERA_DEFAULTS[k] === 'number' ? +q.get(k) : typeof CAMERA_DEFAULTS[k] === 'boolean' ? q.get(k) !== '0' : q.get(k);

// ---- the journal: the real overture, its own camera drift off ----
const paper = mountPaper();
const page = new DOMParser().parseFromString(await fetch(new URL('../index.html', import.meta.url)).then((r) => r.text()), 'text/html');
const root = document.importNode(page.getElementById('overture'), true);
root.hidden = false;
document.body.prepend(root);
let writing = {};
try { writing = JSON.parse(localStorage.getItem(OVERTURE_KEY) || '{}'); } catch {}
const own = () => ({ camera: true, inkRes: C.inkRes });
const [ov] = await Promise.all([createOverture({ root, stage: null, settings: { ...writing, ...own() } }), paper.ready]);
window.__overture = ov;
const camera = ov.camera;
camera.set(C);
const startT = () => ov.schedule.pageAt - 0.4, endT = () => ov.schedule.handoff;

// overlays: depth of field, guides
const thirds = root.appendChild(Object.assign(document.createElement('div'), { className: 'jc-guide jc-thirds' }));
const penDot = root.appendChild(Object.assign(document.createElement('div'), { className: 'jc-guide jc-pen' }));
const aimDot = root.appendChild(Object.assign(document.createElement('div'), { className: 'jc-guide jc-aim' }));
void thirds;

// ---- guides and the overview, after the overture's frame ----
let frameNo = 0;
function shoot() {
  const vw = root.clientWidth, vh = root.clientHeight, t = ov.t;
  if (guides.checked) {
    const M = camera.M, pen = M.transformPoint(camera.Mp.transformPoint(camera.penAt(t))), at = M.transformPoint(camera.aim);
    Object.assign(penDot.style, { left: `${pen.x}px`, top: `${pen.y}px` });
    Object.assign(aimDot.style, { left: `${at.x}px`, top: `${at.y}px` });
  }
  if (frameNo++ % 2 === 0) drawOverview(vw, vh);
}

// ---- the overview: the whole page, and the camera's frame on it ----
const panel = document.body.appendChild(Object.assign(document.createElement('aside'), { className: 'jc-panel' }));
panel.innerHTML = `<h1>Journal camera</h1><p class="sub">A camera on the journal entry: close on the words, following the pen.</p>
  <canvas class="jc-overview" title="The whole page; the box is what the camera sees. Click: play / pause"></canvas>
  <div class="jc-row"><button data-act="play">Pause</button><button data-act="restart">Restart</button>
    <input class="jc-scrub" type="range" min="0" max="1" step="0.001"><span class="jc-time"></span></div>
  <div class="jc-row">Speed <button class="jc-speed" data-rate="1">1×</button><button class="jc-speed" data-rate="2">2×</button><button class="jc-speed" data-rate="4">4×</button>
    <label class="jc-check" style="margin-left:auto"><input type="checkbox" data-loop> Loop</label></div>
  <label class="jc-check"><input type="checkbox" data-guides> Show the pen (red), the aim (blue) and thirds</label>
  <h2>Shots</h2><div class="jc-presets"></div>
  <div class="jc-knobs"></div>
  <h2>Settings</h2><div class="jc-row"><button data-act="copy">Copy settings</button><button data-act="reset">Reset</button><span class="jc-copied"></span></div>`;
const overview = panel.querySelector('.jc-overview'), og = overview.getContext('2d');
const guides = panel.querySelector('[data-guides]'), loop = panel.querySelector('[data-loop]');
guides.addEventListener('change', () => root.classList.toggle('jc-guides', guides.checked));
loop.checked = true;
function drawOverview(vw, vh) {
  const dpr = Math.min(2, devicePixelRatio || 1), cw = overview.clientWidth, ch = Math.round(cw * vh / vw);
  if (overview.width !== Math.round(cw * dpr) || overview.height !== Math.round(ch * dpr)) { overview.width = Math.round(cw * dpr); overview.height = Math.round(ch * dpr); overview.style.height = `${ch}px`; }
  const k = cw / vw;
  og.setTransform(1, 0, 0, 1, 0, 0); og.fillStyle = '#ebe7dd'; og.fillRect(0, 0, overview.width, overview.height);
  // the written ink, where it lies on the page (unaffected by the camera)
  const base = new DOMMatrix().scale(dpr * k).multiply(camera.Mp);
  for (const e of ov.engines) {
    const cv = e.el.querySelector('canvas');
    if (!cv || !cv.width) continue;
    const rp = e.el.getBoundingClientRect(), rc = cv.getBoundingClientRect(), sc = rp.width / e.el.offsetWidth || 1;
    const m = base.translate(e.el.offsetLeft + (rc.left - rp.left) / sc, e.el.offsetTop + (rc.top - rp.top) / sc);
    og.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    og.drawImage(cv, 0, 0, cv.offsetWidth, cv.offsetHeight);
  }
  // the camera's frame: the screen's corners, back through the camera
  const inv = camera.M.inverse(), pts = [[0, 0], [vw, 0], [vw, vh], [0, vh]].map(([x, y]) => inv.transformPoint({ x, y }));
  og.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
  og.beginPath(); pts.forEach((p, i) => (i ? og.lineTo(p.x, p.y) : og.moveTo(p.x, p.y))); og.closePath();
  og.fillStyle = 'rgba(42,111,176,.08)'; og.fill();
  og.lineWidth = 2 / k; og.strokeStyle = '#2a6fb0'; og.stroke();
}

// ---- transport ----
const playBtn = panel.querySelector('[data-act=play]'), scrub = panel.querySelector('.jc-scrub'), timeEl = panel.querySelector('.jc-time');
let scrubbing = false;
const toggle = () => { if (ov.playing) ov.pause(); else { if (ov.t >= endT() - 1e-3) ov.seek(startT()); ov.play(); } };
playBtn.onclick = toggle;
overview.onclick = toggle;
panel.querySelector('[data-act=restart]').onclick = () => { ov.seek(startT()); ov.play(); };
scrub.addEventListener('input', () => { scrubbing = true; ov.pause(); ov.seek(startT() + scrub.value * (endT() - startT())); });
scrub.addEventListener('change', () => { scrubbing = false; });
const speeds = [...panel.querySelectorAll('.jc-speed')];
const setRate = (r) => { ov.rate = r; speeds.forEach((b) => b.classList.toggle('on', +b.dataset.rate === r)); };
speeds.forEach((b) => { b.onclick = () => setRate(+b.dataset.rate); });
setRate(1);
addEventListener('keydown', (ev) => { if (ev.code === 'Space' && !/INPUT|SELECT|BUTTON/.test(document.activeElement?.tagName)) { ev.preventDefault(); toggle(); } });
const fmt = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
function loopFrame() {
  if (ov.playing && ov.t >= endT() - 1e-3) { if (loop.checked) ov.seek(startT()); else ov.pause(); }
  shoot();
  playBtn.textContent = ov.playing ? 'Pause' : 'Play';
  const span = endT() - startT();
  if (!scrubbing) scrub.value = clamp((ov.t - startT()) / span).toFixed(3);
  timeEl.textContent = `${fmt(Math.max(0, ov.t - startT()))} / ${fmt(span)}`;
  requestAnimationFrame(loopFrame);
}

// ---- presets and knobs ----
const presetsEl = panel.querySelector('.jc-presets'), knobsEl = panel.querySelector('.jc-knobs');
for (const [id, p] of Object.entries(PRESETS)) {
  const b = presetsEl.appendChild(document.createElement('button'));
  b.dataset.preset = id; b.innerHTML = `<b></b><span></span>`;
  b.querySelector('b').textContent = p.name; b.querySelector('span').textContent = p.note;
  b.onclick = () => { const { name, note, ...v } = p; void name; void note; C = { ...C, ...v, preset: id }; save(); syncKnobs(); camera.set(C); if (!ov.playing) ov.seek(ov.t); };
}
const inputs = new Map();
for (const [group, knobs] of KNOBS) {
  knobsEl.appendChild(Object.assign(document.createElement('h2'), { textContent: group }));
  for (const [key, label, a, b, step, unit = ''] of knobs) {
    if (a === 'check') {
      const row = knobsEl.appendChild(Object.assign(document.createElement('label'), { className: 'jc-check' }));
      const inp = row.appendChild(Object.assign(document.createElement('input'), { type: 'checkbox' }));
      row.append(label);
      inp.onchange = () => set(key, inp.checked);
      inputs.set(key, { inp, show: () => { inp.checked = !!C[key]; } });
      continue;
    }
    const row = knobsEl.appendChild(Object.assign(document.createElement('div'), { className: 'jc-knob' }));
    row.appendChild(Object.assign(document.createElement('label'), { textContent: label }));
    const out = row.appendChild(document.createElement('output'));
    let inp;
    if (a === 'select') {
      inp = row.appendChild(document.createElement('select'));
      for (const [v, l] of b) inp.appendChild(Object.assign(document.createElement('option'), { value: v, textContent: l }));
      inp.onchange = () => set(key, inp.value);
      inputs.set(key, { inp, show: () => { inp.value = C[key]; out.textContent = ''; } });
    } else {
      inp = row.appendChild(Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step }));
      // ink sharpness rebuilds the writing: only when let go
      inp.addEventListener(key === 'inkRes' ? 'change' : 'input', () => set(key, +inp.value));
      inp.addEventListener('input', () => { out.textContent = `${+inp.value}${unit}`; });
      inputs.set(key, { inp, show: () => { inp.value = C[key]; out.textContent = `${C[key]}${unit}`; } });
    }
  }
}
async function set(key, v) {
  C = { ...C, [key]: v, preset: key in PRESETS.line || key === 'frame' ? null : C.preset };
  save(); syncKnobs(); camera.set(C); if (!ov.playing) ov.seek(ov.t);
  if (key === 'inkRes') { const t = ov.t, was = ov.playing; await ov.set(own()); ov.seek(t); if (was) ov.play(); }
}
function syncKnobs() {
  for (const { show } of inputs.values()) show();
  presetsEl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.preset === C.preset));
}
syncKnobs();
const copied = panel.querySelector('.jc-copied');
panel.querySelector('[data-act=copy]').onclick = async () => {
  const { preset, inkRes, ...v } = C; void inkRes;
  const text = `// journal camera (spike/journal-camera.html)${preset ? ` — preset "${PRESETS[preset].name}"` : ''}\n${JSON.stringify(v, null, 2)}`;
  try { await navigator.clipboard.writeText(text); copied.textContent = 'Copied'; } catch { console.log(text); copied.textContent = 'In the console'; }
  setTimeout(() => { copied.textContent = ''; }, 1800);
};
panel.querySelector('[data-act=reset]').onclick = () => { C = { ...CAMERA_DEFAULTS, preset: 'pick' }; save(); syncKnobs(); camera.set(C); if (!ov.playing) ov.seek(ov.t); };

// ---- go: straight to the journal (the title and the ink drop are not part of this) ----
if (q.has('guides')) { guides.checked = true; root.classList.add('jc-guides'); }
ov.seek(q.has('at') ? startT() + +q.get('at') : startT());
if (!q.has('hold')) ov.play();
requestAnimationFrame(loopFrame);
