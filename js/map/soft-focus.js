// Soft focus: leaning in (3×), the edges of the view go soft — more and more towards the corners — so the eye
// settles on the middle, like looking through a camera's viewfinder. Only zoomed in; never at the whole map.
//
// How (and why not a shader): the map is DOM — image tiles, live lettering, the paper canvas, the photo prints —
// not a WebGL texture, so a tilt-shift / lens-blur shader would have to re-rasterise the page every frame.
// Instead, a "progressive blur": N fixed full-screen layers above the sheet and the prints (z 770, under the
// buttons at 800), each `backdrop-filter: blur(b_i)` with b doubling up to the edge blur (… max/4, max/2, max).
// Each layer shows only where the wanted blur has reached its level — an alpha mask drawn on a small canvas from
// a superellipse distance field (oval ↔ rounded rectangle) and stretched to the screen. Stacked backdrops
// compound, so the blur grows smoothly outward with no visible steps. Optional lens shade / paper wash /
// desaturation ride the same falloff.
// Focusing animates one registered CSS number per layer (--sf-k 0 → 1) that scales every blur: the lens finds
// focus rather than cross-fading. Layers are visibility:hidden at rest, so the whole map pays nothing.
//
// ?focus opens a tuning panel (tweaks persist in localStorage, only with ?focus); "Copy settings" gives the JSON
// to paste into FOCUS_DEFAULTS.

// tuned by the user in ?focus (2026-12-05): a light blur that mostly fades the edges to bare, colourless paper
export const FOCUS_DEFAULTS = {
  width: 0.8,      // the sharp area, as a share of the screen's width
  height: 0.71,    // … and height
  round: 2,        // shape of the sharp area: 2 = oval, higher = squarer (rounded rectangle)
  x: 0,            // centre offset, share of the half-screen (−0.5 … 0.5)
  y: 0,
  blur: 2.5,       // blur at full strength, px
  feather: 0.92,   // how far past the sharp area the blur takes to build up (in sharp-area radii)
  curve: 0.8,      // falloff: 1 = even, higher = stays crisp longer then drops off, lower = softens sooner
  layers: 4,       // blur layers: more = smoother ramp, fewer = cheaper
  shade: 0.03,     // lens shade: corners darken a touch (warm, multiplied)
  wash: 0.65,      // paper wash: corners fade towards bare paper
  desat: 1,        // corners lose their colour (prints, green valleys, turquoise diamonds)
  delay: 0.25,     // seconds after the zoom starts before focusing (Leaflet's zoom takes 0.25 s)
  duration: 0.7,   // seconds to find focus
};

export const FOCUS_KNOBS = [
  ['Sharp area'],
  ['width', 'Width', 0.2, 1.2, 0.01],
  ['height', 'Height', 0.2, 1.2, 0.01],
  ['round', 'Roundness (oval → rounded rect)', 2, 10, 0.1],
  ['x', 'Centre ← →', -0.5, 0.5, 0.01],
  ['y', 'Centre ↑ ↓', -0.5, 0.5, 0.01],
  ['Blur'],
  ['blur', 'Blur at the edge (px)', 0, 30, 0.5],
  ['feather', 'Feather (how gradually it builds)', 0.05, 1.5, 0.01],
  ['curve', 'Falloff curve', 0.5, 3, 0.05],
  ['layers', 'Layers (smooth ↔ fast)', 2, 8, 1],
  ['Edge tone'],
  ['shade', 'Lens shade', 0, 0.6, 0.01],
  ['wash', 'Paper wash', 0, 0.8, 0.01],
  ['desat', 'Desaturate', 0, 1, 0.01],
  ['Motion'],
  ['delay', 'Focus-in delay (s)', 0, 1.5, 0.05],
  ['duration', 'Focus-in time (s)', 0, 2, 0.05],
];

export const FOCUS_PRESETS = {
  Subtle: { width: 0.88, height: 0.84, round: 4.5, blur: 5, feather: 0.4, curve: 1.7, shade: 0.06, wash: 0, desat: 0.08 },
  Viewfinder: { ...FOCUS_DEFAULTS },
  Dreamy: { width: 0.6, height: 0.58, round: 2.6, blur: 16, feather: 0.85, curve: 1.2, shade: 0.04, wash: 0.22, desat: 0.25 },
};

const KEY = 'fieldnotes-focus';
const MASK_PX = 240; // the masks are smooth gradients: a small canvas stretched to the screen is enough

// blur level of each layer: doubling up to the edge blur
const levels = (o) => Array.from({ length: o.layers }, (_, i) => o.blur / 2 ** (o.layers - 1 - i));

