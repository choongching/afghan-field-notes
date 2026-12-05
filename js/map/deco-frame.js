// The frame: a printed border round the whole screen, after old Afghan graphic art (research/afghan-frame-art.md:
// the 1939 Bradbury Wilkinson afghani notes, the 1932 Musalla stamp, Herat frontispieces and tile bands, Ersari
// carpet guards, the 1919 Amanullah rupee). The map shows through a window in the middle; the band masks everything
// under it (map, lettering, prints, soft focus). Designed on spike/frame.html before it goes into the site.
//
// How: one SVG, redrawn on resize (fixed to the screen, never to the map). A recipe = a stack of rings from the
// outside in, each a fraction of the band's width B (rules, engraved hatching, guilloche, lozenge net, stepped
// diamonds, saw-teeth, beads, florets, margin sprigs …), plus "furniture": corner pieces (rosette blocks, star
// blocks, roundels, fans, strapwork loops), mid-side cartouches and a title tablet on stepped shoulders — and the
// window's inner edge (stepped notches, lobed cartouche corners, scallops). Motifs are drawn in a side's own
// (u along, v inwards) coordinates and mapped round the four sides; corner pieces are drawn once and mirrored.
// "hand" adds a smooth seeded wobble to every point — 0 = engraved, 1 = drawn from memory in pencil.
// No script, numerals, emblems or legends anywhere (research: what to avoid).
//
// Layers (z): map 450 · paper 750 · prints 760 · soft focus 770 · FRAME 790 · buttons 800 · lightbox 900.
// The sheet's paper lies under the prints, so the frame carries its own copy of the paper tiles, fixed to the
// screen (a frame under a panning grain would look printed on glass). The wrapper is masked to the band's shape.

// the user's pick on spike/frame.html (2026-12-05): option A, "Bank note, 1939" (after the 1939 Bradbury Wilkinson
// 10 afghanis), tuned thin — a 13 px engraved band over a green wash, rosette blocks, three-step notches, a small tablet
export const FRAME_DEFAULTS = {
  band: 13,          // band width B, px at an 860 px short side
  margin: 2,         // bare paper between the screen edge and the frame (the sprigs grow into it)
  phone: 0.37,       // band scale on a phone (short side ≤ 430 px); tablets in between
  corner: 'step',    // window corner: square | notch | step | lobed | round | chamfer
  cornerSize: 0.8,   // × B
  steps: 3,          // for 'step'
  edge: 'straight',  // window edge between the corners: straight | scallop | cusp
  edgeRep: 25, edgeDepth: 3.5,
  piece: 'rosette',  // corner piece: none | rosette | star | roundel | fan | strap | key
  pieceBottom: '',   // a different piece in the bottom corners ('' = same)
  pieceSize: 1.4,    // × B
  mids: 'none',      // mid-side furniture (wide screens only): none | lozenge | strap | roundel
  midSides: 'lr',    // lr = left and right · all = all four sides
  midSize: 4.7,      // × B (length)
  tablet: 5,         // title tablet top-centre, width × B (0 = none; wide screens only)
  tabletDepth: 0.6,  // × B, how far it reaches into the window
  tabletSteps: 2,    // stepped shoulders
  ink: '#37332e', ground: '#ebe7dd', accent: '#5f8c4e',
  weight: 1.05,      // line weight multiplier
  hand: 0.12,        // 0 = engraved, 1 = pencil from memory
  paper: 0.37,       // the paper's tooth over the frame (× the sheet's own strength)
  shadow: 0.22,      // soft shadow cast into the window
  uiPad: 0,          // extra room between the frame and the site's buttons and notes
  enter: 'close',    // entrance after the handwritten scene: close | draw | none
  enterDelay: 0.2, enterDur: 1.1,
  rings: [           // outside → in; a, b, at = fractions of B
    { t: 'rule', at: 0.03, w: 1.5 },
    { t: 'solid', id: 'wash', a: 0.15, b: 0.8, col: 'accent', op: 0.18 },
    { t: 'hatch', id: 'hatch', a: 0.18, b: 0.78, gap: 4.3, w: 0.6, every: 1, ew: 1.1 },
    { t: 'rule', at: 0.82, w: 1 },
    { t: 'rule', at: 0.95, w: 0.75 },
    { t: 'irule', off: 0, w: 0.9 },
  ],
};

const TAU = Math.PI * 2;
const TILE = '#1aa0b4';

