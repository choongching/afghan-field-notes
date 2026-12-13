// The narrow-screen state: on a phone (or a window squeezed too narrow) the site shows nothing of itself, only a
// quiet sheet of the site's own paper, in its frame, saying in plain words that it is made for a bigger screen.
// Tablets pass. Designed on spike/narrow-screen.html (2026-12-13; the user: "we dont allow this site to be viewed on
// Mobile viewport, tablet is fine … a nice blank screen with the same UI style").
//
// Who is turned away — one media query, so CSS (instant, before any script) and JS agree:
//   · any window narrower than `minWidth` (a phone upright; a desktop window squeezed thin), or
//   · a touch screen shorter than `phoneHeight` (a phone on its side: wide, but only ~390–430 px tall).
// A tablet's short side is 744 px or more (iPad mini), so it passes either way round.
//
// narrowQuery(o) → the media query · isNarrow(o) → boolean, now
// mountNarrow(doc, o) → Promise<{ el, set(patch), remove() }>: the state itself, fixed over everything (z 3000), drawn
// from the site's own parts (js/map/deco-frame.js, js/map/paper.js, js/map/pencil.js, the toranj of the top tablet),
// loaded only when it is needed. It redraws on resize.

export const NARROW_DEFAULTS = {
  look: 'title',      // title | note | legend | blank (LOOKS)
  copy: 'wide',       // a key of COPY
  minWidth: 700,      // px (CSS): narrower windows are turned away
  phoneHeight: 600,   // px (CSS): touch screens shorter than this are too (a phone on its side)
  frame: true,        // the engraved border round the screen
  mark: true,         // the toranj (the top tablet's medallion) over the words
  credit: true,       // "Photographs by Choong Ching, Teo" at the foot
  size: 1,            // the lettering, × its size
  tilt: -1.2,         // degrees: the block sits a touch askew, like the title block
  enter: 'settle',    // settle (a soft rise into place, as the title block does) | none
  as: '',             // (spike previews only) 'phone' | 'computer': which words to show, instead of asking the device
};

export const LOOKS = {
  title: ['A · Title page', 'The site\'s title, lettered as on the map ("Field Notes from / AFGHANISTAN" between pencil rules), then the note in the letter\'s hand under it.'],
  note: ['B · A note', 'No title: the toranj and two handwritten lines in the middle of the sheet, nothing else. The quietest that still says why.'],
  legend: ['C · Legend', 'Lettered like the map\'s legend and the "today" slip: caps labels, dotted leaders, handwritten values. Under a small title.'],
  blank: ['D · Nearly blank', 'Just the paper in its frame and one short pencilled line, small, low in the sheet.'],
};

// [the first line, then on a phone or tablet-less device, then on a computer whose window is too narrow]
// in plain, warm words, as a person would say it (the user, 2026-12-13: "this site! not journal … don't try to be too
// robotic"). [the first line, then on a phone, then on a computer whose window is too narrow]. ASCII only: the hand
// fonts have no curly quotes or dashes.
export const COPY = {
  wide: ['This site is best seen on a bigger screen.', 'Please open it on a wide screen device.', 'Please make this window a little wider.'], // the user's own words, 2026-12-13
  bigger: ['This site is best seen on a bigger screen.', "Come back on a laptop, desktop or tablet, and it's all there.", "Make this window a little wider, and it's all there."],
  sorry: ['Sorry, this site needs a bigger screen.', 'Please come back on a laptop, desktop or tablet.', 'Try making this window a little wider.'],
  worth: ['The photographs here need a bit more room.', "Open this site on a laptop, desktop or tablet. It's worth it.", "Stretch this window a little wider. It's worth it."],
  afraid: ["This site is too big for a phone, I'm afraid.", "It's waiting for you on a laptop, desktop or tablet.", "Pull this window a bit wider and it's all yours."],
};
// the legend look: [label, value] rows
const LEGEND = {
  device: [['This site', 'needs a bigger screen'], ['Try', 'a wide screen device']],
  window: [['This site', 'needs more room'], ['Try', 'a wider window']],
};

