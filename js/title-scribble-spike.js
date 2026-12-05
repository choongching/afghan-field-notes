// spike/title-scribble.html — the overture's title written by one scribbling hand (js/scribble.js), next to the
// site today (Tegaki, as js/overture.js sets it up). Presets, every knob, replay, slow motion, scrubbing.
// Settings persist in localStorage ('title-scribble'); "Copy settings" puts them on the clipboard.

import { buildScribble, measureLine, SCRIBBLE_DEFAULTS } from './scribble.js';
import { OVERTURE_DEFAULTS, loadHandFont, penPlugins, EASINGS, HAND_FONTS } from './overture.js';
import { TegakiEngine } from '../vendor/tegaki-1.1.0/core/index.mjs';
import { textures } from './textures.js';

document.documentElement.style.setProperty('--tex-paper', textures.paper());
const KEY = 'title-scribble', O = OVERTURE_DEFAULTS;
const KICKER = 'FIELD NOTES FROM', NAME = 'AFGHANISTAN';

const PAGE_DEFAULTS = {
  mode: 'scribble', font: O.titleFont, kickerSize: O.kickerSize, titleSize: O.titleSize,
  kickerSpacing: O.kickerSpacing, titleSpacing: O.titleSpacing, ink: O.ink,
  pen: false, hold: O.titleHold, exit: 'erase', exitSeconds: O.titleExit, delay: 0.4,
};
const PRESETS = {
  tegaki: { label: 'The site today', set: { mode: 'tegaki' } },
  scribble: { label: 'Scribble: quick & loose', set: { mode: 'scribble', ...SCRIBBLE_DEFAULTS, seconds: 3.2, wobble: 0.9, jitter: 1.2, overshoot: 0.6, thin: 0.15, hairline: 0 } },
  joined: { label: 'Joined: pen barely lifts', set: { mode: 'scribble', ...SCRIBBLE_DEFAULTS, seconds: 3.4, hairline: 0.45, lift: 0.015, liftSpeed: 1300, overshoot: 0.5, wobble: 0.8, wordPause: 0.12 } },
  careful: { label: 'Careful hand', set: { mode: 'scribble', ...SCRIBBLE_DEFAULTS, seconds: 5.5, wobble: 0.3, jitter: 0.6, overshoot: 0.1, thin: 0.08, corner: 40 } },
};
let S = { ...PAGE_DEFAULTS, ...PRESETS.scribble.set };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

