// Gallery peek spike: the held-up-close view with the neighbouring prints peeking in from the screen edges.
// Real photos from data/photos.json over the live map (blurred). Click a peek / swipe / ← → slides the row.
// At the ends of a stack there is nothing on that side — unless "Across stops" lets the row run on into the
// next place. Settings persist in localStorage; "Copy settings" gives the JSON to bake into the site.

const KEY = 'fieldnotes-gallerypeek';
const EASES = { smooth: 'cubic-bezier(.2,.7,.2,1)', gentle: 'cubic-bezier(.45,0,.2,1)', spring: 'cubic-bezier(.3,1.3,.5,1)', quick: 'cubic-bezier(.3,.9,.3,1)' };
const BASE = { peek: 150, scale: 0.92, tilt: 8, tiltMode: 'mirror', dim: 0.15, pblur: 0, size: 0.5, maxw: 900, gap: 40, dur: 520, ease: 'smooth',
  tint: 0.32, bblur: 5, bsat: 0.7, arrows: false, dots: true, peekCap: false, across: false };
const PRESETS = {
  edge: { label: 'Edge peek', note: 'your sketch: big, tilted, at the edges' },
  gentle: { label: 'Gentle peek', note: 'smaller, dimmed, soft', peek: 90, scale: 0.8, tilt: 4, dim: 0.35, pblur: 1.5 },
  film: { label: 'Filmstrip', note: 'flat row, more of each', peek: 260, scale: 0.72, tilt: 0, dim: 0.3, gap: 36 },
  scatter: { label: 'Scattered prints', note: 'loose, like on a table', peek: 210, scale: 0.86, tilt: 11, tiltMode: 'random', dim: 0 },
  trip: { label: 'Whole trip', note: 'runs on into the next stop', across: true, peekCap: true },
};
const VIEWPORTS = { desktop: '100%', tablet: '820px', phone: '390px' };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let preset = saved.preset in PRESETS ? saved.preset : 'edge';
let o = { ...BASE, ...PRESETS[preset], ...(saved.o || {}) };
let vpMode = saved.vp in VIEWPORTS ? saved.vp : 'desktop';
let stopIdx = Number.isInteger(saved.stop) ? saved.stop : -1;
const save = () => localStorage.setItem(KEY, JSON.stringify({ preset, o, vp: vpMode, stop: stopIdx }));

const vp = document.getElementById('vp'), gal = document.getElementById('gal'), dotsEl = document.getElementById('dots'), frame = document.getElementById('site');
const safeUrl = (u) => { const t = String(u ?? '').trim(); return /^https:\/\//i.test(t) || /^\.{0,2}\/(?!\/)/.test(t) ? t : ''; };
const fromRoot = (u) => (u.startsWith('./') ? `../${u.slice(2)}` : u); // photos.json paths are relative to the site root
const seeded = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };

let stacks = [], seq = [], els = [], cur = 0;
const { stacks: all } = await fetch('../data/photos.json').then((r) => r.json());
stacks = all.filter((s) => s && s.precision !== 'hidden' && Array.isArray(s.photos) && s.photos.length);
if (stopIdx < 0 || stopIdx >= stacks.length) stopIdx = stacks.reduce((b, s, i) => (s.photos.length > stacks[b].photos.length ? i : b), 0); // the biggest stack

// the map behind: the live site at 3×, moved to the stack's place
let M = null, S = [];
frame.addEventListener('load', async () => {
  const w = frame.contentWindow;
  for (let i = 0; i < 300 && !(w.__map && w.__stacks); i++) await new Promise((r) => setTimeout(r, 100));
  M = w.__map; S = w.__stacks || [];
  const st = w.document.createElement('style'); st.textContent = '.trip, .zoom, .back-note { display: none !important; }'; w.document.head.append(st);
  centreMap();
});
const centreMap = () => { const s = seq[cur]?.s; const ly = S.find((l) => l.s.id === s?.id); if (M && ly) M.setView(ly.centre(), M.getMaxZoom(), { animate: false }); };