export const narrowQuery = (o = NARROW_DEFAULTS) =>
  `(max-width: ${o.minWidth - 0.02}px), (pointer: coarse) and (max-height: ${o.phoneHeight - 0.02}px)`;
export const isNarrow = (o = NARROW_DEFAULTS, win = window) => win.matchMedia(narrowQuery(o)).matches;
// a computer (mouse or trackpad) whose window is just too narrow: then the words ask for a wider window
const onComputer = (win) => win.matchMedia('(pointer: fine)').matches;

const url = (p) => new URL(p, import.meta.url).href;
const CSS = `
@font-face { font-family: "NS Kalam"; src: url("${url('../fonts/hand/kalam.ttf')}") format("truetype"); font-display: block; }
@font-face { font-family: "NS Amatic"; src: url("${url('../fonts/hand/amatic-sc.ttf')}") format("truetype"); font-weight: 700; font-display: block; }
@font-face { font-family: "NS Architects"; src: url("${url('../fonts/hand/architects-daughter.ttf')}") format("truetype"); font-display: block; }
.ns { position: fixed; inset: 0; z-index: 3000; background: #ebe7dd; color: #37332e; overflow: hidden; display: flex; flex-direction: column; align-items: center;
  --ns-fs: calc(var(--ns-size) * clamp(14px, min(4.4vw, 4.6vh), 22px));
  --ink: #37332e; -webkit-user-select: none; user-select: none; }
.ns-pp { position: absolute; inset: 0; pointer-events: none; background-repeat: repeat; mix-blend-mode: soft-light; }
.ns-age { position: absolute; inset: 0; pointer-events: none; mix-blend-mode: multiply;
  background: radial-gradient(18% 14% at 12% 22%, rgb(150 115 70 / .04), transparent 70%),
    radial-gradient(10% 9% at 83% 71%, rgb(150 115 70 / .035), transparent 70%),
    radial-gradient(115% 95% at 46% 42%, transparent 55%, rgb(110 90 60 / .10) 88%, rgb(90 72 48 / .16)); }
.ns-frame { position: absolute; inset: 0; pointer-events: none; }
.ns-frame > svg { position: absolute; inset: 0; display: block; }
.ns-body { position: relative; box-sizing: border-box; width: 100%; max-width: 34em; text-align: center; padding: 0 max(8vw, 28px); rotate: var(--ns-tilt); font-size: var(--ns-fs); margin: auto 0; }
.ns.enter .ns-body { animation: ns-settle .9s ease .25s both; }
@keyframes ns-settle { from { opacity: 0; translate: 0 6px; } to { opacity: 1; translate: 0 0; } }
@media (prefers-reduced-motion: reduce) { .ns.enter .ns-body { animation: none; } }
.ns-kicker { font: 700 1.5em/1 "NS Amatic", cursive; letter-spacing: .07em; }
.ns-title { font: 700 min(3.7em, 17vw, 19vh)/.86 "NS Amatic", cursive; letter-spacing: .05em; margin: .04em 0 0; white-space: nowrap; -webkit-text-stroke: .018em currentColor; }
.ns-rule { display: block; overflow: visible; margin: .2em auto; max-width: 100%; }
.ns-mark { display: block; margin: 0 auto .9em; color: var(--ink); }
.ns-mark .rr-sym { display: inline-block; fill: none; stroke: currentColor; stroke-width: 1.1; stroke-linecap: round; stroke-linejoin: round; overflow: visible; }
.ns-mark .rr-line { opacity: .45; } .ns-mark .rr-wash { fill: #5f8c4e; fill-opacity: .3; } .ns-mark .rr-dot { fill: currentColor; stroke: none; opacity: .7; }
.ns-title + .ns-rule + .ns-mark, .ns-rule + .ns-mark { margin-top: 1.1em; }
.ns-note { font: 1em/1.45 "NS Kalam", cursive; margin: 0; }
.ns-note + .ns-note { margin-top: .35em; opacity: .82; }
.ns-credit { position: relative; flex: none; margin: 0 0 max(4.2vh, 22px); text-align: center; font: 700 var(--ns-fs)/1 "NS Amatic", cursive; letter-spacing: .08em; opacity: .62; }
.ns-credit:empty { display: none; }
.ns-legend { display: grid; gap: .3em; margin: 1.1em auto 0; width: min(100%, 22em); text-align: left; }
.ns-row { display: flex; align-items: baseline; gap: .3em; }
.ns-k { font: .7em/1 "NS Architects", cursive; letter-spacing: .14em; text-transform: uppercase; white-space: nowrap; }
.ns-dots { flex: 1; min-width: 1em; height: .2em; border-bottom: 2px dotted currentColor; opacity: .45; translate: 0 -.2em; }
.ns-v { font: 1em/1.2 "NS Kalam", cursive; text-align: right; }
.ns-small .ns-kicker { font-size: 1.1em; } .ns-small .ns-title { font-size: min(2.3em, 12vw); }
.ns-body.ns-blank { margin: auto 0 18vh; }
.ns-blank .ns-note { font-size: .92em; opacity: .75; }
`;

