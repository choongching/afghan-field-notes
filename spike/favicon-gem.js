// The favicon as a cut gemstone on a solid ground (spike/favicon.html, 2026-12-13). gemSVG(settings) → an SVG string,
// viewBox 0 0 100 100, self-contained (no fonts, no external refs), so the pick can be written straight to img/favicon.svg
// and rasterised for the PNG sizes. The cuts follow the user's reference sheet (six line drawings of gem cuts); the stones
// are Afghanistan's own (Badakhshan lapis and spinel, Panjshir emerald, Jegdalek ruby, Nuristan kunzite, aquamarine and
// tourmaline), plus the site's turquoise.

export const CUTS = {
  hex: ['Hexagon', 'Long and pointed, a step-cut hexagon (the reference\'s first).'],
  octagon: ['Octagon', 'A tall octagon, step cut (the reference\'s second).'],
  asscher: ['Octagon star', 'A square octagon, the table a square with four points (the reference\'s third).'],
  pear: ['Pear', 'A drop, point up (the reference\'s fourth).'],
  round: ['Round', 'A ten-sided round, a ring of facets (the reference\'s fifth).'],
  emerald: ['Emerald cut', 'A cut-corner rectangle, the classic emerald cut (the reference\'s sixth).'],
  diamond: ['Diamond', 'The site\'s diamond (the old flat turquoise favicon) made a gem. Picked, 2026-12-13.'],
  cabochon: ['Cabochon', 'Not cut but polished round: how lapis is worn, with its gold pyrite. Ours, not on the sheet.'],
};

export const STONES = { // [name, colour, where it is mined, flecks]
  lapis: ['Lapis lazuli', '#24459c', 'Sar-e Sang, Badakhshan', true],
  emerald: ['Emerald', '#1e8a5a', 'Panjshir', false],
  ruby: ['Ruby', '#b3162f', 'Jegdalek, Kabul', false],
  spinel: ['Spinel', '#d13d6e', 'Kuh-i-Lal, Badakhshan', false],
  kunzite: ['Kunzite', '#b98bd0', 'Nuristan', false],
  aquamarine: ['Aquamarine', '#6fbfd0', 'Nuristan', false],
  tourmaline: ['Tourmaline', '#3f8f6c', 'Nuristan', false],
  turquoise: ['Turquoise (the site\'s)', '#1aa0b4', 'the photo stops\' colour', false],
};

export const GROUNDS = { // the solid background
  paper: ['Paper', '#ebe7dd'], ink: ['Ink', '#37332e'], frame: ['Frame green', '#5f8c4e'], lapis: ['Night lapis', '#16244f'],
  sand: ['Sand', '#d9c7a0'], white: ['White', '#ffffff'],
};

export const GEM_DEFAULTS = { // the user's pick, pasted 2026-12-13 from spike/favicon.html (verbatim): the diamond in Panjshir emerald on a sand circle
  "cut": "diamond",
  "stone": "emerald",
  "color": "",
  "ground": "sand",
  "groundColor": "#ece3d0",
  "shape": "circle",
  "radius": 22,
  "size": 77,
  "style": "facet",
  "contrast": 1.25,
  "light": 190,
  "lines": "auto",
  "lineW": 2.5,
  "outline": 1.2,
  "sparkle": false,
  "flecks": false
};
// the knobs, for the spike: cut (CUTS) · stone (STONES) · color (a hex in place of the stone's) · ground (GROUNDS) ·
// groundColor (a hex in place of the ground's) · shape square | rounded | circle · radius (% of the half side, rounded) ·
// size (the gem's height, % of the icon) · style facet | flat | line · contrast (facet light) · light (degrees the light
// comes from) · lines auto | ink | white | gold | none · lineW (px of a 100 px icon) · outline (× lineW) · sparkle · flecks (lapis)

// ---- colour ----
const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgb2hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => rgb2hex(hex2rgb(a).map((v, i) => v + (hex2rgb(b)[i] - v) * t));
const shade = (c, k) => (k >= 0 ? mix(c, '#ffffff', k) : mix(c, '#05070d', -k));
const lum = (c) => { const [r, g, b] = hex2rgb(c).map((v) => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

// ---- geometry (unit space: the gem fits x, y ∈ [-1, 1]) ----
const reg = (n, rx, ry, rot = 0) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [Math.cos(a) * rx, Math.sin(a) * ry]; });
const scale = (pts, sx, sy = sx) => pts.map(([x, y]) => [x * sx, y * sy]);
const centroid = (pts) => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
const ring = (O, I) => O.map((_, i) => { const j = (i + 1) % O.length; return [O[i], O[j], I[j], I[i]]; });
const cubic = (p0, p1, p2, p3, n) => Array.from({ length: n }, (_, i) => { const t = i / n, u = 1 - t;
  return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]); });
const octo = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];

