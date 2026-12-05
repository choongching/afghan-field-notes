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

export function addPhotoPrints({ map, geo, stacks, toLatLng, reduced = false }) {
  // Photos are prints laid ON the sheet, not drawn into it: they live in their own layer above the paper texture
  // (js/map/paper.js, z 750), outside the map's DOM. The layer mirrors the map pane's pan offset, Leaflet's zoom
  // animation class and the overture's fly-in transform on #map, so the prints still move exactly with the drawing.
  const overlay = document.createElement('div');
  overlay.className = 'photo-overlay';
  document.body.append(overlay);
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
      // bottom of the pile first; the top print is the last one drawn
      const prints = s.photos.map((p, i) => {
        const top = i === 0, k = s.photos.length - 1 - i;
        const [fx, fy, fr] = fan[i], z = sizes[i];
        return `<button type="button" class="pp${top ? ' pp-top' : ''}" style="left:${(-z.w / 2).toFixed(1)}px;top:${(-z.h / 2).toFixed(1)}px;width:${z.w.toFixed(1)}px;height:${z.h.toFixed(1)}px;--ph:${z.ph.toFixed(1)}px;z-index:${s.photos.length - i};--sx:${(top ? 0 : (r() - 0.5) * 24).toFixed(1)}px;--sy:${(top ? 0 : (r() - 0.5) * 16 + k * 0.8).toFixed(1)}px;--sr:${(top ? s.rot : s.rot + (r() < 0.5 ? -1 : 1) * (8 + r() * 22)).toFixed(1)}deg;--fx:${fx.toFixed(1)}px;--fy:${fy.toFixed(1)}px;--fr:${fr.toFixed(1)}deg;--d:${(i * 0.035).toFixed(3)}s" aria-label="${esc(s.title)}, photo ${i + 1} of ${s.photos.length}" data-i="${i}">
          <span class="pp-paper" style="clip-path:${deckle(r, z.w, z.h)}">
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
          <i class="pp-tape" style="top:${(-H / 2 - 3).toFixed(1)}px;--tr:${((r() - 0.5) * 12).toFixed(1)}deg;--tx:${((r() - 0.5) * 10).toFixed(1)}px;--rot:${s.rot}deg"></i>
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

    // thumbnails are fetched on request (the page asks once the opening's own images are in)
    loadThumbs() {
      for (const im of this._el.querySelectorAll('.pp img[data-thumb]')) if (!im.getAttribute('src')) im.src = im.dataset.thumb;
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

  // ---- held up close, with the rest of the stack a flip away ----
  const box = document.createElement('div');
  box.className = 'pp-lightbox';
  box.hidden = true;
  box.innerHTML = `<figure class="pp-held" role="dialog" aria-modal="true" aria-label="Photo">
      <i class="pp-tape"></i><img alt=""><figcaption><b></b><span class="cap"></span><span class="n"></span></figcaption></figure>
      <button class="pp-nav prev" type="button" aria-label="Previous photo">←</button><button class="pp-nav next" type="button" aria-label="Next photo">→</button>`;
  document.body.appendChild(box);
  let cur = null, idx = 0;
  const show = () => {
    const p = cur.photos[idx];
    // show the print we already have at once, then swap in the sharp one when it arrives
    const img = box.querySelector('img'), big = safeUrl(p.img).replace(/\/480\/360$/, '/1200/900'), want = idx;
    fit(p, img);
    img.src = safeUrl(p.img);
    const hi = new Image();
    hi.onload = () => { if (cur.photos[idx] === p && idx === want) img.src = big; };
    hi.src = big;
    box.querySelector('b').textContent = cur.title && cur.title !== cur.place ? `${cur.place} — ${cur.title}` : cur.place;
    box.querySelector('.cap').textContent = p.caption;
    box.querySelector('.n').textContent = `${idx + 1} / ${cur.photos.length}`;
    box.querySelector('.pp-held').style.setProperty('--r', `${(rng(`${cur.id}${idx}`)() - 0.5) * 3}deg`);
  };
  // the whole photo, as large as the screen allows: portrait stays portrait (no crop)
  function fit(p, img) {
    const a = p.w > 0 && p.h > 0 ? p.w / p.h : 4 / 3;
    const w = Math.round(Math.min(innerWidth * 0.78, innerWidth - 156, 820, (innerHeight - 190) * a)); // landscape: as wide as before · portrait: as tall as fits
    img.style.width = `${w}px`; img.style.height = `${Math.round(w / a)}px`;
    box.querySelector('.pp-held').style.width = `${w}px`; // the content width: the 18 px border is the box's padding, the same on every side
  }
  addEventListener('resize', () => { if (!box.hidden && cur) fit(cur.photos[idx], box.querySelector('img')); });
  const step = (d) => { idx = (idx + d + cur.photos.length) % cur.photos.length; show(); };
  function viewer(s, i) { cur = s; idx = i; show(); box.hidden = false; requestAnimationFrame(() => box.classList.add('on')); }
  const close = () => { box.classList.remove('on'); setTimeout(() => { box.hidden = true; }, reduced ? 0 : 280); };
  box.addEventListener('click', (e) => {
    if (e.target.closest('.prev')) return step(-1);
    if (e.target.closest('.next')) return step(1);
    close();
  });
  addEventListener('keydown', (e) => {
    if (!box.hidden) {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
      e.stopPropagation();
    } else if (e.key === 'Escape' && !document.querySelector('.trip.menu-open')) open?.gather(); // an open trip menu takes Esc first
  }, true);
  return layers;
}
