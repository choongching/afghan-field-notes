/* Hand-drawn study — a snow leopard head and shoulders, drawn as vector paths in a bold,
 * clean line style (heavy tufted outline, drawn face, small dots on the face growing into
 * rosettes on the shoulders). Not from the kit: every curve is placed here by hand
 * (control points below), and only the spot layout is scattered, by rules, with a seed.
 * Drawing space: 600 × 700, the face's centre line at x = 300. Right-hand points are
 * mirrored for the left.
 */
(() => {
  const W = 600, H = 700, CX = 300;
  const DEF = {
    seed: 11, ink: '#14100C', paper: '#FFFFFF', bg: '#D6D7DB', withBg: true,
    outline: 6, feature: 1, whisker: 1, tuft: 1, tuftLen: 20,
    spotSize: 1, headSpot: 1, bodySpot: 1, density: 1, rosette: 0.6, ringGap: 0.32, ringFill: 0.4, elong: 1, wobble: 0.3,
    show_outline: true, show_face: true, show_spots: true, show_whiskers: true, show_fur: true, show_ears: true,
  };

  // ---------- helpers ----------
  const f1 = (n) => (Math.round(n * 10) / 10).toString();
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const mir = (pts) => pts.map(([x, y]) => [2 * CX - x, y]);
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Catmull-Rom through control points, sampled about every `step` px
  function spline(pts, closed = false, step = 3) {
    const n = pts.length, out = [], get = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2), m = Math.max(2, Math.ceil(dist(p1, p2) / step));
      for (let j = 0; j < m; j++) {
        const t = j / m, t2 = t * t, t3 = t2 * t, c = (k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
        out.push([c(0), c(1)]);
      }
    }
    if (!closed) out.push(pts[n - 1]);
    return out;
  }
  function resample(pl, step) {
    const out = [pl[0]]; let carry = 0;
    for (let i = 1; i < pl.length; i++) {
      const a = pl[i - 1], b = pl[i], d = dist(a, b); let s = step - carry;
      while (s <= d) { out.push([a[0] + (b[0] - a[0]) * s / d, a[1] + (b[1] - a[1]) * s / d]); s += step; }
      carry = d - (s - step);
    }
    return out;
  }
  // fur tufts: a backward-leaning sawtooth pushed outward where zone(p) > 0
  function tufted(pl, zone, amp, len, rnd) {
    const pts = resample(pl, 1.5), out = []; let arc = 0, k = -1, ka = 1;
    for (let i = 0; i < pts.length; i++) {
      if (i) arc += dist(pts[i], pts[i - 1]);
      const kk = Math.floor(arc / len); if (kk !== k) { k = kk; ka = 0.55 + 0.75 * rnd(); }
      const f = (arc % len) / len, sh = f < 0.74 ? Math.pow(f / 0.74, 1.6) : 1 - (f - 0.74) / 0.26;
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = dist(a, b) || 1;
      const o = amp * ka * zone(pts[i]) * sh;
      out.push([pts[i][0] + (b[1] - a[1]) / l * o, pts[i][1] - (b[0] - a[0]) / l * o]);
    }
    return out;
  }
  // filled stroke with varying width; wf(t, p) → width
  function sides(pl, wf, closed) {
    const n = pl.length, L = [0];
    for (let i = 1; i < n; i++) L[i] = L[i - 1] + dist(pl[i], pl[i - 1]);
    const tot = L[n - 1] || 1, left = [], right = [];
    for (let i = 0; i < n; i++) {
      const a = closed ? pl[(i - 1 + n) % n] : pl[Math.max(0, i - 1)], b = closed ? pl[(i + 1) % n] : pl[Math.min(n - 1, i + 1)];
      const l = dist(a, b) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = wf(L[i] / tot, pl[i]) / 2;
      left.push([pl[i][0] + nx * w, pl[i][1] + ny * w]); right.push([pl[i][0] - nx * w, pl[i][1] - ny * w]);
    }
    return [left, right];
  }
  const poly = (pts) => 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
  const taperW = (w, t0 = 0.2, t1 = 0.2) => (t) => { const a = t0 > 0 ? Math.min(1, t / t0) : 1, b = t1 > 0 ? Math.min(1, (1 - t) / t1) : 1; return w * Math.sin(Math.min(a, b) * Math.PI / 2); };
  function stroke(pl, wf) { const [l, r] = sides(pl, wf, false); return poly(l.concat(r.reverse())); }
  function ring(pl, wf) { const [l, r] = sides(pl, wf, true); return poly(l) + poly(r.reverse()); }
  const both = (fn, pts) => fn(spline(pts)) + fn(spline(mir(pts)));
  // shared with the other studies (study-*.js)
  window.StudyKit = { f1, ss, dist, rng, spline, resample, tufted, sides, poly, taperW, stroke, ring };

  // ---------- the drawing: control points (right half) ----------
  const HEAD = [[300, 114], [346, 117], [390, 129], [428, 150], [460, 180], [484, 212], [498, 246], [509, 280], [512, 312], [504, 344], [484, 372], [452, 396], [410, 415], [360, 428], [300, 434]];
  const EAR = [[420, 158], [426, 124], [444, 99], [470, 86], [497, 91], [514, 113], [519, 145], [512, 180], [496, 210], [470, 200], [440, 178]];
  const EAR_OUT = EAR.slice(0, 9), EAR_RIM = [[430, 116], [448, 96], [472, 86], [497, 91], [513, 111], [519, 138]];
  const EAR_IN = [[442, 162], [452, 130], [472, 112], [492, 116], [503, 140], [500, 172], [489, 198]];
  const EAR_TUFTS = [[[472, 192], [466, 168], [462, 146]], [[484, 192], [486, 170], [490, 150]], [[460, 188], [452, 170], [446, 156]]];
  const BODY = [[440, 380], [488, 398], [522, 430], [550, 472], [567, 522], [577, 580], [583, 640], [587, 720]];
  const LID_UP = [[324, 266], [336, 249], [358, 240], [383, 243], [402, 256]];
  const LID_LO = [[325, 268], [344, 281], [370, 282], [392, 271], [402, 257]];
  const EYE_C = [363, 261];
  const TEAR = [[329, 269], [324, 289], [320, 308], [318, 322]];
  const BRIDGE = [[318, 282], [321, 300], [326, 313]];
  const NOSE = [[300, 309], [319, 308], [335, 311], [343, 318], [339, 328], [325, 339], [310, 347], [300, 351]];
  const NOSTRIL = [[315, 331], [326, 327], [335, 325]];
  const PHILTRUM = [[300, 351], [300, 371]];
  const MOUTH = [[300, 371], [311, 380], [326, 383], [341, 380]];
  const PAD = [[360, 366], [373, 377], [373, 391], [359, 401], [336, 405], [318, 404]];
  const CHIN = [[334, 409], [317, 417], [300, 419]];
  const STRIPES = [[[403, 263], [425, 271], [446, 285], [463, 300]], [[393, 301], [418, 313], [442, 327], [461, 343]]];
  const WHISK_FROM = [[350, 362], [357, 368], [363, 375], [365, 383], [359, 391]];
  const WHISK_TO = [[555, 318], [575, 348], [582, 378], [572, 409], [548, 438]];
  const FUR = [[[331, 446], [322, 462], [307, 474]], [[352, 478], [339, 495], [318, 507]], [[340, 524], [327, 540], [308, 550]], [[372, 528], [360, 548], [344, 560]]];

  // ---------- build ----------
  function build(S) {
    const R = rng(S.seed), Rt = rng(S.seed + 101), ink = S.ink, paper = S.paper, fw = S.feature, ow = S.outline;
    const out = { body: '', bodySpots: '', fur: '', bodyLine: '', ears: '', head: '', headSpots: '', face: '', headLine: '', whiskers: '' };

    // silhouettes (tufted on the cheeks and the neck ruff)
    const headZone = ([x, y]) => x > CX ? ss(236, 262, y) * (1 - ss(386, 404, y)) : 0;
    const bodyZone = ([x, y]) => ss(398, 420, y) * (1 - ss(520, 560, y));
    const headR = tufted(spline(HEAD), headZone, 10 * S.tuft, S.tuftLen, Rt);
    const headPoly = headR.concat(mir(headR).reverse());
    const bodyR = tufted(spline(BODY), bodyZone, 12 * S.tuft, S.tuftLen * 1.2, Rt);
    const bodyPoly = bodyR.concat(mir(bodyR).reverse());

    out.body = `<path fill="${paper}" d="${poly(bodyPoly)}"/>`;
    out.bodyLine = `<path fill="${ink}" d="${stroke(bodyR, taperW(ow * 1.05, 0.08, 0))}${stroke(mir(bodyR), taperW(ow * 1.05, 0.08, 0))}"/>`;
    out.head = `<path fill="${paper}" d="${poly(headPoly)}"/>`;
    out.headLine = `<path fill="${ink}" d="${ring(headPoly, (t, p) => ow * (0.88 + 0.35 * ss(330, 430, p[1]) + 0.08 * Math.sin(t * 40)))}"/>`;

    // ears
    const earPoly = spline(EAR, true), earPolyL = mir(earPoly);
    out.ears = `<path fill="${paper}" d="${poly(earPoly)}${poly(earPolyL)}"/>` +
      `<path fill="${ink}" d="${both((p) => stroke(p, taperW(ow, 0.05, 0.05)), EAR_OUT)}${both((p) => stroke(p, taperW(ow * 2.3, 0.25, 0.3)), EAR_RIM)}${both((p) => stroke(p, taperW(2.6 * fw, 0.2, 0.3)), EAR_IN)}${EAR_TUFTS.map((t) => both((p) => stroke(p, taperW(2.2 * fw, 0.6, 0.05)), t)).join('')}"/>`;

    // face
    const eye = spline(LID_UP).concat(spline(LID_LO).reverse()), eyeL = mir(eye), [ex, ey] = EYE_C;
    const circ = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`;
    const noseR = spline(NOSE), nose = noseR.concat(mir(noseR).reverse());
    let face = `<path fill="${paper}" d="${poly(eye)}${poly(eyeL)}"/>`;
    face += `<path fill="none" stroke="${ink}" stroke-width="${f1(1.4 * fw)}" d="${circ(ex, ey, 15)}${circ(2 * CX - ex, ey, 15)}"/>`;
    face += `<path fill="${ink}" d="${circ(ex, ey, 9.5)}${circ(2 * CX - ex, ey, 9.5)}` +
      both((p) => stroke(p, taperW(7.2 * fw, 0.06, 0.3)), LID_UP) + both((p) => stroke(p, taperW(3.4 * fw, 0.1, 0.3)), LID_LO) +
      both((p) => stroke(p, taperW(4.6 * fw, 0, 0.9)), TEAR) + both((p) => stroke(p, taperW(1.8 * fw, 0.4, 0.4)), BRIDGE) +
      poly(nose) + stroke(spline(PHILTRUM), () => 2.8 * fw) + both((p) => stroke(p, taperW(3.4 * fw, 0, 0.5)), MOUTH) +
      
      STRIPES.map((s, i) => both((p) => stroke(p, taperW((5.2 - i) * fw, 0.1, 0.85)), s)).join('');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {   // whisker-pad dots
      const x = 324 + c * 9.5 + r * 4, y = 354 + r * 8.5 + c * 1.6;
      if (x < 368) face += circ(x, y, 1.9) + circ(2 * CX - x, y, 1.9);
    }
    face += `"/><path fill="${paper}" d="${both((p) => stroke(p, taperW(3.2, 0.5, 0.5)), NOSTRIL)}${circ(ex - 4, ey - 5, 2.6)}${circ(2 * CX - ex - 4, ey - 5, 2.6)}"/>`;
    out.face = face;

    // whiskers
    let wk = '';
    WHISK_FROM.forEach((a, i) => {
      const b = WHISK_TO[i], e = [a[0] + (b[0] - a[0]) * S.whisker, a[1] + (b[1] - a[1]) * S.whisker], m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2 - 10 * S.whisker];
      wk += both((p) => stroke(p, taperW(2.3 * fw, 0, 1)), [a, m, e]);
    });
    out.whiskers = `<path fill="${ink}" d="${wk}"/>`;
    out.fur = `<path fill="${ink}" d="${FUR.map((f) => both((p) => stroke(p, taperW(2.3 * fw, 0.4, 0.4)), f)).join('')}"/>`;

    // ---------- spots: scattered by rules, kept off every drawn line ----------
    const mask = (draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#000'; g.lineJoin = 'round'; draw(g); const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 3] > 8 ? 1 : 0; return m; };
    const path = (g, pts, close = true) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };
    const ell = (g, x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
    const headM = mask((g) => { path(g, headPoly); g.fill(); });
    const bodyM = mask((g) => { path(g, bodyPoly); g.fill(); });
    const block = mask((g) => {
      g.lineWidth = ow + 8; path(g, headPoly); g.stroke(); path(g, bodyR, false); g.stroke(); path(g, mir(bodyR), false); g.stroke();
      for (const s of [1, -1]) {
        const X = (x) => s > 0 ? x : 2 * CX - x;
        ell(g, X(363), 262, 46, 27); ell(g, X(330), 300, 22, 38);
        ell(g, X(440), 288, 40, 18); ell(g, X(432), 324, 38, 17);
        FUR.forEach((f) => { g.lineWidth = 10; path(g, spline(s > 0 ? f : mir(f)), false); g.stroke(); });
      }
      ell(g, CX, 360, 80, 50); ell(g, CX, 418, 48, 18); ell(g, CX, 290, 22, 50);
    });
    const ok = (x, y, r, M, not) => {
      for (let k = -1; k < 8; k++) {
        const px = Math.round(k < 0 ? x : x + Math.cos(k * Math.PI / 4) * (r + 2)), py = Math.round(k < 0 ? y : y + Math.sin(k * Math.PI / 4) * (r + 2));
        if (px < 0 || py < 0 || px >= W || py >= H) return false;
        const i = py * W + px; if (!M[i] || block[i] || (not && not[i])) return false;
      }
      return true;
    };
    const spots = [], grid = new Map(), G = 24;
    const near = (x, y, r) => {
      const gx = Math.floor(x / G), gy = Math.floor(y / G);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const s of grid.get((gx + i) + ',' + (gy + j)) || [])
        if (Math.hypot(s.x - x, s.y - y) < (s.r + r) * (s.onHead ? 1.7 : 1.35) / S.density + 4) return true;
      return false;
    };
    const sizeAt = (x, y, onHead) => {
      if (onHead) { const d = Math.hypot(x - CX, (y - 240) * 1.2); return S.spotSize * S.headSpot * (2.4 + 4.6 * ss(80, 210, d)); }
      const side = ss(60, 200, Math.abs(x - CX));
      return S.spotSize * S.bodySpot * (3.4 + 22 * side * (0.55 + 0.45 * ss(400, 560, y)));
    };
    for (let n = 0; n < 40000 && spots.length < 900; n++) {
      const x = 20 + R() * (W - 40), y = 100 + R() * (H - 100);
      const onHead = !!headM[Math.round(y) * W + Math.round(x)];
      const r = sizeAt(x, y, onHead) * (0.75 + 0.5 * R());
      if (!onHead && Math.abs(x - CX) < 85 && R() < 0.88) continue;      // pale chest: fewer spots
      if (!(onHead ? ok(x, y, r, headM) : ok(x, y, r, bodyM, headM))) continue;
      if (near(x, y, r)) continue;
      const s = { x, y, r, onHead };
      spots.push(s); const key = Math.floor(x / G) + ',' + Math.floor(y / G); (grid.get(key) || grid.set(key, []).get(key)).push(s);
    }
    const blob = (s) => {   // a solid spot or a broken rosette ring
      const dir = Math.atan2(s.y - 250, s.x - CX), e = 1 + (s.onHead ? 0.15 : 0.45) * S.elong * ss(4, 14, s.r);
      const xf = ([u, v]) => { const c = Math.cos(dir), sn = Math.sin(dir); return [s.x + u * e * c - v * sn, s.y + u * e * sn + v * c]; };
      const minRing = 26 - 16 * S.rosette;
      if (s.r < minRing) {
        const k = 7, pts = [], a0 = R() * 6.28;
        for (let i = 0; i < k; i++) { const a = a0 + i / k * Math.PI * 2, rr = s.r * (1 + S.wobble * (R() - 0.5)); pts.push(xf([Math.cos(a) * rr, Math.sin(a) * rr])); }
        return poly(spline(pts, true, 2));
      }
      let d = ''; const m = s.r > 17 ? 4 : 3, a0 = R() * 6.28, th = s.r * (0.5 + 0.12 * R());
      for (let i = 0; i < m; i++) {
        const span = (1 - S.ringGap) * Math.PI * 2 / m, a = a0 + i * Math.PI * 2 / m + (R() - 0.5) * 0.3, o = [], inn = [];
        for (let j = 0; j <= 8; j++) {
          const t = a + span * j / 8, bulge = Math.sin(j / 8 * Math.PI), ro = s.r * (1 + S.wobble * 0.3 * (R() - 0.5)), ri = ro - th * (0.55 + 0.45 * bulge);
          o.push(xf([Math.cos(t) * ro, Math.sin(t) * ro])); inn.push(xf([Math.cos(t) * ri, Math.sin(t) * ri]));
        }
        d += poly(spline(o.concat(inn.reverse()), true, 2));
      }
      if (R() < S.ringFill) { const c = xf([0, 0]); d += circ(c[0], c[1], s.r * 0.22); }
      return d;
    };
    out.headSpots = `<path fill="${ink}" clip-path="url(#clipHead)" d="${spots.filter((s) => s.onHead).map(blob).join('')}"/>`;
    out.bodySpots = `<path fill="${ink}" clip-path="url(#clipBody)" d="${spots.filter((s) => !s.onHead).map(blob).join('')}"/>`;

    const L = (id, on, body) => `<g id="${id}" inkscape:groupmode="layer" inkscape:label="${id}"${on ? '' : ' display="none"'}>${body}</g>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
      `<defs><clipPath id="clipHead"><path d="${poly(headPoly)}"/></clipPath><clipPath id="clipBody"><path d="${poly(bodyPoly)}"/></clipPath></defs>` +
      (S.withBg ? `<rect width="${W}" height="${H}" fill="${S.bg}"/>` : '') +
      L('body', true, out.body) + L('body-spots', S.show_spots, out.bodySpots) + L('chest-fur', S.show_fur, out.fur) + L('body-outline', S.show_outline, out.bodyLine) +
      L('ears', S.show_ears, out.ears) + L('head', true, out.head) + L('head-spots', S.show_spots, out.headSpots) + L('face', S.show_face, out.face) +
      L('head-outline', S.show_outline, out.headLine) + L('whiskers', S.show_whiskers, out.whiskers) + `</svg>`;
    return { svg, spots: spots.length };
  }

  const GROUPS = [
    ['Line', [['outline', 'Outline weight', 0, 16, 0.1], ['feature', 'Face line weight', 0.3, 2.5, 0.01], ['whisker', 'Whisker length', 0, 1.6, 0.01],
      ['tuft', 'Fur tufts', 0, 3, 0.01], ['tuftLen', 'Tuft spacing', 8, 50, 1]]],
    ['Spots', [['seed', 'Shuffle', 1, 999, 1], ['density', 'Density', 0.4, 2, 0.01], ['spotSize', 'Size (all)', 0.4, 2.5, 0.01], ['headSpot', 'Size on head', 0.3, 2.5, 0.01],
      ['bodySpot', 'Size on shoulders', 0.3, 2.5, 0.01], ['rosette', 'Rosettes', 0, 1, 0.01], ['ringGap', 'Rosette gaps', 0, 0.7, 0.01],
      ['ringFill', 'Dot inside rosette', 0, 1, 0.01], ['elong', 'Stretch along body', 0, 2.5, 0.01], ['wobble', 'Wobble', 0, 1, 0.01]]],
    ['Layers', [['show_outline', 'Outline', 'toggle'], ['show_face', 'Face', 'toggle'], ['show_spots', 'Spots', 'toggle'], ['show_whiskers', 'Whiskers', 'toggle'],
      ['show_fur', 'Chest fur', 'toggle'], ['show_ears', 'Ears', 'toggle']]],
    ['Colour', [['ink', 'Ink', 'colour'], ['paper', 'Fill', 'colour'], ['bg', 'Background', 'colour'], ['withBg', 'Background in export', 'toggle']]],
  ];
  const SW = { ink: ['#14100C', '#3C76A4', '#2F62A0', '#204AA0', '#22356B'], paper: ['#FFFFFF', '#EEE8D7', '#EFE7D4'], bg: ['#D6D7DB', '#FFFFFF', '#EFE7D4', '#1B1A18'] };
  const STUDIES = window.STUDIES = window.STUDIES || [];
  STUDIES.unshift({ id: 'head', name: 'Head & shoulders (bold line)', W, H, DEF, GROUPS, SW, build });

  // ---------- panel (shared by every study) ----------
  const $ = (id) => document.getElementById(id);
  let cur = null, S = null, rows = {}, pending = 0, last = null;
  const keyOf = (st) => 'leopard-study-v1-' + st.id;
  const load = (st) => { try { return { ...st.DEF, ...JSON.parse(localStorage.getItem(keyOf(st))) }; } catch { return { ...st.DEF }; } };
  function draw() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      const t0 = performance.now(); last = cur.build(S);
      $('studyArt').innerHTML = last.svg;
      $('studyStatus').textContent = `${cur.name} · ${last.spots} spots · drawn in ${(performance.now() - t0).toFixed(0)} ms`;
      localStorage.setItem(keyOf(cur), JSON.stringify(S));
    });
  }
  function set(k, v) { S[k] = v; rows[k] && rows[k].el.classList.toggle('changed', S[k] !== cur.DEF[k]); draw(); }
  function ui() {
    const panel = $('studyPanel'); panel.innerHTML = ''; rows = {};
    const DEF = cur.DEF, SW = cur.SW;
    const top = document.createElement('div'); top.className = 'group'; top.style.paddingTop = '12px';
    top.innerHTML = `<div class="sw"><button type="button" id="stShuffle" style="width:auto;height:auto;border-radius:6px;padding:5px 10px;box-shadow:none;border:1px solid #d6d3cc">New shuffle</button><button type="button" id="stReset" style="width:auto;height:auto;border-radius:6px;padding:5px 10px;box-shadow:none;border:1px solid #d6d3cc">Reset all</button></div>`;
    panel.appendChild(top);
    cur.GROUPS.forEach(([title, items]) => {
      const det = document.createElement('details'); det.open = true; det.innerHTML = `<summary>${title}</summary><div class="group"></div>`;
      const box = det.querySelector('.group');
      for (const [k, label, a, b, step] of items) {
        const row = document.createElement('div'); row.className = 'row';
        const rs = `<button type="button" class="rs" title="Back to default">↺</button>`;
        if (a === 'toggle') {
          row.classList.add('sel'); row.innerHTML = `<label for="s_${k}">${label}</label><input type="checkbox" id="s_${k}">${rs}`;
          const i = row.querySelector('input'); i.onchange = () => set(k, i.checked); rows[k] = { el: row, sync: () => { i.checked = !!S[k]; } };
        } else if (a === 'colour') {
          row.classList.add('sel');
          row.innerHTML = `<label>${label}</label><span></span>${rs}<div class="sw" style="grid-column:1/-1">${(SW[k] || []).map((h) => `<button type="button" data-hex="${h}" title="${h}" style="background:${h}"></button>`).join('')}<input type="color"><input type="text" spellcheck="false" aria-label="${label} hex"></div>`;
          const pick = row.querySelector('input[type=color]'), hex = row.querySelector('input[type=text]');
          row.querySelectorAll('.sw button').forEach((bt) => bt.onclick = () => { set(k, bt.dataset.hex); rows[k].sync(); });
          pick.oninput = () => { set(k, pick.value.toUpperCase()); rows[k].sync(); };
          hex.onchange = () => { const v = hex.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) set(k, ('#' + v.replace('#', '')).toUpperCase()); rows[k].sync(); };
          rows[k] = { el: row, sync: () => { pick.value = S[k].toLowerCase(); hex.value = S[k]; row.querySelectorAll('.sw button').forEach((bt) => bt.classList.toggle('on', bt.dataset.hex === S[k])); } };
        } else {
          row.innerHTML = `<label for="sn_${k}">${label}</label><input type="number" id="sn_${k}" step="${step}">${rs}<input type="range" min="${a}" max="${b}" step="${step}" aria-label="${label}">`;
          const num = row.querySelector('input[type=number]'), rg = row.querySelector('input[type=range]');
          const dp = String(step).includes('.') ? String(step).split('.')[1].length : 0;
          const widen = (v) => { if (v < +rg.min) rg.min = v; if (v > +rg.max) rg.max = v; };
          rg.oninput = () => { num.value = (+rg.value).toFixed(dp); set(k, +rg.value); };
          num.onchange = () => { const v = parseFloat(num.value); if (!isFinite(v)) return rows[k].sync(); widen(v); rg.value = v; set(k, v); };
          rows[k] = { el: row, sync: () => { widen(S[k]); rg.value = S[k]; num.value = (+S[k]).toFixed(dp); } };
        }
        row.querySelector('.rs').onclick = () => { S[k] = DEF[k]; rows[k].sync(); set(k, S[k]); };
        box.appendChild(row);
      }
      panel.appendChild(det);
    });
    $('stShuffle').onclick = () => { set('seed', 1 + Math.floor(Math.random() * 999)); rows.seed && rows.seed.sync(); };
    $('stReset').onclick = () => { S = { ...DEF }; syncAll(); draw(); };
    syncAll();
  }
  function syncAll() { for (const k in rows) { rows[k].sync(); rows[k].el.classList.toggle('changed', S[k] !== cur.DEF[k]); } }
  function pick(id) {
    cur = STUDIES.find((s) => s.id === id) || STUDIES[0]; S = load(cur);
    $('studyPick').value = cur.id; localStorage.setItem('leopard-study-current', cur.id);
    ui(); draw();
  }
  const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('stSvg').onclick = () => last && dl(new Blob([last.svg], { type: 'image/svg+xml' }), `leopard-${cur.id}-s${S.seed ?? S.pull}.svg`);
  $('stPng').onclick = async () => {
    if (!last) return; const img = new Image(); img.src = URL.createObjectURL(new Blob([last.svg], { type: 'image/svg+xml' })); await img.decode();
    const c = document.createElement('canvas'); c.width = (last.W || cur.W) * 4; c.height = (last.H || cur.H) * 4; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    c.toBlob((b) => dl(b, `leopard-${cur.id}-s${S.seed ?? S.pull}.png`), 'image/png');
  };

  // ---------- tabs (the other study files register first, so wait for the page) ----------
  let built = false;
  function show(tab) {
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $('kitWrap').hidden = tab !== 'kit'; $('kitBar').hidden = tab !== 'kit';
    $('studyWrap').hidden = tab !== 'study'; $('studyBar').hidden = tab !== 'study';
    if (tab === 'study' && !built) {
      built = true;
      $('studyPick').innerHTML = STUDIES.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');
      $('studyPick').onchange = (e) => pick(e.target.value);
      const want = new URLSearchParams(location.hash.slice(1)).get('d') || localStorage.getItem('leopard-study-current');
      pick(want);
    }
    history.replaceState(null, '', tab === 'study' ? '#study' : location.pathname);
  }
  document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => show(b.dataset.tab));
  addEventListener('DOMContentLoaded', () => show(location.hash.startsWith('#study') ? 'study' : 'kit'));
})();
