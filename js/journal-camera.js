// The journal camera (overture): while the entry writes itself, a camera holds close on it and moves down the
// page part by part — designed on spike/journal-camera.html, the user's pick there (2026-12-05) is CAMERA_DEFAULTS.
//
// The camera moves `.ov-cam` (transform-origin 0 0). It aims where the pen is — read from Tegaki itself (each
// stroke's start, duration and path), not guessed from the text — at the pen exactly, its line, or its paragraph,
// and pans along the line by `followX`. The aim is that path blurred over time: a Gaussian `lag` s behind the pen
// (negative = ahead: the camera knows the script) and `smooth` s wide, so every move eases in and out. A pure
// function of the clock, like the rest of the overture: scrubbing back gives the same shot.
// It opens on the whole page and pushes in over `establish` s, and pulls back to the whole page before the eraser
// (`reveal`), so the page is rubbed out — and the map arrives — exactly as without it.
//
//   const jc = createJournalCamera({ root, cam, pageEl, engines: () => [...], settings: () => S, schedule: () => sched })
//   jc.shoot(t)   one frame (after the page's own transform is set)     jc.reset()   no camera
//   jc.set({…})   change the camera (spike)                            jc.M, jc.Mp, jc.penAt(t), jc.aim — for guides

import { engineTime } from './overture.js';

export const CAMERA_DEFAULTS = { // the user's pick on spike/journal-camera.html (2026-12-05)
  zoom: 1.3,             // × the whole page
  frame: 'para',         // goes down the page: 'pen' (exactly) | 'line' (line by line) | 'para' (paragraph by paragraph)
  followX: 0,            // pans along the line: 0 = stays on the column, 1 = keeps the pen in place
  anchorX: 0.53, anchorY: 0.39, // where the aim sits in the shot (fractions of the screen)
  lag: -0.7,             // s behind the pen (negative: arrives ahead of it)
  smooth: 0.45,          // s: about how long each move takes
  preroll: 0.15,         // s: heads to the next paragraph this long before it starts
  handheld: 0.9,         // slow, uneven breathing
  dutch: 0,              // tilt, degrees
  establish: 3,          // s: opens on the whole page, pushes in (0 = starts close)
  reveal: true, revealLead: 3, revealDur: 2.8, // pulls back to the whole page, starting revealLead s before the eraser
  dof: 0.8, dofSize: 0.6, // soft edges (blur px; a backdrop blur — the one knob that costs frame rate) and the clear area
};
// the writing's canvases, as sharp as the close-up needs (Tegaki's pixelRatio × the screen's)
export const inkFor = (zoom) => Math.min(4, Math.max(1, Math.ceil(zoom * 2) / 2));

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smoother = (x) => x * x * x * (x * (6 * x - 15) + 10);