// alpha masks for every blur layer + one for the tone layers, from the sharp area's superellipse
function drawMasks(o, W, H) {
  const s = Math.min(1, MASK_PX / Math.max(W, H));
  const w = Math.max(8, Math.round(W * s)), h = Math.max(8, Math.round(H * s));
  const lv = levels(o), n = lv.length;
  const bufs = Array.from({ length: n + 1 }, () => new ImageData(w, h));
  const cx = W / 2 * (1 + o.x), cy = H / 2 * (1 + o.y), ax = Math.max(1, o.width * W / 2), ay = Math.max(1, o.height * H / 2);
  const p = o.round;
  for (let j = 0; j < h; j++) {
    const v = Math.abs(((j + 0.5) / h) * H - cy) / ay;
    for (let i = 0; i < w; i++) {
      const u = Math.abs(((i + 0.5) / w) * W - cx) / ax;
      const r = (u ** p + v ** p) ** (1 / p);
      const t = Math.min(1, Math.max(0, (r - 1) / o.feather));
      const B = o.blur * t ** o.curve, k = (j * w + i) * 4 + 3;
      for (let L = 0; L < n; L++) {
        const lo = L ? lv[L - 1] : 0, a = lv[L] > lo ? (B - lo) / (lv[L] - lo) : +(B > 0);
        bufs[L].data[k] = 255 * Math.min(1, Math.max(0, a));
      }
      bufs[n].data[k] = 255 * t * t * (3 - 2 * t); // tone: a smooth ramp over the same band
    }
  }
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  return bufs.map((b) => {
    for (let k = 0; k < b.data.length; k += 4) b.data[k] = b.data[k + 1] = b.data[k + 2] = 255;
    ctx.putImageData(b, 0, 0);
    return cv.toDataURL('image/png');
  });
}

export function mountSoftFocus({ tune = false } = {}) {
  let saved = {};
  if (tune) try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  const o = { ...FOCUS_DEFAULTS, ...saved };
  let blurs = [], tones = [];

  const mk = (cls) => { const el = document.createElement('div'); el.className = `sf-layer ${cls}`; el.setAttribute('aria-hidden', 'true'); document.body.append(el); return el; };
  const mask = (el, url) => { el.style.maskImage = el.style.webkitMaskImage = `url(${url})`; };

  function build() {
    for (const el of [...blurs, ...tones]) el.remove();
    blurs = levels(o).map(() => mk('sf-blur'));
    tones = [mk('sf-desat'), mk('sf-shade'), mk('sf-wash')]; // after the blurs: they tone what is already soft
    refresh();
  }
  function refresh() {
    const lv = levels(o);
    const urls = drawMasks(o, innerWidth, innerHeight), tone = urls[urls.length - 1];
    blurs.forEach((el, i) => { el.style.setProperty('--sf-b', lv[i].toFixed(3)); mask(el, urls[i]); });
    const [desat, shade, wash] = tones;
    desat.style.setProperty('--sf-d', o.desat); desat.style.display = o.desat > 0 ? '' : 'none';
    shade.style.setProperty('--sf-a', o.shade); shade.style.display = o.shade > 0 ? '' : 'none';
    wash.style.setProperty('--sf-a', o.wash); wash.style.display = o.wash > 0 ? '' : 'none';
    for (const el of tones) mask(el, tone);
    for (const el of [...blurs, ...tones]) {
      el.style.setProperty('--sf-delay', `${o.delay}s`);
      el.style.setProperty('--sf-dur', `${o.duration}s`);
    }
    guides?.draw();
  }

  let rz = 0;
  addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(refresh); });

  let guides = null;
  build();
  const api = { options: o, refresh, rebuild: build };
  if (tune) {
    guides = makeGuides(o);
    tunePanel(o, api, () => localStorage.setItem(KEY, JSON.stringify(diff(o))), guides);
  }
  return api;
}

const diff = (o) => Object.fromEntries(Object.entries(o).filter(([k, v]) => FOCUS_DEFAULTS[k] !== v));

// dashed outlines of where the blur starts and where it is full (panel only)
function makeGuides(o) {
  const cv = document.createElement('canvas'); cv.className = 'sf-guides'; cv.hidden = true; document.body.append(cv);
  const loop = (ctx, cx, cy, ax, ay, p) => {
    ctx.beginPath();
    for (let a = 0; a <= 360; a += 2) {
      const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
      const x = cx + ax * Math.sign(c) * Math.abs(c) ** (2 / p), y = cy + ay * Math.sign(s) * Math.abs(s) ** (2 / p);
      a ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
  };
  const g = {
    el: cv,
    draw() {
      if (cv.hidden) return;
      const d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
      cv.width = W * d; cv.height = H * d;
      const ctx = cv.getContext('2d'); ctx.scale(d, d);
      const cx = W / 2 * (1 + o.x), cy = H / 2 * (1 + o.y), ax = o.width * W / 2, ay = o.height * H / 2;
      ctx.lineWidth = 1.5; ctx.setLineDash([7, 6]);
      ctx.strokeStyle = 'rgb(184 67 47 / .9)'; loop(ctx, cx, cy, ax, ay, o.round);           // blur starts
      ctx.strokeStyle = 'rgb(26 160 180 / .9)'; loop(ctx, cx, cy, ax * (1 + o.feather), ay * (1 + o.feather), o.round); // full blur
      ctx.setLineDash([]); ctx.strokeStyle = 'rgb(184 67 47 / .9)';
      ctx.beginPath(); ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 8); ctx.stroke();
    },
    toggle(on) { cv.hidden = !on; g.draw(); },
  };
  addEventListener('resize', () => g.draw());
  return g;
}