let parts = null; // the site's drawing modules, loaded once
const load = () => (parts ??= Promise.all([
  import('./map/deco-frame.js'), import('./map/paper.js'), import('./map/pencil.js'), import('./engine.js'), import('./map3d/letter-reread.js'),
]).then(([frame, paper, pencil, engine, reread]) => ({ frame, paper, pencil, engine, reread })));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export async function mountNarrow(doc = document, settings = {}) {
  const win = doc.defaultView;
  let o = { ...NARROW_DEFAULTS, ...settings };
  const P = await load();
  const st = doc.createElement('style'); st.textContent = CSS; doc.head.append(st);
  const el = doc.createElement('div'); el.className = 'ns'; el.id = 'narrow'; el.setAttribute('role', 'main');
  el.innerHTML = '<div class="ns-pp ns-mottle" aria-hidden="true"></div><div class="ns-pp ns-tooth" aria-hidden="true"></div><div class="ns-age" aria-hidden="true"></div><div class="ns-frame" aria-hidden="true"></div><div class="ns-body"></div><div class="ns-credit"></div>';
  doc.body.append(el);
  const body = el.querySelector('.ns-body');

  // the paper: the sheet's own tiles, fixed to the screen
  const toUrl = (c) => new Promise((res) => c.toBlob((b) => res(URL.createObjectURL(b)), 'image/png'));
  const po = P.paper.PAPER_DEFAULTS;
  Promise.all([toUrl(P.paper.toothTile(po, Math.min(2, win.devicePixelRatio || 1))), toUrl(P.paper.mottleTile(po))]).then(([t, m]) => {
    el.querySelector('.ns-tooth').style.cssText = `background-image:url(${t});background-size:512px;opacity:${po.strength}`;
    el.querySelector('.ns-mottle').style.cssText = `background-image:url(${m});background-size:${Math.round(1400 * po.mottleSize)}px;opacity:${po.strength}`;
  });

  const rule = (w, h, seed, heavy) => {
    const r = P.engine.rng(seed), { brush } = P.pencil;
    const svg = heavy
      ? brush([[1, 5], [w * 0.33, 4], [w * 0.67, 6], [w - 2, 4.6]], r, { w: 3.4, o: 0.85, taperIn: 0.04, taperOut: 0.18 }) + brush([[6, 7.5], [w * 0.42, 6.6], [w * 0.83, 8]], r, { w: 1.4, o: 0.4, taperIn: 0.1, taperOut: 0.4 })
      : brush([[1, 3], [w * 0.35, 2.4], [w * 0.7, 3.6], [w - 2, 2.8]], r, { w: 1.1, o: 0.6, taperIn: 0.05, taperOut: 0.3 });
    return `<svg class="ns-rule" width="${w}" height="${h}" style="width:${(w / 16).toFixed(2)}em;height:auto" viewBox="0 0 ${w} ${h}" aria-hidden="true">${svg}</svg>`;
  };
  const mark = () => (o.mark ? `<span class="ns-mark" aria-hidden="true">${P.reread.symbolSVG('toranj', { height: 26 * o.size })}</span>` : '');
  const title = (small) => `<div class="${small ? 'ns-small' : ''}"><div class="ns-kicker">Field Notes from</div>${rule(230, 6, 'ns-thin')}<h1 class="ns-title">AFGHANISTAN</h1>${rule(360, 10, 'ns-heavy', true)}</div>`;

  function render() {
    const computer = o.as ? o.as === 'computer' : onComputer(win), [first, device, windowed] = COPY[o.copy] || COPY.bigger;
    const second = computer ? windowed : device;
    el.style.setProperty('--ns-size', o.size);
    el.style.setProperty('--ns-tilt', `${o.tilt}deg`);
    el.querySelector('.ns-frame').innerHTML = o.frame ? P.frame.drawFrame(P.frame.FRAME_DEFAULTS, win.innerWidth, win.innerHeight).svg : '';
    el.querySelector('.ns-credit').textContent = o.credit && o.look !== 'blank' ? 'Photographs by Choong Ching, Teo' : '';
    body.className = `ns-body${o.look === 'blank' ? ' ns-blank' : ''}`;
    const notes = `<p class="ns-note">${esc(first)}</p><p class="ns-note">${esc(second)}</p>`;
    if (o.look === 'note') body.innerHTML = mark() + notes;
    else if (o.look === 'legend') {
      const rows = LEGEND[computer ? 'window' : 'device'].map(([k, v]) => `<div class="ns-row"><span class="ns-k">${esc(k)}</span><span class="ns-dots"></span><span class="ns-v">${esc(v)}</span></div>`).join('');
      body.innerHTML = title(true) + `<div class="ns-legend">${rows}</div>`;
    } else if (o.look === 'blank') body.innerHTML = `<p class="ns-note">${esc(first)} ${esc(second)}</p>`;
    else body.innerHTML = title(false) + mark() + notes;
    el.setAttribute('aria-label', `${first} ${second}`);
  }
  function enter() {
    el.classList.remove('enter'); void el.offsetWidth;
    if (o.enter === 'settle') el.classList.add('enter');
  }
  let rz = 0;
  const onResize = () => { win.cancelAnimationFrame(rz); rz = win.requestAnimationFrame(render); };
  win.addEventListener('resize', onResize);
  await doc.fonts?.load?.('20px "NS Kalam"').catch(() => {});
  render(); enter();
  return {
    el,
    get options() { return o; },
    set(patch) { const again = 'enter' in patch || 'look' in patch; o = { ...o, ...patch }; render(); if (again) enter(); },
    replay: enter,
    remove() { win.removeEventListener('resize', onResize); el.remove(); st.remove(); },
  };
}

