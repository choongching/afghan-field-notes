// Photo stacks pinned to the sketch map — one loose pile of prints per place.
// A stack is a physical object on the paper: it lives in map units and scales with
// the zoom, sits a little away from its spot, and a pencil leader runs to a
// red-pencil ring on the exact place (positions via geo.toMap, like the drawing).
//
//   rest   → a pile: deckle-edged prints at odd angles, top photo visible, "×n"
//   hover  → the pile loosens
//   click  → the pile deals out into a tidy arrangement around its place (zooms in first at 1×)
//   click a print → held up close; ← / → flip through the stack; Esc / map click → gather

import { rng } from '../engine.js';

// One print, in map units: a photo window + a caption strip below it. Prints take the photo's own shape —
// a portrait photo makes a standing print, never a crop — at about the same paper area as a landscape one.
const PAD = 3.4, CAP = 15.6;              // paper border around the photo · caption strip under it
const BASE = [57.2, 39];                  // a placeholder (no w/h): the original 64 × 58 print
const AREA = BASE[0] * BASE[1];
function printSize(p) {
  const a = Math.min(2.4, Math.max(0.5, p.w > 0 && p.h > 0 ? p.w / p.h : BASE[0] / BASE[1]));
  const pw = Math.sqrt(AREA * a), ph = Math.sqrt(AREA / a);
  return { ph, w: pw + PAD * 2, h: ph + PAD + CAP };
}

// How the prints lie in a pile at rest — the user's pick on spike/pile-tidy.html (2026-12-06; the old piles were
// "messy": every print under the top turned 8–30°, all edges showing). Tune there, "Copy settings" → here.
//   mode    scatter = each print under the top at its own odd angle · fan = turned step by step round the bottom edge,
//           like a hand of cards · deck = squared up, each one a step further down-right
//   tilt    scatter/deck: the most a print under the top turns (°) · fan: the whole fan's turn (°)
//   minTilt scatter: the least it turns (so the edges show)
//   spread  how far a print under the top slides off-centre (map px; up/down is ⅔ of it)
//   step    scatter: lower prints sit this much lower per print · deck/fan: the step per print (map px / °-scaled)
//   show    how many prints under the top show their edges; deeper ones hide right under the top until the pile opens
//   fit     0–1: shrinks a print under the top toward fitting inside it (a portrait under a landscape pokes out less)
//   top     × the stop's own small tilt (photos.json "rot") for the whole pile · side: random | alternate
export const PILE_DEFAULTS = { mode: 'scatter', tilt: 18.5, minTilt: 3, spread: 5.5, step: 0, show: 3, fit: 0.55, top: 1.95, side: 'alternate' };