function build() {
  seq = o.across ? stacks.flatMap((s) => s.photos.map((p, i) => ({ s, p, i }))) : stacks[stopIdx].photos.map((p, i) => ({ s: stacks[stopIdx], p, i }));
  if (o.across) cur = seq.findIndex((e) => e.s === stacks[stopIdx]); else cur = 0;
  gal.textContent = '';
  els = seq.map((e, k) => {
    const f = document.createElement('figure'); f.className = 'gp'; f.dataset.k = k;
    const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; img.dataset.src = fromRoot(safeUrl(e.p.img));
    const cap = document.createElement('figcaption'), b = document.createElement('b'), n = document.createElement('span');
    b.textContent = e.s.title && e.s.title !== e.s.place ? `${e.s.place} — ${e.s.title}` : e.s.place;
    n.className = 'n'; n.textContent = `${e.i + 1} / ${e.s.photos.length}`;
    cap.append(b, n);
    const tape = document.createElement('i'); tape.className = 'tape';
    const ns = document.createElement('span'); ns.className = 'next-stop'; ns.textContent = e.s.place;
    f.append(tape, img, cap, ns);
    return f;
  });
  gal.append(...els);
  dotsEl.textContent = '';
  layout(true);
}

function layout(instant = false) {
  const vw = gal.clientWidth, vh = gal.clientHeight, cx = vw / 2, cy = vh / 2;
  if (instant) gal.style.setProperty('--dur', '0ms');
  vp.style.setProperty('--dur', `${o.dur}ms`); vp.style.setProperty('--ease', EASES[o.ease]);
  vp.style.setProperty('--tint', o.tint); vp.style.setProperty('--bblur', `${o.bblur}px`); vp.style.setProperty('--bsat', o.bsat);
  vp.style.setProperty('--pdim', o.dim); vp.style.setProperty('--pblur', `${o.pblur}px`);
  const size = (e) => { // content width/height of a print at full (centre) size: the whole photo, portrait stays portrait
    const a = e.p.w > 0 && e.p.h > 0 ? e.p.w / e.p.h : 4 / 3;
    const w = Math.round(Math.min(vw * o.size, o.maxw, (vh - 190) * a));
    return { w, h: Math.round(w / a), W: w + 36, H: Math.round(w / a) + 18 + 60 };
  };
  const c = size(seq[cur]);
  els.forEach((el, k) => {
    const e = seq[k], d = k - cur, z = size(e);
    const img = el.querySelector('img');
    img.style.width = `${z.w}px`; img.style.height = `${z.h}px`; el.style.width = `${z.w}px`;
    if (Math.abs(d) <= 2 && !img.getAttribute('src')) img.src = img.dataset.src; // load the near ones
    let x = cx, s = 1, rot = (seeded(`${e.s.id}${e.i}`) - 0.5) * 3, cls = 'gp';
    const tiltOf = (sign) => (o.tiltMode === 'random' ? (seeded(`t${e.s.id}${e.i}`) - 0.2) * o.tilt * sign * 1.4 : o.tilt * sign);
    if (d !== 0) {
      s = o.scale; const half = (z.W * s) / 2;
      if (Math.abs(d) === 1) {
        x = d > 0 ? Math.max(cx + c.W / 2 + o.gap + half, vw - o.peek + half) : Math.min(cx - c.W / 2 - o.gap - half, o.peek - half);
        cls += ' peek';
      } else {
        x = d > 0 ? vw + half + 40 + (d - 2) * 10 : -half - 40 - (-d - 2) * 10;
        cls += ' away';
      }
      rot = tiltOf(Math.sign(d));
      if (!o.peekCap) cls += ' no-cap';
      cls += d > 0 ? ' r' : ' l';
      if (e.s !== seq[cur].s) cls += ' other';
    }
    el.className = cls;
    el.style.zIndex = 10 - Math.abs(d);
    el.style.transform = `translate(${(x - z.W / 2).toFixed(1)}px, ${(cy - z.H / 2).toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${s})`;
  });
  // arrows + position marks (within the current stack)
  vp.querySelector('.nav.prev').hidden = !o.arrows || cur <= 0;
  vp.querySelector('.nav.next').hidden = !o.arrows || cur >= seq.length - 1;
  const st = seq[cur].s;
  dotsEl.hidden = !o.dots || st.photos.length < 2;
  if (dotsEl.childElementCount !== st.photos.length) { dotsEl.textContent = ''; st.photos.forEach(() => dotsEl.append(document.createElement('i'))); }
  [...dotsEl.children].forEach((d, i) => d.classList.toggle('on', i === seq[cur].i));
  if (instant) { gal.offsetWidth; requestAnimationFrame(() => gal.style.removeProperty('--dur')); }
}
const go = (k) => {
  if (k < 0 || k >= seq.length || k === cur) return;
  const moved = seq[k].s !== seq[cur].s;
  cur = k; layout();
  if (moved) { stopIdx = stacks.indexOf(seq[cur].s); save(); centreMap(); }
};