export function createJournalCamera({ root, cam, pageEl, engines, settings, schedule, options = {} }) {
  let C = { ...CAMERA_DEFAULTS, ...options };
  const dof = Object.assign(document.createElement('div'), { className: 'ov-dof' });
  cam.after(dof);
  let M = new DOMMatrix(), Mp = new DOMMatrix(), aim = { x: 0, y: 0 }, live = false;

  // where the pen is: from Tegaki's strokes, sorted by start (paths in the paragraph's px)
  const tracks = new WeakMap();
  function track(e) {
    let tr = tracks.get(e.engine);
    if (tr && tr.dur === e.dur) return tr;
    const strokes = e.engine.frameAt(e.dur).strokes.slice().sort((a, b) => a.start - b.start);
    tr = { dur: e.dur, start: strokes.map((s) => s.start), len: strokes.map((s) => s.duration), path: strokes.map((s) => s.path) };
    tracks.set(e.engine, tr);
    return tr;
  }
  // the pen at overture time t, in .ov-page px; the next paragraph counts from `preroll` s before it starts
  function penAt(t) {
    const E = engines();
    let i = 0;
    for (let j = 0; j < E.length; j++) if (t >= E[j].at - C.preroll) i = j;
    const e = E[i], v = engineTime(e, t), tr = track(e);
    if (!tr.start.length) return { x: e.el.offsetLeft, y: e.el.offsetTop, py: 0, el: e.el };
    let lo = 0, hi = tr.start.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (tr.start[m] <= v) { k = m; lo = m + 1; } else hi = m - 1; }
    const p = k < 0 ? tr.path[0].pointAt(0) : tr.path[k].pointAt(clamp((v - tr.start[k]) / Math.max(1e-4, tr.len[k])));
    return { x: e.el.offsetLeft + p.x, y: e.el.offsetTop + p.y, py: p.y, el: e.el };
  }
  // what the camera aims at for one moment (page px): the pen, the line it's on, or its paragraph
  function aimAt(t) {
    const P = penAt(t), W = pageEl.offsetWidth, S = settings(), lh = S.bodySize * S.lineHeight;
    let y = P.y;
    if (C.frame === 'line') {
      const n = Math.max(1, Math.round(P.el.offsetHeight / lh));
      y = P.el.offsetTop + (clamp(Math.floor(P.py / lh), 0, n - 1) + 0.5) * lh;
    } else if (C.frame === 'para') y = P.el.offsetTop + P.el.offsetHeight / 2;
    return { x: W / 2 + (P.x - W / 2) * C.followX, y };
  }
  // the aims around (t − lag), Gaussian-weighted
  function smoothedAim(t) {
    const sigma = Math.max(0.03, C.smooth / 2), c = t - C.lag, N = 17;
    let x = 0, y = 0, w = 0;
    for (let i = 0; i < N; i++) {
      const u = -2 + (4 * i) / (N - 1), k = Math.exp(-u * u / 2), a = aimAt(c + u * sigma);
      x += a.x * k; y += a.y * k; w += k;
    }
    return { x: x / w, y: y / w };
  }
  // .ov-page px → .ov-cam px (through the page's own transform, origin at its centre)
  function pageMatrix() {
    const W = pageEl.offsetWidth, H = pageEl.offsetHeight;
    return new DOMMatrix().translate(pageEl.offsetLeft + W / 2, pageEl.offsetTop + H / 2)
      .multiply(new DOMMatrix(pageEl.style.transform || 'none')).translate(-W / 2, -H / 2);
  }

  function shoot(t) {
    const s = schedule();
    if (!s || !engines().length) return;
    live = true;
    const vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight;
    Mp = pageMatrix();
    // 0 = the whole page, 1 = the close-up: pushes in at the start, pulls back before the eraser
    const est = C.establish > 0 ? smoother(clamp((t - s.pageAt) / C.establish)) : 1;
    const rev = C.reveal ? smoother(clamp((t - (s.eraseAt - C.revealLead)) / C.revealDur)) : 0;
    const w = est * (1 - rev);
    const a = Mp.transformPoint(smoothedAim(t)), centre = Mp.transformPoint({ x: pageEl.offsetWidth / 2, y: pageEl.offsetHeight / 2 });
    const Z = C.zoom ** w;
    const cx = centre.x + (a.x - centre.x) * w, cy = centre.y + (a.y - centre.y) * w;
    const sx = centre.x + (C.anchorX * vw - centre.x) * w, sy = centre.y + (C.anchorY * vh - centre.y) * w;
    // handheld: a few sines that never line up; comes in with the page (no jump when the camera takes over)
    const h = C.handheld * (0.4 + 0.6 * w) * smoother(clamp((t - s.pageAt + 0.2) / 1.5));
    const hx = h * (Math.sin(t * 0.83) * 3.2 + Math.sin(t * 2.11 + 1.3) * 1.1);
    const hy = h * (Math.sin(t * 0.67 + 2.1) * 2.6 + Math.sin(t * 1.73 + 0.4) * 0.9);
    const rot = C.dutch * w + h * 0.22 * Math.sin(t * 0.41 + 0.7);
    M = new DOMMatrix().translate(sx + hx, sy + hy).rotate(rot).scale(Z).translate(-cx, -cy);
    aim = { x: cx, y: cy };
    cam.style.transform = M.toString();
    // depth of field: the edges blur, a clear ellipse around where the aim sits in the shot
    const blur = C.dof * w;
    if (blur > 0.05) {
      const mask = `radial-gradient(ellipse ${(C.dofSize * 90).toFixed(1)}% ${(C.dofSize * 62).toFixed(1)}% at ${(100 * sx / vw).toFixed(1)}% ${(100 * sy / vh).toFixed(1)}%, transparent 40%, #000 100%)`;
      Object.assign(dof.style, { display: 'block', backdropFilter: `blur(${blur.toFixed(2)}px)`, webkitBackdropFilter: `blur(${blur.toFixed(2)}px)`, maskImage: mask, webkitMaskImage: mask });
    } else dof.style.display = '';
  }
  function reset() {
    if (!live) return;
    live = false; M = new DOMMatrix(); cam.style.transform = ''; dof.style.display = '';
  }
  return {
    shoot, reset, penAt,
    set(next) { C = { ...C, ...next }; },
    get options() { return C; }, get M() { return M; }, get Mp() { return Mp; }, get aim() { return aim; },
  };
}
