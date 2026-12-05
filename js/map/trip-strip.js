// The trip bar: zoomed in, a compact frosted-ink pill at the top of the screen — ‹ ◆ Place ▾ › — the user's pick on
// spike/trip-bar.html (2026-12-05). The middle names the stop you are at (the open pile, else the pile nearest the
// middle of the view) and opens a drop-down of every stop in trip order (photos.json order) with its photo count;
// ‹ › step to the previous / next stop. Any of them glides the camera there and deals the pile out (photos.js deal())
// — stack to stack without stepping back to the whole map. With a pile open, the ← / → keys do the same.
// Current stop = a soft background, never an underline (user: "not polished"). Names go in via textContent.

const ICON = {
  prev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>',
};

export function mountTripStrip({ map, layers, el }) {
  if (!el || !layers.length) return;
  const nameOf = (ly) => ly.s.place || ly.s.title;
  el.innerHTML = `<button type="button" class="trip-arr prev" aria-label="Previous stop">${ICON.prev}</button>
    <div class="trip-cur"><button type="button" class="trip-cur-btn" aria-haspopup="true" aria-expanded="false"><i class="trip-dia"></i><span class="trip-name"></span>${ICON.chev}</button>
    <div class="trip-menu" role="menu"></div></div>
    <button type="button" class="trip-arr next" aria-label="Next stop">${ICON.next}</button>`;
  const menu = el.querySelector('.trip-menu'), curBtn = el.querySelector('.trip-cur-btn'), curName = el.querySelector('.trip-name');
  const rows = layers.map((ly, i) => {
    const b = document.createElement('button'), d = document.createElement('i'), n = document.createElement('span'), c = document.createElement('span');
    b.type = 'button'; b.dataset.i = i; b.setAttribute('role', 'menuitem');
    d.className = 'trip-dia'; n.textContent = nameOf(ly);
    const k = ly.s.photos.length; c.className = 'trip-n'; c.textContent = `×${k}`; // like the piles' own "Kabul ×5" (user: "photos" repeated took up space)
    b.setAttribute('aria-label', `${nameOf(ly)}, ${k} photo${k === 1 ? '' : 's'}`);
    b.append(d, n, c); menu.append(b);
    return b;
  });

  let openIdx = -1, cur = 0;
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
    curName.textContent = nameOf(layers[cur]);
    rows.forEach((b, i) => { b.classList.toggle('here', i === cur); b.toggleAttribute('aria-current', i === cur); });
    el.querySelector('.prev').disabled = cur <= 0;
    el.querySelector('.next').disabled = cur >= layers.length - 1;
  };
  const setMenu = (open) => { el.classList.toggle('menu-open', open); curBtn.setAttribute('aria-expanded', open); if (open) rows[cur].scrollIntoView({ block: 'nearest' }); };
  const go = (i) => { if (i < 0 || i >= layers.length) return; setMenu(false); openIdx = i; update(); layers[i].deal(); };
  map.on('photostop', (e) => { openIdx = e.layer ? layers.indexOf(e.layer) : -1; update(); });
  map.on('moveend zoomend', update);
  map.on('zoomstart click', () => setMenu(false));
  update();

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b === curBtn) setMenu(!el.classList.contains('menu-open'));
    else if (b.dataset.i) go(+b.dataset.i);
    else go(cur + (b.classList.contains('next') ? 1 : -1));
    if (e.detail) b.blur(); // a mouse click leaves no focus ring (keyboard focus still shows)
  });
  L.DomEvent.disableClickPropagation(el);
  L.DomEvent.disableScrollPropagation(el);
  addEventListener('pointerdown', (e) => { if (!el.contains(e.target)) setMenu(false); }, true);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el.classList.contains('menu-open')) { setMenu(false); curBtn.focus(); return; } // site.js / photos.js leave Esc to the open menu
    // with a pile open (and no print held up — the lightbox has the arrows then), ← / → walk the trip
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !isIn() || openIdx < 0) return;
    if (document.querySelector('.pp-lightbox:not([hidden])')) return;
    e.preventDefault(); e.stopPropagation();
    go(cur + (e.key === 'ArrowRight' ? 1 : -1));
  }, true);
}