// pose of every print in a pile: [sx, sy, sr (°), ss (scale), deep]. u = four seeded randoms per print under the top.
export function pilePoses(sizes, rot, u, o = PILE_DEFAULTS) {
  o = { ...PILE_DEFAULTS, ...o };
  const n = sizes.length, base = rot * o.top, T = sizes[0];
  const vis = Math.max(1, Math.min(n - 1, o.show));
  return sizes.map((z, i) => {
    if (i === 0) return [0, 0, base, 1, false];
    const [a, b, c, d] = u[i], j = i, k = n - 1 - i;
    const side = o.side === 'alternate' ? (j % 2 ? 1 : -1) : (c < 0.5 ? -1 : 1);
    const ss = 1 - o.fit * (1 - Math.max(0.72, Math.min(1, (T.w - 2) / z.w, (T.h - 2) / z.h))); // fit: 0 = real size · 1 = shrunk to sit inside the top (down to .72×)
    if (j > o.show) return [0, 0, base, Math.min(ss, 0.96), true];        // tucked right under the top print
    let sx, sy, sr;
    if (o.mode === 'fan') {
      const th = (side * j * o.tilt / vis) * Math.PI / 180, h = z.h * ss / 2; // turn round the middle of the bottom edge
      sx = h * Math.sin(th) + (a - 0.5) * 2 * o.spread * 0.3; sy = h * (1 - Math.cos(th)) + j * o.step * 0.3; sr = base + th * 180 / Math.PI;
    } else if (o.mode === 'deck') {
      sx = j * o.step + (a - 0.5) * 2 * o.spread * 0.3; sy = j * o.step + (b - 0.5) * o.spread * 0.4; sr = base + (c - 0.5) * 2 * o.tilt;
    } else {
      sx = (a - 0.5) * 2 * o.spread; sy = (b - 0.5) * (4 / 3) * o.spread + k * o.step;
      sr = base + side * (o.minTilt + d * Math.max(0, o.tilt - o.minTilt));
    }
    return [sx, sy, sr, ss, false];
  });
}
// Hover = the pile is picked up off the sheet; mouse out = it falls back. The user's pick on spike/pile-tidy.html (2026-12-06).
//   lift   how high it rises (map px) · grow  × size up there (nearer the eye) · shadow  how far its shadow drops away (0 = none)
//   loose  how much the prints fan out while held (1 = the old hover loosening, 0 = they stay as they lie)
//   rise / drop  ms to go up / to fall back · bounce  0 = lands dead, 1 = a light paper bounce
// The fall is gravity: it speeds up all the way down (t²), then a small rebound and settle — a CSS linear() curve.
export const LIFT_DEFAULTS = { lift: 13.5, grow: 1.12, shadow: 3.1, loose: 0, rise: 560, drop: 400, bounce: 0.9 };
export function dropEase(bounce = 0) {
  const h1 = 0.1 * bounce, h2 = h1 * 0.25, b1 = 2 * Math.sqrt(h1), b2 = 2 * Math.sqrt(h2), T = 1 + b1 + b2, pts = [];
  for (let k = 0; k <= 48; k++) {
    const t = (k / 48) * T;
    let p;
    if (t <= 1) p = t * t;                                              // falling: height 1 - t²
    else if (t <= 1 + b1) { const x = t - 1; p = 1 - (b1 * x - x * x); } // first rebound, up to h1
    else { const x = t - 1 - b1; p = 1 - (b2 * x - x * x); }            // a smaller one
    pts.push(`${p.toFixed(4)} ${((t / T) * 100).toFixed(1)}%`);
  }
  return `linear(${pts.join(', ')})`;
}
export function applyLift(el, o = LIFT_DEFAULTS) {
  o = { ...LIFT_DEFAULTS, ...o };
  const v = { '--lift': `${o.lift}px`, '--grow': o.grow, '--loose': o.loose, '--rise': `${o.rise}ms`, '--drop': `${o.drop}ms`, '--drop-ease': dropEase(o.bounce),
    '--lsx': `${(o.shadow * 1.2).toFixed(2)}px`, '--lsy': `${(o.shadow * 3.2).toFixed(2)}px`, '--lsb': `${(o.shadow * 3.6).toFixed(2)}px`, '--lsa': Math.min(0.32, o.shadow * 0.1).toFixed(3) };
  for (const [k, x] of Object.entries(v)) el.style.setProperty(k, x);
  el.classList.toggle('pp-lifts', o.lift > 0 || o.grow !== 1 || o.shadow > 0);
}
const poseStyle = ([sx, sy, sr, ss]) => `--sx:${sx.toFixed(1)}px;--sy:${sy.toFixed(1)}px;--sr:${sr.toFixed(1)}deg;--ss:${ss.toFixed(3)}`;

