/* Tone plates for the opening print. Each layer is painted twice, as hidden SVG:
 *   tone   — how much ink (black = solid ink, white = bare paper), with coverage in alpha
 *   relief — a soft height map (white = high) that bends the engraved lines over the form
 * The engraver (engrave.js) turns them into lines. Nothing here is ever shown directly.
 * All coordinates are stamp units: the stamp is 600 × 860, the arch window's centre (300,450).
 */
window.buildPlates = (() => {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const jit = (v, a) => v + (rnd() - 0.5) * 2 * a;
  const T = (t) => { const v = Math.round(255 * (1 - t)); return `rgb(${v},${v},${v})`; }; // tone → grey
  const R = (h) => { const v = Math.round(255 * h); return `rgb(${v},${v},${v})`; };       // relief → grey
  const f1 = (n) => n.toFixed(1);

  /* ---------------- sky ---------------- */
  function sky() {
    const d = { x: -900, y: -900, w: 2400, h: 1420, res: 0.5 };
    let tone = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0.55" stop-color="${T(.42)}"/><stop offset="0.93" stop-color="${T(.14)}"/></linearGradient>
      <filter id="b"><feGaussianBlur stdDeviation="14"/></filter></defs>
      <rect x="-900" y="-900" width="2400" height="1420" fill="url(#g)"/><g filter="url(#b)">`;
    let rel = `<rect x="-900" y="-900" width="2400" height="1420" fill="${R(.5)}"/><g filter="url(#b)">`;
    for (const [cx, cy, rx] of [[120, 210, 120], [470, 180, 90], [-200, 240, 150], [800, 230, 140], [300, 120, 60]]) {
      tone += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * .28}" fill="${T(.03)}"/>`;
      rel += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * .3}" fill="${R(.95)}"/>`;
    }
    return { d, tone: tone + '</g>', relief: rel + '</g>', pitch: 4.4, bend: 1.4 };
  }

  /* ---------------- mountain ranges: jagged massifs, lit and shadowed by slope, snow above a line ---------------- */
  function range() {
    const d = { x: -900, y: 100, w: 2400, h: 440, res: 1.2 };
    let tone = '', rel = `<defs><filter id="b"><feGaussianBlur stdDeviation="5"/></filter></defs><rect x="-900" y="100" width="2400" height="440" fill="${R(.2)}"/><g filter="url(#b)">`;
    // a ridge line by midpoint displacement: many small peaks, not one triangle
    const ridgeLine = (x0, x1, base, amp, rough) => {
      let pts = [[x0, base], [x0 + (x1 - x0) * (0.3 + rnd() * 0.4), base - amp], [x1, base]];
      for (let pass = 0, k = amp * rough; pass < 6; pass++, k *= 0.55) {
        const out = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
          out.push([(ax + bx) / 2 + jit(0, (bx - ax) * 0.08), (ay + by) / 2 + jit(0, k)], [bx, by]);
        }
        pts = out;
      }
      return pts.map(([x, y]) => [x, Math.min(y, base)]);
    };
    const massif = (x0, x1, base, amp, lit, dark, snowAt, id) => {
      const pts = ridgeLine(x0, x1, base, amp, 0.45);
      const poly = pts.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' ');
      tone += `<clipPath id="m${id}"><polygon points="${poly}"/></clipPath>`;
      tone += `<polygon points="${poly}" fill="${T(lit)}"/>`;
      // every falling stretch of the ridge (going right) is a shadowed face, dropped to the base
      let g = `<g clip-path="url(#m${id})">`;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        if (by > ay) g += `<polygon points="${f1(ax)},${f1(ay)} ${f1(bx + 1)},${f1(by)} ${f1(bx + (base - by) * 0.35)},${base} ${f1(ax + (base - ay) * 0.22)},${base}" fill="${T(dark)}"/>`;
      }
      // snow above the snow line, with a ragged lower edge
      const sy = base - amp * snowAt;
      let snow = `M${x0} ${sy}`;
      for (let x = x0; x <= x1; x += 6) snow += ` L${x} ${f1(sy + jit(0, 7) + Math.sin(x / 9) * 5)}`;
      g += `<path d="${snow} L${x1} ${base - amp * 2} L${x0} ${base - amp * 2} Z" fill="${T(.03)}"/>`;
      // a few dark rock ribs in the snow
      for (let i = 2; i < pts.length - 2; i += 3) if (pts[i][1] < sy && rnd() < .5) g += `<path d="M${f1(pts[i][0])} ${f1(pts[i][1])} l${f1(6 + rnd() * 8)} ${f1(14 + rnd() * 18)}" stroke="${T(.85)}" stroke-width="1.6"/>`;
      tone += g + '</g>';
      tone += `<polyline points="${poly}" fill="none" stroke="${T(1)}" stroke-width="1.1" stroke-linejoin="round"/>`;
      rel += `<polygon points="${poly}" fill="${R(.9)}"/>`;
    };
    // far range: pale and high; near range: darker, lower
    let k = 0;
    for (let x = -900; x < 1500; x += 260 + rnd() * 120) massif(x, x + 380 + rnd() * 160, 390, 150 + rnd() * 90, .14, .4, .55, k++);
    for (let x = -950; x < 1500; x += 170 + rnd() * 90) massif(x, x + 260 + rnd() * 110, 440, 70 + rnd() * 70, .26, .72, .7, k++);
    tone += `<rect x="-900" y="436" width="2400" height="104" fill="${T(.55)}"/>`;
    return { d, tone, relief: rel + '</g>', pitch: 4.4, bend: 1.0 };
  }

  /* ---------------- the town on its hill, the fields below ---------------- */
  function town() {
    const d = { x: -900, y: 330, w: 2400, h: 470, res: 1.6 };
    let tone = '', rel = `<defs><filter id="b"><feGaussianBlur stdDeviation="7"/></filter></defs><g filter="url(#b)">`;
    // terraced fields: wavy bands, alternately dark and light
    const band = (y, amp, k) => { let p = `M-900 ${y}`; for (let x = -900; x <= 1500; x += 50) p += ` Q${x + 25} ${f1(y - amp * Math.sin((x + k) / 120))} ${x + 50} ${y}`; return p; };
    for (let i = 0; i < 9; i++) {
      const y = 442 + i * 20 + i * i * 1.6, amp = 7 + i;
      tone += `<path d="${band(y, amp, i * 37)} L1500 800 L-900 800 Z" fill="${T(i % 2 ? .2 : .62)}"/>`;
      tone += `<path d="${band(y, amp, i * 37)}" fill="none" stroke="${T(1)}" stroke-width="1"/>`;
      rel += `<path d="${band(y, amp, i * 37)} L1500 800 L-900 800 Z" fill="${R(i % 2 ? .3 : .75)}"/>`;
    }
    // the hill
    const hill = 'M170 452 C220 376 290 352 330 354 C380 356 430 392 476 452 Z';
    tone += `<path d="${hill}" fill="${T(.5)}"/><path d="M330 354 C380 356 430 392 476 452 L380 452 C380 410 360 380 330 354 Z" fill="${T(.78)}"/>`;
    tone += `<path d="${hill.replace(' Z', '')}" fill="none" stroke="${T(1)}" stroke-width="1.2"/>`;
    rel += `<path d="${hill}" fill="${R(.9)}"/>`;
    // flat-roofed mud houses stepping down the hill: lit front, shadowed side, dark doors
    const ground = (x) => 357 + ((x - 325) / 130) ** 2 * 80;
    const houses = [];
    for (let row = 0; row < 3; row++) for (let x = 210 + row * 14; x < 445 - row * 12; x += 17 + rnd() * 12) houses.push([jit(x, 3), row]);
    houses.sort((a, b) => a[1] - b[1]);
    for (const [x, row] of houses) {
      const w = 13 + rnd() * 9, h = 9 + rnd() * 9, sw = 4 + rnd() * 3;
      const by = ground(x + w / 2) + row * 11 + 4, ty = by - h;
      tone += `<path d="M${f1(x + w)} ${f1(ty)} l${f1(sw)} ${f1(-sw * .55)} v${f1(h)} l${f1(-sw)} ${f1(sw * .55)} Z" fill="${T(.85)}"/>`;
      tone += `<path d="M${f1(x)} ${f1(ty)} l${f1(sw)} ${f1(-sw * .55)} h${f1(w)} l${f1(-sw)} ${f1(sw * .55)} Z" fill="${T(.03)}"/>`;
      tone += `<rect x="${f1(x)}" y="${f1(ty)}" width="${f1(w)}" height="${f1(h)}" fill="${T(.1)}" stroke="${T(1)}" stroke-width=".8"/>`;
      if (rnd() < .7) tone += `<rect x="${f1(x + 2 + rnd() * (w - 6))}" y="${f1(ty + h * .35)}" width="2.6" height="${f1(h * .45)}" fill="${T(1)}"/>`;
    }
    // a minaret, banded like Jam's
    tone += `<path d="M318 362 L322 268 L328 262 L334 268 L338 362 Z" fill="${T(.18)}"/><path d="M328 262 L334 268 L338 362 L330 362 Z" fill="${T(.8)}"/>`;
    for (const y of [290, 312, 336]) tone += `<rect x="${f1(320 - (y - 268) * .02)}" y="${y}" width="${f1(16 + (y - 268) * .04)}" height="3.4" fill="${T(1)}"/>`;
    tone += `<path d="M318 362 L322 268 L328 262 L334 268 L338 362" fill="none" stroke="${T(1)}" stroke-width=".9"/>`;
    // poplar rows between the fields
    for (let x = -500; x < 1100; x += 16 + rnd() * 26) {
      const y = 470 + Math.sin(x / 70) * 6 + (rnd() < .3 ? 22 : 0), h = 18 + rnd() * 14;
      tone += `<path d="M${f1(x)} ${f1(y)} C${f1(x - 5)} ${f1(y - h * .5)} ${f1(x - 2)} ${f1(y - h)} ${f1(x)} ${f1(y - h)} C${f1(x + 2)} ${f1(y - h)} ${f1(x + 5)} ${f1(y - h * .5)} ${f1(x)} ${f1(y)} Z" fill="${T(.9)}"/>`;
    }
    return { d, tone, relief: rel + '</g>', pitch: 4.2, bend: 1.0 };
  }

  /* ---------------- near ground: a rocky ledge and scrub ---------------- */
  function near() {
    const d = { x: -900, y: 540, w: 2400, h: 500, res: 1.4 };
    let tone = '', rel = `<defs><filter id="b"><feGaussianBlur stdDeviation="9"/></filter></defs><g filter="url(#b)">`;
    let top = 'M-900 600';
    for (let x = -900; x <= 1500; x += 30) top += ` L${x + 30} ${f1(588 + Math.sin(x / 55) * 6 + jit(0, 4))}`;
    tone += `<path d="${top} L1500 1040 L-900 1040 Z" fill="${T(.6)}"/>`;
    tone += `<path d="${top} L1500 612 L-900 612 Z" fill="${T(.12)}"/>`;
    tone += `<path d="${top}" fill="none" stroke="${T(1)}" stroke-width="1.4"/>`;
    rel += `<path d="${top} L1500 1040 L-900 1040 Z" fill="${R(.6)}"/>`;
    // boulders: lit top-left, dark underside
    for (const [cx, r] of [[-160, 34], [40, 22], [130, 28], [470, 30], [560, 20], [760, 36]]) {
      const cy = 602 - r * .4;
      tone += `<ellipse cx="${cx}" cy="${f1(cy)}" rx="${r}" ry="${f1(r * .62)}" fill="${T(.75)}" stroke="${T(1)}" stroke-width="1.2"/>`;
      tone += `<ellipse cx="${f1(cx - r * .25)}" cy="${f1(cy - r * .2)}" rx="${f1(r * .6)}" ry="${f1(r * .32)}" fill="${T(.1)}"/>`;
      rel += `<ellipse cx="${cx}" cy="${f1(cy)}" rx="${r}" ry="${f1(r * .62)}" fill="${R(1)}"/>`;
    }
    // scrub: clusters of dark leaves
    for (const cx of [-60, 210, 400, 650]) for (let k = 0; k < 14; k++) {
      const x = jit(cx, 26), y = jit(592, 9), a = rnd() * 180;
      tone += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="7" ry="2.6" transform="rotate(${f1(a)} ${f1(x)} ${f1(y)})" fill="${T(.95)}"/>`;
    }
    return { d, tone, relief: rel + '</g>', pitch: 4.2, bend: 1.2 };
  }

  /* ---------------- the leopard: its own cut-out, standing on the ledge in the scene ----------------
   * Drawn in leopard.js space (640 × 300, paws on y = 268); opening.js places it. */
  function leopard() {
    const d = { x: 20, y: 80, w: 620, h: 200, res: 3 };
    const art = drawLeopard({ ink: T(1), paper: T(0), shade: T(.38), dark: T(.85) });
    // drop the ground-shadow ellipse's coverage outside the cat: keep it, it seats the cat on the rock
    const rel = `<defs><filter id="b"><feGaussianBlur stdDeviation="10"/></filter></defs><rect x="20" y="80" width="620" height="200" fill="${R(.3)}"/>
      <g filter="url(#b)"><ellipse cx="320" cy="152" rx="150" ry="36" fill="${R(1)}"/><ellipse cx="140" cy="134" rx="32" ry="28" fill="${R(1)}"/><ellipse cx="440" cy="170" rx="40" ry="44" fill="${R(1)}"/></g>`;
    return { d, tone: art, relief: rel, pitch: 2.6, bend: 1.6, angle: 0 };
  }

  /* ---------------- the frame: arch, pillars, vines, floor, stamp border ---------------- */
  function frame() {
    const d = { x: 0, y: 0, w: 600, h: 860, res: 2.6 };
    const hole = 'M150 650 V300 A150 150 0 0 1 450 300 V650 Z';
    let tone = `<defs>
      <radialGradient id="band" cx="300" cy="300" r="190" gradientUnits="userSpaceOnUse"><stop offset=".79" stop-color="${T(1)}"/><stop offset=".9" stop-color="${T(.55)}"/><stop offset="1" stop-color="${T(.85)}"/></radialGradient>
      <linearGradient id="col" x1="0" x2="1"><stop offset="0" stop-color="${T(.55)}"/><stop offset=".35" stop-color="${T(.25)}"/><stop offset="1" stop-color="${T(1)}"/></linearGradient>
      <mask id="punch"><rect x="-10" y="-10" width="620" height="880" fill="#fff"/>`;
    for (let x = 0; x <= 600; x += 20) tone += `<circle cx="${x}" cy="0" r="6.5"/><circle cx="${x}" cy="860" r="6.5"/>`;
    for (let y = 20; y < 860; y += 20) tone += `<circle cx="0" cy="${y}" r="6.5"/><circle cx="600" cy="${y}" r="6.5"/>`;
    tone += `<path d="${hole}"/></mask></defs><g mask="url(#punch)">`;
    // paper, then a ruled band between the two borders, like an old stamp's frame
    tone += `<rect width="600" height="860" fill="${T(.02)}"/>`;
    tone += `<path d="M22 22 H578 V838 H22 Z M44 44 V816 H556 V44 Z" fill="${T(.45)}" fill-rule="evenodd"/>`;
    tone += `<rect x="22" y="22" width="556" height="816" fill="none" stroke="${T(1)}" stroke-width="3"/><rect x="44" y="44" width="512" height="772" fill="none" stroke="${T(1)}" stroke-width="2"/>`;
    // vines: stems with leaves, each leaf dark with a pale midrib
    const leaf = (x, y, a, len) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})"><path d="M0 0 C${len * .25} ${-len * .32} ${len * .7} ${-len * .3} ${len} 0 C${len * .7} ${len * .3} ${len * .25} ${len * .32} 0 0 Z" fill="${T(.92)}" stroke="${T(1)}" stroke-width=".8"/><path d="M2 0 H${f1(len * .85)}" stroke="${T(.1)}" stroke-width="1.1"/></g>`;
    const vine = (pts) => {
      let p = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
      for (let i = 1; i < pts.length; i++) p += ` L${f1(pts[i][0])} ${f1(pts[i][1])}`;
      let out = `<path d="${p}" fill="none" stroke="${T(1)}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], ang = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
        out += leaf(x1, y1, ang + (i % 2 ? 1 : -1) * (50 + rnd() * 14), 27 + rnd() * 8);
      }
      return out;
    };
    const left = [];
    for (let y = 640; y > 160; y -= 26) left.push([jit(80 + Math.sin(y / 38) * 8, 2), y]);
    for (let a = 0; a <= 1.0001; a += 0.08) { const t = Math.PI - a * Math.PI / 2; left.push([300 + Math.cos(t) * 222, 300 - Math.sin(t) * 228 + jit(0, 3)]); }
    tone += vine(left) + `<g transform="translate(600 0) scale(-1 1)">${vine(left.map(([x, y]) => [jit(x, 2), y]))}</g>`;
    // arch band and pillars, shaded like stone
    tone += `<path d="M110 300 A190 190 0 0 1 490 300 L450 300 A150 150 0 0 0 150 300 Z" fill="url(#band)" stroke="${T(1)}" stroke-width="2"/>`;
    for (const x of [110, 450]) {
      tone += `<rect x="${x}" y="300" width="40" height="350" fill="url(#col)" stroke="${T(1)}" stroke-width="2"/>`;
      for (const [y, h] of [[296, 10], [310, 7]]) tone += `<rect x="${x - 11}" y="${y}" width="62" height="${h}" fill="${T(.9)}" stroke="${T(1)}" stroke-width="1"/>`;
      for (const [y, h] of [[624, 8], [634, 16]]) tone += `<rect x="${x - 11}" y="${y}" width="62" height="${h}" fill="${T(.9)}" stroke="${T(1)}" stroke-width="1"/>`;
    }
    // floor: striped tiles in perspective, a flower tile in the middle
    tone += `<rect x="70" y="650" width="460" height="12" fill="${T(1)}"/>`;
    for (let i = -6; i <= 6; i++) { if (!i) continue; const t0 = 300 + i * 27, b0 = 300 + i * 38;
      tone += `<path d="M${t0 - 7} 668 L${t0 + 7} 668 L${b0 + 10} 778 L${b0 - 10} 778 Z" fill="${T(.95)}"/>`; }
    tone += `<rect x="236" y="690" width="128" height="64" fill="${T(.02)}" stroke="${T(1)}" stroke-width="1.4"/>`;
    for (let k = 0; k < 8; k++) tone += `<ellipse cx="300" cy="722" rx="6" ry="17" transform="rotate(${k * 45} 300 722) translate(0 -13)" fill="${T(.5)}" stroke="${T(1)}" stroke-width=".8"/>`;
    tone += `<circle cx="300" cy="722" r="6" fill="${T(1)}"/>`;
    tone += `<rect x="60" y="786" width="480" height="5" fill="${T(1)}"/>`;
    for (let x = 80; x < 530; x += 28) tone += leaf(x, 803, -16 + jit(0, 6), 20);
    tone += '</g>';
    const rel = `<defs><filter id="b"><feGaussianBlur stdDeviation="5"/></filter>
      <linearGradient id="c" x1="0" x2="1"><stop offset="0" stop-color="${R(0)}"/><stop offset=".4" stop-color="${R(1)}"/><stop offset="1" stop-color="${R(.1)}"/></linearGradient></defs>
      <rect width="600" height="860" fill="${R(.4)}"/><g filter="url(#b)">
      <path d="M110 300 A190 190 0 0 1 490 300 L450 300 A150 150 0 0 0 150 300 Z" fill="${R(.95)}"/>
      <rect x="110" y="300" width="40" height="350" fill="url(#c)"/><rect x="450" y="300" width="40" height="350" fill="url(#c)"/></g>`;
    return { d, tone, relief: rel, pitch: 3.6, bend: 0.9 };
  }

  /* ---------------- rasterise: tone (R, A) + relief (G) into one RGBA canvas ---------------- */
  function raster(inner, d) {
    const w = Math.round(d.w * d.res), h = Math.round(d.h * d.res);
    const src = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${d.x} ${d.y} ${d.w} ${d.h}">${inner}</svg>`;
    return new Promise((ok, fail) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' }));
      img.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(url); ok(c); };
      img.onerror = () => fail(new Error('plate failed to render'));
      img.src = url;
    });
  }
  async function plate(p) {
    const [tc, rc] = await Promise.all([raster(p.tone, p.d), raster(p.relief, p.d)]);
    const ctx = tc.getContext('2d', { willReadFrequently: true });
    const t = ctx.getImageData(0, 0, tc.width, tc.height), r = rc.getContext('2d').getImageData(0, 0, tc.width, tc.height);
    const a = t.data, b = r.data;
    for (let i = 0; i < a.length; i += 4) { a[i] = 255 - a[i]; a[i + 1] = b[i]; a[i + 2] = 0; }
    ctx.putImageData(t, 0, 0);
    return { tex: tc, x: p.d.x, y: p.d.y, w: p.d.w, h: p.d.h, pitch: p.pitch, bend: p.bend, angle: p.angle || 0 };
  }

  // back to front
  return () => Promise.all([sky(), range(), town(), near(), leopard(), frame()].map(plate));
})();