// ---------- the gate (the site's entry: js/boot-3d.js, js/boot-flat.js) ----------
// The site starts only on a screen wide enough. Too narrow at load: the sheet, and nothing of the site is even loaded
// (no map, no WebGL, no music, no photos); widened later (a window dragged wider), the site starts there and then.
// Narrowed mid-visit (a desktop window): the sheet covers it, the site waits behind; wider again, the sheet goes.
// The CSS in index.html / flat.html <head> hides the page before any script runs (the same query: keep them in step
// with NARROW_DEFAULTS, and the preloads' media there). ?anysize = no gate (tests at phone sizes).
export function gate(start, o = NARROW_DEFAULTS) {
  if (new URLSearchParams(location.search).has('anysize')) { document.documentElement.classList.add('ns-anysize'); return start(); }
  const mq = matchMedia(narrowQuery(o));
  let sheet = null, started = false;
  const show = () => { sheet ??= mountNarrow(document, o).catch((err) => { console.error('the narrow screen:', err); sheet = null; }); };
  const hide = () => { sheet?.then((s) => s?.remove()); sheet = null; };
  const go = () => { started = true; return start(); };
  mq.addEventListener('change', () => {
    if (mq.matches) show();
    else { hide(); if (!started) go(); }
  });
  if (mq.matches) { show(); return null; }
  return go();
}
