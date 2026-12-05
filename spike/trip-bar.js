// Trip bar spike: design options for the bar that takes you from one photo stack to the next at 3×.
// The real site runs in the frame; each option here is drawn over it and drives it through the frame's
// window.__map / window.__stacks (same origin): a stop click = the stack's own deal() (glide + open).
// Settings persist in localStorage; "Copy settings" gives the JSON to bake into the site.

const KEY = 'fieldnotes-tripbar';
const INK = '#37332e', PAPER = '#f7f5ef', TILE = '#1aa0b4';

const FONTS = {
  ad: ['Architects Daughter', '"Architects Daughter", cursive', 400],
  system: ['System sans', 'system-ui, -apple-system, "Segoe UI", sans-serif', 500],
  serif: ['Serif', 'ui-serif, "Iowan Old Style", "Palatino", Georgia, serif', 500],
  amatic: ['Amatic SC', '"Amatic SC", cursive', 700],
  reenie: ['Reenie Beanie', '"Reenie Beanie", cursive', 400],
};
const BASE = { layout: 'bar', pos: 'top', show: 'zoomed', bg: INK, chip: TILE, cur: 'chip', sep: 'dots', font: 'ad', fs: 13, ls: 0.12, case: 'title', count: 'times',
  h: 56, r: 28, inset: 32, maxw: 1180, top: 16, sh: 0.6, op: 1, glass: 0, brand: true, arrows: true, dia: true, home: true, border: false, tape: false, gap: 2 };
const PRESETS = {
  ink: { label: 'Ink pill', note: 'pencil-lead dark, turquoise chip', bg: INK },
  tile: { label: 'Turquoise pill', note: 'like your reference', bg: TILE, chip: PAPER, font: 'serif', fs: 16, ls: 0, sep: 'none', gap: 4 },
  paper: { label: 'Paper print', note: 'a taped print on the sheet', bg: PAPER, chip: TILE, r: 3, sh: 0.75, tape: true, h: 54 },
  band: { label: 'Full-width band', note: 'edge to edge, slim', bg: INK, r: 0, inset: 0, top: 0, h: 46, sh: 0.35, cur: 'tint', maxw: 4000 },
  compact: { label: 'Compact pill', note: '‹ current ▾ › + list', layout: 'compact', bg: INK, h: 48, r: 24, brand: false, home: false },
  frost: { label: 'Frosted paper', note: 'see-through, blurred', bg: PAPER, op: 0.7, glass: 14, chip: INK, border: true, sh: 0.3 },
};
const SWATCHES = [INK, TILE, PAPER, '#b8432f', '#5f8c4e', '#1e3a5f', '#ffffff'];
const VIEWPORTS = { desktop: '100%', tablet: '820px', phone: '390px' };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let preset = saved.preset in PRESETS ? saved.preset : 'ink';
let o = { ...BASE, ...PRESETS[preset], ...(saved.o || {}) };
if (!['chip', 'tint'].includes(o.cur)) o.cur = 'tint'; // underline / bold were dropped
if (!o.case) o.case = 'title'; delete o.upper; // all caps was one of three letter cases now (user: "not FULL CAPS all the way")
if (!o.count) o.count = 'times';
let vpMode = saved.vp in VIEWPORTS ? saved.vp : 'desktop';
let compare = false;
const save = () => localStorage.setItem(KEY, JSON.stringify({ preset, o, vp: vpMode }));

const lum = (hex) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const on = (hex) => (lum(hex) > 0.4 ? INK : PAPER);

// ---------------- the live map in the frame ----------------
const vp = document.getElementById('vp'), frame = document.getElementById('site');
let M = null, S = [], openIdx = -1, cur = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
frame.addEventListener('load', async () => {
  const w = frame.contentWindow;
  for (let i = 0; i < 300 && !(w.__map && w.__stacks); i++) await sleep(100);
  M = w.__map; S = w.__stacks || [];
  const st = w.document.createElement('style');
  st.textContent = '.fc { display: none !important; }'; // the site's own controls (the frame's tablet carries the trip now)
  w.document.head.append(st);
  if (S.length) M.setView(S[0].centre(), M.getMaxZoom(), { animate: false });
  M.on('photostop', (e) => { openIdx = e.layer ? S.indexOf(e.layer) : -1; sync(); });
  M.on('moveend zoomend', sync);
  M.on('zoomanim zoomend', (e) => vp.classList.toggle('at-whole', (e.zoom ?? M.getZoom()) < M.getMaxZoom() - 0.02));
  draw();
});
const nearest = () => {
  if (openIdx >= 0) return openIdx;
  const mid = M.getSize().divideBy(2);
  let best = 0, bd = Infinity;
  S.forEach((ly, i) => { const d = M.latLngToContainerPoint(ly.centre()).distanceTo(mid); if (d < bd) { bd = d; best = i; } });
  return best;
};
const go = (i) => { if (!M || i < 0 || i >= S.length) return; openIdx = i; sync(); S[i].deal(); };
const whole = () => { const w = frame.contentWindow; if (w.document.documentElement.classList.contains('zoomed')) w.__controlDeps?.view(); }; // the lens seal's action