// ?focus — sliders for every knob, presets, before/after, guides, copy
function tunePanel(o, api, save, guides) {
  const html = document.documentElement;
  const box = document.createElement('div'); box.className = 'paper-tune sf-tune';
  const h = document.createElement('div'); h.className = 'pt-head'; h.textContent = 'Soft focus (zoomed in)';
  const fold = document.createElement('button'); fold.type = 'button'; fold.textContent = '–'; fold.title = 'Fold';
  fold.onclick = () => { box.classList.toggle('folded'); fold.textContent = box.classList.contains('folded') ? '+' : '–'; };
  h.append(fold); box.append(h);

  const pre = document.createElement('label'), pn = document.createElement('span'), sel = document.createElement('select');
  pn.textContent = 'Preset';
  for (const name of ['—', ...Object.keys(FOCUS_PRESETS)]) { const op = document.createElement('option'); op.value = op.textContent = name; sel.append(op); }
  sel.onchange = () => { if (FOCUS_PRESETS[sel.value]) { Object.assign(o, FOCUS_PRESETS[sel.value]); sync(); save(); api.rebuild(); } };
  pre.append(pn, sel); box.append(pre);

  const inputs = {};
  let raf = 0;
  for (const [key, label, min, max, step] of FOCUS_KNOBS) {
    if (!label) { const s = document.createElement('div'); s.className = 'sf-sec'; s.textContent = key; box.append(s); continue; }
    const row = document.createElement('label'), name = document.createElement('span'), val = document.createElement('output'), inp = document.createElement('input');
    name.textContent = label; Object.assign(inp, { type: 'range', min, max, step, value: o[key] }); val.textContent = o[key];
    inp.oninput = () => {
      o[key] = +inp.value; val.textContent = inp.value; sel.value = '—'; save();
      cancelAnimationFrame(raf); raf = requestAnimationFrame(key === 'layers' ? api.rebuild : api.refresh);
    };
    inputs[key] = [inp, val];
    row.append(name, val, inp); box.append(row);
  }
  const sync = () => { for (const [k, [inp, val]] of Object.entries(inputs)) { inp.value = o[k]; val.textContent = o[k]; } };

  const btns = document.createElement('div'); btns.className = 'pt-btns';
  const b = (txt, title) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = txt; if (title) x.title = title; btns.append(x); return x; };
  const preview = b('Preview at whole map', 'Show the effect without zooming in');
  const guide = b('Show outlines', 'Red = blur starts · teal = full blur');
  const before = b('Hold: before', 'Hold to see the map without the effect (or hold the B key)');
  const reset = b('Reset'), copy = b('Copy settings');
  preview.onclick = () => { const on = html.classList.toggle('sf-preview'); preview.textContent = on ? 'Stop preview' : 'Preview at whole map'; };
  guide.onclick = () => { const on = guides.el.hidden; guides.toggle(on); guide.textContent = on ? 'Hide outlines' : 'Show outlines'; };
  const bypass = (on) => html.classList.toggle('sf-bypass', on);
  before.onpointerdown = () => bypass(true);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) before.addEventListener(ev, () => bypass(false));
  addEventListener('keydown', (e) => { if ((e.key === 'b' || e.key === 'B') && !e.repeat && !e.target.closest?.('input, select, textarea')) bypass(true); });
  addEventListener('keyup', (e) => { if (e.key === 'b' || e.key === 'B') bypass(false); });
  reset.onclick = () => { Object.assign(o, FOCUS_DEFAULTS); sel.value = '—'; sync(); save(); api.rebuild(); };
  copy.onclick = async () => {
    const txt = JSON.stringify(Object.fromEntries(Object.keys(FOCUS_DEFAULTS).map((k) => [k, o[k]])));
    try { await navigator.clipboard.writeText(txt); copy.textContent = 'Copied ✓'; } catch { copy.textContent = 'Copy failed'; console.log(txt); }
    setTimeout(() => { copy.textContent = 'Copy settings'; }, 1600);
  };
  box.append(btns);
  const tip = document.createElement('div'); tip.className = 'sf-tip';
  tip.textContent = 'Zoom in to see it (or use “Preview”). Hold B to compare.';
  box.append(tip);
  document.body.append(box);
}
