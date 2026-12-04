/* The snow leopard — ink brush drawing (640 × 300 units, walking left, paws on y ≈ 272).
 *
 * Drawn like a pen-and-ink illustration, not a vector figure:
 *  - outlines are BRUSH strokes: filled shapes whose width swells and tapers — heavy along
 *    the back and tops, hairline and broken along the belly and undersides;
 *  - every line wobbles a little, like a hand;
 *  - the coat is irregular blobs and C-shaped crescents, flowing along the body and down the legs,
 *    dense on the flank, tiny on the face, sparse on the belly;
 *  - the far legs are solid ink (with a few dry-brush highlights), so they fall behind.
 * Parts are drawn back to front; each part's paper fill hides what is behind it, so where parts
 * overlap a contour line appears, as in a real drawing.
 *
 *   drawLeopard({ ink, paper, seed }) → SVG markup (no <svg> wrapper). Needs a DOM (path sampling).
 */
window.drawLeopard = function drawLeopard(opt = {}) {
  const INK = opt.ink || '#1c1b19', PAPER = opt.paper || '#f4eedf';
  let seed = opt.seed || 41;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const f = (n) => n.toFixed(1);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NS = 'http://www.w3.org/2000/svg';
  const scratch = document.createElementNS(NS, 'svg');
  scratch.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden');
  document.body.appendChild(scratch);

  // smooth 1-D noise for wobble
  const wob = (() => { const g = Array.from({ length: 64 }, () => rnd() * 2 - 1); return (x) => { const i = Math.floor(x), t = x - i, a = g[((i % 64) + 64) % 64], b = g[(((i + 1) % 64) + 64) % 64]; return a + (b - a) * t * t * (3 - 2 * t); }; })();

  // sample a closed path → points with outward normals
  function sample(d, step = 2) {
    const el = document.createElementNS(NS, 'path'); el.setAttribute('d', d); scratch.appendChild(el);
    const L = el.getTotalLength(), n = Math.max(8, Math.round(L / step)), pts = [];
    for (let i = 0; i < n; i++) { const p = el.getPointAtLength((i / n) * L); pts.push([p.x, p.y]); }
    let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const sgn = area > 0 ? 1 : -1;
    scratch.removeChild(el);
    return pts.map((p, i) => {
      const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      return { p, n: [sgn * ty / tl, -sgn * tx / tl], s: (i / n) * L };
    });
  }

  // a brush stroke: points + widths → one filled, tapered shape
  function brush(pts, widths, wobAmt = 0.6, k = rnd() * 50) {
    if (pts.length < 2) return '';
    const L = [], R = [];
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl;
      const t = i / (pts.length - 1), taper = Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), 0.45);
      const w = widths[i] * taper / 2, off = wob(k + i * 0.08) * wobAmt;
      L.push([p[0] + nx * (off + w), p[1] + ny * (off + w)]); R.push([p[0] + nx * (off - w), p[1] + ny * (off - w)]);
    });
    return `M${L.map((q) => f(q[0]) + ' ' + f(q[1])).join(' L')} L${R.reverse().map((q) => f(q[0]) + ' ' + f(q[1])).join(' L')} Z`;
  }
  const stroke = (pts, w0, w1 = w0, wobAmt = 0.5) => brush(pts, pts.map((_, i) => w0 + (w1 - w0) * (i / (pts.length - 1))), wobAmt);
  const line = (pts, w) => `<path d="${stroke(pts, w)}" fill="${INK}"/>`;
  // a hand curve through a few points
  function curve(cp, per = 10) {
    const Q = [cp[0], ...cp, cp[cp.length - 1]], out = [];
    for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t, [a, b, c, d] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]];
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)));
    }
    out.push(cp[cp.length - 1]);
    return out;
  }

  // the outline of a part, inked: heavy where the edge faces up, hairline and broken below
  function outline(d, w0, { under = 0.28, breaks = true } = {}) {
    const S = sample(d, 1.6);
    const runs = []; let run = [];
    S.forEach((q) => {
      const up = clamp(-q.n[1], 0, 1), down = clamp(q.n[1], 0, 1);
      const w = w0 * (0.42 + 0.95 * up * up) * (1 - down * (1 - under)) * (0.85 + 0.3 * wob(q.s * 0.05 + 9));
      const gap = breaks && down > 0.55 && (Math.sin(q.s * 0.21 + w0) > 0.82);
      if (gap) { if (run.length > 2) runs.push(run); run = []; return; }
      run.push({ p: [q.p[0] + q.n[0] * w * 0.3, q.p[1] + q.n[1] * w * 0.3], w });
    });
    if (run.length > 2) runs.push(run);
    return runs.map((r) => `<path d="${brush(r.map((x) => x.p), r.map((x) => x.w), 0.35)}" fill="${INK}"/>`).join('');
  }

  // spots: irregular blobs and C-shaped crescents, stretched along a flow direction
  function blob(cx, cy, r, ang, stretch) {
    const n = 7, pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rr = r * (0.72 + rnd() * 0.5); pts.push([Math.cos(a) * rr * stretch, Math.sin(a) * rr]); }
    let d = '';
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; d += (i ? ' Q' : `M${f((pts[n - 1][0] + a[0]) / 2)} ${f((pts[n - 1][1] + a[1]) / 2)} Q`) + `${f(a[0])} ${f(a[1])} ${f(m[0])} ${f(m[1])}`; }
    return `<path transform="translate(${f(cx)} ${f(cy)}) rotate(${f(ang)})" d="${d} Z" fill="${INK}"/>`;
  }
  function crescent(cx, cy, r, ang, stretch) {
    const a0 = rnd() * Math.PI * 2, span = Math.PI * (0.9 + rnd() * 0.7), pts = [];
    for (let i = 0; i <= 10; i++) { const a = a0 + span * (i / 10); pts.push([Math.cos(a) * r * stretch, Math.sin(a) * r]); }
    return `<path transform="translate(${f(cx)} ${f(cy)}) rotate(${f(ang)})" d="${stroke(pts, r * (0.55 + rnd() * 0.35), r * (0.4 + rnd() * 0.3), 0.15)}" fill="${INK}"/>`;
  }
  function coat(box, { rMin, rMax, gap = 1.25, ang = 0, stretch = 1.3, crescents = 0.5, keep = null, tries = 2200 }) {
    const placed = []; let out = '';
    for (let i = 0; i < tries; i++) {
      const x = box[0] + rnd() * box[2], y = box[1] + rnd() * box[3], r = rMin + rnd() * (rMax - rMin);
      if (keep && !keep(x, y)) continue;
      if (placed.some(([px, py, pr]) => Math.hypot(px - x, py - y) < (pr + r) * gap * stretch * 0.85)) continue;
      placed.push([x, y, r]);
      const a = (typeof ang === 'function' ? ang(x, y) : ang) + (rnd() - 0.5) * 40;
      out += rnd() < crescents ? crescent(x, y, r, a, stretch) : blob(x, y, r * 0.8, a, stretch);
    }
    return out;
  }

  /* ---------------- the figure ---------------- */
  const P = {
    farHind: 'M452 196 C466 210 474 232 478 252 L482 262 C484 270 478 273 470 273 L456 273 C449 273 449 266 456 264 L468 262 L464 248 C458 230 450 216 442 206 Z',
    farFore: 'M252 194 C268 204 280 226 290 250 L296 262 C298 270 292 273 284 273 L268 273 C261 273 261 266 268 264 L282 262 L274 246 C264 228 254 212 246 200 Z',
    torso: 'M160 128 C180 112 205 102 230 104 C260 108 300 116 336 112 C372 108 404 102 430 108 C456 114 474 132 474 156 C474 176 462 190 444 196 C424 200 404 192 384 192 C350 196 320 202 296 204 C268 206 244 210 224 210 C204 210 186 202 172 190 C160 178 152 160 152 146 C152 138 155 132 160 128 Z',
    nearHind: 'M404 128 C440 120 476 140 476 172 C476 196 466 210 458 222 L462 250 C464 262 460 270 450 272 L426 272 C418 272 418 264 426 262 L442 258 L438 236 C430 224 418 214 410 206 C398 192 392 170 394 152 C396 140 398 132 404 128 Z',
    nearFore: 'M206 126 C232 124 248 150 244 180 C242 196 236 206 230 214 C222 232 208 248 198 256 C196 264 190 270 180 272 L160 272 C152 272 150 264 158 261 L176 256 C184 244 194 228 202 212 C206 200 204 188 198 176 C192 160 194 136 206 126 Z',
    farEar: 'M132 126 C130 116 136 110 142 114 C144 120 140 126 136 128 Z',
    head: 'M158 122 C142 118 124 124 114 140 C106 150 100 160 97 172 C96 178 100 184 106 186 C112 192 122 194 134 192 C148 190 160 180 164 166 C168 150 168 132 158 122 Z',
    ear: 'M147 123 C145 111 153 103 161 107 C165 113 163 121 157 127 Z',
  };
  // tail: hangs back and down, then curls up into a loop
  const tailLine = curve([[466, 138], [488, 158], [502, 188], [512, 218], [526, 242], [552, 252], [578, 244], [590, 224], [584, 207], [570, 205], [566, 219]], 12);

  let out = '<defs>' + Object.entries(P).map(([k, d]) => `<clipPath id="lp-${k}"><path d="${d}"/></clipPath>`).join('') + '</defs>';
  const fillPart = (k, fill = PAPER) => `<path d="${P[k]}" fill="${fill}"/>`;
  const inClip = (k, body) => `<g clip-path="url(#lp-${k})">${body}</g>`;

  // far legs: solid ink, a couple of dry-brush highlights so they still read as legs
  for (const k of ['farHind', 'farFore']) {
    out += fillPart(k, INK);
    const hi = k === 'farFore' ? [[[254, 200], [268, 220], [280, 242]], [[262, 198], [272, 212]]] : [[[448, 204], [460, 224], [468, 248]], [[456, 202], [464, 216]]];
    out += inClip(k, hi.map((h) => `<path d="${stroke(curve(h, 6), 1.6, 0.4)}" fill="${PAPER}" opacity=".85"/>`).join(''));
  }

  // tail (behind the body): a tapering tube, outline brushed, banded spots
  {
    const ws = tailLine.map((_, i) => 15 - 5 * (i / (tailLine.length - 1)));
    const tube = brush(tailLine, ws, 0.3, 3);
    out += `<path d="${tube}" fill="${PAPER}"/><clipPath id="lp-tail"><path d="${tube}"/></clipPath>`;
    let spots = '';
    tailLine.forEach((p, i) => {
      if (i % 4 !== 0 || i < 3) return;
      const a = tailLine[Math.max(0, i - 1)], b = tailLine[Math.min(tailLine.length - 1, i + 1)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      spots += rnd() < 0.6 ? crescent(p[0], p[1] + (rnd() - .5) * 4, 3.4 + rnd() * 1.4, ang, 1.5) : blob(p[0], p[1], 2.8 + rnd() * 1.2, ang, 1.5);
    });
    out += inClip('tail', spots);
    out += outline(tube, 2.6, { under: 0.45, breaks: false });
  }

  // torso: dense coat on the flank, lighter belly, a shoulder-blade stroke
  out += fillPart('torso');
  out += inClip('torso',
    coat([150, 100, 330, 112], { rMin: 3.2, rMax: 6.2, gap: 1.05, ang: (x) => (x < 236 ? 70 : 8), stretch: 1.35, crescents: 0.55, keep: (x, y) => !(y > 186 && rnd() < 0.75) })
    + line(curve([[226, 108], [238, 130], [242, 154], [236, 176]], 8), 2.2)
    + line(curve([[190, 120], [176, 140], [172, 164]], 6), 1.2)
    + line(curve([[384, 194], [396, 186], [404, 176]], 6), 1.4));
  out += outline(P.torso, 4);

  // near hind leg: haunch spots flowing round, shin spots small and vertical
  out += fillPart('nearHind');
  out += inClip('nearHind',
    coat([392, 120, 86, 96], { rMin: 3.2, rMax: 5.6, gap: 1.05, ang: 30, stretch: 1.25, crescents: 0.6, keep: (x, y) => y < 212 })
    + coat([408, 206, 60, 62], { rMin: 1.4, rMax: 2.8, gap: 1.15, ang: 75, stretch: 1.2, crescents: 0.25 })
    + line(curve([[430, 263], [429, 270]], 2), 1.2) + line(curve([[440, 263], [440, 271]], 2), 1.2));
  out += outline(P.nearHind, 3);

  // near front leg
  out += fillPart('nearFore');
  out += inClip('nearFore',
    coat([192, 124, 56, 80], { rMin: 2.6, rMax: 4.6, gap: 1.05, ang: 70, stretch: 1.25, crescents: 0.55, keep: (x, y) => y < 200 })
    + coat([154, 196, 90, 80], { rMin: 1.4, rMax: 3, gap: 1.15, ang: 120, stretch: 1.2, crescents: 0.25 })
    + line(curve([[164, 263], [162, 271]], 2), 1.2) + line(curve([[175, 262], [174, 271]], 2), 1.2)
    + line(curve([[238, 186], [232, 204], [226, 214]], 6), 1.4));
  out += outline(P.nearFore, 3);

  // head: tiny spots, a clean muzzle, heavy brow, almond eye, dark nose, whiskers
  out += fillPart('farEar') + outline(P.farEar, 2.4, { breaks: false });
  out += fillPart('head');
  out += inClip('head',
    coat([98, 112, 72, 84], { rMin: 1.1, rMax: 2.3, gap: 1.2, ang: 0, stretch: 1.1, crescents: 0.2, keep: (x, y) => !(x < 120 && y > 158) && !(x > 114 && x < 140 && y > 140 && y < 156) })
    + line(curve([[116, 142], [126, 138], [138, 142]], 6), 2.4)                          // brow
    + `<path d="M118 150 C123 146 130 146 134 150 C129 154 123 154 118 150 Z" fill="${INK}"/>`  // eye
    + `<circle cx="125" cy="149.4" r="1.2" fill="${PAPER}"/>`
    + line(curve([[114, 150], [108, 160], [104, 168]], 6), 1.2)                          // muzzle ridge
    + `<path d="M95 170 C99 167 105 168 107 172 C104 178 98 179 95 175 Z" fill="${INK}"/>` // nose
    + line(curve([[101, 181], [110, 186], [122, 186]], 6), 1.5)                          // mouth
    + line(curve([[108, 190], [118, 194], [130, 192]], 6), 1.1)                          // chin
    + line(curve([[152, 134], [158, 152], [156, 170], [148, 184]], 8), 1.6)              // cheek ruff
  );
  out += outline(P.head, 3.2, { under: 0.5 });
  out += [[[110, 180], [92, 190], [76, 200]], [[112, 182], [96, 196], [84, 210]], [[114, 184], [104, 200], [96, 214]]]
    .map((w) => `<path d="${stroke(curve(w, 8), 0.9, 0.2, 0.2)}" fill="${INK}"/>`).join('');  // whiskers
  out += fillPart('ear') + inClip('ear', line(curve([[152, 124], [154, 114], [159, 108]], 6), 1.6)) + outline(P.ear, 2.6, { breaks: false });

  scratch.remove();
  return out;
};
