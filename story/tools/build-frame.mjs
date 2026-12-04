// Builds story/art/frame-oval.svg — the oval rope frame (after the 1900 Russian Mountain
// Society emblem, public domain): outer twisted rope, a black lettered band, inner rope,
// a loop knot on top, a bow knot below, rope bindings across the band at the sides.
// Every part is its own named layer (<g id inkscape:label>): opens as layers in
// Figma / Illustrator / Inkscape, and can be animated from code.
//     node story/tools/build-frame.mjs
//
// Rope is drawn the way an engraver draws it: a black core, and on it one rounded,
// lens-shaped strand per twist, each shaded on its underside with fine tapered hatching.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const INK = '#1c1b19', PAPER = '#efe7d4';
const W = 460, H = 620, C = [230, 315];
const f = (n) => (Math.round(n * 10) / 10).toString();
const P = (q) => `${f(q[0])} ${f(q[1])}`;

/* ---------- paths ---------- */
const ellipsePts = (cx, cy, rx, ry, n = 2400) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
// a smooth curve through control points (Catmull-Rom), densely sampled
function spline(cp, per = 40) {
  const Q = [cp[0], ...cp, cp[cp.length - 1]], out = [];
  for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < per; k++) {
    const t = k / per, t2 = t * t, t3 = t2 * t, [a, b, c, d] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]];
    out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)));
  }
  out.push(cp[cp.length - 1]);
  return out;
}
// arc-length sampler over a polyline: at(s) → point, unit tangent, unit normal
function sampler(pts, closed) {
  const pp = closed ? [...pts, pts[0]] : pts, acc = [0];
  for (let i = 1; i < pp.length; i++) acc.push(acc[i - 1] + Math.hypot(pp[i][0] - pp[i - 1][0], pp[i][1] - pp[i - 1][1]));
  const L = acc[acc.length - 1];
  const at = (s) => {
    s = closed ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
    let lo = 0, hi = pp.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acc[m] <= s) lo = m; else hi = m; }
    const k = (s - acc[lo]) / ((acc[hi] - acc[lo]) || 1), a = pp[lo], b = pp[hi];
    const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
    return { p: [a[0] + tx * k, a[1] + ty * k], t: [tx / tl, ty / tl], n: [-ty / tl, tx / tl] };
  };
  return { L, at };
}

/* ---------- rope ---------- */
function rope(pts, w, { closed = false } = {}) {
  const S = sampler(pts, closed), hw = w / 2;
  const side = (s, k) => { const { p, n } = S.at(s); return [p[0] + n[0] * hw * k, p[1] + n[1] * hw * k]; };
  // black core
  const left = [], right = [];
  // open ends stop inside the last strands, so no square black stub shows
  const e0 = closed ? 0 : w * 0.45, e1 = closed ? S.L : S.L - w * 0.45;
  for (let s = e0; s <= e1 + 0.01; s += 1.5) { left.push(side(s, -0.94)); right.push(side(s, 0.94)); }
  let out = `<path d="M${left.map(P).join(' L')} L${right.reverse().map(P).join(' L')} Z" fill="${INK}"/>`;
  // strands: one lens per twist, running across from edge to edge, slanted along the rope
  const n = Math.max(1, Math.round(S.L / (w * 0.72))), p = S.L / n, slant = w * 1.05;
  let lens = '', hatch = '';
  for (let i = 0; i < n + (closed ? 0 : 1); i++) {
    const s = i * p - slant / 2;
    if (!closed && (s < -slant * 0.3 || s + slant > S.L + slant * 0.3)) continue;
    const A = side(s, -0.92), B = side(s + slant, 0.92);
    const ax = B[0] - A[0], ay = B[1] - A[1], al = Math.hypot(ax, ay) || 1;
    const px = -ay / al, py = ax / al;            // across the strand
    const bulge = p * 1.12, M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    lens += `<path d="M${P(A)} Q${P([M[0] + px * bulge, M[1] + py * bulge])} ${P(B)} Q${P([M[0] - px * bulge, M[1] - py * bulge])} ${P(A)} Z"/>`;
    // engraved shading on the underside of the strand: three tapered lines
    for (const [o, len] of [[0.1, 0.66], [0.2, 0.5], [0.29, 0.3]]) {
      const c = [M[0] - px * bulge * o, M[1] - py * bulge * o];
      hatch += `<path d="M${P([c[0] - ax * len / 2, c[1] - ay * len / 2])} L${P([c[0] + ax * len / 2, c[1] + ay * len / 2])}"/>`;
    }
  }
  out += `<g fill="${PAPER}" stroke="${INK}" stroke-width="${f(w * 0.075)}" stroke-linejoin="round">${lens}</g>`;
  out += `<g stroke="${INK}" stroke-width="${f(w * 0.06)}" stroke-linecap="round">${hatch}</g>`;
  return out;
}