// ---- the panel ----
const fonts = await fetch(new URL('index.json', HAND_FONTS)).then((r) => r.json());
const CONTROLS = [
  ['h', 'The hand'],
  ['seconds', 'Finish in', 0, 8, 0.1, 'seconds for the whole title (0 = the hand\'s natural pace, set below)'],
  ['speed', 'Speed', 0.3, 2.5, 0.05, 'the whole hand, × its natural pace'],
  ['strokeTime', 'Stroke time', 0.04, 0.3, 0.005, 'seconds for one 60 px movement'],
  ['tempo', 'Long = slower', 0, 1, 0.05, '0: every movement takes as long; 1: an even speed'],
  ['corner', 'Corner', 20, 120, 1, 'degrees: sharper turns are two movements (the pen slows into them)'],
  ['lift', 'Lift', 0, 0.2, 0.005, 'seconds the pen is off the paper between strokes, at least'],
  ['liftSpeed', 'Air speed', 400, 4000, 50, 'px/s, travelling between strokes'],
  ['wordPause', 'Word pause', 0, 0.5, 0.01],
  ['linePause', 'Line pause', 0, 0.8, 0.01],
  ['h', 'The ink'],
  ['hairline', 'Hairline', 0, 1, 0.05, 'the pen drags a faint line between strokes inside a word'],
  ['thin', 'Speed thins', 0, 1, 0.05, 'the faster the pen, the thinner the ink'],
  ['pool', 'Ink pools', 0, 1.5, 0.05, 'where the pen lands'],
  ['overshoot', 'Overshoot', 0, 2, 0.05, 'the flick past the end of a stroke'],
  ['weight', 'Weight', 0.5, 1.8, 0.05],
  ['nibs', 'Brush marks', 0, 1.5, 0.05, 'the font\'s ink stamps at stroke ends'],
  ['h', 'The shapes'],
  ['wobble', 'Wobble', 0, 3, 0.05, 'the hand\'s slow wobble'],
  ['jitter', 'Letters vary', 0, 3, 0.05, 'size, tilt and baseline, per letter'],
  ['slant', 'Slant', -10, 15, 0.5, 'degrees'],
  ['seed', 'Seed', 1, 60, 1, 'another take of the same hand'],
  ['h', 'Title'],
  ['font', 'Font'],
  ['titleSize', 'Size', 60, 200, 1],
  ['kickerSize', 'Kicker size', 16, 70, 1],
  ['titleSpacing', 'Spacing', -0.3, 0.3, 0.01, 'em'],
  ['kickerSpacing', 'Kicker spacing', -0.3, 0.3, 0.01, 'em'],
  ['pen', 'Show the pen'],
  ['h', 'Leaving'],
  ['hold', 'Hold', 0, 6, 0.1, 'seconds, once written'],
  ['exit', 'Exit'],
  ['exitSeconds', 'Exit time', 0.2, 3, 0.05],
];
const controls = document.getElementById('controls'), inputs = {};
for (const [key, label, min, max, step, help] of CONTROLS) {
  if (key === 'h') { controls.insertAdjacentHTML('beforeend', `<h2>${label}</h2>`); continue; }
  const row = document.createElement('div');
  row.className = 'row';
  const name = Object.assign(document.createElement('label'), { textContent: label });
  row.append(name);
  let input;
  if (key === 'font' || key === 'exit') {
    row.classList.add('chk');
    input = document.createElement('select');
    const opts = key === 'font' ? fonts.map((f) => [f.slug, f.name]) : [['erase', 'Rubbed out (eraser)'], ['unwrite', 'Unwritten (the pen goes back)'], ['none', 'Stays']];
    for (const [v, t] of opts) input.append(new Option(t, v));
    input.value = S[key];
    input.onchange = () => { S[key] = input.value; save(); rebuild(); };
  } else if (key === 'pen') {
    row.classList.add('chk');
    input = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !!S.pen });
    input.onchange = () => { S.pen = input.checked; save(); };
  } else {
    input = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: S[key] });
    const out = document.createElement('output');
    out.textContent = (+S[key]).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0);
    input.oninput = () => { S[key] = +input.value; out.textContent = (+input.value).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0); save(); rebuild(false); };
    input.onchange = () => restart();
    input._out = out;
    row.append(input, out);
  }
  if (!input.parentNode) row.append(input);
  name.title = help || '';
  controls.append(row);
  if (help) controls.insertAdjacentHTML('beforeend', `<p class="help">${help}</p>`);
  inputs[key] = input;
}
const presetBox = document.getElementById('presets');
for (const [id, p] of Object.entries(PRESETS)) {
  const b = Object.assign(document.createElement('button'), { textContent: p.label });
  b.dataset.id = id;
  b.onclick = () => { Object.assign(S, p.set); save(); syncPanel(); rebuild(); };
  presetBox.append(b);
}
function syncPanel() {
  for (const [k, el] of Object.entries(inputs)) {
    if (el.type === 'checkbox') el.checked = !!S[k];
    else { el.value = S[k]; if (el._out) el._out.textContent = el.value; }
  }
  const match = Object.entries(PRESETS).find(([, p]) => Object.entries(p.set).every(([k, v]) => S[k] === v));
  for (const b of presetBox.children) b.classList.toggle('on', !!match && b.dataset.id === match[0]);
  controls.style.opacity = S.mode === 'tegaki' ? 0.45 : 1;
}