// ---------------- the bar ----------------
const ICON = {
  prev: '<svg viewBox="0 0 16 16"><path d="M10 3 5 8l5 5"/></svg>',
  next: '<svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5"/></svg>',
  home: '<svg viewBox="0 0 16 16"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>',
};
const COUNT_ICON = '<svg class="cnt-ico" viewBox="0 0 14 12" aria-hidden="true"><rect x="3.5" y="1" width="9" height="7.5" rx="1" transform="rotate(6 8 4.75)"/><rect x="1.2" y="3" width="9" height="7.5" rx="1"/></svg>';
function stopBtn(i, withCount, how = 'times') {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'stop'; b.dataset.i = i;
  const d = document.createElement('i'); d.className = 'dia';
  const n = document.createElement('span'); n.textContent = S[i].s.place || S[i].s.title;
  b.append(d, n);
  const k = S[i].s.photos.length;
  if (withCount && how !== 'none') {
    const c = document.createElement('span'); c.className = 'count';
    if (how === 'icon') c.innerHTML = COUNT_ICON;
    c.append(how === 'times' ? `×${k}` : how === 'words' ? `${k} photo${k > 1 ? 's' : ''}` : `${k}`);
    b.append(c);
  }
  b.setAttribute('aria-label', `${S[i].s.place}, ${k} photo${k > 1 ? 's' : ''}`);
  return b;
}
function makeBar(c) {
  const bar = document.createElement('nav');
  bar.className = `bar cur-${c.cur}${c.layout === 'compact' ? ' compact' : ''}${c.pos === 'bottom' ? ' bottom' : ''}${c.show === 'zoomed' ? ' zoomed-only' : ''}${c.border ? ' border' : ''}${c.tape ? ' taped' : ''}${c.dia ? '' : ' nodia'}`;
  const f = FONTS[c.font] || FONTS.ad, fg = on(c.bg), dark = lum(c.bg) <= 0.4;
  Object.entries({ '--bg': c.bg, '--fg': fg, '--chip': c.chip, '--chipfg': on(c.chip), '--homebg': dark ? PAPER : INK, '--homefg': dark ? c.bg : PAPER,
    '--h': `${c.h}px`, '--r': `${c.r}px`, '--inset': `${c.inset}px`, '--maxw': `${c.maxw}px`, '--top': `${c.top}px`, '--sh': c.sh, '--op': c.op, '--glass': `${c.glass}px`,
    '--font': f[1], '--fw': f[2], '--fs': `${c.fs}px`, '--ls': `${c.ls}em`, '--tt': c.case === 'caps' ? 'uppercase' : 'none', '--fv': c.case === 'small' ? 'small-caps' : 'normal', '--gap': `${c.gap}px` })
    .forEach(([k, v]) => bar.style.setProperty(k, v));
  const arrow = (d) => `<button type="button" class="arr ${d}" aria-label="${d === 'prev' ? 'Previous' : 'Next'} stop">${ICON[d]}</button>`;
  if (c.layout === 'compact') {
    bar.innerHTML = `${arrow('prev')}<div style="position:relative"><button type="button" class="cur-btn" aria-haspopup="true"><i class="dia"></i><span class="cur-name"></span>${ICON.chev}</button><div class="menu"></div></div>${arrow('next')}${c.home ? `<button type="button" class="home">${ICON.home}Whole map</button>` : ''}`;
    const menu = bar.querySelector('.menu');
    S.forEach((_, i) => menu.append(stopBtn(i, true, c.count)));
  } else {
    bar.innerHTML = `${c.brand ? '<div class="brand"><small>Field notes from</small>Afghanistan</div>' : ''}${c.arrows ? arrow('prev') : ''}<div class="stops"></div>${c.arrows ? arrow('next') : ''}${c.home ? `<button type="button" class="home">${ICON.home}Whole map</button>` : ''}`;
    const stops = bar.querySelector('.stops');
    const edges = () => { stops.classList.toggle('more-l', stops.scrollLeft > 2); stops.classList.toggle('more-r', stops.scrollLeft < stops.scrollWidth - stops.clientWidth - 2); };
    stops.addEventListener('scroll', edges, { passive: true }); requestAnimationFrame(edges);
    S.forEach((_, i) => {
      if (i && c.sep !== 'none') { const s = document.createElement('i'); s.className = `sep ${c.sep}`; stops.append(s); }
      stops.append(stopBtn(i));
    });
  }
  return bar;
}