const layer = (id, body) => `<g id="${id}" inkscape:groupmode="layer" inkscape:label="${id}">${body}</g>`;

/* ---------- geometry (measured off the reference, at 460 × 620) ---------- */
const OUT = { rx: 178, ry: 256, w: 15 };   // outer rope centreline
const IN = { rx: 130, ry: 204, w: 10 };    // inner rope centreline
const BAND = { rx: OUT.rx - 4, ry: OUT.ry - 4, irx: IN.rx + 3, iry: IN.ry + 3 };
const WIN = { rx: IN.rx - IN.w / 2 + 0.5, ry: IN.ry - IN.w / 2 + 0.5 };
const mid = { rx: (OUT.rx + IN.rx) / 2, ry: (OUT.ry + IN.ry) / 2 };
const ellPath = (rx, ry) => `M${f(C[0] - rx)} ${C[1]} A${rx} ${ry} 0 1 1 ${f(C[0] + rx)} ${C[1]} A${rx} ${ry} 0 1 1 ${f(C[0] - rx)} ${C[1]} Z`;
const at = (o, rx, ry, a) => [o[0] + rx * Math.cos(a), o[1] + ry * Math.sin(a)];
const shift = (pts, dx, dy) => pts.map(([x, y]) => [dx + x, dy + y]);

const parts = [];
parts.push(layer('band', `<path d="${ellPath(BAND.rx, BAND.ry)} ${ellPath(BAND.irx, BAND.iry)}" fill="${INK}" fill-rule="evenodd"/>`));
parts.push(layer('lettering', `<defs><path id="arc-top" d="M${f(C[0] - mid.rx * Math.cos(0.42))} ${f(C[1] + mid.ry * Math.sin(0.42))} A${mid.rx} ${mid.ry} 0 1 1 ${f(C[0] + mid.rx * Math.cos(0.42))} ${f(C[1] + mid.ry * Math.sin(0.42))}"/></defs>
  <text font-family="'IM FELL English', 'Fell', Georgia, serif" font-weight="700" font-size="22" letter-spacing="1.2" fill="${PAPER}" dominant-baseline="central">
    <textPath href="#arc-top" startOffset="50%" text-anchor="middle">· I WENT TO AFGHANISTAN FOR SNOW LEOPARDS ·</textPath></text>`));
parts.push(layer('rope-inner', rope(ellipsePts(C[0], C[1], IN.rx, IN.ry), IN.w, { closed: true })));
parts.push(layer('rope-outer', rope(ellipsePts(C[0], C[1], OUT.rx, OUT.ry), OUT.w, { closed: true })));

// side bindings: three slanted rope wraps across the band, just below the lettering
for (const [id, sx] of [['binding-left', -1], ['binding-right', 1]]) {
  let g = '';
  for (let k = -1; k <= 1; k++) {
    const a = Math.PI / 2 - sx * (Math.PI / 2 - 0.3) + k * 0.045 * sx;  // angle on the ellipse
    const o = at(C, OUT.rx + 9, OUT.ry + 9, a), i = at(C, IN.rx - 7, IN.ry - 7, a + 0.05 * sx);
    const m = [(o[0] + i[0]) / 2, (o[1] + i[1]) / 2 + 4];
    g += rope(spline([o, m, i], 20), 8.5);
  }
  parts.push(layer(id, g));
}

// loop knot on top: the rope rises out of the frame, loops round and crosses over itself
const top = [C[0], C[1] - OUT.ry];
const loop = shift(spline([[-46, 10], [-28, 3], [-10, -6], [14, -18], [26, -38], [12, -56], [-12, -56], [-26, -38], [-14, -18], [10, -6], [28, 3], [46, 10]], 24), top[0], top[1]);
const half = Math.floor(loop.length / 2);
parts.push(layer('knot-top', rope(loop.slice(0, half + 8), 12) + rope(loop.slice(half - 8), 12)));

// bow knot below: two flattened loops and a wrap binding them in the middle
const bot = [C[0], C[1] + OUT.ry];
const lobe = (dir) => shift(ellipsePts(0, 0, 22, 12, 600), bot[0] + dir * 22, bot[1] + 8);
const wrap = shift(spline([[0, -16], [3, 0], [0, 18]], 20), bot[0], bot[1] + 6);
parts.push(layer('knot-bottom', rope(lobe(-1), 10, { closed: true }) + rope(lobe(1), 10, { closed: true }) + rope(wrap, 13)));

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<title>Oval rope frame</title>
<defs><clipPath id="window"><path d="${ellPath(WIN.rx, WIN.ry)}"/></clipPath></defs>
${layer('window', `<path d="${ellPath(WIN.rx, WIN.ry)}" fill="${PAPER}"/>`)}
${parts.join('\n')}
</svg>
`;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'art', 'frame-oval.svg');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, svg);
console.log('wrote', out, (svg.length / 1024).toFixed(0) + ' KB');