function cut(name) {
  switch (name) {
    case 'hex': { const O = [[0, -1], [0.62, -0.56], [0.62, 0.56], [0, 1], [-0.62, 0.56], [-0.62, -0.56]]; const I = scale(O, 0.56, 0.7); return { outline: O, facets: ring(O, I), table: I }; }
    case 'octagon': { const O = octo(0.74, 1, 0.3); const I = octo(0.5, 0.76, 0.2); return { outline: O, facets: ring(O, I), table: I }; }
    case 'emerald': { const O = octo(0.86, 1, 0.2); const I = octo(0.6, 0.74, 0.11); return { outline: O, facets: ring(O, I), table: I }; }
    case 'round': { const O = reg(10, 1, 1, -Math.PI / 2 + Math.PI / 10); const I = scale(O, 0.6); return { outline: O, facets: ring(O, I), table: I }; }
    case 'diamond': { const O = [[0, -1], [0.8, 0], [0, 1], [-0.8, 0]]; const I = scale(O, 0.46); return { outline: O, facets: ring(O, I), table: I }; }
    case 'asscher': {
      const V = reg(8, 1, 1, -Math.PI / 2 - Math.PI / 8); // flat top
      const a = 0.5, S = [[-a, -a], [a, -a], [a, a], [-a, a]];
      const m = (i) => centroid([V[i % 8], V[(i + 1) % 8]]); // outer edge midpoints: 0 = top
      const facets = [];
      // the triangles point at the side midpoints: top = edge 0, right = edge 2, bottom = edge 4, left = edge 6
      for (let k = 0; k < 4; k++) facets.push([S[k], S[(k + 1) % 4], m(2 * k)]);
      // the corner pieces: from one side's midpoint, round the outer corner, to the next side's midpoint, back to the square's corner
      for (let k = 0; k < 4; k++) facets.push([m(2 * k), V[(2 * k + 1) % 8], V[(2 * k + 2) % 8], m(2 * k + 2), S[(k + 1) % 4]]);
      return { outline: V, facets, table: S };
    }
    case 'pear': {
      const R = [[0, -1], [0.34, -0.62], [0.8, -0.18], [0.8, 0.3]], R2 = [[0.8, 0.3], [0.8, 0.78], [0.42, 1], [0, 1]];
      const L2 = [[0, 1], [-0.42, 1], [-0.8, 0.78], [-0.8, 0.3]], L = [[-0.8, 0.3], [-0.8, -0.18], [-0.34, -0.62], [0, -1]];
      const P = [...cubic(...R, 16), ...cubic(...R2, 16), ...cubic(...L2, 16), ...cubic(...L, 16)];
      const A = [0, 10, 23, 32, 41, 54]; // where the facet lines meet the girdle
      const T = [[0, -0.66], [0.42, -0.1], [0.42, 0.5], [0, 0.76], [-0.42, 0.5], [-0.42, -0.1]];
      const facets = A.map((a, i) => { const b = A[(i + 1) % A.length] || 64; const arc = []; for (let k = a; k <= (b === 0 ? 64 : b); k++) arc.push(P[k % 64]); return [T[i], ...arc, T[(i + 1) % T.length]]; });
      return { outline: P, facets, table: T, smooth: true };
    }
    case 'cabochon': { const O = reg(48, 0.78, 1); return { outline: O, facets: [], table: null, dome: true }; }
  }
  throw new Error(`no cut ${name}`);
}