// The held-up-close row (user's pick on spike/gallery-peek.html): centre print up to 68% of the screen / 770 px wide,
// neighbours at .68× peeking 210 px in (at least 24 px on phones), a loose tilt up to 8.5°; the frame: a 29 px white
// border, a 59 px caption strip, and a scalloped edge — big, irregular bumps (49 px long, 5.4 px deep).
const G = { size: 0.68, maxw: 770, scale: 0.68, peek: 210, minPeek: 24, gap: 88, tilt: 8.5, fb: 29, fcap: 59, wave: 49, depth: 5.4, irr: 0.95 };
// The scalloped cut of a W × H print as a CSS clip-path: the edge runs `depth` inside the box and bulges out to it in bumps
// ~`wave` long (quadratic curves meeting in small notches, like an old scalloped photo); `irr` varies their length/height.
function scallop(W, H, seed) {
  const r = rng(seed), a = G.depth, irr = G.irr;
  let d = `M${a} ${a}`;
  const edge = (x0, y0, x1, y1, nx, ny) => { // (nx, ny): outward
    const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    const n = Math.max(1, Math.round(len / G.wave));
    const w = Array.from({ length: n }, () => 1 + (r() - 0.5) * irr * 0.9), sum = w.reduce((p, q) => p + q, 0);
    let s = 0;
    for (const wi of w) {
      const l = (wi / sum) * len, m = s + l / 2, h = 2 * a * (1 - irr * 0.45 * r()); // control 2a out: the bump touches the box
      s += l;
      d += ` Q${(x0 + ux * m + nx * h).toFixed(1)} ${(y0 + uy * m + ny * h).toFixed(1)} ${(x0 + ux * s).toFixed(1)} ${(y0 + uy * s).toFixed(1)}`;
    }
  };
  edge(a, a, W - a, a, 0, -1); edge(W - a, a, W - a, H - a, 1, 0); edge(W - a, H - a, a, H - a, 0, 1); edge(a, H - a, a, a, -1, 0);
  return `path('${d} Z')`;
}