// ---- the stage ----
const stage = document.getElementById('stage'), canvas = document.getElementById('ink'), g = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1;
function size() {
  dpr = Math.min(2, devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
}

let piece = null; // { dur, draw(t), exitAt, end }
let built = 0;
async function rebuild(replay = true) {
  const id = ++built;
  syncPanel();
  const font = await loadHandFont(S.font);
  if (id !== built) return;
  piece?.destroy?.();
  piece = S.mode === 'tegaki' ? tegakiPiece(font) : scribblePiece(font);
  scrub.max = Math.round(piece.end * 100);
  if (replay) restart(); else render();
}

// where the title sits: centred a little left and up, as js/overture.js lays it out
function titleBox(font) {
  const kw = measureLine(KICKER, font, S.kickerSize, S.kickerSpacing), nw = measureLine(NAME, font, S.titleSize, S.titleSpacing);
  const w = Math.max(kw, nw), h = S.kickerSize * 1.3 + S.titleSize * 0.9;
  const x = Math.round((W - w) / 2 - W * 0.02), y = Math.round((H - h) / 2 - H * 0.03);
  return { x, y, w, h, kb: y + S.kickerSize * 0.82, nb: y + S.kickerSize * 1.3 + S.titleSize * 0.74 };
}

function scribblePiece(font) {
  const box = titleBox(font);
  const s = buildScribble([
    { text: KICKER, font, size: S.kickerSize, x: box.x, y: box.kb, spacing: S.kickerSpacing },
    { text: NAME, font, size: S.titleSize, x: box.x - S.titleSize * 0.04, y: box.nb, spacing: S.titleSpacing },
  ], S);
  const writeAt = S.delay, exitAt = writeAt + s.duration + S.hold, end = exitAt + (S.exit === 'none' ? 0 : S.exitSeconds) + 0.5;
  const cx = box.x + box.w * 0.4, cy = box.y + box.h * 0.6;
  const eraser = eraserPath(s.bounds);
  return {
    end, label: `${s.duration.toFixed(2)} s writing, ${s.strokes} strokes`,
    draw(t) {
      g.save();
      g.translate(cx, cy); g.rotate((-1.2 * Math.PI) / 180); g.translate(-cx, -cy);
      let tw = t - writeAt;
      if (S.exit === 'unwrite' && t > exitAt) tw = s.duration * (1 - Math.min(1, (t - exitAt) / S.exitSeconds) ** 0.8);
      s.draw(g, tw, { ink: S.ink });
      if (S.exit === 'erase' && t > exitAt) eraser((t - exitAt) / S.exitSeconds);
      if (S.pen && tw > -0.3 && tw < s.duration + 0.4 && !(S.exit === 'erase' && t > exitAt)) drawPen(s.penAt(tw), S.titleSize);
      g.restore();
    },
  };
}

// the eraser, as on the site: broad overlapping zig-zags that cut the ink out
function eraserPath(b) {
  const lh = S.titleSize * 0.5, wide = lh * 1.35, step = lh * 0.62, Wd = b.x1 - b.x0, Hd = b.y1 - b.y0;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts = [];
  for (let y = -lh * 0.2, k = 0; y < Hd + lh * 0.9; y += step, k++) {
    const l = -wide * 0.4 + rnd() * 18, r = Wd + wide * 0.4 - rnd() * 18;
    pts.push(k % 2 ? [r, y + (rnd() - 0.5) * 6] : [l, y + (rnd() - 0.5) * 6]);
    pts.push(k % 2 ? [l, y + step * 0.5 + (rnd() - 0.5) * 6] : [r, y + step * 0.5 + (rnd() - 0.5) * 6]);
  }
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return (p) => {
    if (p >= 1) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.restore(); return; }
    g.save(); g.translate(b.x0, b.y0);
    g.globalCompositeOperation = 'destination-out'; g.lineCap = g.lineJoin = 'round';
    const upto = p * len[len.length - 1];
    for (const [w, off, a] of [[wide, 0, 0.75], [wide * 0.8, wide * 0.14, 0.9], [wide * 0.85, -wide * 0.12, 0.9], [wide * 0.6, 0, 1]]) {
      g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.moveTo(pts[0][0], pts[0][1] + off);
      for (let i = 1; i < pts.length; i++) {
        if (len[i] <= upto) { g.lineTo(pts[i][0], pts[i][1] + off); continue; }
        const f = (upto - len[i - 1]) / (len[i] - len[i - 1]);
        g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f + off); break;
      }
      g.stroke();
    }
    g.restore();
  };
}

// a pen, held at an angle, its shadow parting from it as it lifts
function drawPen(p, size) {
  if (!p) return;
  const L = size * 2.1, wpen = Math.max(7, size * 0.085), ang = -1.02, lift = p.lift * size * 0.05;
  const shape = (ox, oy) => {
    g.save(); g.translate(p.x + ox, p.y + oy); g.rotate(ang);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(wpen * 1.6, -wpen * 0.42); g.lineTo(wpen * 1.6, wpen * 0.42); g.closePath(); g.fill(); // nib
    g.beginPath(); g.roundRect(wpen * 1.55, -wpen / 2, L, wpen, wpen / 2); g.fill();
    g.restore();
  };
  g.save();
  g.fillStyle = 'rgba(40,30,20,.22)'; g.filter = `blur(${3 + lift * 0.4}px)`;
  shape(6 + lift, 9 + lift);
  g.filter = 'none';
  g.fillStyle = '#26221e'; shape(-lift * 0.4, -lift);
  g.restore();
}

