// A scribbling hand (spike, 2026-12-05): writes lines of text as ONE pen moving at a human pace, instead of
// Tegaki's letter-after-letter reveal. It reuses the pen strokes in the Tegaki font bundles (fonts/hand/*.json:
// each glyph's strokes as centre-line points [x, y, width] in font units, y up from the baseline, plus "nib"
// ellipses where the ink pools), so the letters keep the chosen font's shape. What's new is the motion:
//
//   - one hand: every stroke, and the pen's travel between strokes, sits on a single timeline
//   - each stroke is split at sharp corners into sub-movements; each runs on a minimum-jerk profile (slow at the
//     ends, fastest in the middle), and longer movements take only a little longer (duration ∝ length^tempo)
//   - the faster the pen, the thinner the ink; ink pools where the pen lands; it flicks past the end (overshoot)
//   - the hand wobbles slowly (low-frequency noise along the whole path), and no two letters sit alike
//   - between strokes the pen travels in a little arc; inside a word it can drag a faint hairline (joined hand)
//
// Everything is a pure function of the clock t (seconds), so a page can scrub, pause and replay.
//
//   const s = buildScribble(lines, settings)   lines: [{ text, font (a loaded bundle), size, x, y (baseline), spacing (em) }]
//   s.duration                                 seconds from the first touch to the last lift
//   s.draw(ctx, t, { ink })                     draws everything written by time t (ctx in css px)
//   s.penAt(t) → { x, y, lift, writing }        where the pen is (for drawing a pen, or a camera to follow)
//   s.bounds                                    { x0, y0, x1, y1 } of all the ink

export const SCRIBBLE_DEFAULTS = {
  seconds: 0, //      fit the whole hand into this many seconds (0 = its natural pace, from the settings below)
  speed: 1, //        × the whole hand's pace
  strokeTime: 0.12, // seconds for one 60 px movement at speed 1
  tempo: 0.5, //      duration ∝ length^tempo (0 = every movement equally long, 1 = constant speed)
  corner: 50, //      degrees: a stroke turning sharper than this is two movements (the pen slows into the corner)
  lift: 0.035, //     seconds the pen is off the paper between strokes (at least)…
  liftSpeed: 1800, // …plus the distance at this speed (px/s)
  wordPause: 0.08, // extra, between words
  linePause: 0.18, // extra, to the next line
  hairline: 0, //     0–1: the pen drags a faint line between strokes inside a word (a joined, hurried hand)
  wobble: 0.6, //     the hand's slow wobble (× ~1% of the letter size)
  jitter: 1, //       per letter: size, tilt and baseline vary
  slant: 3, //        degrees, leaning right
  overshoot: 0.4, //  the pen flicks past the end of a stroke
  thin: 0.12, //      the faster the pen, the thinner the ink (0 = even)
  pool: 0.12, //      ink pools where the pen lands
  weight: 1, //       × the font's stroke width
  nibs: 1, //         × the font's brush marks (the ink stamps at stroke ends and swellings)
  seed: 7,
};

const rng = (seed) => { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
function noise1(seed) { // smooth 1-D value noise in [-1, 1]
  const r = rng(seed), v = Array.from({ length: 256 }, r);
  return (x) => { const i = Math.floor(x), f = x - i, a = v[i & 255], b = v[(i + 1) & 255], s = f * f * (3 - 2 * f); return (a + (b - a) * s) * 2 - 1; };
}
const minJerk = (u) => u * u * u * (10 + u * (-15 + 6 * u));
const minJerkV = (u) => (30 * u * u * (1 - u) * (1 - u)) / 1.875; // speed, 1 at the peak
function minJerkInv(s) { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (minJerk(m) < s) a = m; else b = m; } return (a + b) / 2; }

// Catmull-Rom through the points, every `step` px; widths interpolated. Returns the points and, for each
// original point, its index in the result (nibs hang on original points).
function resample(pts, step) {
  const out = [], at = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const n = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / step));
    at[i] = out.length;
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y), w: p1.w + (p2.w - p1.w) * t });
    }
  }
  at[pts.length - 1] = out.length;
  out.push({ ...pts[pts.length - 1] });
  return { pts: out, at };
}