// scalloped "deckle" edge, like old photo prints
function deckle(r, W, H) {
  const pts = [], step = 3.2, d = 0.9;
  const edge = (x0, y0, x1, y1, nx, ny) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len / step);
    for (let i = 0; i < n; i++) { const t = i / n, k = i % 2 ? d * (0.6 + r() * 0.5) : 0; pts.push([x0 + (x1 - x0) * t + nx * k, y0 + (y1 - y0) * t + ny * k]); }
  };
  edge(0, 0, W, 0, 0, 1); edge(W, 0, W, H, -1, 0); edge(W, H, 0, H, 0, -1); edge(0, H, 0, 0, 1, 0);
  return `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
}

// The stop marker: a plain diamond on the exact place — turquoise, a thin pencil outline, a small shadow.
// Bigger stops get a slightly bigger diamond. Map px, centred on (0, 0); `radius` positions the tag.
function diamond(nPhotos, r) {
  const R = 5 + Math.min(nPhotos, 7) * 0.32, j = () => ((r() - 0.5) * 0.5).toFixed(2); // a hand-placed corner, not a CAD one
  const d = `M${j()} ${-R} L${R} ${j()} L${j()} ${R} L${-R} ${j()} Z`;
  return { svg: `<path class="stop-shadow" d="${d}" transform="translate(1.1 1.4)"/><path class="stop-tile" d="${d}"/><path class="stop-line" d="${d}"/>`, radius: R };
}

// photos.json is data, never markup: every text goes through esc(), numbers through num(), and image
// URLs must be http(s) or a relative path (no javascript:/data: tricks).
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
export const safeUrl = (u) => { const t = String(u ?? '').trim(); return /^https:\/\//i.test(t) || /^\.{0,2}\/(?!\/)/.test(t) ? t : ''; };

// Piles at the overview are ~45 css px wide: load a small thumbnail first, the full print only when you lean in
// near the pile or open it. Real photos can set `thumb` in photos.json; picsum placeholders are resized by URL.
const thumbOf = (p) => safeUrl(p.thumb) || p.img.replace(/\/(\d+)\/(\d+)(\.jpg)?$/, '/160/120$3');

// Glide the camera sideways, zoom unchanged, until `target` sits at the middle of the screen (+ `offset` css px).
// Ease-in-out, a little longer for longer trips; clamped to the map's bounds first, so it never bounces back
// at the edge. Any drag or zoom takes the camera back from it. Reduced motion: a plain jump.
let glideRaf = 0;
export function glide(map, target, { reduced = false, offset = [0, 0] } = {}) {
  cancelAnimationFrame(glideRaf);
  map.stop();
  const z = map.getZoom();
  let c = map.unproject(map.project(target, z).subtract(L.point(offset)), z);
  if (map.options.maxBounds) c = map._limitCenter(c, z, map.options.maxBounds);
  const total = map.project(c, z).subtract(map.project(map.getCenter(), z));
  const dist = Math.hypot(total.x, total.y);
  if (dist < 2) return Promise.resolve();
  if (reduced) { map.panTo(c, { animate: false }); return Promise.resolve(); }
  const dur = Math.min(1300, Math.max(500, 450 + dist * 0.55)); // ms: a neighbour ≈ .6 s, across the sheet ≈ 1.3 s
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2); // ease in, ease out
  let done = L.point(0, 0), t0 = 0;
  return new Promise((res) => {
    const end = () => { map.off('dragstart zoomstart', stop); map.fire('moveend'); res(); };
    const stop = () => { cancelAnimationFrame(glideRaf); end(); };
    map.on('dragstart zoomstart', stop);
    map.fire('movestart');
    const frame = (now) => {
      t0 ||= now;
      const k = ease(Math.min(1, (now - t0) / dur)), want = total.multiplyBy(k).round();
      map._rawPanBy(want.subtract(done)); done = want;
      map.fire('move');
      if (k < 1) glideRaf = requestAnimationFrame(frame); else end();
    };
    glideRaf = requestAnimationFrame(frame);
  });
}

function spread(sizes, r) {
  const n = sizes.length, cols = n <= 4 ? 2 : 3, rows = Math.ceil(n / cols);
  const cell = [Math.max(...sizes.map((z) => z.w)) + 8, Math.max(...sizes.map((z) => z.h)) + 8]; // room for the biggest print
  return Array.from({ length: n }, (_, i) => {
    const c = i % cols, row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    return [(c - (inRow - 1) / 2) * cell[0], (row - (rows - 1) / 2) * cell[1], (r() - 0.5) * 1.6];
  });
}

export function addPhotoPrints({ map, geo, stacks, toLatLng, reduced = false, pile = PILE_DEFAULTS, lift = LIFT_DEFAULTS }) {
  // Photos are prints laid ON the sheet, not drawn into it: they live in their own layer above the paper texture
  // (js/map/paper.js, z 750), outside the map's DOM. The layer mirrors the map pane's pan offset, Leaflet's zoom
  // animation class and the overture's fly-in transform on #map, so the prints still move exactly with the drawing.
  const overlay = document.createElement('div');
  overlay.className = 'photo-overlay';
  document.body.append(overlay);
  applyLift(overlay, lift);
  const pane = map.createPane('photos', overlay);
  const mapPane = map.getPane('mapPane'), mapEl = map.getContainer();
  const follow = () => L.DomUtil.setPosition(pane, L.DomUtil.getPosition(mapPane) || L.point(0, 0));
  map.on('move zoom viewreset zoomend resize', follow);
  map.on('zoomanim', () => overlay.classList.add('zoom-anim'));
  map.on('zoomend', () => overlay.classList.remove('zoom-anim'));
  const flyWith = () => { overlay.style.transform = mapEl.style.transform; };
  new MutationObserver(flyWith).observe(mapEl, { attributes: true, attributeFilter: ['style'] });
  follow(); flyWith();
  // photos.json lists the stops in trip order (the importer sorts them by the photos' own dates)
  const shown = stacks.filter((s) => s && s.precision !== 'hidden' && Array.isArray(s.photos) && s.photos.length && Number.isFinite(+s.lon) && Number.isFinite(+s.lat));
  pane.style.zIndex = 460;
  let open = null;

  const Stack = L.Layer.extend({
    initialize(s) {
      // numbers stay numbers (they go into style attributes), photos stay a list of {img, caption}
      this.s = { ...s, dx: num(s.dx), dy: num(s.dy), rot: num(s.rot), lon: num(s.lon), lat: num(s.lat),
        photos: (Array.isArray(s.photos) ? s.photos : []).map((p) => ({ img: safeUrl(p?.img), thumb: safeUrl(p?.thumb), w: num(p?.w), h: num(p?.h), caption: String(p?.caption ?? '') })) };
    },
    onAdd(m) {
      const { s } = this, r = rng(s.id);
      this._ll = toLatLng(...geo.toMap([s.lon, s.lat]));
      const el = (this._el = L.DomUtil.create('div', 'ps leaflet-zoom-animated', m.getPane('photos')));
      const sizes = s.photos.map(printSize), H = sizes[0].h; // the top print is the one the leader meets
      const ex = s.dx, ey = s.dy + (s.dy < 0 ? H * 0.55 : -H * 0.5), len = Math.hypot(ex, ey) || 1;
      const bow = ((r() - 0.5) * 0.3 + 0.12) * len;
      const cn = diamond(s.photos.length, r);
      const fan = spread(sizes, r);
      // bottom of the pile first; the top print is the last one drawn. Each print under the top draws its four pile
      // randoms here, before its deckle (same order as before the pile got knobs, so the edges and tape don't change)
      const u = [], deckles = [];
      s.photos.forEach((p, i) => { u[i] = i ? [r(), r(), r(), r()] : null; deckles[i] = deckle(r, sizes[i].w, sizes[i].h); });
      this._sizes = sizes; this._u = u;
      const poses = pilePoses(sizes, s.rot, u, pile);
      const prints = s.photos.map((p, i) => {
        const top = i === 0;
        const [fx, fy, fr] = fan[i], z = sizes[i];
        return `<button type="button" class="pp${top ? ' pp-top' : ''}${poses[i][4] ? ' pp-deep' : ''}" style="left:${(-z.w / 2).toFixed(1)}px;top:${(-z.h / 2).toFixed(1)}px;width:${z.w.toFixed(1)}px;height:${z.h.toFixed(1)}px;--ph:${z.ph.toFixed(1)}px;z-index:${s.photos.length - i};${poseStyle(poses[i])};--fx:${fx.toFixed(1)}px;--fy:${fy.toFixed(1)}px;--fr:${fr.toFixed(1)}deg;--d:${(i * 0.035).toFixed(3)}s" aria-label="${esc(s.title)}, photo ${i + 1} of ${s.photos.length}" data-i="${i}">
          <span class="pp-paper" style="clip-path:${deckles[i]}">
            <span class="pp-photo"><img data-thumb="${esc(thumbOf(p))}" data-full="${esc(p.img)}" alt="" decoding="async" fetchpriority="low"></span>
            <span class="pp-cap">${esc(p.caption)}</span>
          </span></button>`;
      }).reverse().join('');
      el.innerHTML = `
        <svg class="pp-lead" overflow="visible" width="1" height="1" aria-hidden="true">
          <path d="M0 0 Q${(ex / 2 - (ey / len) * bow).toFixed(1)} ${(ey / 2 + (ex / len) * bow).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}"/>
        </svg>
        <button type="button" class="ps-stop" style="--ch:${cn.radius.toFixed(1)}px" aria-label="${esc(s.title === s.place ? s.place : `${s.title} — ${s.place}`)}: open the photos">
          <svg overflow="visible" width="1" height="1" aria-hidden="true">${cn.svg}</svg>
        </button>
        <div class="ps-pile" style="--x:${s.dx}px;--y:${s.dy}px">
          ${prints}
          <i class="pp-tape" style="top:${(-H / 2 - 3).toFixed(1)}px;--tr:${((r() - 0.5) * 12).toFixed(1)}deg;--tx:${((r() - 0.5) * 10).toFixed(1)}px;--rot:${(s.rot * (pile.top ?? 1)).toFixed(1)}deg"></i>
          <span class="ps-count" style="top:${(H / 2 + 1).toFixed(1)}px">${esc(s.place)} ×${s.photos.length}</span>
        </div>`;
      el.addEventListener('click', (e) => {
        L.DomEvent.stop(e);
        if (e.target.closest('.ps-stop')) { if (open !== this) this.deal(); return; }
        const b = e.target.closest('.pp');
        if (!b) return;
        if (open === this) viewer(s, +b.dataset.i); // arranged: look at this one
        else this.deal();                             // pile: arrange it (zooming in first at the overview)
      });
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.disableScrollPropagation(el);
      m.on('zoomanim', this._animate, this);
      m.on('zoom viewreset', this._reset, this);
      this._reset();
    },
    onRemove(m) { this._el.remove(); m.off('zoomanim', this._animate, this); m.off('zoom viewreset', this._reset, this); },
    _reset() { const k = 2 ** this._map.getZoom(); L.DomUtil.setTransform(this._el, this._map.latLngToLayerPoint(this._ll), k); this._el.style.setProperty('--s', k); },
    _animate(e) { const k = 2 ** e.zoom; L.DomUtil.setTransform(this._el, this._map._latLngToNewLayerPoint(this._ll, e.zoom, e.center), k); this._el.style.setProperty('--s', k); },

    // thumbnails are fetched on request (the page asks once the opening's own images are in): the top print of every
    // pile first (topOnly), the ones underneath once the drawing's plates are in — they only peek out at the edges
    loadThumbs(topOnly = false) {
      for (const im of this._el.querySelectorAll(`.pp${topOnly ? '.pp-top' : ''} img[data-thumb]`)) if (!im.getAttribute('src')) im.src = im.dataset.thumb;
    },
    // lay the pile out again with other pile knobs (spike/pile-tidy.html)
    restack(o) {
      const poses = pilePoses(this._sizes, this.s.rot, this._u, o);
      for (const b of this._el.querySelectorAll('.pp')) {
        const q = poses[+b.dataset.i];
        b.style.setProperty('--sx', `${q[0].toFixed(1)}px`); b.style.setProperty('--sy', `${q[1].toFixed(1)}px`);
        b.style.setProperty('--sr', `${q[2].toFixed(1)}deg`); b.style.setProperty('--ss', q[3].toFixed(3));
        b.classList.toggle('pp-deep', q[4]);
      }
      this._el.querySelector('.pp-tape')?.style.setProperty('--rot', `${(this.s.rot * ({ ...PILE_DEFAULTS, ...o }).top).toFixed(1)}deg`);
    },
    // swap the thumbnails for the full prints (once)
    sharpen() {
      if (this._sharp) return;
      this._sharp = true;
      for (const im of this._el.querySelectorAll('.pp img[data-full]')) {
        const full = new Image(); full.onload = () => { im.src = full.src; }; full.src = im.dataset.full; // no blank frame while it loads
      }
    },
    deal() {
      this.sharpen();
      if (open === this) return;
      if (open) open.gather();
      const m = this._map;
      // an opened pile sits above everything on the sheet, the check-in pin included
      const go = () => { open = this; this._el.classList.add('open'); pane.classList.add('focusing'); pane.style.zIndex = 480; m.fire('photostop', { layer: this }); };
      // at the overview, walk up to the place first; up close, the camera glides over so the spread lands in the
      // middle (a little below it: the trip strip runs along the top)
      if (m.getZoom() < m.getMaxZoom() - 0.02) {
        const z = m.getMaxZoom();
        m.once('zoomend', go);
        m.setView(m.unproject(m.project(this.centre(), z).subtract([0, 18]), z), z, { animate: !reduced });
      } else { go(); glide(m, this.centre(), { reduced, offset: [0, 18] }); }
    },
    // the middle of the dealt-out spread (the pile's own spot): where the eye goes when it opens
    centre() { const [x, y] = geo.toMap([this.s.lon, this.s.lat]); return toLatLng(x + this.s.dx, y + this.s.dy); },
    gather() { this._el.classList.remove('open'); if (open === this) { open = null; pane.classList.remove('focusing'); pane.style.zIndex = 460; this._map.fire('photostop', { layer: null }); } },
  });

  const layers = shown.map((s) => new Stack(s).addTo(map));
  // leaning in: sharpen the piles in (or near) the view
  const sharpenNear = () => {
    if (map.getZoom() < map.getMaxZoom() - 0.02) return;
    const near = map.getBounds().pad(0.05); // just what is on screen; panning sharpens the rest as it comes into view
    for (const ly of layers) if (near.contains(ly._ll)) ly.sharpen();
  };
  map.on('zoomend moveend', sharpenNear);
  sharpenNear(); // opened already zoomed in (a ?f= link)
  map.on('click', () => open?.gather());
  // piles only loosen on hover at the overview; up close, hover arranges them
  const mark = () => pane.classList.toggle('close', map.getZoom() > map.getMaxZoom() - 0.02);
  map.on('zoomend', () => { mark(); if (!pane.classList.contains('close')) open?.gather(); });
  mark();

  const { viewer } = createLightbox({ reduced });
  addEventListener('keydown', (e) => { // the lightbox (registered first) takes its own keys; then an open stop list (the frame's tablet) takes Esc
    if (e.key === 'Escape' && !document.querySelector('.pp-lightbox:not([hidden])') && !document.querySelector('.fc-slip-w.list.open')) open?.gather();
  }, true);
  layers.restack = (o) => layers.forEach((ly) => ly.restack(o)); // spike/pile-tidy.html
  layers.lift = (o) => applyLift(overlay, o);
  return layers;
}

// ---- held up close (the lightbox): one per page, shared by the flat map's piles and the 3D map's stacks ----
// createLightbox({ reduced }) → { viewer(stack, i), close(), open }; stack = a photos.json stack ({ id, place, title, photos })
let lightbox = null;
export function createLightbox({ reduced = false } = {}) {
  if (lightbox) return lightbox;
  // ---- held up close: the stack as a row of prints, the neighbours peeking in at the edges ----
  // The user's pick on spike/gallery-peek.html (2026-12-05): "film" row + scalloped frame. Click a peek, swipe or ← →
  // slides it to the middle; at the stack's first / last photo there is nothing on that side (no wrap-around).
  const box = document.createElement('div');
  box.className = `pp-lightbox${reduced ? ' still' : ''}`;
  box.hidden = true;
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.innerHTML = '<div class="pp-veil"></div><div class="pp-row"></div><div class="pp-dots" aria-hidden="true"></div>';
  document.body.appendChild(box);
  const row = box.querySelector('.pp-row'), dots = box.querySelector('.pp-dots');
  let cur = null, idx = 0, prints = [];
  const build = () => {
    row.textContent = ''; dots.textContent = '';
    prints = cur.photos.map((p, k) => {
      const f = document.createElement('figure'), paper = document.createElement('span'), img = document.createElement('img');
      const cap = document.createElement('figcaption'), b = document.createElement('b'), c = document.createElement('span'), n = document.createElement('span');
      f.className = 'pp-print'; f.dataset.k = k; paper.className = 'pp-sheet';
      img.alt = `${cur.place}, photo ${k + 1} of ${cur.photos.length}`; img.decoding = 'async';
      b.textContent = cur.title && cur.title !== cur.place ? `${cur.place} — ${cur.title}` : cur.place;
      c.className = 'cap'; c.textContent = p.caption;
      n.className = 'n'; n.textContent = `${k + 1} / ${cur.photos.length}`;
      cap.append(b, c, n); paper.append(img, cap); f.append(paper); row.append(f);
      dots.append(document.createElement('i'));
      return f;
    });
    dots.hidden = cur.photos.length < 2;
  };
  // the near prints load: the thumbnail we already have at once, the sharp one when it arrives (never an empty frame).
  // The sharp one goes in only once decoded, and the thumbnail stays behind it as the image's backdrop: an <img> whose
  // src changes (or that was hidden) can paint its bare background for a frame or two while it decodes — that read as
  // a flicker, "the photo re-loaded", as the print landed in the gallery.
  const load = (f, p) => {
    const img = f.querySelector('img');
    if (img.getAttribute('src')) return;
    const thumb = thumbOf(p), sharp = safeUrl(p.img);
    img.src = thumb;
    if (thumb) Object.assign(img.style, { backgroundImage: `url(${JSON.stringify(thumb)})`, backgroundSize: '100% 100%' });
    if (!sharp || sharp === thumb) return;
    const full = new Image();
    full.onload = () => Promise.race([full.decode().catch(() => {}), new Promise((r) => setTimeout(r, 500))]).then(() => { img.src = full.src; });
    full.src = sharp;
  };
  function layout(jump = false) {
    if (jump) row.classList.add('jump');
    const vw = innerWidth, vh = innerHeight, cx = vw / 2, cy = vh / 2;
    const size = (p) => { // the whole photo, as large as allowed: portrait stays portrait (no crop)
      const a = p.w > 0 && p.h > 0 ? p.w / p.h : 4 / 3;
      const w = Math.round(Math.min(vw * G.size, G.maxw, (vh - 190) * a));
      return { w, h: Math.round(w / a), W: w + 2 * G.fb, H: Math.round(w / a) + G.fb + G.fcap };
    };
    const c = size(cur.photos[idx]);
    prints.forEach((f, k) => {
      const p = cur.photos[k], d = k - idx, z = size(p), img = f.querySelector('img'), paper = f.firstElementChild;
      img.style.width = `${z.w}px`; img.style.height = `${z.h}px`; f.style.width = `${z.W}px`;
      if (paper.dataset.key !== `${z.W}x${z.H}`) { paper.dataset.key = `${z.W}x${z.H}`; paper.style.clipPath = scallop(z.W, z.H, `${cur.id}${k}`); }
      if (Math.abs(d) <= 2) load(f, p);
      let x = cx, s = 1, rot = (rng(`${cur.id}${k}`)() - 0.5) * 3, cls = 'pp-print';
      if (d !== 0) {
        s = G.scale; const half = (z.W * s) / 2;
        if (Math.abs(d) === 1) {
          // beside the middle print, but always at least G.minPeek of it on screen (phones), at most G.peek
          x = d > 0 ? Math.min(Math.max(cx + c.W / 2 + G.gap + half, vw - G.peek + half), vw - G.minPeek + half)
            : Math.max(Math.min(cx - c.W / 2 - G.gap - half, G.peek - half), G.minPeek - half);
          cls += ' peek';
        } else { x = d > 0 ? vw + half + 40 : -half - 40; cls += ' away'; }
        rot = (rng(`t${cur.id}${k}`)() - 0.2) * G.tilt * Math.sign(d) * 1.4; // a loose, uneven tilt
      }
      f.className = cls; f.style.zIndex = 10 - Math.abs(d);
      f.setAttribute('aria-hidden', d !== 0);
      f.style.transform = `translate(${(x - z.W / 2).toFixed(1)}px, ${(cy - z.H / 2).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${s})`;
    });
    [...dots.children].forEach((i, k) => i.classList.toggle('on', k === idx));
    box.setAttribute('aria-label', `${cur.place}: photo ${idx + 1} of ${cur.photos.length}`);
    if (jump) { row.offsetWidth; requestAnimationFrame(() => row.classList.remove('jump')); }
  }
  addEventListener('resize', () => { if (!box.hidden && cur) layout(true); });
  const go = (k) => { if (k < 0 || k >= cur.photos.length || k === idx) return; idx = k; layout(); };
  function viewer(s, i) { cur = s; idx = i; build(); layout(true); box.hidden = false; requestAnimationFrame(() => box.classList.add('on')); }
  const close = () => { box.classList.remove('on'); setTimeout(() => { box.hidden = true; row.textContent = ''; }, reduced ? 0 : 280); };
  // a click on a peeking print brings it in; anywhere else puts the stack down. A swipe steps (and is not a click).
  let down = null, swiped = 0;
  box.addEventListener('pointerdown', (e) => { down = e.clientX; });
  box.addEventListener('pointerup', (e) => {
    if (down === null) return;
    const dx = e.clientX - down; down = null;
    if (Math.abs(dx) > 50) { swiped = performance.now(); go(idx + (dx < 0 ? 1 : -1)); }
  });
  box.addEventListener('click', (e) => {
    if (performance.now() - swiped < 400) return;
    const f = e.target.closest('.pp-print.peek');
    if (f) return go(+f.dataset.k);
    close();
  });
  addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') go(idx - 1);
    if (e.key === 'ArrowRight') go(idx + 1);
    e.stopPropagation();
  }, true);
  return (lightbox = { viewer, close, get open() { return !box.hidden; } });
}
