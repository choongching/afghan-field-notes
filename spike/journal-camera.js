// spike/journal-camera.html — a camera on the journal entry (the overture's handwritten page, nothing else).
//
// The question: instead of the whole page sitting still while it writes itself, could a camera be close on the
// words as they appear — panning along each line with the pen, then easing down to the next line, part by part?
//
// How it works: the real overture (js/overture.js — same markup, fonts, pen, timing; the user's saved writing-studio
// settings) plays with its own drift switched off, and a camera moves `.ov-cam` around it. The camera aims where the
// pen is — read from Tegaki itself (each stroke's start, duration and path), not guessed from the text — and is a pure
// function of the clock, like the overture: the aim is the pen's path blurred over time (a Gaussian a little behind
// the pen = an operator following, never a tracker), so scrubbing back gives the same shot.
//
// Presets are starting points; every knob is live; "Copy settings" puts the camera on the clipboard.

import { createOverture, engineTime } from '../js/overture.js';
import { KEY as OVERTURE_KEY } from '../js/overture-tune.js';
import { mountPaper } from '../js/map/paper.js';

const STORE = 'fieldnotes-journal-camera';
export const CAMERA_DEFAULTS = {
  zoom: 2.2, frame: 'line', followX: 0.7, anchorX: 0.47, anchorY: 0.46,
  lag: 0.5, smooth: 1.1, preroll: 0.9, handheld: 0.6, dutch: 0,
  establish: 3, reveal: true, revealLead: 3, revealDur: 2.8,
  dof: 1.8, dofSize: 0.6, inkRes: 3,
};
const PRESETS = {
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
    ['inkRes', 'Ink sharpness (canvas resolution)', 1, 4, 0.5, '×'],
  ]],
];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smoother = (x) => x * x * x * (x * (6 * x - 15) + 10);

let C = { ...CAMERA_DEFAULTS, preset: 'line' };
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
const own = () => ({ drift: 0, push: 1, inkRes: C.inkRes }); // the camera here replaces the overture's drift and lean-in
const [ov] = await Promise.all([createOverture({ root, stage: null, settings: { ...writing, ...own() } }), paper.ready]);
window.__overture = ov;
const cam = root.querySelector('.ov-cam'), pageEl = root.querySelector('.ov-page');
const startT = () => ov.schedule.pageAt - 0.4, endT = () => ov.schedule.handoff;

// overlays: depth of field, guides
const dofEl = root.appendChild(Object.assign(document.createElement('div'), { className: 'jc-dof' }));
const thirds = root.appendChild(Object.assign(document.createElement('div'), { className: 'jc-guide jc-thirds' }));
const penDot = root.appendChild(Object.assign(document.createElement('div'), { className: 'jc-guide jc-pen' }));
const aimDot = root.appendChild(Object.assign(document.createElement('div'), { className: 'jc-guide jc-aim' }));
void thirds;

// ---- where the pen is: from Tegaki's strokes (start, duration, path in the paragraph's px) ----
const tracks = new WeakMap();
function track(e) {
  let tr = tracks.get(e.engine);
  if (tr && tr.dur === e.dur) return tr;
  const strokes = e.engine.frameAt(e.dur).strokes.slice().sort((a, b) => a.start - b.start);
  tr = { dur: e.dur, start: strokes.map((s) => s.start), len: strokes.map((s) => s.duration), path: strokes.map((s) => s.path) };
  tracks.set(e.engine, tr);
  return tr;
}
// the pen at overture time t, in .ov-page px; the next paragraph counts from `preroll` s before it starts
function penAt(t) {
  const E = ov.engines;
  let i = 0;
  for (let j = 0; j < E.length; j++) if (t >= E[j].at - C.preroll) i = j;
  const e = E[i], v = engineTime(e, t), tr = track(e);
  let lo = 0, hi = tr.start.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (tr.start[m] <= v) { k = m; lo = m + 1; } else hi = m - 1; }
  const p = k < 0 ? tr.path[0].pointAt(0) : tr.path[k].pointAt(clamp((v - tr.start[k]) / Math.max(1e-4, tr.len[k])));
  return { x: e.el.offsetLeft + p.x, y: e.el.offsetTop + p.y, py: p.y, el: e.el };
}
// what the camera aims at for one moment (page px): the pen, the line it's on, or its paragraph
function aimAt(t) {
  const P = penAt(t), W = pageEl.offsetWidth, S = ov.settings, lh = S.bodySize * S.lineHeight;
  let y = P.y;
  if (C.frame === 'line') {
    const n = Math.max(1, Math.round(P.el.offsetHeight / lh));
    y = P.el.offsetTop + (clamp(Math.floor(P.py / lh), 0, n - 1) + 0.5) * lh;
  } else if (C.frame === 'para') y = P.el.offsetTop + P.el.offsetHeight / 2;
  return { x: W / 2 + (P.x - W / 2) * C.followX, y };
}
// the camera's aim: the aims around (t − lag), Gaussian-weighted — eases into every move, never jerks
function smoothedAim(t) {
  const sigma = Math.max(0.03, C.smooth / 2), c = t - C.lag, N = 17;
  let x = 0, y = 0, w = 0;
  for (let i = 0; i < N; i++) {
    const u = -2 + (4 * i) / (N - 1), k = Math.exp(-u * u / 2), a = aimAt(c + u * sigma);
    x += a.x * k; y += a.y * k; w += k;
  }
  return { x: x / w, y: y / w };
}
// .ov-page px → .ov-cam px (through the page's own fit scale and slight rotation, origin at its centre)
function pageMatrix() {
  const W = pageEl.offsetWidth, H = pageEl.offsetHeight;
  return new DOMMatrix().translate(pageEl.offsetLeft + W / 2, pageEl.offsetTop + H / 2)
    .multiply(new DOMMatrix(pageEl.style.transform || 'none')).translate(-W / 2, -H / 2);
}