// ---------- seeded smooth noise for the hand ----------
function rngOf(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function noise2(seed) {
  const r = rngOf(seed), g = new Float32Array(64 * 64); for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
  const at = (x, y) => g[((y & 63) << 6) | (x & 63)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
    return a + (b - a) * sy;
  };
}
const NX = noise2(11), NY = noise2(23);

function resample(pts, step, closed) {
  const out = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let j = 0; j < k; j++) out.push([x0 + (x1 - x0) * (j / k), y0 + (y1 - y0) * (j / k)]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
const f1 = (v) => Math.round(v * 10) / 10;
function pathOf(pts, closed) { let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`; for (let i = 1; i < pts.length; i++) d += `L${f1(pts[i][0])} ${f1(pts[i][1])}`; return closed ? d + 'Z' : d; }
const circle = (cx, cy, r, n = 24, a0 = 0) => Array.from({ length: n }, (_, k) => [cx + r * Math.cos(a0 + (k / n) * TAU), cy + r * Math.sin(a0 + (k / n) * TAU)]);
const rot = (pts, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };

// ---------- geometry ----------
// sides: local (u along, v inwards) → screen. Clockwise from the top-left outer corner.
function sides(g) {
  const { x0, y0, x1, y1 } = g, Lw = x1 - x0, Lh = y1 - y0;
  return [
    { id: 0, L: Lw, map: (u, v) => [x0 + u, y0 + v] },
    { id: 1, L: Lh, map: (u, v) => [x1 - v, y0 + u] },
    { id: 2, L: Lw, map: (u, v) => [x1 - u, y1 - v] },
    { id: 3, L: Lh, map: (u, v) => [x0 + v, y1 - u] },
  ];
}
// corners: local (x, y inwards from the outer corner) → screen, mirrored. 0 TL, 1 TR, 2 BR, 3 BL
function corners(g) {
  const { x0, y0, x1, y1 } = g;
  return [(x, y) => [x0 + x, y0 + y], (x, y) => [x1 - x, y0 + y], (x, y) => [x1 - x, y1 - y], (x, y) => [x0 + x, y1 - y]];
}

// a window corner in top-left window-corner coords, from the left edge (0, r) to the top edge (r, 0); d grows it into the band
function cornerPts(o, g, d) {
  const R = o.cornerSize * g.B, pts = [];
  switch (o.corner) {
    case 'notch': { const r = Math.max(1, R - d); for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU / 4; pts.push([r * Math.sin(a), r * Math.cos(a)]); } return pts; }
    case 'lobed': { // the 1932 Musalla stamp's cartouche: a small lobe, a concave quarter-circle notch, a small lobe
      const r = Math.max(1, R - d), l = R * 0.34;
      for (let i = 0; i <= 10; i++) { const a = -TAU / 4 + (i / 10) * TAU / 2; pts.push([-d + l * Math.cos(a) * 0.9, r + l - l * Math.sin(a)]); }
      for (let i = 1; i < 16; i++) { const a = (i / 16) * TAU / 4; pts.push([r * Math.sin(a), r * Math.cos(a)]); }
      for (let i = 0; i <= 10; i++) { const a = TAU / 2 - (i / 10) * TAU / 2; pts.push([r + l + l * Math.cos(a), -d + l * Math.sin(a) * 0.9]); }
      return pts;
    }
    case 'round': { const r = R + d; for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU / 4; pts.push([r - r * Math.cos(a), r - r * Math.sin(a)]); } return pts; }
    case 'chamfer': { const r = Math.max(1, R - d * 0.41); return [[0, r], [r, 0]]; }
    case 'step': { // the 1939 note's stepped notch
      const n = Math.max(1, Math.round(o.steps)), s = R / n; pts.push([0, R - d]);
      for (let i = 1; i <= n; i++) pts.push([i * s - d, R - (i - 1) * s - d], [i * s - d, R - i * s - d]);
      pts[pts.length - 1] = [R - d, 0];
      return pts;
    }
    default: return [[0, 0]];
  }
}

// the title tablet on stepped shoulders, as points along the top window edge (left → right), y measured from the edge
function tabletPts(o, g, cx, d) {
  if (!g.furniture || !o.tablet) return [];
  const B = g.B, tw = (o.tablet * B) / 2, td = o.tabletDepth * B, n = Math.max(0, Math.round(o.tabletSteps)), sw = 0.5 * B, sr = td / (n + 1);
  const L = cx - tw - n * sw, left = [[L + d, 0]];
  for (let i = 0, y = 0; i <= n; i++) { y += sr; left.push([L + i * sw + d, y - d]); if (i < n) left.push([L + (i + 1) * sw + d, y - d]); }
  const right = left.map(([x, y]) => [2 * cx - x, y]).reverse();
  return [...left, ...right];
}

// window boundary grown by d (d > 0 = into the band), clockwise, as a polyline
function windowPts(o, g, d = 0) {
  const B = g.B, wx0 = g.x0 + B - d, wy0 = g.y0 + B - d, wx1 = g.x1 - B + d, wy1 = g.y1 - B + d;
  const cp = cornerPts(o, g, d), sq = o.corner === 'square';
  const C = [
    sq ? [[wx0, wy0]] : cp.map(([x, y]) => [wx0 + x, wy0 + y]),
    sq ? [[wx1, wy0]] : [...cp].reverse().map(([x, y]) => [wx1 - x, wy0 + y]),
    sq ? [[wx1, wy1]] : cp.map(([x, y]) => [wx1 - x, wy1 - y]),
    sq ? [[wx0, wy1]] : [...cp].reverse().map(([x, y]) => [wx0 + x, wy1 - y]),
  ];
  const out = [];
  for (let k = 0; k < 4; k++) {
    out.push(...C[k]);
    const p = C[k][C[k].length - 1], q = C[(k + 1) % 4][0];
    if (k === 0 && g.furniture && o.tablet) {
      const tab = tabletPts(o, g, (g.x0 + g.x1) / 2, d).map(([x, y]) => [x, wy0 + y]);
      const a = tab[0], b = tab[tab.length - 1];
      out.push(...edgePts(o, p, a, d), ...tab, ...edgePts(o, b, q, d));
    } else out.push(...edgePts(o, p, q, d));
  }
  return out;
}
// points strictly between p and q along a window edge (scallops bulge into the window, cusps into the band)
function edgePts(o, p, q) {
  if (o.edge === 'straight' || !o.edgeDepth) return [];
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy); if (len < 2) return [];
  const n = Math.max(1, Math.round(len / o.edgeRep)), nx = dy / len, ny = -dx / len;
  const sgn = o.edge === 'cusp' ? 1 : -1, out = [], per = 8;
  for (let i = 0; i < n; i++) for (let j = i ? 0 : 1; j <= per; j++) {
    if (i === n - 1 && j === per) break;
    const t = (i + j / per) / n, h = Math.sin(Math.PI * (j / per)) * o.edgeDepth * sgn;
    out.push([p[0] + dx * t + nx * h, p[1] + dy * t + ny * h]);
  }
  return out;
}

// ---------- ring motifs: (side, ring, g) → shapes in local (u, v) ----------
// shape = { pts, closed, fill, w, col, op }. A ring runs between the corner blocks when there are blocks.
// Without blocks, repeated motifs start where the ring meets the corner's diagonal, so two sides never pile up there.
const spanOf = (s, g, r) => {
  if (g.cb) return [g.cb * 0.5, s.L - g.cb * 0.5];
  if (r.t === 'hatch') return [0, s.L];
  const m = (((r.a ?? 0) + (r.b ?? 0)) / 2) * g.B; return [m, s.L - m];
};
function fitRep(len, rep) { const n = Math.max(1, Math.round(len / rep)); return [n, len / n]; }

const MOTIFS = {
  hatch(s, r, g) { // engraved lines: perp (across the band), para (along it, reads as a tone), diag, cross (a trellis)
    const a = r.a * g.B, b = r.b * g.B, gap = r.gap || 3, out = [], [u0, u1] = spanOf(s, g, r);
    if (r.dir === 'para') {
      const n = Math.max(1, Math.floor((b - a) / gap));
      for (let i = 0; i <= n; i++) { const v = a + (i * (b - a)) / n; out.push({ pts: [[Math.max(u0, g.cb ? u0 : v), v], [Math.min(u1, g.cb ? u1 : s.L - v), v]], w: r.w }); }
      return out;
    }
    const dirs = r.dir === 'cross' ? [1, -1] : r.dir === 'diag' ? [1] : [0];
    for (const dk of dirs) {
      const lean = dk * (b - a), n = Math.floor((u1 - u0 - Math.abs(lean)) / gap), off = (u1 - u0 - n * gap) / 2;
      for (let i = -Math.ceil(Math.abs(lean) / gap); i <= n + Math.ceil(Math.abs(lean) / gap); i++) {
        let ua = u0 + off + i * gap, ub = ua + lean, va = a, vb = b;
        if (!dk) { if (!g.cb && r.mitre !== false) vb = Math.min(b, ua, s.L - ua); if (vb <= a || ua < u0 || ua > u1) continue; }
        else { // clip a slanted line to [u0, u1]
          const t0 = Math.max(0, (dk > 0 ? u0 - ua : ua - u1) / Math.abs(lean)), t1 = Math.min(1, (dk > 0 ? u1 - ua : ua - u0) / Math.abs(lean));
          if (t1 <= t0) continue;
          const A = [ua + lean * t0, a + (b - a) * t0], Bp = [ua + lean * t1, a + (b - a) * t1];
          out.push({ pts: [A, Bp], w: r.w }); continue;
        }
        const heavy = r.every && ((i % r.every) + r.every) % r.every === 0;
        out.push({ pts: [[ua, va], [ua, vb]], w: heavy ? r.ew || r.w * 1.8 : r.w });
      }
    }
    return out;
  },
  guilloche(s, r, g) {
    const a = r.a * g.B, b = r.b * g.B, mid = (a + b) / 2, amp = ((b - a) / 2) * 0.92, [u0, u1] = spanOf(s, g, r);
    const [, P] = fitRep(u1 - u0, (r.rep || 0.8) * g.B), k = r.waves || 4, out = [];
    for (let j = 0; j < k; j++) { const pts = []; for (let u = u0; u <= u1 + 0.1; u += 2) pts.push([u, mid + amp * Math.sin((TAU * (u - u0)) / P + (j * TAU) / k)]); out.push({ pts, w: r.w }); }
    return out;
  },
  solid(s, r, g) { // a filled strip, mitred (a wash or a dark band)
    const a = r.a * g.B, b = r.b * g.B, L = s.L;
    return [{ pts: [[a, a], [L - a, a], [L - b, b], [b, b]], closed: true, fill: true, col: r.col, op: r.op }];
  },
  beads(s, r, g) { // dots / pearls (the narrow Herat band, the Ersari inner guard)
    const a = r.a * g.B, b = r.b * g.B, rad = ((b - a) / 2) * (r.size || 0.75), [u0, u1] = spanOf(s, g, r), [n, P] = fitRep(u1 - u0, (r.rep || 0.3) * g.B), out = [];
    for (let i = 0; i < n; i++) out.push({ pts: circle(u0 + P * (i + 0.5), (a + b) / 2, rad, 12), closed: true, fill: true, col: r.col, op: r.op });
    return out;
  },
  saw(s, r, g) { // saw-teeth, alternately coloured (the Ersari outer guard)
    const a = r.a * g.B, b = r.b * g.B, [u0, u1] = spanOf(s, g, r), [n, P] = fitRep(u1 - u0, (r.rep || 0.25) * g.B), out = [];
    for (let i = 0; i < n; i++) {
      const x = u0 + P * i;
      out.push({ pts: [[x, b], [x + P, b], [x + P / 2, a]], closed: true, fill: true, col: i % 2 ? r.alt || 'ink' : r.col || 'accent', op: r.op });
    }
    return out;
  },
  lozenges(s, r, g) { // the Musalla minaret net: a row of lozenges, doubled lines, alternately turquoise and bare brick
    const a = r.a * g.B, b = r.b * g.B, m = (a + b) / 2, [u0, u1] = spanOf(s, g, r), [n, P] = fitRep(u1 - u0, (r.rep || 0.6) * g.B), out = [];
    for (let i = 0; i < n; i++) {
      const cu = u0 + P * (i + 0.5), dia = [[cu - P / 2, m], [cu, a], [cu + P / 2, m], [cu, b]];
      if (i % 2 === 0) out.push({ pts: dia.map(([x, y]) => [cu + (x - cu) * 0.72, m + (y - m) * 0.72]), closed: true, fill: true, col: r.col || TILE, op: r.op ?? 0.85 });
      out.push({ pts: dia, closed: true, w: r.w });
      out.push({ pts: dia.map(([x, y]) => [cu + (x - cu) * 0.8, m + (y - m) * 0.8]), closed: true, w: r.w * 0.6 });
    }
    return out;
  },
  stairs(s, r, g) { // the Ersari main border: stepped (knotted, pixel-stair) diamonds joined point to point, a latch at each join
    const a = r.a * g.B, b = r.b * g.B, h = b - a, m = (a + b) / 2, [u0, u1] = spanOf(s, g, r), [n, P] = fitRep(u1 - u0, (r.rep || 1) * h), out = [];
    const k = 3, sx = P / 2 / k, sy = h / 2 / k;
    const stair = (cu, f) => {
      const pts = [];
      for (let i = 0; i < k; i++) pts.push([cu - (P / 2) * f + i * sx * f, m - i * sy * f], [cu - (P / 2) * f + (i + 1) * sx * f, m - i * sy * f]);
      pts.push([cu, m - (h / 2) * f]);
      const half = pts.slice();
      const q2 = half.map(([x, y]) => [2 * cu - x, y]).reverse(), q3 = half.map(([x, y]) => [2 * cu - x, 2 * m - y]), q4 = half.map(([x, y]) => [x, 2 * m - y]).reverse();
      return [...half, ...q2, ...q3, ...q4];
    };
    for (let i = 0; i < n; i++) {
      const cu = u0 + P * (i + 0.5);
      out.push({ pts: stair(cu, 0.92), closed: true, w: r.w });
      out.push({ pts: stair(cu, 0.42), closed: true, fill: true, col: i % 3 === 1 ? r.alt || 'ink' : r.col || 'accent', op: r.op });
      const j = u0 + P * i; out.push({ pts: [[j - sx * 0.6, m - sy * 0.7], [j, m - sy * 0.7], [j, m + sy * 0.7], [j + sx * 0.6, m + sy * 0.7]], w: r.w });
    }
    return out;
  },
  florets(s, r, g) { // a four-petal floret every rep, petals on the band's axes (the Herat frontispiece's gold florets)
    const a = r.a * g.B, b = r.b * g.B, m = (a + b) / 2, rr = ((b - a) / 2) * (r.size || 0.8), [u0, u1] = spanOf(s, g, r), [n, P] = fitRep(u1 - u0, (r.rep || 1) * g.B), out = [];
    const petal = (cx, cy, ang) => { const pts = []; for (let j = 0; j <= 14; j++) { const t = j / 14, x = t * rr, y = Math.sin(Math.PI * t) ** 0.8 * rr * 0.36; pts.push([x, y]); } const back = pts.slice(1, -1).reverse().map(([x, y]) => [x, -y]); return [...pts, ...back].map(([x, y]) => [cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]); };
    for (let i = 0; i < n; i++) {
      const cu = u0 + P * (i + 0.5);
      for (let p = 0; p < 4; p++) out.push({ pts: petal(cu, m, (p / 4) * TAU), closed: true, fill: true, col: r.col || 'ink', op: r.op });
      out.push({ pts: circle(cu, m, rr * 0.2, 10), closed: true, fill: true, col: r.dot || 'ground' });
      if (r.between) out.push({ pts: circle(cu + P / 2, m, rr * 0.12, 8), closed: true, fill: true, col: r.col || 'ink', op: r.op });
    }
    return out;
  },
  sprigs(s, r, g) { // fine sprigs standing out from the outer rule into the margin (Herat frontispiece; the Sher stamp's corona)
    const len = (r.len || 0.5) * g.B, [n, P] = fitRep(s.L - 2 * g.B, (r.rep || 1.2) * g.B), out = [], v0 = (r.at || 0) * g.B, w = r.w ?? 0.6;
    const leaf = (x, y, ang, l) => { const pts = []; for (let j = 0; j <= 10; j++) { const t = j / 10; pts.push([t * l, Math.sin(Math.PI * t) * l * 0.32]); } const back = pts.slice(1, -1).reverse().map(([a, b]) => [a, -b]); return [...pts, ...back].map(([a, b]) => [x + a * Math.cos(ang) - b * Math.sin(ang), y + a * Math.sin(ang) + b * Math.cos(ang)]); };
    const sprig = (u, v, dx, dy, L) => { // stem, a pair of leaves, a three-petal tip
      const tx = u + dx * L, ty = v + dy * L, ang = Math.atan2(dy, dx);
      out.push({ pts: [[u, v], [tx, ty]], w });
      for (const sd of [-1, 1]) out.push({ pts: leaf(u + dx * L * 0.45, v + dy * L * 0.45, ang + sd * 0.75, L * 0.26), closed: true, fill: true, col: r.col, op: r.op });
      for (const sd of [-0.6, 0, 0.6]) out.push({ pts: leaf(tx, ty, ang + sd, L * (sd ? 0.22 : 0.3)), closed: true, fill: true, col: r.tip || r.col, op: r.op });
    };
    for (let i = 0; i <= n; i++) sprig(g.B + P * i, v0, 0, -1, len * (i % 2 ? 0.72 : 1));
    sprig(0, 0, -0.7071, -0.7071, len * 1.35); // the long diagonal at this side's starting corner
    return out;
  },
};

// ---------- furniture: corner pieces, mid-side cartouches (drawn in local coords, masked in as part of the band) ----------
function rosette(c, R, petals, w, accent) { // ogee teardrop petals in a circle, accent dot
  const out = [{ pts: circle(c[0], c[1], R, 36), closed: true, w }];
  for (let k = 0; k < petals; k++) {
    const ang = (k / petals) * TAU, pts = [];
    for (let j = 0; j <= 18; j++) { const t = j / 18, rr = R * 0.84 * t, wd = Math.sin(Math.PI * t) ** 1.4 * (1 - t * 0.35) * R * 0.22; pts.push([rr, wd]); }
    const back = pts.slice(1, -1).reverse().map(([x, y]) => [x, -y]);
    out.push({ pts: [...pts, ...back].map(([x, y]) => [c[0] + x * Math.cos(ang) - y * Math.sin(ang), c[1] + x * Math.sin(ang) + y * Math.cos(ang)]), closed: true, w: w * 0.8 });
  }
  out.push({ pts: circle(c[0], c[1], R * 0.13, 12), closed: true, fill: true, col: accent || 'accent' });
  return out;
}
function star8(c, R, w) { const pts = []; for (let k = 0; k < 16; k++) { const ang = (k / 16) * TAU + TAU / 32, rr = k % 2 ? R * 0.58 : R; pts.push([c[0] + rr * Math.cos(ang), c[1] + rr * Math.sin(ang)]); } return pts; }
function knot(cx, cy, len, wid, ang) { // strapwork knot: a long figure-8 along, a short one across — ribbon outlines + its ground
  const [a1, a2] = figure8(cx, cy, len, wid, ang), [b1, b2] = figure8(cx, cy, wid * 2.1, len * 0.24, ang + TAU / 4);
  return [{ pts: a1, closed: true, fill: true, col: 'ground', mask: true, w: 0 }, { pts: b1, closed: true, fill: true, col: 'ground', mask: true, w: 0 },
    { pts: a1, closed: true, w: 1.1 }, { pts: a2, closed: true, w: 0.7 }, { pts: b1, closed: true, w: 1.1 }, { pts: b2, closed: true, w: 0.7 }];
}
function figure8(cx, cy, len, wid, ang) { // a strapwork loop: two outlines of a lemniscate, one inside the other
  const curve = (sc) => Array.from({ length: 64 }, (_, k) => { const t = (k / 64) * TAU, d = 1 + Math.sin(t) ** 2; return [(len / 2) * sc * Math.cos(t) / d, wid * sc * Math.sin(t) * Math.cos(t) / d * 1.9]; });
  const place = (pts) => rot(pts.map(([x, y]) => [cx + x, cy + y]), cx, cy, ang);
  return [place(curve(1)), place(curve(0.78))];
}

function cornerPiece(kind, o, g) {
  const B = g.B, S = g.cb || g.piece, out = [];
  if (!kind || kind === 'none') return out;
  if (kind === 'key') { // the user's mock-up: a small block, one outline, a stepped key (their pick, 2026-12-05)
    out.push({ pts: [[0, 0], [S, 0], [S, S], [0, S]], closed: true, fill: true, col: 'ground', mask: true, w: 0 });
    out.push({ pts: [[S * 0.08, S * 0.08], [S * 0.92, S * 0.08], [S * 0.92, S * 0.92], [S * 0.08, S * 0.92]], closed: true, w: 1.2 });
    const k = S * 0.14;
    out.push({ pts: [[k, S - k], [k, k], [S - k, k], [S - k, S * 0.55], [S * 0.42, S * 0.55], [S * 0.42, S * 0.4], [S * 0.6, S * 0.4]], w: 2 });
  } else if (kind === 'rosette' || kind === 'star') { // a square block (1939 note; Ghurid star for D)
    const box = [[0, 0], [S, 0], [S, S], [0, S]];
    out.push({ pts: box, closed: true, fill: true, col: 'ground', mask: true, w: 0 });
    out.push({ pts: [[1.5, 1.5], [S - 1.5, 1.5], [S - 1.5, S - 1.5], [1.5, S - 1.5]], closed: true, w: 1.2 });
    out.push({ pts: [[4, 4], [S - 4, 4], [S - 4, S - 4], [4, S - 4]], closed: true, w: 0.6 });
    const c = [S / 2, S / 2];
    if (kind === 'rosette') out.push(...rosette(c, S * 0.34, 8, 0.8));
    else { out.push({ pts: star8(c, S * 0.36), closed: true, w: 1 }, { pts: star8(c, S * 0.27), closed: true, w: 0.6 }, { pts: circle(c[0], c[1], S * 0.1, 12), closed: true, fill: true, col: TILE }); }
  } else if (kind === 'roundel') { // 1932 stamp: a roundel breaking into the band, an acanthus curl round it
    const R = S / 2, c = [R + 2, R + 2]; // whole on screen, breaking into the band and the window
    out.push({ pts: circle(c[0], c[1], R, 40), closed: true, fill: true, col: 'ground', mask: true, w: 1.2 });
    out.push({ pts: circle(c[0], c[1], R * 0.84, 40), closed: true, w: 0.6 });
    out.push(...rosette(c, R * 0.62, 6, 0.7));
    const curl = []; for (let j = 0; j <= 40; j++) { const t = j / 40, ang = TAU * 0.12 + t * TAU * 0.55, rr = R * (1.08 + 0.38 * t) ; curl.push([c[0] + rr * Math.cos(ang), c[1] + rr * Math.sin(ang)]); }
    for (let j = 0; j <= 18; j++) { const t = j / 18, ang = TAU * 0.67 + t * TAU * 0.9, rr = R * 0.36 * (1 - t * 0.7); curl.push([c[0] + R * 1.46 * Math.cos(TAU * 0.67) + rr * Math.cos(ang) - R * 0.36 * Math.cos(TAU * 0.67), c[1] + R * 1.46 * Math.sin(TAU * 0.67) + rr * Math.sin(ang) - R * 0.36 * Math.sin(TAU * 0.67)]); }
    out.push({ pts: curl, w: 1 });
  } else if (kind === 'fan') { // 1932 stamp, bottom corners: a half-rosette fan
    const c = [B * 0.15, B * 0.15], R = S * 0.95, rays = 6, edge = [c];
    for (let j = 0; j <= rays * 10; j++) { const ang = (j / (rays * 10)) * TAU / 4, rr = R * (0.93 + 0.07 * Math.sqrt(Math.abs(Math.sin((j / 10) * Math.PI)))); edge.push([c[0] + rr * Math.cos(ang), c[1] + rr * Math.sin(ang)]); }
    out.push({ pts: edge, closed: true, fill: true, col: 'ground', mask: true, w: 1.1 });
    for (let j = 1; j < rays; j++) { const ang = (j / rays) * TAU / 4; out.push({ pts: [[c[0] + R * 0.22 * Math.cos(ang), c[1] + R * 0.22 * Math.sin(ang)], [c[0] + R * 0.86 * Math.cos(ang), c[1] + R * 0.86 * Math.sin(ang)]], w: 0.7 }); }
    out.push({ pts: Array.from({ length: 17 }, (_, j) => { const ang = (j / 16) * TAU / 4; return [c[0] + R * 0.22 * Math.cos(ang), c[1] + R * 0.22 * Math.sin(ang)]; }), w: 0.9 });
  } else if (kind === 'strap') { // 1919 rupee: a strapwork figure-8 loop breaking over the corner
    out.push(...knot(B * 0.6, B * 0.6, S * 1.6, S * 0.4, TAU / 8));
  }
  return out;
}
function midPiece(kind, o, g, L) { // in side-local coords (u along, v in), centred at u = L/2
  const B = g.B, len = o.midSize * B, c = L / 2, m = B * 0.5, out = [];
  if (kind === 'lozenge') { // the 1939 note's lozenge cartouche with pointed ends
    const h = B * 0.62, shape = (f) => { const pts = []; for (let j = 0; j <= 20; j++) { const t = j / 20, x = (t - 0.5) * len * f, y = Math.sin(Math.PI * t) ** 0.7 * h * f; pts.push([c + x, m - y]); } for (let j = 19; j > 0; j--) { const t = j / 20, x = (t - 0.5) * len * f, y = Math.sin(Math.PI * t) ** 0.7 * h * f; pts.push([c + x, m + y]); } return pts; };
    out.push({ pts: shape(1), closed: true, fill: true, col: 'ground', mask: true, w: 1.2 }, { pts: shape(0.86), closed: true, w: 0.6 });
    out.push({ pts: [[c - len * 0.3, m], [c + len * 0.3, m]], w: 0.6 }, { pts: circle(c, m, B * 0.09, 10), closed: true, fill: true, col: 'accent' });
  } else if (kind === 'strap') {
    out.push(...knot(c, m, len, B * 0.5, 0));
  } else if (kind === 'roundel') {
    out.push({ pts: circle(c, m, B * 0.85, 40), closed: true, fill: true, col: 'ground', mask: true, w: 1.2 }, { pts: circle(c, m, B * 0.72, 40), closed: true, w: 0.6 });
    out.push({ pts: star8([c, m], B * 0.5), closed: true, w: 0.9 }, { pts: circle(c, m, B * 0.08, 10), closed: true, fill: true, col: 'accent' });
  }
  return out;
}
function tabletFurniture(o, g) { // fine rules inside the tablet, a small rosette in the middle, a volute on each shoulder
  if (!g.furniture || !o.tablet) return [];
  const B = g.B, cx = (g.x0 + g.x1) / 2, top = g.y0 + B, tw = (o.tablet * B) / 2, td = o.tabletDepth * B, out = [];
  const n = Math.max(0, Math.round(o.tabletSteps)), sw = 0.5 * B, sr = td / (n + 1), yb = top + td - 3.5, yt = top - B * 0.18, ym = (yt + yb) / 2;
  out.push({ pts: [[cx - tw + 3.5, yt], [cx + tw - 3.5, yt], [cx + tw - 3.5, yb], [cx - tw + 3.5, yb]], closed: true, w: 0.6 });
  const R = Math.min(td * 0.42, B * 0.5);
  out.push(...rosette([cx, ym], R, 8, 0.7));
  for (const sx of [-1, 1]) {
    out.push({ pts: [[cx + sx * (R + 5), ym], [cx + sx * (tw - 12), ym]], w: 0.6 }, { pts: [[cx + sx * (R + 9), ym - 2.5], [cx + sx * (tw - 16), ym - 2.5]], w: 0.4 }, { pts: [[cx + sx * (R + 9), ym + 2.5], [cx + sx * (tw - 16), ym + 2.5]], w: 0.4 });
    if (n) { // a volute in the first step
      const c = [cx + sx * (tw + (n - 0.5) * sw), top + sr * 0.55 - 1], rr = Math.min(sw, sr) * 0.42, pts = [];
      for (let j = 0; j <= 30; j++) { const t = j / 30, ang = Math.PI / 2 + sx * t * TAU * 1.15, q = rr * (1 - t * 0.72); pts.push([c[0] + q * Math.cos(ang), c[1] + q * Math.sin(ang)]); }
      out.push({ pts, w: 0.8 });
    }
  }
  return out;
}

// ---------- build ----------
export function frameGeometry(o, W, H) {
  const k = Math.min(1, Math.max(o.phone, ((Math.min(W, H) - 430) / (860 - 430)) * (1 - o.phone) + o.phone));
  const B = o.band * k, m = o.margin * k;
  return { W, H, k, B, x0: m, y0: m, x1: W - m, y1: H - m, cb: ['rosette', 'star', 'key'].includes(o.piece) ? B * o.pieceSize : 0, piece: B * o.pieceSize, wt: o.weight, furniture: W >= 900 && H >= 560 };
}

// → { svg (string), mask (data URL of the band's shape), inset, top (window top under the tablet), g }
export function drawFrame(o, W, H) {
  const g = frameGeometry(o, W, H), hand = o.hand * 1.6, k = g.k;
  g.cb = g.cb ? g.piece : 0;
  const col = { ink: o.ink, ground: o.ground, accent: o.accent };
  const wob = (p) => (hand ? [p[0] + NX(p[0] / 38, p[1] / 38) * hand, p[1] + NY(p[0] / 38, p[1] / 38) * hand] : p);
  const groups = new Map(), order = []; // (stage, style) → path data, in first-seen order
  let stage = 0; // rings, then each kind of furniture: a piece's outline must never merge into a group drawn under its own ground
  let maskExtra = '';
  const add = (pts, sh) => {
    if (!pts.length) return;
    const closed = !!sh.closed, fill = !!sh.fill, w = (sh.w ?? 1) * g.wt * Math.max(0.7, k), c = col[sh.col || 'ink'] || sh.col, op = sh.op ?? 1;
    const key = (fill ? `f|${c}|${sh.w ? w.toFixed(2) : 0}|${op}` : `s|${c}|${w.toFixed(2)}|${op}`) + `|${stage}`;
    const P = (hand ? resample(pts, 6, closed || fill) : pts).map(wob), d = pathOf(P, closed || fill);
    if (!groups.has(key)) { groups.set(key, ''); order.push(key); }
    groups.set(key, groups.get(key) + d);
    if (sh.mask) maskExtra += `<path d="${d}"/>`;
    if (sh.maskStroke) maskExtra += `<path d="${d}" fill="none" stroke="#000" stroke-width="${(w + 1).toFixed(2)}" stroke-linejoin="round"/>`; // a line on the window's edge shows whole
  };
  const S = sides(g), Cn = corners(g);
  const win = windowPts(o, g, 0);
  const ground = `M0 0H${W}V${H}H0Z` + pathOf(win, true);
  for (const r of o.rings) {
    if (r.t === 'rule') { const v = r.at * g.B; add([[g.x0 + v, g.y0 + v], [g.x1 - v, g.y0 + v], [g.x1 - v, g.y1 - v], [g.x0 + v, g.y1 - v]], { closed: true, w: r.w, col: r.col, op: r.op }); continue; }
    if (r.t === 'irule') { add(windowPts(o, g, -(r.off ?? 0) * k), { closed: true, w: r.w, col: r.col, op: r.op, maskStroke: true }); continue; }
    const fn = MOTIFS[r.t]; if (!fn) continue;
    for (const s of S) for (const sh of fn(s, r, g)) add(sh.pts.map(([u, v]) => s.map(u, v)), { ...sh, w: sh.w ?? r.w, col: sh.col ?? r.col });
  }
  // furniture: mid-sides, corners, tablet (each piece's own ground masks the band and the map under it)
  stage = 1;
  if (g.furniture && o.mids !== 'none') for (const s of S) if (o.midSides === 'all' || s.id % 2) for (const sh of midPiece(o.mids, o, g, s.L)) add(sh.pts.map(([u, v]) => s.map(u, v)), sh);
  stage = 2;
  Cn.forEach((map, i) => { const kind = i >= 2 && o.pieceBottom ? o.pieceBottom : o.piece; for (const sh of cornerPiece(kind, o, g)) add(sh.pts.map(([x, y]) => map(x, y)), sh); });
  stage = 3;
  for (const sh of tabletFurniture(o, g)) add(sh.pts, sh);

  let body = '';
  for (const key of order) {
    const [kind, c, w, op] = key.split('|'), d = groups.get(key), oa = +op < 1 ? ` opacity="${op}"` : '';
    body += kind === 'f' ? `<path d="${d}" fill="${c}"${+w ? ` stroke="${o.ink}" stroke-width="${w}" stroke-linejoin="round"` : ''}${oa}/>` : `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${oa}/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${ground}" fill="${o.ground}" fill-rule="evenodd"/>${body}</svg>`;
  const mask = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${ground}" fill-rule="evenodd"/>${maskExtra}</svg>`);
  const inset = g.y0 + g.B;
  return { svg, mask, inset, top: inset + (g.furniture && o.tablet ? o.tabletDepth * g.B : 0), g };
}

// ---------- mount (into the site's document) ----------
const CSS = `
@property --df-a { syntax: '<angle>'; inherits: true; initial-value: 360deg; }
.df { position: fixed; inset: 0; z-index: 790; pointer-events: none; visibility: hidden; }
.df.on { visibility: visible; }
.df-in { position: absolute; inset: 0; isolation: isolate; mask-image: var(--df-mask); -webkit-mask-image: var(--df-mask); mask-size: 100% 100%; -webkit-mask-size: 100% 100%; }
.df-in > svg { position: absolute; inset: 0; display: block; }
.df-pp { position: absolute; inset: 0; background-repeat: repeat; mix-blend-mode: soft-light; }
.df.enter-close { animation: df-close var(--df-dur) cubic-bezier(.2,.7,.2,1) var(--df-delay) both; }
@keyframes df-close { from { transform: scale(1.14); } to { transform: none; } }
.df.enter-draw .df-in { mask-image: var(--df-mask), conic-gradient(from -90deg, #000 var(--df-a), transparent 0); -webkit-mask-image: var(--df-mask), conic-gradient(from -90deg, #000 var(--df-a), transparent 0);
  mask-composite: intersect; -webkit-mask-composite: source-in; animation: df-draw var(--df-dur) cubic-bezier(.45,.05,.3,1) var(--df-delay) both; }
@keyframes df-draw { from { --df-a: 0deg; } to { --df-a: 360deg; } }
/* the site's notes and buttons move inside the window */
html.df-frame .title-block { margin: var(--df-i) 0 0 var(--df-i); }
html.df-frame .almanac, html.df-frame .ui.zoom, html.df-frame .back-note { margin: 0 var(--df-i) var(--df-i) 0; }
html.df-frame .hint { margin-bottom: var(--df-i); }
html.df-frame .music { margin: 0 0 var(--df-i) var(--df-i); }
html.df-frame .trip { margin-top: var(--df-t); }
html.df-frame .sf-layer { inset: var(--df-i); }
@media (prefers-reduced-motion: reduce) { .df, .df .df-in { animation: none !important; } }
`;

// mountFrame(doc, options) → { options, render(), enter(), show(), el }
// Hidden until enter() (when the map starts drawing, after the handwritten scene) or show().
export function mountFrame(doc, opts = {}) {
  const win = doc.defaultView, o = { ...FRAME_DEFAULTS, ...opts };
  const st = doc.createElement('style'); st.textContent = CSS; doc.head.append(st);
  const el = doc.createElement('div'); el.className = 'df'; el.setAttribute('aria-hidden', 'true');
  const inner = doc.createElement('div'); inner.className = 'df-in';
  const tooth = doc.createElement('div'), mottle = doc.createElement('div'); tooth.className = mottle.className = 'df-pp';
  inner.append(tooth, mottle); el.append(inner); doc.body.append(el);
  doc.documentElement.classList.add('df-frame');

  function paperCopy() { // borrow the sheet's own tiles, fixed to the screen
    const t = doc.querySelector('.paper-layer.pl-tooth'), m = doc.querySelector('.paper-layer.pl-mottle');
    const img = (x) => (x ? win.getComputedStyle(x).backgroundImage : 'none');
    tooth.style.cssText = `background-image:${img(t)};background-size:512px;opacity:${o.paper}`;
    mottle.style.cssText = `background-image:${img(m)};background-size:${Math.round(1400 * 1.65)}px;opacity:${o.paper}`;
  }
  function render() {
    const W = win.innerWidth, H = win.innerHeight, f = drawFrame(o, W, H);
    inner.querySelector('svg')?.remove();
    inner.insertAdjacentHTML('afterbegin', f.svg);
    el.style.setProperty('--df-mask', `url("${f.mask}")`);
    el.style.filter = o.shadow > 0 ? `drop-shadow(0 ${(2 * o.shadow).toFixed(1)}px ${(10 * o.shadow).toFixed(1)}px rgb(40 32 22 / ${(o.shadow * 0.9).toFixed(2)}))` : '';
    el.style.setProperty('--df-delay', `${o.enterDelay}s`); el.style.setProperty('--df-dur', `${o.enterDur}s`);
    const pad = o.uiPad * f.g.k;
    doc.documentElement.style.setProperty('--df-i', `${Math.round(f.inset + pad)}px`);
    doc.documentElement.style.setProperty('--df-t', `${Math.round(f.top + pad)}px`);
    paperCopy();
    return f;
  }
  function enter() {
    el.classList.remove('enter-close', 'enter-draw'); void el.offsetWidth;
    if (o.enter !== 'none') el.classList.add(`enter-${o.enter}`);
    el.classList.add('on');
  }
  const show = () => { el.classList.remove('enter-close', 'enter-draw'); el.classList.add('on'); };
  let rz = 0; win.addEventListener('resize', () => { win.cancelAnimationFrame(rz); rz = win.requestAnimationFrame(render); });
  render();
  return { options: o, render, enter, show, el };
}