// the site today: two Tegaki engines, set up and timed as js/overture.js does
function tegakiPiece(font) {
  const box = titleBox(font);
  const host = document.createElement('div');
  host.className = 'ov-title';
  Object.assign(host.style, { left: `${box.x}px`, top: `${box.y}px`, '--ov-kick': `${S.kickerSize}px`, '--ov-name': `${S.titleSize}px` });
  host.style.setProperty('--ov-kick', `${S.kickerSize}px`); host.style.setProperty('--ov-name', `${S.titleSize}px`);
  host.style.setProperty('--ov-kick-ls', `${S.kickerSpacing}em`); host.style.setProperty('--ov-name-ls', `${S.titleSpacing}em`);
  stage.append(host);
  const timing = { glyphGap: O.glyphGap, wordGap: O.wordGap, lineGap: O.wordGap, strokeEasing: (EASINGS[O.easing] || EASINGS.expo).fn };
  const mk = (cls, text, seed) => {
    const el = host.appendChild(Object.assign(document.createElement('div'), { className: cls }));
    el.style.width = `${Math.ceil(measureLine(text, font, cls === 'ov-kicker' ? S.kickerSize : S.titleSize) * 1.25 + 24)}px`;
    const inner = el.appendChild(document.createElement('div'));
    const engine = new TegakiEngine(inner, { text, font, time: 0, pressure: O.pressure, plugins: penPlugins({ ...O, ink: S.ink }, 0), seed, timing, quality: { smoothing: true } });
    return { engine, dur: engine.duration };
  };
  const kick = mk('ov-kicker', KICKER, 11), name = mk('ov-name', NAME, 12);
  const gap = 0.2, speed = (kick.dur + name.dur) / Math.max(0.5, O.titleSeconds - gap);
  const kAt = S.delay, nAt = kAt + kick.dur / speed + gap, done = nAt + name.dur / speed, exitAt = done + S.hold;
  const end = exitAt + S.exitSeconds + 0.5;
  return {
    end, label: `${(done - S.delay).toFixed(2)} s writing (Tegaki, as on the site)`,
    draw(t) {
      let tk = t, tn = t;
      if (t > exitAt && S.exit !== 'none') {
        const back = Math.min(1, (t - exitAt) / S.exitSeconds);
        if (S.exit === 'unwrite') { tk = kAt + (kick.dur / speed) * (1 - back); tn = nAt + (name.dur / speed) * (1 - back); }
        host.style.visibility = S.exit === 'erase' && back > 0.5 ? 'hidden' : '';
      } else host.style.visibility = '';
      kick.engine.update({ time: Math.max(0, Math.min(kick.dur, (tk - kAt) * speed)) });
      name.engine.update({ time: Math.max(0, Math.min(name.dur, (tn - nAt) * speed)) });
    },
    destroy() { kick.engine.destroy(); name.engine.destroy(); host.remove(); },
  };
}

// ---- the clock ----
const scrub = document.getElementById('scrub'), clockOut = document.getElementById('clock');
let t = 0, rate = 1, playing = false, last = 0, loop = false;
function render() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  piece?.draw(t);
  scrub.value = Math.round(t * 100);
  clockOut.textContent = `${t.toFixed(2)} s`;
  clockOut.title = piece?.label || '';
  document.title = `Title spike — ${piece?.label || ''}`;
}
function frame(now) {
  if (!playing) return;
  t += Math.min(0.05, (now - last) / 1000) * rate; last = now;
  if (t >= piece.end) { if (loop) t = 0; else { t = piece.end; playing = false; } }
  render();
  if (playing) requestAnimationFrame(frame);
}
function restart() { t = 0; if (!playing) { playing = true; last = performance.now(); requestAnimationFrame(frame); } }
scrub.oninput = () => { playing = false; t = scrub.value / 100; render(); };
document.getElementById('replay').onclick = restart;
const slowBtn = document.getElementById('slow'), loopBtn = document.getElementById('loop');
slowBtn.onclick = () => { rate = rate === 1 ? 0.25 : 1; slowBtn.classList.toggle('on', rate !== 1); };
loopBtn.onclick = () => { loop = !loop; loopBtn.classList.toggle('on', loop); if (loop && !playing) restart(); };
document.getElementById('copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify(S, null, 1));
addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target.tagName !== 'SELECT') { e.preventDefault(); restart(); } });
addEventListener('resize', () => { size(); rebuild(false); });

// testing hooks: ?t=2.1 holds a frame; window.__title lets a script scrub
const hold = new URLSearchParams(location.search).get('t');
window.__title = { at: (x) => { playing = false; t = x; render(); }, get end() { return piece?.end; }, get label() { return piece?.label; }, set: (o) => { Object.assign(S, o); return rebuild(false); } };
size();
await rebuild(false);
if (hold != null) window.__title.at(+hold); else restart();