export function buildScribble(lines, settings = {}) {
  const S = { ...SCRIBBLE_DEFAULTS, ...settings };
  const R = rng(S.seed * 97 + 3), wob = noise1(S.seed * 31 + 5), wob2 = noise1(S.seed * 53 + 11);
  const slant = Math.tan((S.slant * Math.PI) / 180);

  // ---- 1. the letters, placed, each a little different; their strokes in writing order ----
  const strokes = [];
  lines.forEach((line, li) => {
    const { font, size } = line, sc = size / font.unitsPerEm;
    let x = line.x, word = 0;
    for (const ch of line.text) {
      if (ch === ' ') { x += size * (line.space ?? 0.28); word++; continue; }
      const g = font.glyphData[ch];
      if (!g) { x += size * 0.4; continue; }
      const j = S.jitter, gs = 1 + (R() - 0.5) * 0.1 * j, rot = (R() - 0.5) * 0.09 * j, dy = (R() - 0.5) * 0.07 * size * j;
      const cx = (g.w * sc) / 2, cy = -0.35 * size, cos = Math.cos(rot), sin = Math.sin(rot);
      const place = (fx, fy) => {
        let X = fx * sc * gs, Y = fy * sc * gs;
        X -= Y * slant;
        const ax = X - cx, ay = Y - cy;
        return [x + cx + ax * cos - ay * sin, line.y + dy + cy + ax * sin + ay * cos];
      };
      for (const st of [...g.s].sort((a, b) => a.d - b.d)) {
        if (!st.p.length) continue;
        const pts = st.p.map(([px, py, pw]) => { const [X, Y] = place(px, py); return { x: X, y: Y, w: pw * sc * gs * S.weight }; });
        const nibs = (st.n || []).map(([k, ndx, ndy, nw, nh, ang]) => ({
          k, dx: (ndx * cos - ndy * sin) * sc * gs, dy: (ndx * sin + ndy * cos) * sc * gs,
          rx: (nw / 2) * sc * gs * S.weight * S.nibs, ry: (nh / 2) * sc * gs * S.weight * S.nibs, ang: (ang || 0) + rot,
        }));
        strokes.push({ pts, nibs, size, line: li, word });
      }
      x += g.w * sc + (line.spacing ?? 0) * size;
    }
  });

  // ---- 2. each stroke as the hand moves it ----
  let along = 0; // path length so far, for the hand's wobble
  for (const st of strokes) {
    const step = Math.max(0.7, st.size * 0.01);
    const dot = st.pts.length === 1 || st.pts.every((p) => p.x === st.pts[0].x && p.y === st.pts[0].y);
    if (dot) { st.path = [st.pts[0]]; st.at = st.pts.map(() => 0); st.len = [0]; st.dot = true; continue; }
    const { pts, at } = resample(st.pts, step);
    // the hand's slow wobble, sideways to the stroke, continuous along the whole text
    const amp = S.wobble * st.size * 0.012, scale = st.size * 0.8;
    const base = pts.map((p) => ({ ...p }));
    for (let i = 0; i < pts.length; i++) {
      const a = base[Math.max(0, i - 2)], b = base[Math.min(pts.length - 1, i + 2)];
      const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
      const L = along + i * step;
      const o = amp * wob(L / scale), o2 = amp * 0.5 * wob2(L / (scale * 0.3));
      pts[i].x += (-ty / tl) * o + (tx / tl) * o2 * 0.3;
      pts[i].y += (tx / tl) * o + (ty / tl) * o2 * 0.3;
    }
    along += pts.length * step + st.size * 0.5;
    // the flick past the end: along the last direction, bending a little, thinning to nothing
    if (S.overshoot > 0 && pts.length > 6) {
      const e = pts[pts.length - 1], b = pts[Math.max(0, pts.length - 6)];
      let ang = Math.atan2(e.y - b.y, e.x - b.x);
      const bend = (R() - 0.5) * 0.08, n = Math.ceil((S.overshoot * st.size * 0.07) / step);
      let px = e.x, py = e.y;
      for (let k = 1; k <= n; k++) {
        ang += bend; px += Math.cos(ang) * step; py += Math.sin(ang) * step;
        pts.push({ x: px, y: py, w: e.w * 0.85 * (1 - k / (n + 1)) ** 1.4 });
      }
    }
    // cumulative length
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    // corners: where the direction turns sharply (over a short window), the hand stops and starts again
    const win = Math.max(2, Math.round((st.size * 0.035) / step)), cuts = [0];
    const turn = (i) => {
      const a = pts[Math.max(0, i - win)], o = pts[i], b = pts[Math.min(pts.length - 1, i + win)];
      const a1 = Math.atan2(o.y - a.y, o.x - a.x), a2 = Math.atan2(b.y - o.y, b.x - o.x);
      let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
      return (d * 180) / Math.PI;
    };
    for (let i = win; i < pts.length - win; i++) {
      const d = turn(i);
      if (d > S.corner && d >= turn(i - 1) && d >= turn(i + 1) && i - cuts[cuts.length - 1] > win * 2) cuts.push(i);
    }
    cuts.push(pts.length - 1);
    st.path = pts; st.at = at; st.len = len; st.cuts = cuts;
  }

  // ---- 3. one timeline: pen in the air → stroke → pen in the air → … ----
  const k = 1 / Math.max(0.05, S.speed);
  const moveTime = (l) => S.strokeTime * Math.max(0.15, l / 60) ** S.tempo * k;
  let t = 0, prev = null;
  const air = [];
  for (const st of strokes) {
    const start = st.path[0];
    if (prev) {
      const d = Math.hypot(start.x - prev.end.x, start.y - prev.end.y);
      const extra = st.line !== prev.line ? S.linePause : st.word !== prev.word ? S.wordPause : 0;
      const dur = (S.lift + d / S.liftSpeed) * k + extra * k;
      // the pen travels in a shallow arc, lifting off and setting down
      const mx = (start.x + prev.end.x) / 2, my = (start.y + prev.end.y) / 2, bow = d * (0.12 + R() * 0.1);
      const nx = -(start.y - prev.end.y) / (d || 1), ny = (start.x - prev.end.x) / (d || 1);
      const s = ny < 0 ? 1 : -1; // bow upwards
      air.push({ t0: t, t1: t + dur, a: prev.end, b: start, c: { x: mx + nx * bow * s, y: my + ny * bow * s },
        hair: st.line === prev.line && st.word === prev.word, w: Math.min(prev.w, st.size * 0.012) });
      t += dur;
    }
    st.t0 = t;
    if (st.dot) { st.moves = [{ i0: 0, i1: 0, t0: t, t1: t + 0.06 * k }]; t += 0.06 * k; }
    else {
      st.moves = [];
      for (let c = 0; c < st.cuts.length - 1; c++) {
        const i0 = st.cuts[c], i1 = st.cuts[c + 1], l = st.len[i1] - st.len[i0], dur = moveTime(l);
        st.moves.push({ i0, i1, t0: t, t1: t + dur });
        // ink: thinner where the pen is fast, pooled where it lands
        for (let i = i0; i <= i1; i++) {
          const s = l > 0 ? (st.len[i] - st.len[i0]) / l : 0, v = minJerkV(minJerkInv(s));
          const p = st.path[i];
          p.ink = p.w * (1 - S.thin * v) * (c === 0 ? 1 + S.pool * Math.exp(-st.len[i] / (st.size * 0.04)) : 1);
        }
        t += dur;
      }
    }
    st.t1 = t;
    const last = st.path[st.path.length - 1];
    prev = { end: last, line: st.line, word: st.word, w: (st.path[0].ink ?? st.path[0].w) };
  }
  // fit the whole hand into `seconds` (0 = its natural pace)
  if (S.seconds > 0 && t > 0) {
    const f = S.seconds / t;
    for (const a of air) { a.t0 *= f; a.t1 *= f; }
    for (const st of strokes) { st.t0 *= f; st.t1 *= f; for (const m of st.moves) { m.t0 *= f; m.t1 *= f; } }
    t = S.seconds;
  }
  const duration = t;

  // where along a stroke the pen is at time t: index (fractional) into its path
  function reach(st, t) {
    if (t <= st.t0) return -1;
    if (t >= st.t1) return st.path.length - 1;
    for (const m of st.moves) {
      if (t >= m.t1) continue;
      const s = minJerk((t - m.t0) / (m.t1 - m.t0)), target = st.len[m.i0] + s * (st.len[m.i1] - st.len[m.i0]);
      let i = m.i0; while (i < m.i1 && st.len[i + 1] < target) i++;
      const seg = st.len[i + 1] - st.len[i];
      return i + (seg > 0 ? (target - st.len[i]) / seg : 0);
    }
    return st.path.length - 1;
  }
  const pointAt = (st, r) => {
    const i = Math.floor(r), f = r - i, a = st.path[i], b = st.path[Math.min(st.path.length - 1, i + 1)];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, ink: (a.ink ?? a.w) + ((b.ink ?? b.w) - (a.ink ?? a.w)) * f };
  };
  const quad = (a, c, b, u) => ({ x: (1 - u) ** 2 * a.x + 2 * (1 - u) * u * c.x + u * u * b.x, y: (1 - u) ** 2 * a.y + 2 * (1 - u) * u * c.y + u * u * b.y });

  function draw(g, t, { ink = '#37332e' } = {}) {
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = g.fillStyle = ink;
    // the hairlines first, under the ink
    if (S.hairline > 0) {
      g.globalAlpha = S.hairline;
      for (const a of air) {
        if (!a.hair || t <= a.t0) continue;
        const u = Math.min(1, (t - a.t0) / (a.t1 - a.t0)), n = 16;
        g.lineWidth = Math.max(0.6, a.w * 0.35);
        g.beginPath(); g.moveTo(a.a.x, a.a.y);
        for (let i = 1; i <= n * u; i++) { const p = quad(a.a, a.c, a.b, minJerk(i / n)); g.lineTo(p.x, p.y); }
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    for (const st of strokes) {
      if (t <= st.t0) break;
      const r = reach(st, t);
      if (st.dot) {
        const p = st.path[0], q = Math.min(1, (t - st.t0) / (st.t1 - st.t0));
        g.beginPath(); g.arc(p.x, p.y, Math.max(0.5, (p.w * (1 + S.pool)) / 2) * Math.sqrt(q), 0, Math.PI * 2); g.fill();
      } else {
        // variable width: consecutive segments of (nearly) the same width share one path
        const n = Math.floor(r);
        let w = -1;
        g.beginPath();
        for (let i = 0; i <= n; i++) {
          const p = st.path[i], b = i < n ? st.path[i + 1] : pointAt(st, r);
          const pw = Math.max(0.4, Math.round(p.ink * 4) / 4);
          if (pw !== w) { if (w > 0) g.stroke(); g.beginPath(); g.lineWidth = w = pw; g.moveTo(p.x, p.y); }
          g.lineTo(b.x, b.y);
        }
        g.stroke();
      }
      // the font's ink pools (nibs), once the pen has passed them
      for (const nb of st.nibs) {
        const idx = st.dot ? 0 : st.at[nb.k] ?? 0;
        if (r < idx || nb.rx <= 0) continue;
        const p = st.path[Math.min(idx, st.path.length - 1)], wk = p.ink && p.w ? p.ink / p.w : 1;
        g.beginPath(); g.ellipse(p.x + nb.dx, p.y + nb.dy, nb.rx * wk, nb.ry * wk, nb.ang, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
  }

  function penAt(t) {
    if (!strokes.length) return null;
    for (const a of air) if (t > a.t0 && t < a.t1) { const u = (t - a.t0) / (a.t1 - a.t0); return { ...quad(a.a, a.c, a.b, minJerk(u)), lift: Math.sin(Math.PI * u), writing: true }; }
    for (const st of strokes) {
      if (t > st.t0 && t < st.t1) return { ...pointAt(st, Math.max(0, reach(st, t))), lift: 0, writing: true };
    }
    const first = strokes[0].path[0], lastSt = strokes[strokes.length - 1], last = lastSt.path[lastSt.path.length - 1];
    return t <= 0 ? { x: first.x, y: first.y, lift: 1, writing: false } : { x: last.x, y: last.y, lift: 1, writing: false };
  }

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const st of strokes) for (const p of st.path) { x0 = Math.min(x0, p.x - p.w); y0 = Math.min(y0, p.y - p.w); x1 = Math.max(x1, p.x + p.w); y1 = Math.max(y1, p.y + p.w); }
  return { duration, draw, penAt, bounds: { x0, y0, x1, y1 }, strokes: strokes.length };
}

// the width of a line of text in a bundle, at a size (for centring before building)
export function measureLine(text, font, size, spacing = 0, space = 0.28) {
  const sc = size / font.unitsPerEm;
  let w = 0;
  for (const ch of text) { if (ch === ' ') { w += size * space; continue; } const g = font.glyphData[ch]; w += g ? g.w * sc + spacing * size : size * 0.4; }
  return w - spacing * size;
}
