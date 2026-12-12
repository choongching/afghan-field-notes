// The letter's "continue", written on the paper itself (spike/paper-fold.html; not in the site yet).
// The user (2026-12-12): the letter opens by itself; then it waits, and the visitor goes on — with a "continue" that is
// "on the paper itself … almost like part of the journal writing … somewhere at the corner of the paper".
// After `delay` s at the stop the same hand writes it onto the page (Tegaki, page.makeNote), then a pencil arrow; it
// is ink on the sheet from then on (it folds away with the letter). Hover (or keyboard focus) = a pencil loop is drawn
// round it, and run back when the pointer leaves; a click closes the loop and moves the story on. The click target is
// an invisible <button> laid over where the words are on screen (focus, Enter/Space, an aria-label).
// Three places for it (S.style):
//   corner — bottom right, slanted, like the "P.T.O." at the foot of a letter's page
//   line   — right under the last line, in the writing's own size, like a sign-off
//   seal   — a green seal pressed into the bottom-right corner (the frame's green, the corner seals' rosette), the
//            word written beside it
// How it shows that it can be pressed (S.mark; the user, 2026-12-12: "make this continue more obvious, pencil sketching
// hatch lines?"; tuned on spike/letter-entry.html):
//   loop   — as it was: nothing round it until hover, then the pencil loop
//   hatch  — the same, and on hover pencil hatching is scribbled in inside the loop (the old Skip button's hover)
//   drawn  — the loop is pencilled round it as soon as it is written, with light hatching inside: a sketched button on
//            the paper; hover darkens the hatching
//   const ask = createPageAsk(page, settings); page.overlay is set by it
//   ask.tick(dt, waiting) → true when the page must be redrawn · ask.place(toScreen) · ask.onPress(fn) · ask.reset()
export const ASK_STYLES = {
  corner: 'In the bottom-right corner, slanted, like the P.T.O. at the foot of a letter.',
  line: 'Right under the last line, in the writing\'s own size, like a sign-off.',
  seal: 'A green seal pressed into the corner, the word written beside it.',
};
export const ASK_DEFAULTS = {
  style: 'corner',
  text: 'continue',
  size: 0.85,   // × the writing's size
  tilt: -4,     // °
  delay: 1.4,   // s at the stop before the hand writes it
  write: 1.1,   // s the hand takes to write it (the arrow / the seal on top)
  mark: 'loop', // how it shows it can be pressed: 'loop' · 'hatch' · 'drawn' (above)
  hatch: 0.85,  // the hatching's darkness (on hover; 'drawn' at rest: hatchRest of it)
  hatchRest: 0.55,
  hatchGap: 0.2, // × the words' height between strokes
};
const GREEN = '#5f8c4e';

