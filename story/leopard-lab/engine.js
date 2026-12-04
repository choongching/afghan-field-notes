// Engraving engine v2: turns a tone map into vector ink.
// Lines: banknote parallel lines, or flowing streamlines that follow fur and body.
// All params are in millimetres on paper; k = mm per source pixel.
(function (root) {
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function noise1(seed) {
    const r = rng(seed), N = 512, v = new Float32Array(N);
    for (let i = 0; i < N; i++) v[i] = r() * 2 - 1;
    return function (x) {
      const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
      const a = v[((i % N) + N) % N], b = v[(((i + 1) % N) + N) % N];
      return a + (b - a) * s;
    };
  }
  const f1 = (n) => (Math.round(n * 10) / 10).toString();
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------- image helpers ----------
  function boxBlur(src, w, h, r) {
    r = Math.max(0, Math.round(r));
    if (!r) return Float32Array.from(src);
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), d = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += src[y * w + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) {
        tmp[y * w + x] = acc / d;
        acc += src[y * w + clamp(x + r + 1, 0, w - 1)] - src[y * w + clamp(x - r, 0, w - 1)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        out[y * w + x] = acc / d;
        acc += tmp[clamp(y + r + 1, 0, h - 1) * w + x] - tmp[clamp(y - r, 0, h - 1) * w + x];
      }
    }
    return out;
  }
  function gauss(src, w, h, sigma) { // three box passes ~ gaussian
    const r = Math.max(0, Math.round(sigma * 0.85));
    return boxBlur(boxBlur(boxBlur(src, w, h, r), w, h, r), w, h, r);
  }

  function sampler(src) {
    const { w, h } = src;
    function bil(arr, x, y) {
      if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 0;
      const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
      const fx = x - x0, fy = y - y0;
      const a = arr[y0 * w + x0], b = arr[y0 * w + x1], c = arr[y1 * w + x0], d = arr[y1 * w + x1];
      return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    }
    return {
      dark: (x, y) => bil(src.dark, x, y),
      form: (x, y) => bil(src.form, x, y),
      inside: (x, y) => {
        const xi = Math.round(x), yi = Math.round(y);
        if (xi < 0 || yi < 0 || xi >= w || yi >= h) return false;
        return src.mask[yi * w + xi] > 0;
      },
    };
  }

  function tone(d, p) {
    let t = (d - p.lift) * p.contrast + p.lift;
    t = clamp(t, 0, 1);
    t = Math.pow(t, p.gamma);
    return (p.floor || 0) + (1 - (p.floor || 0)) * t;
  }

  // ---------- direction field (structure tensor + body contours + global angle) ----------
  const fieldCache = new WeakMap();
  function buildField(src, p, k) {
    const key = [p.followFur, p.followBody, p.fieldSmooth, p.angle, k.toFixed(4)].join('|');
    let per = fieldCache.get(src);
    if (!per) { per = new Map(); fieldCache.set(src, per); }
    if (per.has(key)) return per.get(key);
    const { w, h } = src, n = w * h;
    const g = gauss(src.dark, w, h, 1.2);
    const J11 = new Float32Array(n), J22 = new Float32Array(n), J12 = new Float32Array(n);
    const fm = gauss(src.form, w, h, 1.5), FX = new Float32Array(n), FY = new Float32Array(n);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = (g[i + 1 - w] + 2 * g[i + 1] + g[i + 1 + w]) - (g[i - 1 - w] + 2 * g[i - 1] + g[i - 1 + w]);
      const gy = (g[i + w - 1] + 2 * g[i + w] + g[i + w + 1]) - (g[i - w - 1] + 2 * g[i - w] + g[i - w + 1]);
      J11[i] = gx * gx; J22[i] = gy * gy; J12[i] = gx * gy;
      FX[i] = fm[i + 1] - fm[i - 1]; FY[i] = fm[i + w] - fm[i - w];
    }
    const sg = Math.max(1, p.fieldSmooth / k);
    const A = gauss(J11, w, h, sg), B = gauss(J22, w, h, sg), C = gauss(J12, w, h, sg);
    let fmax = 1e-6;
    for (let i = 0; i < n; i++) fmax = Math.max(fmax, Math.hypot(FX[i], FY[i]));
    const a2 = (2 * p.angle * Math.PI) / 180, gw = 0.12 + 0.88 * (1 - Math.max(p.followFur, p.followBody));
    let X = new Float32Array(n), Y = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // fur: tangent to tone edges (minor eigenvector), weighted by coherence
      const d = A[i] - B[i], tr = A[i] + B[i] + 1e-9, coh = Math.sqrt(d * d + 4 * C[i] * C[i]) / tr;
      const phi2 = Math.atan2(2 * C[i], d) + Math.PI; // doubled angle of tangent
      // body: tangent to the smoothed body shape
      const fs = Math.hypot(FX[i], FY[i]) / fmax, psi2 = 2 * Math.atan2(FY[i], FX[i]) + Math.PI;
      X[i] = p.followFur * coh * Math.cos(phi2) + p.followBody * fs * 1.6 * Math.cos(psi2) + gw * Math.cos(a2);
      Y[i] = p.followFur * coh * Math.sin(phi2) + p.followBody * fs * 1.6 * Math.sin(psi2) + gw * Math.sin(a2);
    }
    X = gauss(X, w, h, sg * 0.6); Y = gauss(Y, w, h, sg * 0.6);
    const dx = new Float32Array(n), dy = new Float32Array(n);
    for (let i = 0; i < n; i++) { const th = 0.5 * Math.atan2(Y[i], X[i]); dx[i] = Math.cos(th); dy[i] = Math.sin(th); }
    const f = { dx, dy, w, h };
    per.set(key, f);
    return f;
  }
  function dirAt(f, x, y, perp) {
    const xi = clamp(Math.round(x), 0, f.w - 1), yi = clamp(Math.round(y), 0, f.h - 1), i = yi * f.w + xi;
    return perp ? [-f.dy[i], f.dx[i]] : [f.dx[i], f.dy[i]];
  }

  // ---------- flowing streamlines (Jobard & Lefer style, spacing follows tone) ----------
  function streamlines(S, src, field, p, k, rnd, perp, layerMin) {
    const sp = p.spacing / k;
    const dsep = (x, y) => sp * Math.max(0.45, 1 + p.toneSpacing * (0.55 - tone(S.dark(x, y), p)));
    const dtest = 0.55, step = sp * 0.33, cell = sp * 0.45;
    const gw = Math.ceil(src.w / cell) + 1, gh = Math.ceil(src.h / cell) + 1;
    const grid = new Array(gw * gh);
    const lines = [];
    const tooClose = (x, y, r, lineId, idx) => {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), R = Math.ceil(r / cell);
      for (let j = cy - R; j <= cy + R; j++) for (let i = cx - R; i <= cx + R; i++) {
        if (i < 0 || j < 0 || i >= gw || j >= gh) continue;
        const b = grid[j * gw + i]; if (!b) continue;
        for (const q of b) {
          if (q[2] === lineId && Math.abs(q[3] - idx) < (2 * sp) / step) continue;
          const ddx = q[0] - x, ddy = q[1] - y;
          if (ddx * ddx + ddy * ddy < r * r) return true;
        }
      }
      return false;
    };
    const addPts = (pts, id) => pts.forEach((pt, i) => {
      const c = Math.floor(pt[1] / cell) * gw + Math.floor(pt[0] / cell);
      (grid[c] || (grid[c] = [])).push([pt[0], pt[1], id, i]);
    });
    const ok = (x, y) => S.inside(x, y) && (layerMin <= 0 || tone(S.dark(x, y), p) > layerMin);
    function trace(x0, y0, sgn, id) {
      const pts = []; let x = x0, y = y0, pd = null;
      for (let it = 0; it < 4000; it++) {
        let d = dirAt(field, x, y, perp); if (!pd) d = [d[0] * sgn, d[1] * sgn];
        else if (d[0] * pd[0] + d[1] * pd[1] < 0) d = [-d[0], -d[1]];
        let mx = x + d[0] * step * 0.5, my = y + d[1] * step * 0.5;
        let d2 = dirAt(field, mx, my, perp); if (d2[0] * d[0] + d2[1] * d[1] < 0) d2 = [-d2[0], -d2[1]];
        const nx = x + d2[0] * step, ny = y + d2[1] * step;
        if (!ok(nx, ny)) break;
        if (tooClose(nx, ny, dsep(nx, ny) * dtest, -1, 0)) break;
        // stop curling into itself
        if (pts.length > 8) {
          let self = false; const lim = (dsep(nx, ny) * dtest) ** 2;
          for (let j = 0; j < pts.length - (2 * sp) / step; j++) { const q = pts[j]; if ((q[0] - nx) ** 2 + (q[1] - ny) ** 2 < lim) { self = true; break; } }
          if (self) break;
        }
        pts.push([nx, ny]); pd = d2; x = nx; y = ny;
      }
      return pts;
    }
    const seeds = [];
    for (let y = sp; y < src.h; y += sp * 2) for (let x = sp; x < src.w; x += sp * 2) seeds.push([x + (rnd() - 0.5) * sp, y + (rnd() - 0.5) * sp]);
    for (let i = seeds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; }
    const queue = [];
    let qi = 0, si = 0;
    while (qi < queue.length || si < seeds.length) {
      const s = qi < queue.length ? queue[qi++] : seeds[si++];
      if (!ok(s[0], s[1]) || tooClose(s[0], s[1], dsep(s[0], s[1]), -1, 0)) continue;
      const id = lines.length;
      const back = trace(s[0], s[1], -1, id).reverse(), fwd = trace(s[0], s[1], 1, id);
      const pts = back.concat([[s[0], s[1]]], fwd);
      if (pts.length * step < sp * 1.5) continue;
      addPts(pts, id); lines.push(pts);
      for (let i = 0; i < pts.length; i += 3) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const ds = dsep(pts[i][0], pts[i][1]);
        queue.push([pts[i][0] - ty * ds, pts[i][1] + tx * ds], [pts[i][0] + ty * ds, pts[i][1] - tx * ds]);
      }
    }
    return lines;
  }

  // ---------- banknote parallel lines (bent over the body) ----------
  function parallel(S, src, p, k, angleDeg, layerMin) {
    const nz = noise1(Math.round(angleDeg * 7) + 11);
    const sp = p.spacing / k, step = Math.max(0.6, sp / 3.2);
    const a = (angleDeg * Math.PI) / 180, dir = [Math.cos(a), Math.sin(a)], nrm = [-dir[1], dir[0]];
    const cx = src.w / 2, cy = src.h / 2, half = Math.hypot(src.w, src.h) / 2 + sp * 4;
    const amp = (p.flow * 2.2) / k, wob = p.wobble * sp * 0.5;
    const lines = [];
    for (let v0 = -half; v0 <= half; v0 += sp) {
      let run = [];
      for (let u = -half; u <= half; u += step) {
        let x = cx + dir[0] * u + nrm[0] * v0, y = cy + dir[1] * u + nrm[1] * v0, off = 0;
        for (let it = 0; it < 2; it++) off = -amp * S.form(x + nrm[0] * off, y + nrm[1] * off) + wob * nz(u / (sp * 9) + v0 * 0.37);
        x += nrm[0] * off; y += nrm[1] * off;
        if (!S.inside(x, y) || (layerMin > 0 && tone(S.dark(x, y), p) <= layerMin)) { if (run.length > 2) lines.push(run); run = []; continue; }
        run.push([x, y]);
      }
      if (run.length > 2) lines.push(run);
    }
    return lines;
  }

  // ---------- turning centre lines into ink ----------
  function rdp(pts, ws, tol) { // simplify, keep widths
    if (pts.length < 4) return [pts, ws];
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop(); let md = 0, mi = -1;
      const ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1], L = Math.hypot(bx - ax, by - ay) || 1e-9;
      for (let i = a + 1; i < b; i++) {
        const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L
          + Math.abs(ws[i] - (ws[a] + ws[b]) / 2) * 0.5;
        if (d > md) { md = d; mi = i; }
      }
      if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
    }
    const P = [], W = [];
    for (let i = 0; i < pts.length; i++) if (keep[i]) { P.push(pts[i]); W.push(ws[i]); }
    return [P, W];
  }
  function ribbon(pts, ws, rough, rnd, tol) {
    if (tol) [pts, ws] = rdp(pts, ws, tol);
    const n = pts.length;
    if (n < 2) return '';
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      const hw = ws[i] / 2;
      const j1 = rough ? (rnd() - 0.5) * rough : 0, j2 = rough ? (rnd() - 0.5) * rough : 0;
      L.push([pts[i][0] - dy * (hw + j1), pts[i][1] + dx * (hw + j1)]);
      R.push([pts[i][0] + dy * (hw + j2), pts[i][1] - dx * (hw + j2)]);
    }
    let s = 'M' + f1(L[0][0]) + ' ' + f1(L[0][1]);
    for (let i = 1; i < n; i++) s += 'L' + f1(L[i][0]) + ' ' + f1(L[i][1]);
    for (let i = n - 1; i >= 0; i--) s += 'L' + f1(R[i][0]) + ' ' + f1(R[i][1]);
    return s + 'Z';
  }
  function circle(x, y, r) {
    return 'M' + f1(x - r) + ' ' + f1(y) + 'a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(2 * r) + ' 0a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(-2 * r) + ' 0';
  }

  function inkLines(lines, S, p, k, layerMin, layerScale, seed, out) {
    const rnd = rng(seed), nz = noise1(seed + 3), nzw = noise1(seed + 9);
    const sp = p.spacing / k;
    const wMin = p.wMin / k, wMax = (p.wMax / k) * (1 + p.spread);
    const rough = (p.rough * 0.06) / k, tol = 0.012 / k;
    const taper = Math.max(0.001, p.taper / k), breakLen = 6 / k;
    const waveA = p.waveAmp * sp, waveL = Math.max(0.2, p.waveLen) / k;
    lines.forEach((pts, li) => {
      // arc length, normals
      const n = pts.length, arc = new Float32Array(n);
      for (let i = 1; i < n; i++) arc[i] = arc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const total = arc[n - 1];
      const P = [], W = [];
      let nextBreak = breakLen * rnd(), gap = 0;
      const flush = () => { if (P.length > 1) emit(P.splice(0), W.splice(0)); else { P.length = 0; W.length = 0; } };
      const emit = (pp, ww) => {
        if (p.lineStyle === 'hedcut') {
          // dots in light areas, growing into dashes in shadow (banknote / hedcut look)
          const per = sp * 1.05; let s0 = 0; const ar = [0];
          for (let i = 1; i < pp.length; i++) ar.push(ar[i - 1] + Math.hypot(pp[i][0] - pp[i - 1][0], pp[i][1] - pp[i - 1][1]));
          for (let c = per / 2; c < ar[ar.length - 1]; c += per) {
            let i = 0; while (i < ar.length - 1 && ar[i + 1] < c) i++;
            const t = clamp((ww[i] - wMin) / (wMax - wMin + 1e-9), 0, 1);
            const len = per * (0.1 + 0.85 * t * t);
            const wd = ww[i] * 1.15;
            if (len <= wd * 1.1) { out.push(circle(pp[i][0], pp[i][1], Math.max(wd, 0.06 / k) / 2)); continue; }
            const seg = [], sw = [];
            for (let j = 0; j < pp.length; j++) if (ar[j] >= c - len / 2 && ar[j] <= c + len / 2) { seg.push(pp[j]); sw.push(wd * Math.sin(Math.PI * clamp((ar[j] - (c - len / 2)) / len, 0.15, 0.85))); }
            if (seg.length > 1) out.push(ribbon(seg, sw, rough, rnd, 0));
            else out.push(circle(pp[i][0], pp[i][1], wd / 2));
          }
        } else if (p.lineStyle === 'intaglio') {
          // banknote engraving: light areas break into short staggered dashes, which grow into unbroken lines as the tone darkens
          const per = sp * 3.2, ph = ((li * 0.618) % 1) * per, tl = per * 0.12;
          const ar = [0];
          for (let i = 1; i < pp.length; i++) ar.push(ar[i - 1] + Math.hypot(pp[i][0] - pp[i - 1][0], pp[i][1] - pp[i - 1][1]));
          let seg = [], sw = [], sa = [];
          const put = () => {
            if (seg.length > 1) { const a0 = sa[0], a1 = sa[sa.length - 1];
              out.push(ribbon(seg, sw.map((w, j) => w * Math.sin((Math.PI / 2) * clamp(Math.min(sa[j] - a0, a1 - sa[j]) / tl, 0.3, 1))), rough, rnd, 0)); }
            seg = []; sw = []; sa = [];
          };
          for (let i = 0; i < pp.length; i++) {
            const t = clamp((ww[i] / layerScale - wMin) / (wMax - wMin + 1e-9), 0, 1);
            const f = clamp(0.22 + 1.0 * t, 0, 1);
            const phase = ((ar[i] + ph) % per) / per;
            if (f >= 0.97 || phase < f) { seg.push(pp[i]); sw.push(ww[i]); sa.push(ar[i]); } else put();
          }
          put();
        } else out.push(ribbon(pp, ww, rough, rnd, tol));
      };
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const off = (waveA ? waveA * Math.sin((arc[i] / waveL) * 2 * Math.PI + li * 0.7) : 0) + p.wobble * sp * 0.35 * nz(arc[i] / (sp * 6) + li * 1.3);
        const x = pts[i][0] - ty * off, y = pts[i][1] + tx * off;
        if (arc[i] > nextBreak) { nextBreak = arc[i] + breakLen * (0.5 + rnd()); if (rnd() < p.breaks) gap = (1.2 + rnd() * 2.5) / k; }
        if (gap > 0) { gap -= arc[i] - (i ? arc[i - 1] : 0); flush(); continue; }
        let t = tone(S.dark(x, y), p);
        t = (t - layerMin) / (1 - layerMin);
        const end = Math.min(arc[i], total - arc[i]);
        const tp = p.taper > 0 ? Math.sin((Math.PI / 2) * clamp(end / taper, 0, 1)) : 1;
        const ww = (wMin + (wMax - wMin) * clamp(t, 0, 1)) * layerScale * tp * (1 + 0.25 * p.wobble * nzw(arc[i] / (sp * 4) + li));
        if (t <= 0.02 || ww < 0.02 / k) { flush(); continue; }
        P.push([x, y]); W.push(ww);
      }
      flush();
    });
  }

  // ---------- dots ----------
  function stipple(S, src, p, k, seed, out) {
    const rnd = rng(seed);
    const r0 = (p.dotSize / 2) / k * (1 + p.spread);
    if (p.dotMode === 'screen' && p.dots > 0) {
      // classic halftone screen: dots on a rotated grid, size follows tone
      const cell = Math.max(0.2, p.dotGap) / k, a = (p.screenAngle * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
      const half = Math.hypot(src.w, src.h) / 2 + cell, cx = src.w / 2, cy = src.h / 2;
      for (let v = -half; v <= half; v += cell) for (let u = -half; u <= half; u += cell) {
        const x = cx + u * ca - v * sa, y = cy + u * sa + v * ca;
        if (!S.inside(x, y)) continue;
        const t = tone(S.dark(x, y), p) * p.dots;
        const r = (cell / 2) * Math.sqrt(t) * 1.12 * (1 + p.spread) * (1 + (rnd() - 0.5) * p.rough * 0.3);
        if (r > 0.03 / k) out.push(circle(x + (rnd() - 0.5) * p.rough * 0.04 / k, y + (rnd() - 0.5) * p.rough * 0.04 / k, r));
      }
    } else if (p.dotMode === 'lozenge' && p.dots > 0 && p.method === 'parallel') {
      // a dot in the middle of each diamond made by the two crossing line sets, only where both sets are drawn
      const sp = p.spacing / k, amp = (p.flow * 2.2) / k, cross = Math.max(0.05, p.cross);
      const a1 = (p.angle * Math.PI) / 180, a2 = ((p.angle + p.crossAngle) * Math.PI) / 180;
      const n1 = [-Math.sin(a1), Math.cos(a1)], n2 = [-Math.sin(a2), Math.cos(a2)];
      const det = n1[0] * n2[1] - n1[1] * n2[0]; if (Math.abs(det) < 1e-3) return;
      const cx = src.w / 2, cy = src.h / 2, half = Math.hypot(src.w, src.h) / 2 + sp * 4;
      const rMax = Math.min(r0 * 1.6, sp * 0.24);
      for (let A = -half + sp / 2; A <= half; A += sp) for (let Bv = -half + sp / 2; Bv <= half; Bv += sp) {
        let x = cx + (A * n2[1] - Bv * n1[1]) / det, y = cy + (n1[0] * Bv - n2[0] * A) / det;
        if (x < -sp || y < -sp || x > src.w + sp || y > src.h + sp) continue;
        for (let it = 0; it < 3; it++) { const o = amp * S.form(x, y), A2 = A - o, B2 = Bv - o; x = cx + (A2 * n2[1] - B2 * n1[1]) / det; y = cy + (n1[0] * B2 - n2[0] * A2) / det; }
        if (!S.inside(x, y)) continue;
        const t = tone(S.dark(x, y), p), q = (t - (1 - cross)) / cross;
        if (q <= 0.05) continue;
        out.push(circle(x, y, rMax * Math.sqrt(Math.min(1, q)) * p.dots));
      }
    } else if (p.dotMode !== 'off' && p.dots > 0) {
      // evenly spread ink dots (dart throwing), denser where darker
      const gapMin = Math.max(0.15, p.dotGap) / k, cell = gapMin * 0.7;
      const gw = Math.ceil(src.w / cell) + 1, gh = Math.ceil(src.h / cell) + 1, grid = new Array(gw * gh);
      const tries = Math.round(((src.w * src.h) / (gapMin * gapMin)) * 2.5);
      for (let n = 0; n < tries; n++) {
        const x = rnd() * src.w, y = rnd() * src.h;
        if (!S.inside(x, y)) continue;
        const t = tone(S.dark(x, y), p), q = Math.max(0, (t - p.dotThr) / (1 - p.dotThr));
        if (q <= 0 || rnd() > p.dots) continue;
        const md = gapMin / Math.sqrt(Math.max(q, 0.04)), R = Math.ceil(md / cell);
        const gx = Math.floor(x / cell), gy = Math.floor(y / cell); let near = false;
        for (let j = gy - R; j <= gy + R && !near; j++) for (let i = gx - R; i <= gx + R && !near; i++) {
          if (i < 0 || j < 0 || i >= gw || j >= gh) continue; const b = grid[j * gw + i]; if (!b) continue;
          for (const o of b) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 < md * md) { near = true; break; }
        }
        if (near) continue;
        (grid[gy * gw + gx] || (grid[gy * gw + gx] = [])).push([x, y]);
        out.push(circle(x, y, r0 * (0.6 + 0.8 * t) * (0.8 + 0.4 * rnd())));
      }
    }
    if (p.fuzz > 0) { // loose dots just outside the edge, like fur caught by the ink
      const cell = Math.max(0.25, p.dotGap) / k, rr = 1.1 / k;
      for (let y = 0; y < src.h; y += cell) for (let x = 0; x < src.w; x += cell) {
        const px = x + rnd() * cell, py = y + rnd() * cell;
        if (S.inside(px, py)) continue;
        let near = false;
        for (let a = 0; a < 6 && !near; a++) { const an = (a / 6) * Math.PI * 2; if (S.inside(px + Math.cos(an) * rr, py + Math.sin(an) * rr)) near = true; }
        if (near && rnd() < p.fuzz * 0.6) out.push(circle(px, py, r0 * (0.4 + 0.6 * rnd())));
      }
    }
  }

  function outline(src, p, k, seed, out) {
    if (p.outline <= 0) return;
    const rnd = rng(seed), nz = noise1(seed + 5);
    const base = (p.outline / k) * (1 + p.spread), rough = (p.rough * 0.06) / k, tol = 0.012 / k;
    for (const c of src.contours) {
      if (c.length < 3) continue;
      let run = [], ws = [], acc = 0;
      for (let i = 0; i < c.length; i++) {
        const pt = c[i];
        if (i > 0) acc += Math.hypot(pt[0] - c[i - 1][0], pt[1] - c[i - 1][1]);
        const broken = p.outlineGaps > 0 && nz((acc * k) / 7) < -1 + p.outlineGaps * 1.4;
        if (broken) { if (run.length > 2) out.push(ribbon(run, ws, rough, rnd, tol)); run = []; ws = []; continue; }
        run.push(pt); ws.push(base * (0.55 + 0.7 * (0.5 + 0.5 * nz((acc * k) / 3 + 40))));
      }
      if (run.length > 2) out.push(ribbon(run, ws, rough, rnd, tol));
    }
  }

  function wear(S, src, p, k, seed, out) {
    if (p.wear <= 0) return;
    const rnd = rng(seed), cell = 0.7 / k;
    for (let y = 0; y < src.h; y += cell) for (let x = 0; x < src.w; x += cell) {
      const px = x + rnd() * cell, py = y + rnd() * cell;
      if (!S.inside(px, py)) continue;
      if (rnd() < p.wear * 0.35) out.push(circle(px, py, (0.06 + rnd() * 0.16) / k));
    }
  }

  // returns {ink, paper} path data in source pixel units
  function engrave(src, p, k, seed) {
    const S = sampler(src), ink = [], paper = [];
    if (p.method !== 'none' && p.wMax > 0) {
      let main, cross = null;
      if (p.method === 'flow') {
        const field = buildField(src, p, k);
        main = streamlines(S, src, field, p, k, rng(seed + 1), false, 0);
        if (p.cross > 0) cross = streamlines(S, src, field, p, k, rng(seed + 2), true, 1 - p.cross);
      } else {
        main = parallel(S, src, p, k, p.angle, 0);
        if (p.cross > 0) cross = parallel(S, src, p, k, p.angle + p.crossAngle, 1 - p.cross);
      }
      inkLines(main, S, p, k, 0, 1, seed + 1, ink);
      if (cross) inkLines(cross, S, p, k, 1 - p.cross, 0.8, seed + 2, ink);
    }
    stipple(S, src, p, k, seed + 3, ink);
    outline(src, p, k, seed + 4, ink);
    wear(S, src, p, k, seed + 5, paper);
    return { ink: ink.join(''), paper: paper.join('') };
  }

  root.Engrave = { engrave, rng };
})(typeof window !== 'undefined' ? window : globalThis);