// ---- one frame of the camera ----
let M = new DOMMatrix(), Mp = new DOMMatrix(), frameNo = 0;
function shoot() {
  const t = ov.t, s = ov.schedule;
  if (!s) return;
  const vw = root.clientWidth, vh = root.clientHeight;
  Mp = pageMatrix();
  // how close: wide at the start (pushes in), wide again at the end (pulls back) — 0 = the whole page, 1 = the close-up
  const est = C.establish > 0 ? smoother(clamp((t - s.pageAt) / C.establish)) : 1;
  const rev = C.reveal ? smoother(clamp((t - (s.eraseAt - C.revealLead)) / C.revealDur)) : 0;
  const w = est * (1 - rev);
  const aim = Mp.transformPoint(smoothedAim(t));
  const centre = Mp.transformPoint({ x: pageEl.offsetWidth / 2, y: pageEl.offsetHeight / 2 });
  const Z = C.zoom ** w;
  const cx = centre.x + (aim.x - centre.x) * w, cy = centre.y + (aim.y - centre.y) * w;
  const sx = centre.x + (C.anchorX * vw - centre.x) * w, sy = centre.y + (C.anchorY * vh - centre.y) * w;
  // handheld: slow, uneven breathing — a few sines that never line up
  const h = C.handheld * (0.4 + 0.6 * w);
  const hx = h * (Math.sin(t * 0.83) * 3.2 + Math.sin(t * 2.11 + 1.3) * 1.1);
  const hy = h * (Math.sin(t * 0.67 + 2.1) * 2.6 + Math.sin(t * 1.73 + 0.4) * 0.9);
  const rot = C.dutch * w + h * 0.22 * Math.sin(t * 0.41 + 0.7);
  M = new DOMMatrix().translate(sx + hx, sy + hy).rotate(rot).scale(Z).translate(-cx, -cy);
  cam.style.transform = M.toString();
  // depth of field: blurred edges, a clear ellipse around where the pen sits in the shot
  const blur = C.dof * w;
  if (blur > 0.05) {
    const mask = `radial-gradient(ellipse ${(C.dofSize * 90).toFixed(1)}% ${(C.dofSize * 62).toFixed(1)}% at ${(100 * sx / vw).toFixed(1)}% ${(100 * sy / vh).toFixed(1)}%, transparent 40%, #000 100%)`;
    Object.assign(dofEl.style, { display: '', backdropFilter: `blur(${blur.toFixed(2)}px)`, webkitBackdropFilter: `blur(${blur.toFixed(2)}px)`, maskImage: mask, webkitMaskImage: mask });
  } else dofEl.style.display = 'none';
  // guides: the pen (red) and where the camera aims (blue)
  if (guides.checked) {
    const pen = M.transformPoint(Mp.transformPoint(penAt(t))), at = M.transformPoint({ x: cx, y: cy });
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
  const base = new DOMMatrix().scale(dpr * k).multiply(Mp);
  for (const e of ov.engines) {
    const cv = e.el.querySelector('canvas');
    if (!cv || !cv.width) continue;
    const rp = e.el.getBoundingClientRect(), rc = cv.getBoundingClientRect(), sc = rp.width / e.el.offsetWidth || 1;
    const m = base.translate(e.el.offsetLeft + (rc.left - rp.left) / sc, e.el.offsetTop + (rc.top - rp.top) / sc);
    og.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    og.drawImage(cv, 0, 0, cv.offsetWidth, cv.offsetHeight);
  }
  // the camera's frame: the screen's corners, back through the camera
  const inv = M.inverse(), pts = [[0, 0], [vw, 0], [vw, vh], [0, vh]].map(([x, y]) => inv.transformPoint({ x, y }));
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
  b.onclick = () => { const { name, note, ...v } = p; void name; void note; C = { ...C, ...v, preset: id }; save(); syncKnobs(); };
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
  save(); syncKnobs();
  if (key === 'inkRes') { const t = ov.t, was = ov.playing; await ov.set(own()); ov.seek(t); if (was) ov.play(); }
}
function syncKnobs() {
  for (const { show } of inputs.values()) show();
  presetsEl.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.preset === C.preset));
}
syncKnobs();
const copied = panel.querySelector('.jc-copied');
panel.querySelector('[data-act=copy]').onclick = async () => {
  const { preset, ...v } = C;
  const text = `// journal camera (spike/journal-camera.html)${preset ? ` — preset "${PRESETS[preset].name}"` : ''}\n${JSON.stringify(v, null, 2)}`;
  try { await navigator.clipboard.writeText(text); copied.textContent = 'Copied'; } catch { console.log(text); copied.textContent = 'In the console'; }
  setTimeout(() => { copied.textContent = ''; }, 1800);
};
panel.querySelector('[data-act=reset]').onclick = () => { C = { ...CAMERA_DEFAULTS, preset: 'line' }; save(); syncKnobs(); };

// ---- go: straight to the journal (the title and the ink drop are not part of this) ----
if (q.has('guides')) { guides.checked = true; root.classList.add('jc-guides'); }
ov.seek(q.has('at') ? startT() + +q.get('at') : startT());
if (!q.has('hold')) ov.play();
requestAnimationFrame(loopFrame);