export function createPageAsk(page, settings = {}) {
  const S = { ...ASK_DEFAULTS, ...settings };
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'fp-hit'; btn.hidden = true;
  document.body.append(btn);
  let note = null, noteKey = '', waited = 0, k = 0, loop = 0, closing = 0, press = null, pressed = false, sealImg = null;
  let hk = 0, ha = 0; // the hatching: how much of it is drawn (stroke by stroke), how dark
  // k: 0 … 1 the writing (the seal is pressed over its first 15%; the arrow takes its last 30%)
  const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  function ensureNote() {
    const key = `${S.text}|${S.size}`;
    if (key === noteKey && note) return;
    note?.dispose(); note = page.makeNote(S.text, S.size); noteKey = key; page.overlay = draw;
    if (k > 0) note.write(1);
    btn.setAttribute('aria-label', `${S.text} — fold the letter away and go on to the map`);
  }
  // where it sits on the page (page px): the words' box, the arrow, the seal, the hit box
  function layout() {
    const { w, h } = note.box, W = page.width, H = page.height, M = page.margin;
    const AL = h * 0.95, gap = h * 0.25;
    if (S.style === 'seal') {
      const R = h * 0.72, cx = W - M * 0.62 - R, cy = H - M * 0.5 - R;
      const x = cx - R - h * 0.3 - w, y = cy - h * 0.55;
      return { x, y, w, h, arrow: null, seal: { cx, cy, R }, hit: [x - h * 0.3, cy - R - h * 0.3, cx + R + h * 0.3, cy + R + h * 0.3] };
    }
    const tw = w + gap + AL;
    const x = S.style === 'line' ? W - M - tw : W - M * 0.6 - tw;
    const y = S.style === 'line' ? page.textBottom + page.lh * 0.15 : H - M * 0.45 - h;
    return { x, y, w, h, arrow: { x0: x + w + gap, x1: x + w + gap + AL, y: y + h * 0.58 }, seal: null, hit: [x - h * 0.35, y - h * 0.25, x + tw + h * 0.35, y + h * 1.2] };
  }

  // ---- drawing on the page (page px) ----
  function stroke(g, pts, frac, w, a) {
    if (frac <= 0) return;
    const n = (pts.length - 1) * Math.min(1, frac), i = Math.floor(n);
    g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let j = 1; j <= i; j++) g.lineTo(pts[j][0], pts[j][1]);
    if (i < pts.length - 1) { const f = n - i, p = pts[i], q = pts[i + 1]; g.lineTo(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f); }
    g.stroke();
  }
  function loopPts(L, j, scale) { // the Skip button's pencil loop, round the hit box
    const [x0, y0, x1, y1] = L.hit, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = ((x1 - x0) / 2) * scale, b = ((y1 - y0) / 2) * scale, pts = [];
    for (let i = 0; i <= 64; i++) {
      const th = 3.5 + j + (i / 64) * Math.PI * 2.12, c = Math.cos(th), s = Math.sin(th), wob = 1 + Math.sin(i * 0.35 + j * 7) * 0.025;
      pts.push([cx + a * wob * Math.sign(c) * Math.abs(c) ** 0.5, cy + b * wob * Math.sign(s) * Math.abs(s) ** 0.5 + i * 0.04]);
    }
    return pts;
  }
  function seal(R) { // drawn once: rings, rosette, a light wash; the stamp's ink misses here and there
    const D = Math.ceil(R * 2 + 8), c = document.createElement('canvas'), sc = page.scale;
    c.width = c.height = Math.ceil(D * sc);
    const g = c.getContext('2d'), r = rnd(4242);
    g.scale(sc, sc); g.translate(D / 2, D / 2); g.strokeStyle = g.fillStyle = GREEN; g.lineCap = 'round';
    g.globalAlpha = 0.16; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
    const ring = (rad, w, a) => { g.lineWidth = w; g.globalAlpha = a; g.beginPath(); for (let i = 0; i <= 72; i++) { const t = (i / 72) * Math.PI * 2.04, q = rad * (1 + Math.sin(i * 0.7) * 0.015); if (i) g.lineTo(Math.cos(t) * q, Math.sin(t) * q); else g.moveTo(Math.cos(t) * q, Math.sin(t) * q); } g.stroke(); };
    ring(R, 2, 0.85); ring(R * 0.8, 1, 0.6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      g.lineWidth = 1.1; g.globalAlpha = 0.8; g.beginPath();
      g.moveTo(Math.cos(a) * R * 0.14, Math.sin(a) * R * 0.14);
      g.quadraticCurveTo(Math.cos(a + 0.2) * R * 0.62, Math.sin(a + 0.2) * R * 0.62, Math.cos(a + 0.39) * R * 0.14, Math.sin(a + 0.39) * R * 0.14);
      g.stroke();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, d = R * Math.sqrt(r()); g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 0.4 + r() * 1.3, 0, Math.PI * 2); g.fill(); }
    return { c, D };
  }
  // pencil hatching inside the loop: slanted strokes a hand would make, the same every frame (seeded), drawn in order
  function hatchAt(g, L) {
    if (hk <= 0 || ha <= 0) return;
    const [x0, y0, x1, y1] = L.hit, h = y1 - y0, gap = Math.max(3, L.h * S.hatchGap), lean = h * 0.42;
    const r = rnd(1939), lines = [];
    for (let x = x0 - lean; x < x1; x += gap) {
      const j = (r() - 0.5) * gap * 0.35, a = (r() - 0.5) * h * 0.12, b = (r() - 0.5) * h * 0.12;
      lines.push([[x + j, y1 - h * 0.08 + a], [x + j + lean * 0.5 + (r() - 0.5), (y0 + y1) / 2 + (r() - 0.5)], [x + j + lean, y0 + h * 0.08 + b], 0.75 + r() * 0.5]);
    }
    const pts = loopPts(L, 0, 0.97);
    g.save(); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); g.clip();
    g.strokeStyle = page.ink;
    const n = lines.length * Math.min(1, hk);
    for (let i = 0; i < n; i++) stroke(g, lines[i].slice(0, 3), Math.min(1, n - i), 1.15 * lines[i][3], ha * (0.7 + 0.3 * lines[i][3]));
    g.restore();
  }
  function draw(g) {
    if (!note || k <= 0) return;
    const L = layout();
    g.strokeStyle = page.ink; g.lineCap = 'round'; g.lineJoin = 'round';
    hatchAt(g, L); // under the words
    if (L.seal) {
      const p = Math.min(1, k / 0.15);
      if (!sealImg || sealImg.R !== L.seal.R) sealImg = { R: L.seal.R, ...seal(L.seal.R) };
      const s = 1 + 0.12 * (1 - p) ** 2; // pressed down: a touch big, then flat on the paper
      g.save(); g.translate(L.seal.cx, L.seal.cy); g.rotate(-0.3); g.scale(s, s); g.globalAlpha = 0.25 + 0.75 * p;
      g.drawImage(sealImg.c, -sealImg.D / 2, -sealImg.D / 2, sealImg.D, sealImg.D); g.restore();
    }
    g.save();
    g.translate(L.x, L.y + L.h / 2); g.rotate((S.tilt * Math.PI) / 180); g.translate(-L.x, -(L.y + L.h / 2));
    g.globalAlpha = 1; note.drawAt(g, L.x, L.y);
    if (L.arrow) {
      const a = Math.max(0, (k - 0.7) / 0.3), { x0, x1, y } = L.arrow, sag = L.h * 0.06;
      const shaft = Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [x0 + (x1 - x0) * u, y + Math.sin(u * Math.PI) * sag - u * sag * 0.6]; });
      stroke(g, shaft, a / 0.7, 1.5, 0.85);
      const hl = L.h * 0.3, tip = shaft[12];
      stroke(g, [[tip[0] - hl, tip[1] - hl * 0.75], tip, [tip[0] - hl * 0.9, tip[1] + hl * 0.7]], (a - 0.7) / 0.3, 1.3, 0.85);
    }
    g.restore();
    if (loop > 0) {
      g.strokeStyle = page.ink;
      stroke(g, loopPts(L, 0, 1), loop, 1.5, 0.8);
      stroke(g, loopPts(L, 0.25, 0.96), loop * 0.8, 0.8, 0.35);
    }
    g.globalAlpha = 1;
  }

  btn.addEventListener('click', () => { if (k < 0.6 || pressed) return; pressed = true; closing = 0.3; });
  return {
    el: btn, S,
    get state() { return { k, loop, hk, ha, mark: S.mark }; }, // (tests)
    get shown() { return k > 0; },
    onPress(fn) { press = fn; },
    // waiting: the story is held at this stop. Returns true when the page must be redrawn.
    tick(dt, waiting) {
      ensureNote();
      let changed = false;
      if (waiting && !pressed) waited += dt;
      const target = waiting && waited >= S.delay ? 1 : k;
      if (k < target) { k = Math.min(1, k + dt / S.write); changed = true; }
      const inner = S.style === 'seal' ? Math.max(0, (k - 0.15) / 0.55) : Math.min(1, k / 0.7);
      if (note.write(inner)) changed = true;
      const over = waiting && k >= 0.6 && (btn.matches(':hover') || btn.matches(':focus-visible'));
      const drawn = S.mark === 'drawn' && k >= 1;
      const want = pressed || over || drawn ? 1 : 0;
      // (only toward the target: once there it stays — it used to step back from 1 every other frame, and the loop and its
      // hatching flickered as they were rubbed out a little and drawn again, several times a second; 2026-12-12)
      const nl = want > loop ? Math.min(1, loop + dt / (drawn && !over && !pressed ? 0.6 : 0.35)) : want < loop ? Math.max(0, loop - dt / 0.25) : loop;
      if (nl !== loop) { loop = nl; changed = true; }
      // the hatching ('hatch': on hover · 'drawn': light once the loop is round it, darker on hover)
      const hatchOn = S.mark !== 'loop' && (over || pressed || (drawn && loop > 0.9)); // (not 1: at rest the page draws few frames)
      const hkT = hatchOn ? 1 : 0, haT = over || pressed ? S.hatch : S.mark === 'drawn' ? S.hatch * S.hatchRest : S.hatch;
      const nhk = hkT > hk ? Math.min(1, hk + dt / 0.45) : hkT < hk ? Math.max(0, hk - dt / 0.3) : hk, nha = ha + (haT - ha) * Math.min(1, dt / 0.12);
      if (nhk !== hk || Math.abs(nha - ha) > 1e-3) { hk = nhk; ha = nha; changed = true; }
      if (pressed && closing > 0) { closing -= dt; if (closing <= 0) press?.(); }
      btn.hidden = !(waiting && k >= 0.6 && !pressed);
      document.documentElement.classList.toggle('fp-wait', !btn.hidden);
      return changed;
    },
    // lay the invisible button over the words on screen; toScreen(px, py) maps page px to screen px
    place(toScreen) {
      if (btn.hidden || !note) return;
      const [x0, y0, x1, y1] = layout().hit, P = [toScreen(x0, y0), toScreen(x1, y0), toScreen(x1, y1), toScreen(x0, y1)];
      const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), l = Math.min(...xs), t = Math.min(...ys);
      Object.assign(btn.style, { left: `${l}px`, top: `${t}px`, width: `${Math.max(...xs) - l}px`, height: `${Math.max(...ys) - t}px` });
    },
    // back to nothing written (the clock went back before the stop)
    reset() { if (!k && !pressed && !loop) return false; k = 0; loop = 0; hk = 0; waited = 0; pressed = false; closing = 0; note?.write(0); btn.hidden = true; return true; },
    // the clock went past the stop without a click (scrubbed): written, no loop
    written() { ensureNote(); if (k === 1 && !loop) return false; k = 1; loop = 0; pressed = false; closing = 0; note.write(1); return true; },
    set(o) { Object.assign(S, o); sealImg = null; },
    setPage(p) { note?.dispose(); note = null; noteKey = ''; page = p; },
    dispose() { note?.dispose(); btn.remove(); },
  };
}