let swiped = 0;
gal.addEventListener('click', (e) => { if (performance.now() - swiped < 300) return; const f = e.target.closest('.gp'); if (f && f.classList.contains('peek')) go(+f.dataset.k); });
vp.querySelector('.nav.prev').onclick = () => go(cur - 1);
vp.querySelector('.nav.next').onclick = () => go(cur + 1);
addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') go(cur - 1); if (e.key === 'ArrowRight') go(cur + 1); });
// swipe / drag: the row follows a little, a long enough flick steps
let down = null;
gal.addEventListener('pointerdown', (e) => { down = { x: e.clientX, t: performance.now() }; });
addEventListener('pointerup', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x; down = null;
  if (Math.abs(dx) > 50) { swiped = performance.now(); go(cur + (dx < 0 ? 1 : -1)); }
});
addEventListener('resize', () => layout(true));

// ---------------- panel ----------------
const P = document.getElementById('panel');
function pick(k) { preset = k; o = { ...BASE, ...PRESETS[k] }; save(); }
function panel() {
  P.innerHTML = `<h1>Gallery peek — design options</h1>
    <p class="note">Real photos over the live map. Click a peeking print, swipe, or use ← →. At the first / last photo of a stop there is nothing on that side (unless <b>Across stops</b>).</p>
    <h2>Options</h2><div class="presets"></div>
    <h2>Stop</h2><div id="g-stop"></div>
    <h2>Preview</h2><div id="g-vp"></div>
    <h2>Peeks</h2><div id="g-peek"></div>
    <h2>Centre print</h2><div id="g-centre"></div>
    <h2>Motion</h2><div id="g-motion"></div>
    <h2>Backdrop</h2><div id="g-back"></div>
    <h2>Pieces</h2><div id="g-parts"></div>
    <h2>Settings</h2><div class="btns"><button type="button" class="primary" id="copy">Copy settings</button><button type="button" id="reset">Reset option</button></div>
    <textarea id="out" readonly></textarea>`;
  const pres = P.querySelector('.presets');
  for (const [k, p] of Object.entries(PRESETS)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = k === preset ? 'on' : '';
    b.innerHTML = `<b>${p.label}</b><span>${p.note}</span>`;
    b.onclick = () => { const across = o.across; pick(k); panel(); if (across !== o.across) build(); else layout(); };
    pres.append(b);
  }
  const g = (id) => P.querySelector(`#g-${id}`);
  const set = (k, rebuild) => (v) => { o[k] = v; save(); out(); if (rebuild) build(); else layout(); };
  const stopSel = document.createElement('select');
  stacks.forEach((s, i) => { const op = document.createElement('option'); op.value = i; op.textContent = `${s.place} — ${s.photos.length} photo${s.photos.length > 1 ? 's' : ''}`; op.selected = i === stopIdx; stopSel.append(op); });
  stopSel.onchange = () => { stopIdx = +stopSel.value; save(); build(); centreMap(); };
  g('stop').append(row('Place', stopSel));
  g('vp').append(seg(['desktop', 'tablet', 'phone'], vpMode, (v) => { vpMode = v; vp.style.setProperty('--vpw', VIEWPORTS[v]); save(); requestAnimationFrame(() => layout(true)); }));
  g('peek').append(range('peek', 'Visible', 0, 400, 5, 'px'), range('scale', 'Size', 0.5, 1, 0.01), range('tilt', 'Tilt', 0, 20, 0.5, '°'),
    row('Tilt kind', seg(['mirror', 'random'], o.tiltMode, set('tiltMode'))), range('dim', 'Dim', 0, 0.7, 0.01), range('pblur', 'Blur', 0, 6, 0.1, 'px'), range('gap', 'Min gap', 0, 120, 1, 'px'));
  g('centre').append(range('size', 'Width', 0.3, 0.8, 0.01, '×'), range('maxw', 'Max width', 400, 1400, 10, 'px'));
  g('motion').append(range('dur', 'Duration', 150, 1200, 10, 'ms'), row('Easing', select('ease', Object.keys(EASES))));
  g('back').append(range('tint', 'Tint', 0, 0.8, 0.01), range('bblur', 'Blur', 0, 16, 0.5, 'px'), range('bsat', 'Saturation', 0, 1, 0.05));
  g('parts').append(row('← → buttons', check('arrows')), row('Diamond dots', check('dots')), row('Peek captions', check('peekCap')), row('Across stops', check('across', true)));
  P.querySelector('#copy').onclick = () => { out(); navigator.clipboard?.writeText(P.querySelector('#out').value); };
  P.querySelector('#reset').onclick = () => { const across = o.across; pick(preset); panel(); if (across !== o.across) build(); else layout(); };
  out();

  function row(label, el) { const r = document.createElement('div'); r.className = 'row two'; r.innerHTML = `<span>${label}</span>`; r.append(el); return r; }
  function range(k, label, min, max, step, unit = '') {
    const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${o[k]}"><output>${o[k]}${unit}</output>`;
    const inp = r.querySelector('input'), op = r.querySelector('output');
    inp.oninput = () => { op.textContent = `${inp.value}${unit}`; set(k)(+inp.value); };
    return r;
  }
  function seg(opts, val, cb) {
    const s = document.createElement('div'); s.className = 'seg';
    for (const v of opts) { const b = document.createElement('button'); b.type = 'button'; b.textContent = v; b.className = v === val ? 'on' : ''; b.onclick = () => { s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); cb(v); }; s.append(b); }
    return s;
  }
  function select(k, opts) {
    const s = document.createElement('select');
    for (const v of opts) { const op = document.createElement('option'); op.value = v; op.textContent = v; op.selected = v === o[k]; s.append(op); }
    s.onchange = () => set(k)(s.value);
    return s;
  }
  function check(k, rebuild) { const c = document.createElement('input'); c.type = 'checkbox'; c.checked = !!o[k]; c.onchange = () => set(k, rebuild)(c.checked); return c; }
}
function out() { const t = P.querySelector('#out'); if (t) t.value = JSON.stringify({ option: preset, ...o }, null, 1); }

vp.style.setProperty('--vpw', VIEWPORTS[vpMode]);
panel();
build();
document.getElementById('hidePanel').onclick = (e) => { document.body.classList.toggle('nopanel'); e.target.textContent = document.body.classList.contains('nopanel') ? 'Show panel' : 'Hide panel'; requestAnimationFrame(() => layout(true)); };