function draw() {
  vp.querySelectorAll('.bar, .tag').forEach((e) => e.remove());
  vp.style.setProperty('--vpw', VIEWPORTS[vpMode]);
  if (!M) return;
  if (!compare) vp.append(makeBar(o));
  else {
    let y = 14;
    Object.entries(PRESETS).forEach(([k, p], n) => {
      const c = { ...BASE, ...p, pos: 'top', show: 'always' }, bar = makeBar(c);
      bar.style.setProperty('--top', `${y}px`); // every option keeps its own look, one under the other
      const tag = document.createElement('span');
      tag.className = 'tag'; tag.textContent = `${n + 1} · ${p.label} — use this`; tag.style.top = `${y + c.h + 4}px`; tag.dataset.preset = k;
      vp.append(bar, tag);
      y += c.h + 34;
    });
  }
  sync();
}
function sync() {
  if (!M || !S.length) return;
  cur = nearest();
  for (const bar of vp.querySelectorAll('.bar')) {
    bar.querySelectorAll('.stop').forEach((b) => { const here = +b.dataset.i === cur; b.classList.toggle('here', here); b.setAttribute('aria-current', here ? 'location' : 'false'); });
    bar.querySelectorAll('.arr.prev').forEach((b) => { b.disabled = cur <= 0; });
    bar.querySelectorAll('.arr.next').forEach((b) => { b.disabled = cur >= S.length - 1; });
    const nm = bar.querySelector('.cur-name'); if (nm) nm.textContent = S[cur].s.place || S[cur].s.title;
    const sc = bar.querySelector('.stops'), el = sc?.querySelector('.stop.here');
    if (el) sc.scrollTo({ left: el.offsetLeft - sc.offsetLeft - (sc.clientWidth - el.offsetWidth) / 2 });
  }
}
vp.addEventListener('click', (e) => {
  const tag = e.target.closest('.tag');
  if (tag) { pick(tag.dataset.preset); compare = false; panel(); draw(); return; }
  const b = e.target.closest('button');
  if (!b) return;
  const bar = b.closest('.bar');
  if (b.classList.contains('cur-btn')) { bar.classList.toggle('menu-open'); return; }
  bar?.classList.remove('menu-open');
  if (b.dataset.i) go(+b.dataset.i);
  else if (b.classList.contains('prev')) go(cur - 1);
  else if (b.classList.contains('next')) go(cur + 1);
  else if (b.classList.contains('home')) whole();
});
addEventListener('blur', () => vp.querySelectorAll('.menu-open').forEach((b) => b.classList.remove('menu-open'))); // a click into the map