const f = (n) => +n.toFixed(2);
const path = (pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';

// the gem, alone, as SVG markup in the 100 × 100 box; o = GEM_DEFAULTS + changes
export function gemSVG(settings = {}) {
  const o = { ...GEM_DEFAULTS, ...settings };
  const stone = STONES[o.stone] || STONES.lapis;
  const base = o.color || stone[1];
  const ground = o.groundColor || (GROUNDS[o.ground] || GROUNDS.ink)[1];
  const g = cut(o.cut);
  // fit the gem: its height = size % of the box
  const s = o.size / 2, cx = 50, cy = 50;
  const T = (pts) => pts.map(([x, y]) => [cx + x * s, cy + y * s]);
  const lineCol = { auto: shade(base, lum(base) > 0.55 ? -0.55 : -0.62), ink: '#37332e', white: '#ffffff', gold: '#d6ad4a', none: 'none' }[o.lines] || o.lines;
  const lw = o.lineW, ow = o.lineW * o.outline;
  const L = [Math.cos((o.light * Math.PI) / 180), Math.sin((o.light * Math.PI) / 180)];
  const id = 'gem'; // each icon is its own document (a data URL or a file), so one fixed id is safe and the output is the same every run
  let defs = '', body = '';

  // the ground, solid
  const bg = o.shape === 'circle' ? `<circle cx="50" cy="50" r="50" fill="${ground}"/>`
    : `<rect width="100" height="100" rx="${o.shape === 'rounded' ? f(o.radius / 2) : 0}" fill="${ground}"/>`;

  if (g.dome) { // the cabochon: a lit dome
    const [lx, ly] = [50 + L[0] * 18, 50 + L[1] * 22];
    defs += `<radialGradient id="${id}d" cx="${f(lx)}" cy="${f(ly)}" r="${f(s * 1.5)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${shade(base, 0.35 * o.contrast)}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${shade(base, -0.5 * o.contrast)}"/></radialGradient>`;
    const O = T(g.outline);
    body += `<path d="${path(O)}" fill="${o.style === 'line' ? 'none' : `url(#${id}d)`}" stroke="${o.style === 'line' ? base : lineCol}" stroke-width="${o.style === 'line' ? ow : o.lines === 'none' ? 0 : ow}" stroke-linejoin="round"/>`;
    if (o.flecks && stone[3] && o.style !== 'line') body += flecks(O, s, id);
    if (o.sparkle && o.style !== 'line') body += `<ellipse cx="${f(50 + L[0] * s * 0.42)}" cy="${f(50 + L[1] * s * 0.55)}" rx="${f(s * 0.16)}" ry="${f(s * 0.09)}" transform="rotate(-35 ${f(50 + L[0] * s * 0.42)} ${f(50 + L[1] * s * 0.55)})" fill="#fff" fill-opacity=".55"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${defs}</defs>${bg}${body}</svg>`;
  }

  const O = T(g.outline);
  if (o.style === 'line') {
    const col = o.lines === 'auto' || o.lines === 'none' ? base : lineCol;
    for (const fc of g.facets) body += `<path d="${path(T(fc))}" fill="none" stroke="${col}" stroke-width="${lw}" stroke-linejoin="round"/>`;
    body += `<path d="${path(O)}" fill="none" stroke="${col}" stroke-width="${ow}" stroke-linejoin="round"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${bg}${body}</svg>`;
  }
  // the facets, each lit by its slope toward the light
  for (const fc of g.facets) {
    const c = centroid(fc), d = Math.hypot(c[0], c[1]) || 1;
    const k = (c[0] / d) * L[0] + (c[1] / d) * L[1]; // -1 … 1, toward the light
    const fill = o.style === 'flat' ? base : shade(base, k > 0 ? k * 0.5 * o.contrast : k * 0.5 * o.contrast);
    body += `<path d="${path(T(fc))}" fill="${fill}" stroke="${fill}" stroke-width=".4" stroke-linejoin="round"/>`;
  }
  // the table: the stone's own colour, a soft light across it
  const tb = T(g.table);
  if (o.style === 'facet') {
    const x1 = 50 + L[0] * s * 0.6, y1 = 50 + L[1] * s * 0.6, x2 = 50 - L[0] * s * 0.6, y2 = 50 - L[1] * s * 0.6;
    defs += `<linearGradient id="${id}t" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${shade(base, 0.22 * o.contrast)}"/><stop offset="1" stop-color="${shade(base, -0.12 * o.contrast)}"/></linearGradient>`;
  }
  body += `<path d="${path(tb)}" fill="${o.style === 'facet' ? `url(#${id}t)` : base}"/>`;
  if (o.flecks && stone[3]) body += flecks(tb, s * 0.6, id);
  // the lines: facet edges, then the girdle (outline) heavier
  if (o.lines !== 'none') {
    for (const fc of g.facets) body += `<path d="${path(T(fc))}" fill="none" stroke="${lineCol}" stroke-width="${lw}" stroke-linejoin="round"/>`;
    body += `<path d="${path(O)}" fill="none" stroke="${lineCol}" stroke-width="${ow}" stroke-linejoin="round"/>`;
  }
  if (o.sparkle) { // a four-point glint on the table, toward the light
    const c = centroid(tb), px = c[0] + L[0] * s * 0.22, py = c[1] + L[1] * s * 0.22, r = s * 0.17, w = r * 0.22;
    body += `<path d="M${f(px)} ${f(py - r)}Q${f(px + w)} ${f(py - w)} ${f(px + r)} ${f(py)}Q${f(px + w)} ${f(py + w)} ${f(px)} ${f(py + r)}Q${f(px - w)} ${f(py + w)} ${f(px - r)} ${f(py)}Q${f(px - w)} ${f(py - w)} ${f(px)} ${f(py - r)}Z" fill="#fff" fill-opacity=".9"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${defs}</defs>${bg}${body}</svg>`;
}

// gold pyrite flecks inside a shape: a fixed scatter (the same every render), kept inside the shape's box
function flecks(pts, r, id) {
  const c = centroid(pts);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const w = (Math.max(...xs) - Math.min(...xs)) / 2, h = (Math.max(...ys) - Math.min(...ys)) / 2;
  const S = [[-0.45, -0.3, 1], [0.3, -0.5, 0.7], [0.5, 0.15, 0.9], [-0.15, 0.45, 0.6], [0.1, 0.05, 0.5], [-0.55, 0.25, 0.45], [0.25, 0.6, 0.55]];
  return `<g fill="#d9b24c">${S.map(([x, y, k]) => `<circle cx="${f(c[0] + x * w * 0.8)}" cy="${f(c[1] + y * h * 0.8)}" r="${f(Math.max(0.9, r * 0.05 * k))}"/>`).join('')}</g>`;
}

export const svgDataURL = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg);
