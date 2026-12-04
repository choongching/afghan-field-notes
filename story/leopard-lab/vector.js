// Clean vector renderer for the leopard lab (new; the kit's engine.js is untouched).
// Turns a kit shape into a crisp, flat drawing: solid smooth spots traced from the tone map,
// optional hollow rosettes, and one clean even outline. No hatching, no dots.
//
//   Vector.draw(src, p, k) → { fill, stroke, strokeW, inner, innerW }   (path data in source px)
//   p: vThr spot threshold · vRing rosette ring width px · vRingMin smallest hole px² · vSplit px · vBlur softness px · vMin smallest speck px²
//      vSmooth edge smoothing passes · vInset keep spots off the outline px · vOutline mm
//      vLocal local-spot mix 0–1 · vLocalR its neighbourhood px
//      vInner body contour line mm (0 = off) · vGrow grow/shrink spots px
(function (root) {
  const f1 = (n) => (Math.round(n * 10) / 10).toString();

  function blur(a, w, h, r) {
    r = Math.round(r); if (r <= 0) return Float32Array.from(a);
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), d = 2 * r + 1;
    for (let pass = 0; pass < 2; pass++) {
      const src = pass ? out.slice() : a;
      for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += src[y * w + Math.min(w - 1, Math.max(0, x))];
        for (let x = 0; x < w; x++) { tmp[y * w + x] = s / d; s += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
        for (let y = 0; y < h; y++) { out[y * w + x] = s / d; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
    }
    return out;
  }
  // shrink the mask by n px (keeps spots a little inside the outline)
  function erode(m, w, h, n) {
    let a = Uint8Array.from(m);
    for (let i = 0; i < n; i++) {
      const b = new Uint8Array(w * h);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const j = y * w + x; b[j] = a[j] && a[j - 1] && a[j + 1] && a[j - w] && a[j + w] ? 1 : 0; }
      a = b;
    }
    return a;
  }

  // marching squares: closed iso-contours of field f at level L (field padded with 0 outside)
  function isolines(f, w, h, L) {
    const W = w + 2, H = h + 2, g = new Float32Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[(y + 1) * W + x + 1] = f[y * w + x];
    // segments are linked by the grid edge they cross (exact), not by rounded coordinates
    const segs = new Map(); // start edge → [end edge, start pt, end pt]
    const pt = (x0, y0, x1, y1) => { const a = g[y0 * W + x0], b = g[y1 * W + x1], t = Math.min(1, Math.max(0, (L - a) / ((b - a) || 1e-6))); return [x0 + (x1 - x0) * t - 1, y0 + (y1 - y0) * t - 1]; };
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const tl = g[y * W + x] > L, tr = g[y * W + x + 1] > L, br = g[(y + 1) * W + x + 1] > L, bl = g[(y + 1) * W + x] > L;
      const c = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
      if (c === 0 || c === 15) continue;
      const E = { T: ['h' + (y * W + x), () => pt(x, y, x + 1, y)], B: ['h' + ((y + 1) * W + x), () => pt(x, y + 1, x + 1, y + 1)],
                  L: ['v' + (y * W + x), () => pt(x, y, x, y + 1)], R: ['v' + (y * W + x + 1), () => pt(x + 1, y, x + 1, y + 1)] };
      const add = (a, b) => { segs.set(E[a][0], [E[b][0], E[a][1](), E[b][1]()]); };
      const mid = () => (g[y * W + x] + g[y * W + x + 1] + g[(y + 1) * W + x] + g[(y + 1) * W + x + 1]) / 4 > L;
      // oriented so the inside (above L) is always on the same side
      switch (c) {
        case 1: add('L', 'B'); break; case 2: add('B', 'R'); break; case 3: add('L', 'R'); break;
        case 4: add('R', 'T'); break; case 6: add('B', 'T'); break; case 7: add('L', 'T'); break;
        case 8: add('T', 'L'); break; case 9: add('T', 'B'); break; case 11: add('T', 'R'); break;
        case 12: add('R', 'L'); break; case 13: add('R', 'B'); break; case 14: add('B', 'L'); break;
        case 5: if (mid()) { add('L', 'T'); add('R', 'B'); } else { add('L', 'B'); add('R', 'T'); } break;
        case 10: if (mid()) { add('B', 'L'); add('T', 'R'); } else { add('T', 'L'); add('B', 'R'); } break;
      }
    }
    const loops = [];
    while (segs.size) {
      const [k0, s0] = segs.entries().next().value; segs.delete(k0);
      const loop = [s0[1]]; let k = s0[0], p = s0[2];
      while (k !== k0 && segs.has(k)) { loop.push(p); const s = segs.get(k); segs.delete(k); k = s[0]; p = s[2]; }
      if (loop.length > 2) loops.push(loop);
    }
    return loops;
  }
  const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  function chaikin(P, n) {
    for (let k = 0; k < n; k++) {
      const out = [];
      for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; out.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); }
      P = out;
    }
    return P;
  }
  // drop points closer than d to the last kept one (smaller files, same look)
  const thin = (P, d) => P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) >= d || (P[i - 1] = P[i - 1], false));
  const toPath = (loops) => loops.map((P) => 'M' + P.map((p) => f1(p[0]) + ' ' + f1(p[1])).join(' L') + 'Z').join('');

  function draw(src, p, k) {
    const { w, h } = src;
    const inside = erode(src.mask, w, h, Math.max(0, Math.round(p.vInset)));
    let t = blur(src.dark, w, h, p.vBlur);
    if (p.vLocal > 0) {   // local spots: compare each pixel to its neighbourhood, so big dark patches split into spots
      const bg = blur(t, w, h, p.vLocalR || 6), lt = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) lt[i] = t[i] * (1 - p.vLocal) + Math.min(1, Math.max(0, 0.5 + (t[i] - bg[i]) * 2.5)) * p.vLocal;
      t = lt;
    }
    // grow (+) or shrink (−) spots by shifting the threshold
    const thr = Math.min(0.98, Math.max(0.02, p.vThr - p.vGrow * 0.03));
    const keep = (loops, minA) => loops.filter((P) => Math.abs(area(P)) >= minA).map((P) => chaikin(P, Math.round(p.vSmooth)));
    let field = new Float32Array(w * h), level = thr;
    for (let i = 0; i < w * h; i++) field[i] = inside[i] ? t[i] : 0;
    if (p.vSplit > 0) {   // split: shrink spots, drop the thin necks, grow them back round
      const r = Math.round(p.vSplit), bin = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) bin[i] = field[i] > thr ? 1 : 0;
      const sm = blur(bin, w, h, r), core = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) core[i] = sm[i] > 0.82 ? 1 : 0;
      field = blur(core, w, h, r); level = 0.16;
      for (let i = 0; i < w * h; i++) if (!inside[i]) field[i] = 0;
    }
    const spots = keep(isolines(field, w, h, level), p.vMin);
    let holes = [];
    if (p.vRing > 0) {    // rosettes: a hole = the spot shrunk by the ring width; only spots big enough get one
      const bin = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) bin[i] = field[i] > level ? 1 : 0;
      holes = keep(isolines(blur(bin, w, h, p.vRing), w, h, 0.97), p.vRingMin);
    }
    const loops = spots.concat(holes);
    const outline = (src.contours || []).map((C) => chaikin(C, 1));
    const res = { fill: toPath(loops), stroke: p.vOutline > 0 ? toPath(outline) : '', strokeW: p.vOutline / k, inner: '', innerW: p.vInner / k };
    if (p.vInner > 0) {   // a soft inner contour from the body-shape map: suggests shoulder and haunch
      const form = blur(src.form, w, h, 2), ff = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) ff[i] = inside[i] ? form[i] : 0;
      res.inner = toPath(keep(isolines(ff, w, h, 0.42), 40)).replace(/Z/g, '');
    }
    return res;
  }
  root.Vector = { draw };
})(typeof window !== 'undefined' ? window : globalThis);