// ---------------- panel ----------------
const P = document.getElementById('panel');
function pick(k) { preset = k; o = { ...BASE, ...PRESETS[k] }; save(); }
function panel() {
  P.innerHTML = `<h1>Trip bar — design options</h1>
    <p class="note">The live map is in the frame: click a stop, the arrows or "Whole map" — they really glide and open the stacks.
    Pick an option, tweak it, then <b>Copy settings</b>.</p>
    <h2>Options</h2><div class="presets"></div>
    <div class="btns"><button type="button" id="cmp" class="${compare ? 'primary' : ''}">${compare ? 'Back to one' : 'Compare all'}</button></div>
    <h2>Preview</h2><div id="vpSeg"></div>
    <h2>Layout</h2><div id="g-layout"></div>
    <h2>Colour</h2><div id="g-colour"></div>
    <h2>Type</h2><div id="g-type"></div>
    <h2>Shape</h2><div id="g-shape"></div>
    <h2>Pieces</h2><div id="g-parts"></div>
    <h2>Settings</h2><div class="btns"><button type="button" class="primary" id="copy">Copy settings</button><button type="button" id="reset">Reset option</button></div>
    <textarea id="out" readonly></textarea>`;
  const pres = P.querySelector('.presets');
  for (const [k, p] of Object.entries(PRESETS)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = k === preset ? 'on' : '';
    b.innerHTML = `<b><i class="sw" style="background:${(p.bg || BASE.bg)}"></i>${p.label}</b><span>${p.note}</span>`;
    b.onclick = () => { pick(k); compare = false; panel(); draw(); };
    pres.append(b);
  }
  P.querySelector('#cmp').onclick = () => { compare = !compare; panel(); draw(); };
  P.querySelector('#vpSeg').append(seg(null, ['desktop', 'tablet', 'phone'], vpMode, (v) => { vpMode = v; save(); draw(); }));
  const set = (k) => (v) => { o[k] = v; save(); draw(); out(); };
  const g = (id) => P.querySelector(`#g-${id}`);
  g('layout').append(row('Kind', seg('layout', ['bar', 'compact'])), row('Position', seg('pos', ['top', 'bottom'])), row('Shown', seg('show', ['zoomed', 'always'])));
  g('colour').append(row('Bar', swatches('bg')), row('Current', swatches('chip')), row('Current as', seg('cur', ['chip', 'tint'])),
    range('op', 'Opacity', 0.4, 1, 0.01), range('glass', 'Glass blur', 0, 24, 1, 'px'), range('sh', 'Shadow', 0, 1.5, 0.05));
  g('type').append(row('Font', select('font', Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f[0]])))), range('fs', 'Size', 10, 24, 0.5, 'px'),
    range('ls', 'Letter spacing', 0, 0.3, 0.01, 'em'), row('Letter case', seg('case', ['title', 'small', 'caps'])), row('Photo count', select('count', { times: '×5', icon: 'icon + 5', num: '5', words: '5 photos', none: 'none' })), row('Between stops', select('sep', { none: 'nothing', dots: 'dotted road', line: 'line', slash: 'slash', arrow: 'arrow' })), range('gap', 'Stop gap', 0, 24, 1, 'px'));
  g('shape').append(range('h', 'Height', 32, 80, 1, 'px'), range('r', 'Corner radius', 0, 40, 1, 'px'), range('inset', 'Side inset', 0, 120, 1, 'px'),
    range('maxw', 'Max width', 480, 1600, 10, 'px'), range('top', 'Edge offset', 0, 60, 1, 'px'));
  g('parts').append(row('Title', check('brand')), row('← → arrows', check('arrows')), row('Diamonds', check('dia')), row('Whole map', check('home')),
    row('Outline', check('border')), row('Tape', check('tape')));
  P.querySelector('#copy').onclick = () => { out(); navigator.clipboard?.writeText(P.querySelector('#out').value); };
  P.querySelector('#reset').onclick = () => { pick(preset); panel(); draw(); };
  out();

  function row(label, el) { const r = document.createElement('div'); r.className = 'row two'; r.innerHTML = `<span>${label}</span>`; r.append(el); return r; }
  function range(k, label, min, max, step, unit = '') {
    const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${o[k]}"><output>${o[k]}${unit}</output>`;
    const inp = r.querySelector('input'), op = r.querySelector('output');
    inp.oninput = () => { op.textContent = `${inp.value}${unit}`; set(k)(+inp.value); };
    return r;
  }
  function seg(k, opts, val = o[k], cb = set(k)) {
    const s = document.createElement('div'); s.className = 'seg';
    for (const v of opts) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = v; b.className = v === val ? 'on' : '';
      b.onclick = () => { s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); cb(v); };
      s.append(b);
    }
    return s;
  }
  function swatches(k) {
    const s = document.createElement('div'); s.className = 'sws';
    const mark = () => s.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.c.toLowerCase() === o[k].toLowerCase()));
    const ci = document.createElement('input'); ci.type = 'color'; ci.value = o[k]; ci.oninput = () => { set(k)(ci.value); mark(); };
    for (const c of SWATCHES) { const b = document.createElement('button'); b.type = 'button'; b.dataset.c = c; b.style.background = c; b.title = c; b.onclick = () => { set(k)(c); mark(); ci.value = c; }; s.append(b); }
    s.append(ci); mark();
    return s;
  }
  function select(k, opts) {
    const s = document.createElement('select');
    for (const [v, l] of Object.entries(opts)) { const op = document.createElement('option'); op.value = v; op.textContent = l; op.selected = v === o[k]; s.append(op); }
    s.onchange = () => set(k)(s.value);
    return s;
  }
  function check(k) { const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!o[k]; c.onchange = () => set(k)(c.checked); return c; }
}
function out() { const t = P.querySelector('#out'); if (t) t.value = JSON.stringify({ option: preset, ...o }, null, 1); }
panel();
document.getElementById('hidePanel').onclick = (e) => { document.body.classList.toggle('nopanel'); e.target.textContent = document.body.classList.contains('nopanel') ? 'Show panel' : 'Hide panel'; };
