// EXPERIMENT (branch explore/3d-map, research/3d-map.md stage A): what a plan-oblique view adds to the
// drawing. Looking at the raised terrain from the south, a ridge hides the ground behind it; the line where
// that starts is the crest silhouette a sketcher draws in a panorama. Found by a floating horizon per column.

import { brush, wobble, resample, pointInRings } from './pencil.js';

// → [{ pts: [[x, y]…] (map px, as drawn), depth }]   depth = how far (px) the hidden ground drops behind it
export function crestLines(geo, data, { step = 3, minLen = 30, minDepth = 4 } = {}) {
  const { w, h } = geo.frame, W = Math.ceil(w / step), H = Math.ceil(h / step);
  const lift = new Float32Array(W * H), inside = new Uint8Array(W * H);
  for (let k = 0; k < H; k++) for (let i = 0; i < W; i++) {
    const ll = geo.fromFlat([i * step, k * step]);
    lift[k * W + i] = geo.toMap.lift(ll);
    inside[k * W + i] = pointInRings(ll[0], ll[1], data.afghanistan) ? 1 : 0;
  }
  // per column (looking north): a crest is where the raised ground tops out and drops away behind — a local
  // maximum of the lift with at least `minDepth` px of fall on both sides within `reach` px. (True occlusion
  // only starts at ~×20 exaggeration; a sketcher draws the skyline long before that.)
  const reach = Math.round(48 / step), crests = [];
  for (let i = 0; i < W; i++) {
    const col = [];
    for (let k = 1; k < H - 1; k++) {
      const v = lift[k * W + i];
      if (!inside[k * W + i] || v < lift[(k - 1) * W + i] || v < lift[(k + 1) * W + i]) continue;
      let lo = Infinity, hi = Infinity, top = true;
      for (let d = 1; d <= reach && top; d++) {
        if (k - d >= 0) { const u = lift[(k - d) * W + i]; if (u > v) top = false; lo = Math.min(lo, u); }
        if (k + d < H) { const u = lift[(k + d) * W + i]; if (u > v) top = false; hi = Math.min(hi, u); }
      }
      const depth = v - Math.max(lo, hi);
      if (top && depth >= minDepth) col.push({ y: k * step - v, depth });
    }
    crests.push(col);
  }
  // link crest points across neighbouring columns into lines
  const lines = [], open = [];
  for (let i = 0; i < W; i++) {
    const x = i * step, used = new Set();
    for (const ln of open.splice(0)) {
      const last = ln.pts.at(-1);
      let best = -1, bd = step * 2.5;
      crests[i].forEach((c, j) => { const d = Math.abs(c.y - last[1]); if (!used.has(j) && d < bd) { bd = d; best = j; } });
      if (best >= 0) { used.add(best); ln.pts.push([x, crests[i][best].y]); ln.depth = Math.max(ln.depth, crests[i][best].depth); open.push(ln); } else lines.push(ln);
    }
    crests[i].forEach((c, j) => { if (!used.has(j)) open.push({ pts: [[x, c.y]], depth: c.depth }); });
  }
  lines.push(...open);
  return lines.filter((l) => l.pts.length * step >= minLen);
}

// pencil crest lines: heavier where more ground hides behind them, with a few short strokes falling down the near face
export function crestLayer(lines, r, { o = 0.7, hatch = true, color = 'var(--ink)' } = {}) {
  let s = '';
  for (const l of lines) {
    const pts = wobble(resample(l.pts, 4), r, 0.8);
    const k = Math.min(1, l.depth / 25);
    s += brush(pts, r, { w: 0.9 + k * 0.9, o: o * (0.45 + 0.55 * k), taperIn: 0.25, taperOut: 0.25, color });
    if (hatch) for (let t = 0; t < pts.length; t += 2 + Math.floor(r() * 3)) {
      const [x, y] = pts[t], len = 3 + k * 7 + r() * 3;
      s += brush([[x, y + 1], [x - len * 0.25, y + 1 + len]], r, { w: 0.5 + r() * 0.3, o: 0.25 + 0.3 * k, taperIn: 0.1, taperOut: 0.6, color });
    }
  }
  return `<g class="layer-crests">${s}</g>`;
}

// Inclined profiles: east–west lines across the high ground, each lifted by the terrain, drawn near → far with
// hidden-line removal (a floating horizon per screen column). Only where the ground is above `minElev`.
export function profileLines(geo, data, { gap = 16, step = 3, minElev = 1800, fullElev = 3800 } = {}) {
  const { w, h } = geo.frame, pxPerM = geo.oblique.pxPerM;
  const horizon = new Float32Array(Math.ceil(w / step) + 1).fill(Infinity);
  const lines = [];
  for (let yg = h; yg >= 0; yg -= gap) {
    let cur = null;
    const flush = () => { if (cur && cur.pts.length > 3) lines.push(cur); cur = null; };
    const row = [];
    for (let i = 0; i * step <= w; i++) {
      const ll = geo.fromFlat([i * step, yg]), m = geo.toMap.lift(ll) / pxPerM;
      const ys = yg - geo.toMap.lift(ll);
      const vis = ys < horizon[i] - 0.5 && m > minElev && pointInRings(ll[0], ll[1], data.afghanistan);
      row.push(ys);
      if (vis) { if (!cur) cur = { pts: [], elev: 0 }; cur.pts.push([i * step, ys]); cur.elev = Math.max(cur.elev, m); } else flush();
    }
    flush();
    row.forEach((ys, i) => { horizon[i] = Math.min(horizon[i], ys); });
  }
  for (const l of lines) l.k = Math.min(1, (l.elev - minElev) / (fullElev - minElev));
  return lines;
}

export function profileLayer(lines, r, { o = 0.5, color = 'var(--ink)' } = {}) {
  let s = '';
  for (const l of lines) s += brush(wobble(resample(l.pts, 4), r, 0.7), r, { w: 0.6 + l.k * 0.7, o: o * (0.35 + 0.65 * l.k), taperIn: 0.3, taperOut: 0.3, color });
  return `<g class="layer-profiles">${s}</g>`;
}
