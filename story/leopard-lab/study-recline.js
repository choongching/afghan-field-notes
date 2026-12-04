/* Stylised study — a resting snow leopard in a flat folk-print style: one uneven inked line,
 * simple oval spots, solid shadow shapes, a moon and four-point sparkles. Drawn here by hand
 * (control points below); only the spot layout is scattered by rules, with a seed.
 * Drawing space 800 × 520. The leopard faces left, lying on a ground line at y ≈ 403,
 * head raised, eyes closed, its thick tail wrapped along the front.
 */
(() => {
  const K = window.StudyKit, { f1, ss, dist, rng, spline, sides, poly, taperW, stroke, ring } = K;
  const W = 800, H = 520;
  const DEF = {
    seed: 5, ink: '#2B1631', fill: '#CDC5E6', bg: '#CDC5E6', withBg: true,
    outline: 4.6, lineVar: 0.3, feature: 1, tail: 1, headSize: 1.2,
    spotSize: 1, density: 1, headSpot: 1, tailSpots: 1, wobble: 0.25,
    shadow: 1, jag: 1,
    moon: true, moonSize: 36, moonPhase: 0, sparkles: true, sparkSize: 1,
    show_outline: true, show_lines: true, show_face: true, show_spots: true, show_shadows: true, show_tail: true,
  };

  // ---------- the drawing (all hand-placed) ----------
  const OUT = [
    [146, 176], [151, 160], [165, 145], [186, 132], [210, 123],                  // nose → forehead → crown
    [226, 121], [231, 103], [243, 94], [256, 98], [263, 113], [263, 127],       // ear
    [273, 142], [287, 168], [307, 201], [336, 228],                             // back of head, nape
    [374, 246], [422, 254], [472, 252], [518, 244],                             // back
    [560, 246], [598, 261], [629, 287], [645, 322], [641, 358], [625, 384], [604, 399], // hip, rump, back of hind leg
    [540, 403], [440, 404], [330, 404], [250, 403],                             // along the ground
    [190, 404], [140, 404], [114, 401], [104, 392], [107, 381], [123, 373],      // front paw
    [152, 371], [184, 369], [208, 359], [216, 330], [214, 292], [206, 258],      // forearm, chest
    [194, 234], [180, 216], [166, 206], [157, 199], [150, 191],                 // throat, chin
  ];
  const THIGH = [[542, 255], [513, 282], [495, 318], [493, 352], [506, 378], [530, 393]];
  const HIND_FOOT = [[552, 390], [512, 385], [474, 385], [448, 390]];
  const HIND_TOES = [[[452, 389], [446, 396], [450, 403]], [[466, 386], [462, 395], [465, 403]]];
  const ELBOW = [[272, 403], [263, 386], [247, 375], [226, 371]];
  const SHOULDER = [[322, 238], [303, 264], [294, 300], [297, 330]];
  const FRONT_TOES = [[[107, 388], [119, 389]], [[109, 396], [121, 397]]];
  const EYE0 = [[185, 150], [192, 156], [202, 157], [211, 152]];
  const LASH0 = [[211, 152], [216, 148]];
  const NOSE0 = [[143, 170], [156, 169], [157, 177], [149, 183], [142, 179]];
  const MOUTH0 = [[151, 192], [161, 196], [173, 195], [178, 191]];
  const EAR_IN0 = [[234, 118], [240, 105], [251, 102], [257, 113], [256, 124]];
  const TAIL = [[632, 338], [660, 368], [668, 402], [648, 428], [602, 441], [522, 447], [440, 447], [360, 445], [298, 441], [252, 434], [226, 424], [214, 412]];
  const MUZZLE_DOTS0 = [[163, 183], [169, 186], [167, 179]];
  const SPARKS = [[96, 250, 13], [705, 150, 12], [730, 300, 14], [565, 112, 9], [330, 82, 10]];

  function build(S) {
    // head size: the head's points scale about the base of the neck
    const PIV = [262, 232], hs = (pts) => pts.map(([x, y]) => [PIV[0] + (x - PIV[0]) * S.headSize, PIV[1] + (y - PIV[1]) * S.headSize]);
    const out = hs(OUT.slice(0, 13)).concat(OUT.slice(13, OUT.length - 5), hs(OUT.slice(-5)));
    const EYE = hs(EYE0), LASH = hs(LASH0), NOSE = hs(NOSE0), MOUTH = hs(MOUTH0), EAR_IN = hs(EAR_IN0), MUZZLE_DOTS = hs(MUZZLE_DOTS0);
    const R = rng(S.seed), Rn = rng(S.seed + 77), ink = S.ink, fill = S.fill, ow = S.outline, fw = S.feature;
    // hand-inked width: wavers along each line
    const ph = [Rn() * 6.28, Rn() * 6.28, Rn() * 6.28];
    const wav = (w, t0 = 0, t1 = 0) => { const tp = taperW(1, t0, t1), k = Rn() * 50; return (t, p) => w * tp(t) * (1 + S.lineVar * (0.6 * Math.sin(t * 9 + ph[0] + k) + 0.4 * Math.sin(t * 23 + ph[1] + k))); };
    const ringWav = (w) => (t, p) => w * (1 + S.lineVar * (0.55 * Math.sin(t * 31 + ph[0]) + 0.3 * Math.sin(t * 71 + ph[1]) + 0.15 * Math.sin(t * 137 + ph[2])));
    const circ = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`;

    const body = spline(out, true, 2);
    // tail: a thick tube with a rounded, dark tip
    const tc = spline(TAIL, false, 2), tw = (t) => S.tail * (34 - 8 * t);
    const [tl, tr] = sides(tc, tw, false), tailPoly = tl.concat(tr.slice().reverse());
    const tipFrom = Math.floor(tc.length * 0.86), [tipL, tipR] = [tl.slice(tipFrom), tr.slice(tipFrom)];

    // shadows: belly shadow with a furry top edge, and a ground shadow under the tail
    const belly = [];
    for (let x = 278, i = 0; x <= 440; x += 9, i++) { const e = Math.sin((x - 278) / 162 * Math.PI); belly.push([x, 403 - 20 * Math.pow(e, 0.6) + (i % 2 ? -1 : 1) * 4 * S.jag * e]); }
    belly.push([440, 404], [278, 404]);
    const chest = [[322, 238], [303, 264], [294, 300], [297, 330], [304, 352]];   // follows the shoulder line…
    for (let i = 0, n = 10; i <= n; i++) { const t = i / n, y = 350 - t * 100; chest.push([286 - 22 * Math.sin(t * Math.PI) + (i % 2 ? 5 : -2) * S.jag, y]); }   // …back up with a furry edge

    // ---------- spots ----------
    const mask = (draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#000'; g.lineJoin = g.lineCap = 'round'; draw(g); const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) m[i] = d[i * 4 + 3] > 8 ? 1 : 0; return m; };
    const path = (g, pts, close = true) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };
    const bodyM = mask((g) => { path(g, body); g.fill(); });
    const tailM = mask((g) => { path(g, tailPoly); g.fill(); });
    const block = mask((g) => {
      g.lineWidth = ow + 9; path(g, body); g.stroke();
      g.lineWidth = 11; for (const l of [THIGH, HIND_FOOT, ELBOW, SHOULDER, EAR_IN]) { path(g, spline(l), false); g.stroke(); }
      if (S.show_shadows && S.shadow > 0) { path(g, belly); g.fill(); g.stroke(); path(g, chest); g.fill(); g.stroke(); }
      { const [fx, fy] = hs([[172, 172]])[0]; g.beginPath(); g.ellipse(fx, fy, 40 * S.headSize, 34 * S.headSize, 0, 0, 7); g.fill(); }   // face kept clear
      g.beginPath(); g.ellipse(140, 386, 42, 22, 0, 0, 7); g.fill();            // front paw
      g.beginPath(); g.ellipse(470, 395, 40, 14, 0, 0, 7); g.fill();            // hind paw
      g.lineWidth = 8; path(g, tailPoly); g.fill(); g.stroke();                   // under the tail
    });
    const sizeAt = (x, y) => {
      const head = 1 - ss(250, 300, x + (y - 150) * 0.3) * ss(180, 220, y);
      const leg = ss(340, 395, y) * (x < 300 ? 1 : 0.6);
      const r = 6.4 - 2 * leg;
      return S.spotSize * (head > 0.5 && x < 300 && y < 240 ? 2.8 * S.headSpot : r);
    };
    const spots = [];
    const ok = (x, y, r) => {
      for (let k = -1; k < 8; k++) {
        const px = Math.round(k < 0 ? x : x + Math.cos(k * Math.PI / 4) * (r + 2)), py = Math.round(k < 0 ? y : y + Math.sin(k * Math.PI / 4) * (r + 2));
        if (px < 0 || py < 0 || px >= W || py >= H) return false;
        const i = py * W + px; if (!bodyM[i] || block[i]) return false;
      }
      return true;
    };
    for (let n = 0; n < 30000 && spots.length < 400; n++) {
      const x = 100 + R() * 560, y = 90 + R() * 320, r = sizeAt(x, y) * (0.8 + 0.4 * R());
      if (!ok(x, y, r)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < (s.r + r) * 2.1 / S.density + 4)) continue;
      spots.push({ x, y, r });
    }
    const oval = (x, y, r, rot, e) => {
      const pts = [];
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, rr = r * (1 + S.wobble * (R() - 0.5)); const u = Math.cos(a) * rr * e, v = Math.sin(a) * rr / e; pts.push([x + u * Math.cos(rot) - v * Math.sin(rot), y + u * Math.sin(rot) + v * Math.cos(rot)]); }
      return poly(spline(pts, true, 1.5));
    };
    let spotD = spots.map((s) => oval(s.x, s.y, s.r, (R() - 0.5) * 0.8, 1.15 + 0.2 * R())).join('');
    // tail spots: a loose double row along the tube, before the dark tip
    let tailD = '';
    for (let i = 10, k = 0; i < tipFrom - 12; i += Math.round(30 / Math.max(0.3, S.density)), k++) {
      const p = tc[i], q = tc[Math.min(tc.length - 1, i + 2)], l = dist(p, q) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, off = (k % 2 ? 1 : -1) * 7 * S.tail;
      tailD += oval(p[0] + nx * off, p[1] + ny * off, 4.4 * S.spotSize * S.tailSpots, Math.atan2(q[1] - p[1], q[0] - p[0]), 1.3);
    }

    // ---------- decor ----------
    let decor = '';
    if (S.moon) {
      const mx = 420, my = 118, mr = S.moonSize;
      decor += S.moonPhase > 0.01
        ? `<path fill="${ink}" fill-rule="evenodd" d="${circ(mx, my, mr)}${circ(mx + mr * 2 * S.moonPhase * 0.75, my - mr * 0.25 * S.moonPhase, mr * (1 - 0.05 * S.moonPhase))}"/>`
        : `<path fill="${ink}" d="${circ(mx, my, mr)}"/>`;
    }
    if (S.sparkles) {
      const star = (x, y, r) => { const q = r * 0.16; return `M${f1(x)} ${f1(y - r)}Q${f1(x + q)} ${f1(y - q)} ${f1(x + r)} ${f1(y)}Q${f1(x + q)} ${f1(y + q)} ${f1(x)} ${f1(y + r)}Q${f1(x - q)} ${f1(y + q)} ${f1(x - r)} ${f1(y)}Q${f1(x - q)} ${f1(y - q)} ${f1(x)} ${f1(y - r)}Z`; };
      decor += `<path fill="${ink}" d="${SPARKS.map(([x, y, r]) => star(x, y, r * S.sparkSize)).join('')}"/>`;
    }

    // ---------- assemble ----------
    const lines = [
      stroke(spline(THIGH), wav(ow * 0.85, 0.05, 0.25)), stroke(spline(HIND_FOOT), wav(ow * 0.8, 0.1, 0.3)),
      ...HIND_TOES.map((t) => stroke(spline(t), wav(ow * 0.55, 0.2, 0.4))), stroke(spline(ELBOW), wav(ow * 0.8, 0, 0.35)),
      stroke(spline(SHOULDER), wav(ow * 0.6, 0.3, 0.4)), ...FRONT_TOES.map((t) => stroke(spline(t), wav(ow * 0.5, 0.3, 0.3))),
    ].join('');
    const face = [
      stroke(spline(EYE), wav(3.4 * fw, 0.2, 0.15)), stroke(spline(LASH), wav(2.2 * fw, 0, 0.8)), poly(spline(NOSE, true, 1.5)),
      stroke(spline(MOUTH), wav(2.6 * fw, 0.1, 0.5)), stroke(spline(EAR_IN), wav(2.4 * fw, 0.3, 0.3)),
      ...MUZZLE_DOTS.map(([x, y]) => circ(x, y, 1.7 * fw)),
    ].join('');
    const L = (id, on, inner) => `<g id="${id}" inkscape:groupmode="layer" inkscape:label="${id}"${on ? '' : ' display="none"'}>${inner}</g>`;
    const shadows = S.shadow > 0 ? `<g opacity="${Math.min(1, S.shadow)}"><path fill="${ink}" clip-path="url(#clipBody)" d="${poly(belly)}${poly(chest)}"/></g>` : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
      `<defs><clipPath id="clipBody"><path d="${poly(body)}"/></clipPath></defs>` +
      (S.withBg ? `<rect width="${W}" height="${H}" fill="${S.bg}"/>` : '') +
      L('decor', true, decor) +
      L('body', true, `<path fill="${fill}" d="${poly(body)}"/>`) +
      L('shadows', S.show_shadows, shadows) +
      L('spots', S.show_spots, `<path fill="${ink}" d="${spotD}"/>`) +
      L('lines', S.show_lines, `<path fill="${ink}" d="${lines}"/>`) +
      L('outline', S.show_outline, `<path fill="${ink}" d="${ring(body, ringWav(ow))}"/>`) +
      L('face', S.show_face, `<path fill="${ink}" d="${face}"/>`) +
      L('tail', S.show_tail,
        `<path fill="${fill}" d="${poly(tailPoly)}"/>` +
        `<path fill="${ink}" d="${tailD}${poly(tipL.concat(tipR.slice().reverse()))}${stroke(tl, wav(ow, 0.02, 0))}${stroke(tr, wav(ow, 0.02, 0))}${circ(tc[tc.length - 1][0], tc[tc.length - 1][1], tw(1) / 2 + ow / 2)}"/>`) +
      `</svg>`;
    return { svg, spots: spots.length };
  }

  const GROUPS = [
    ['Line', [['outline', 'Line weight', 0, 12, 0.1], ['lineVar', 'Hand wobble in line', 0, 0.8, 0.01], ['feature', 'Face line weight', 0.3, 2.5, 0.01], ['headSize', 'Head size', 0.8, 1.6, 0.01], ['tail', 'Tail thickness', 0.5, 1.6, 0.01]]],
    ['Spots', [['seed', 'Shuffle', 1, 999, 1], ['density', 'Density', 0.4, 2.5, 0.01], ['spotSize', 'Size', 0.4, 2.5, 0.01], ['headSpot', 'Size on head', 0, 2.5, 0.01],
      ['tailSpots', 'Size on tail', 0, 2.5, 0.01], ['wobble', 'Wobble', 0, 1, 0.01]]],
    ['Shadows', [['shadow', 'Strength', 0, 1, 0.01], ['jag', 'Fur edge', 0, 3, 0.01]]],
    ['Moon & sparkles', [['moon', 'Moon', 'toggle'], ['moonSize', 'Moon size', 10, 80, 1], ['moonPhase', 'Crescent', 0, 1, 0.01], ['sparkles', 'Sparkles', 'toggle'], ['sparkSize', 'Sparkle size', 0.3, 2.5, 0.01]]],
    ['Layers', [['show_outline', 'Outline', 'toggle'], ['show_lines', 'Inner lines', 'toggle'], ['show_face', 'Face', 'toggle'], ['show_spots', 'Spots', 'toggle'],
      ['show_shadows', 'Shadows', 'toggle'], ['show_tail', 'Tail', 'toggle']]],
    ['Colour', [['ink', 'Ink', 'colour'], ['fill', 'Body fill', 'colour'], ['bg', 'Background', 'colour'], ['withBg', 'Background in export', 'toggle']]],
  ];
  const SW = {
    ink: ['#2B1631', '#14100C', '#3C76A4', '#22356B', '#7A2E2A'],
    fill: ['#CDC5E6', '#EFE7D4', '#FFFFFF', '#D7E3EE'],
    bg: ['#CDC5E6', '#EFE7D4', '#FFFFFF', '#D7E3EE', '#1B1A18'],
  };
  (window.STUDIES = window.STUDIES || []).push({ id: 'recline', name: 'Resting, stylised (folk print)', W, H, DEF, GROUPS, SW, build });
})();
