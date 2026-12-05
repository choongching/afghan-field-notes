// The trip strip: zoomed in, the stops are lettered along the top of the sheet in trip order (photos.json order),
// like a route written across the head of a notebook page — no bar, no box. The stop you are at (the open pile, or
// the one nearest the middle of the view) has the turquoise diamond; the rest are small pencil diamonds.
// Click a name (or ← → beside it) and the camera glides there and deals the pile out: from one stack to the next
// without stepping back to the whole map. With a pile open, the ← / → keys do the same.
// Names go in via textContent (photos.json is data, never markup).

import { rng } from '../engine.js';
import { brush } from './pencil.js';

export function mountTripStrip({ map, layers, el }) {
  if (!layers.length) return;
  const r = rng('trip-strip');
  const arrow = (dir) => {
    const s = dir < 0 ? (pts) => pts.map(([x, y]) => [24 - x, y]) : (pts) => pts;
    return brush(s([[2, 8], [11, 7.4], [21, 8]]), r, { w: 1.5, o: 0.8, taperIn: 0.1, taperOut: 0.1 })
      + brush(s([[15.5, 3], [21.4, 8], [15.2, 12.6]]), r, { w: 1.4, o: 0.8, taperIn: 0.2, taperOut: 0.25 });
  };
  el.innerHTML = `<button type="button" class="trip-step prev" aria-label="Previous stop"><svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true">${arrow(-1)}</svg></button>
    <ol class="trip-stops"></ol>
    <button type="button" class="trip-step next" aria-label="Next stop"><svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true">${arrow(1)}</svg></button>`;
  const list = el.querySelector('ol');
  const items = layers.map((ly, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), name = document.createElement('span');
    b.type = 'button'; b.dataset.i = i;
    b.innerHTML = `<svg class="trip-dia" viewBox="-6 -6 12 12" width="11" height="11" aria-hidden="true"><path d="M0 -4.6 L4.4 0.2 L0.1 4.6 L-4.5 0 Z"/></svg>`
      + `<svg class="trip-ul" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">${brush([[1, 3.4], [40, 2.6], [99, 3.6]], r, { w: 1.6, o: 0.7, taperIn: 0.08, taperOut: 0.3 })}</svg>`;
    name.textContent = ly.s.place || ly.s.title;
    b.querySelector('.trip-dia').after(name);
    li.append(b); list.append(li);
    return li;
  });

  let openIdx = -1, cur = -1;
  const isIn = () => map.getZoom() > map.getMaxZoom() - 0.02;
  // where you are: the open pile, else the pile nearest the middle of the screen
  const nearest = () => {
    if (openIdx >= 0) return openIdx;
    const mid = map.getSize().divideBy(2);
    let best = 0, bd = Infinity;
    layers.forEach((ly, i) => { const d = map.latLngToContainerPoint(ly.centre()).distanceTo(mid); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const update = () => {
    cur = nearest();
    items.forEach((li, i) => {
      li.classList.toggle('here', i === cur);
      li.firstChild.setAttribute('aria-current', i === cur ? 'location' : 'false');
    });
    el.querySelector('.prev').disabled = cur <= 0;
    el.querySelector('.next').disabled = cur >= layers.length - 1;
    fit();
  };
  // the whole trip if it fits; otherwise the stops furthest from here drop off (later ones first, then earlier),
  // and a dotted lead-out on that side says the road goes on
  const fit = () => {
    items.forEach((li) => { li.hidden = false; });
    const room = innerWidth - 40;
    let lo = 0, hi = items.length - 1;
    while (el.scrollWidth > room && hi > lo) {
      if (hi - cur >= cur - lo) items[hi--].hidden = true; else items[lo++].hidden = true;
    }
    list.classList.toggle('more-l', lo > 0);
    list.classList.toggle('more-r', hi < items.length - 1);
  };
  addEventListener('resize', fit);
  document.fonts.ready.then(fit); // the names' real widths
  const go = (i) => { if (i < 0 || i >= layers.length) return; openIdx = i; update(); layers[i].deal(); };
  map.on('photostop', (e) => { openIdx = e.layer ? layers.indexOf(e.layer) : -1; update(); });
  map.on('moveend zoomend', update);
  update();

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.classList.contains('prev')) go(cur - 1);
    else if (b.classList.contains('next')) go(cur + 1);
    else go(+b.dataset.i);
    b.blur(); // the keys below should keep working, and no focus ring on a clicked name
  });
  // with a pile open (and no print held up — the lightbox has the arrows then), ← / → walk the trip
  addEventListener('keydown', (e) => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !isIn() || openIdx < 0) return;
    if (document.querySelector('.pp-lightbox:not([hidden])')) return;
    e.preventDefault(); e.stopPropagation();
    go(cur + (e.key === 'ArrowRight' ? 1 : -1));
  }, true);
}
