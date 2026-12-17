// The photo stacks on the 3D map (3d.html): "B · Pop-up", the user's pick on spike/photo-stacks-3d.html (2026-12-11).
// Prints hinged to the land like a pop-up book, standing on their place, leaning back to meet the eye of the home view.
// A map pin marks the exact place, the place's own name is the caption under the pile. The stacks stay put: each is set
// once as seen from home, and only hover and a click move it (the user: stacks "shifting themselves" with the camera is weird).
//   hover  — the layers part and stand, the pile lifts; after a moment the focus pulls to it (sharp, its name darkens,
//            the other stacks and names step back, a lamp on it)
//   click  — held (glide in to the closest, the stack lifted and lit); a second click — the close-up: the top print flies off the pile into the site's lightbox while the camera glides
//            to the place behind it; closing flies the print you were looking at back onto the pile
//   a click elsewhere — the held stack drops back (the view stays) · Esc, the lens, a double click off the land — home
// The opening: the stacks pop up as a trail out of Kabul (the user, 2026-12-11): each waits by its distance from Kabul,
// so the wave runs north to the Wakhan and ends at Sarhad-e Broghil, when the map's own opening reaches them.
// Idle motion (the user's pick on spike/stack-idle.html: "shuffle"): when nobody has touched the map for 3 s, every ~2.6 s
// a stack on screen gives a small, quick hop and the next photo comes up on top, so the piles show more of the trip.
// Never while the camera moves, a stack is held or the gallery is open, in the opening, or with reduced motion.
// mountStacks(pm, { lightbox, base, settings, arriving }) → { stops, map, escOk, dblOk, rects, open, gather, holdStack, openStack, idleNow }
//   pm = createPaperMap's API (made with settings { stacks: 0 }: its own flat piles off); lightbox = createLightbox()
// Knobs: STACK_DEFAULTS (the user's pasted settings; the spike has the other options and every knob).
import { createMarkers } from './stop-marker.js';
import { safeUrl } from '../map/photos.js';
import { track } from '../analytics.js';

export const STACK_DEFAULTS = { // the user's pick, 2026-12-11 (spike/photo-stacks-3d.html, option "popup", Copy settings)
  size: 0.37, border: 0.07, edge: 'deckle', shadows: 1,
  neat: 1, neatStep: 0.006, neatRoll: 1.5, fit: 1, fitGap: 1, fitMin: 0.7, mkOnPile: 'small',
  restMax: 3,
  marker: 1, markerSize: 0.055, mkStyle: 'map pin', mkWidth: 0.62, mkHand: 0.5, mkColour: 'turquoise', mkCount: 0.6, mkScreen: 0.5,
  mkAnamorph: 0.6, mkLine: 0.45, mkShadow: 0.5, mkHover: 1.3, mkGloss: 0.8, mkThick: 0.16, mkBevel: 0.07, mkRim: 0, mkWash: 0.8,
  mkTall: 1.5, mkFloat: 0.3, mkSpin: 0, mkPinH: 0.06, mkLean: 10,
  hoverLift: 0.08, hoverScale: 1.1, rise: 420, fall: 380, bounce: 0.45,
  focusFollow: 1, focusDelay: 120, focusPull: 450, dofNear: 0.22, dofFar: 0.8, dofBlur: 5.5, darkName: 1, dimNames: 0.65, dimStacks: 0.45, dimRoom: 0.3,
  camMove: 'glide', flyTime: 560, flyBack: 1,
  trailFrom: 'kabul-kabul', trail: 1500, trailGap: 55, popTime: 400, // the arrival trail: ms from Kabul to the farthest stack, least ms between two pops, one pop's spring
  // idle motion, the user's pick 2026-12-11 (spike/stack-idle.html): "shuffle", one bounce, the pin stays still
  idle: 'shuffle', idleWhen: 'page idle', idleAfter: 3, idleEvery: 2.6, idleTime: 620, idleHeight: 0.065, idleSquash: 0.06,
  idleBounces: 1, idlePin: 0, idleTilt: 9, idleTrail: 4, idleTrailGap: 140, // (see IDLE_STYLES)
  popFace: 0.93, layerGap: 0.085, layerUp: 0, layerSide: 0, part: 1.75, jitter: 7,
};

// idle motion: what a stack does when it's its turn (spike/stack-idle.html)
export const IDLE_STYLES = {
  off: 'Still: nothing moves until the visitor does.',
  hop: 'A stack gives a small, quick hop with a little squash as it lands; its pin hops with it.',
  pin: 'Only the pin hops (a bead on a spring); the prints stay put.',
  flutter: 'The top print lifts off the pile as if a breath of wind caught it, and drops back with a little bounce.',
  shuffle: 'A hop, and the top print slips to the back of the pile: the next photo comes up.',
  trail: 'A little wave: a few stacks hop one after another along the trip.',
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const clamp01 = (x) => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const num = (v) => (Number.isFinite(+v) ? +v : 0);
// springs: rise eased, fall under gravity with a little paper bounce
function spring(v, vel, to, dt, ms, zeta) { const w = ((2 * Math.PI) / (ms / 1000)) * 0.55; const acc = w * w * (to - v) - 2 * zeta * w * vel; vel += acc * dt; v += vel * dt; return [v, vel]; }
// a hop at u (0 … 1 of its time) → [height 0 … 1, squash: > 0 squashed, < 0 stretched]. A crouch, then arcs, each next one
// a third as high and quicker (a paper bounce, not a ball), a short squash on each landing; every part starts and ends at 0.
function hopAt(u, bounces = 2) {
  if (u <= 0 || u >= 1) return [0, 0];
  const segs = [['crouch', 1, 0.55]]; // [kind, arc height, length]
  for (let i = 0, a = 1; i < Math.max(1, bounces); i++, a *= 0.32) segs.push(['arc', a, 2.6 * Math.sqrt(a)], ['land', a, 0.6 * Math.sqrt(a)]);
  let t = u * segs.reduce((x, g) => x + g[2], 0);
  for (const [kind, a, len] of segs) {
    if (t > len) { t -= len; continue; }
    const v = t / len, k = Math.sqrt(a);
    if (kind === 'crouch') return [0, Math.sin(Math.PI * v) * 0.7];
    if (kind === 'land') return [0, Math.sin(Math.PI * v) * k];
    return [a * 4 * v * (1 - v), -0.4 * k * Math.sin(2 * Math.PI * v) ** 2]; // stretched while it moves fast
  }
  return [0, 0];
}
// the flutter: the top print lifts off the pile toward you, falls back and bounces twice on the pile, never past it
// (a print swinging behind its rest pose went into the one under it) — 0 at both ends, never below 0
const flutterAt = (u) => { if (u <= 0 || u >= 1) return 0; if (u < 0.25) return Math.sin((Math.PI / 2) * (u / 0.25)); const w = (u - 0.25) / 0.75; return Math.exp(-3 * w) * (1 - w) * Math.abs(Math.cos(Math.PI * 2 * w)); };

export async function mountStacks(pm, { lightbox, base = './', settings = {}, arriving = false, reduced = false }) {
  const K = { ...STACK_DEFAULTS, ...settings };
  const { THREE, scene, camera, cam, tgt, heightAt, toWorld, onLand, geo, canvas } = pm;
  const lbBox = document.querySelector('.pp-lightbox');
  const namesEl = document.getElementById('names');
  Object.assign(pm.P, { dofNear: K.dofNear, dofFar: K.dofFar, dofBlur: K.dofBlur });
  // still: everything is set once, as seen from the home view (where the opening ends)
  const HOME = { yaw: rad(pm.P.oEnd.azim ?? 0), elev: pm.P.oEnd.elev ?? 32 };

  // ---------- prints: a front (the photo, white border, deckled edge) and a back (paper), pivot at the bottom edge ----------
  const images = new Map();
  const loadImg = (src) => images.get(src) || images.set(src, new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; })).get(src);
  const rel = (u) => (u ? `${base}${String(u).replace(/^\.\//, '')}` : '');
  const srcOf = (p) => safeUrl(rel(p.thumb || p.img));
  function edgePath(g, w, h, kind, seed) {
    const r = rnd(seed); g.beginPath();
    if (kind === 'plain') { g.rect(0, 0, w, h); return; }
    const m = Math.min(w, h);
    if (kind === 'scallop') {
      const n = Math.max(6, Math.round(w / (m * 0.075))), nv = Math.max(4, Math.round(h / (m * 0.075))), rr = m * 0.018;
      const side = (x0, y0, x1, y1, cnt) => { for (let i = 0; i < cnt; i++) { const t0 = i / cnt, t1 = (i + 1) / cnt, mx = lerp(x0, x1, (t0 + t1) / 2), my = lerp(y0, y1, (t0 + t1) / 2); const nx = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0), ny = -(x1 - x0) / Math.hypot(x1 - x0, y1 - y0); g.quadraticCurveTo(mx - nx * rr * 2, my - ny * rr * 2, lerp(x0, x1, t1), lerp(y0, y1, t1)); } };
      const i = rr * 2; g.moveTo(i, i); side(i, i, w - i, i, n); side(w - i, i, w - i, h - i, nv); side(w - i, h - i, i, h - i, n); side(i, h - i, i, i, nv); g.closePath(); return;
    }
    const j = m * 0.012, step = m * 0.02, pts = []; // deckle: a torn, slightly wavy edge
    const run = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / step); for (let i = 0; i < n; i++) { const t = i / n; pts.push([lerp(x0, x1, t) + (r() - 0.5) * j * (x0 === x1 ? 2 : 0.4), lerp(y0, y1, t) + (r() - 0.5) * j * (y0 === y1 ? 2 : 0.4)]); } };
    const i = j * 1.5; run(i, i, w - i, i); run(w - i, i, w - i, h - i); run(w - i, h - i, i, h - i); run(i, h - i, i, i);
    g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath();
  }
  function paintPrint(pr) {
    const { cf, cb, seed } = pr, w = cf.width, h = cf.height;
    for (const [c, front] of [[cf, true], [cb, false]]) {
      const g = c.getContext('2d'); g.clearRect(0, 0, w, h); g.save(); edgePath(g, w, h, K.edge, seed); g.clip();
      g.fillStyle = front ? '#f7f4ee' : '#ebe5d7'; g.fillRect(0, 0, w, h);
      if (front) {
        const b = Math.round(Math.min(w, h) * K.border);
        if (pr.img) g.drawImage(pr.img, b, b, w - 2 * b, h - 2 * b); else { g.fillStyle = '#cfc8ba'; g.fillRect(b, b, w - 2 * b, h - 2 * b); }
      } else { // a few pencilled words on the back
        const r = rnd(seed + 7); g.strokeStyle = 'rgba(60,54,46,.28)'; g.lineWidth = Math.max(1.2, w / 220);
        for (let l = 0; l < 2; l++) { g.beginPath(); let x = w * 0.12; const y = h * (0.16 + l * 0.08); g.moveTo(x, y); while (x < w * (0.55 - l * 0.15)) { x += w * 0.02; g.lineTo(x, y + Math.sin(x * 0.3 + r() * 3) * h * 0.012); } g.stroke(); }
      }
      g.restore();
    }
    pr.tf.needsUpdate = pr.tb.needsUpdate = true;
  }
  const T = 0.006 * pm.S;
  function makePrint(ph, seed) {
    const asp = ph.w && ph.h ? ph.w / ph.h : 1.33, long = 384;
    const cf = document.createElement('canvas'); cf.width = asp >= 1 ? long : Math.round(long * asp); cf.height = asp >= 1 ? Math.round(long / asp) : long;
    const cb = document.createElement('canvas'); cb.width = cf.width; cb.height = cf.height;
    const tf = new THREE.CanvasTexture(cf), tb = new THREE.CanvasTexture(cb);
    for (const t of [tf, tb]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
    const geom = new THREE.PlaneGeometry(1, 1); geom.translate(0, 0.5, 0); // pivot = the middle of the bottom edge
    const mf = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: tf, alphaTest: 0.5, roughness: 0.6 }));
    const mb = new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ map: tb, alphaTest: 0.5, roughness: 0.85 })); mb.rotation.y = Math.PI;
    mf.position.z = T / 2; mb.position.z = -T / 2;
    const obj = new THREE.Group(); obj.add(mf, mb); obj.rotation.order = 'YXZ'; obj.visible = false;
    for (const m of [mf, mb]) { m.castShadow = !!K.shadows; m.receiveShadow = true; }
    const pr = { obj, mf, mb, cf, cb, tf, tb, ph, asp, seed, img: null, cur: null };
    paintPrint(pr);
    return pr;
  }
  const dims = (pr, L) => (pr.asp >= 1 ? [L, L / pr.asp] : [L * pr.asp, L]);

  // ---------- the stacks (photos.json order = the trip) ----------
  const photos = await fetch(`${base}data/photos.json`).then((r) => r.json()).catch(() => ({ stacks: [] }));
  const STACKS = [];
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const slice = pm.slice ?? (async () => {}); // (the engine's: lets the story's frames through while the prints are made)
  for (const [i, s] of (photos.stacks || []).filter((s) => s.precision !== 'hidden' && s.photos?.length).entries()) {
    await slice();
    const [px, pz] = toWorld(...onLand(geo.toMap([num(s.lon), num(s.lat)]), [0, 0]));
    const group = new THREE.Group(); scene.add(group);
    const prints = s.photos.map((ph, k) => makePrint(ph, i * 131 + k * 17 + 5));
    for (const pr of prints) group.add(pr.obj);
    const r = rnd(i * 97 + 13), rs = prints.map(() => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), hitMat); scene.add(hit); hit.userData.stack = i;
    prints.forEach((pr, k) => { pr.mf.userData.stack = pr.mb.userData.stack = i; pr.mf.userData.print = pr.mb.userData.print = k; });
    STACKS.push({ s, i, group, prints, rs, mk: null, hit, px, pz, fx: px, fz: pz, base: 0, fit: 1,
      hv: 0, hvV: 0, hvT: 0, en: arriving ? 0 : 1, enV: 0, enT: arriving ? 0 : 1, enAt: 0, top: 0, flying: -1, cap: null, name: null, idleAt: 0, idleKind: '', idleShuffled: false, onScreen: false });
  }
  // the thumbnails: the top print of each pile first, the ones under it after
  const load = (pr) => loadImg(srcOf(pr.ph)).then((im) => { if (im) { pr.img = im; paintPrint(pr); } });
  Promise.all(STACKS.map((st) => load(st.prints[0]))).then(() => { for (const st of STACKS) st.prints.slice(1).forEach(load); });

  // each stack's own place name (the engine's floating names): the same word, else the nearest town name
  const TOWNS = new Set(['capital', 'city', 'town', 'village']);
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  for (const st of STACKS) {
    const want = [norm(st.s.place), norm(st.s.title)];
    st.name = pm.NAMES.find((n) => want.includes(norm(n.sp.textContent || n.l.text))) || null;
    // (only a town's name: a peak or a pass nearby is not the place — Uch Drag once took "Noshaq 7,492 m")
    if (!st.name) { let bd = 0.35 ** 2; for (const n of pm.NAMES) { if (!n.point || !TOWNS.has(n.tier)) continue; const d = (n.wx - st.px) ** 2 + (n.wz - st.pz) ** 2; if (d < bd) { bd = d; st.name = n; } } }
  }
  // the place markers: a map pin on each exact place
  const markers = createMarkers({ THREE, heightAt, camera });
  for (const st of STACKS) { st.mk = markers.make(K.mkStyle, { seed: st.i * 31 + 7, n: st.prints.length, stack: st.i, K }); st.mk.update({ x: st.px, z: st.pz, visible: false }); scene.add(st.mk.obj); }

  // where each stack stands: on its place, just behind its pin (as seen from home); the base = the highest ground under it
  function place() {
    const tx = Math.sin(HOME.yaw), tz = Math.cos(HOME.yaw); // toward the eye
    for (const st of STACKS) {
      let d = Infinity; for (const o of STACKS) if (o !== st) d = Math.min(d, Math.hypot(o.px - st.px, o.pz - st.pz));
      st.fit = lerp(1, clamp(d / (K.size * K.fitGap), K.fitMin, 1), K.fit); // room each pile has: the nearest other place
      const back = K.markerSize * (1 + K.mkCount * 0.45) * 1.15 + 0.01;
      st.fx = st.px - tx * back; st.fz = st.pz - tz * back;
      let b = 0; const L = K.size * 0.5;
      for (const [dx, dz] of [[0, 0], [L, 0], [-L, 0], [0, L], [0, -L]]) b = Math.max(b, heightAt(st.fx + dx, st.fz + dz));
      st.base = b + 0.002;
    }
  }
  place();

  // ---------- the pose of each print in the stack's own frame (+z toward the camera, +y up, origin = the foot) ----------
  // r = its place in the pile (0 = on top); c.hv = hover (0 … 1, bounces), c.en = arrival (0 … 1), c.L = print size
  function popup(r, pr, rr, c) {
    const part = lerp(1, K.part, c.hv);
    let tilt = lerp(90, HOME.elev * K.popFace, 1); // leaning back by the home view's elevation: the face meets the eye
    tilt = lerp(90, tilt, clamp01(c.en)); // arrival: it pops up
    const side = r === 0 ? 0 : (r % 2 ? 1 : -1) * Math.ceil(r / 2);
    return { x: side * K.layerSide * c.L * part, y: r * K.layerUp * c.L * 2 * part + K.hoverLift * c.hv, z: -r * K.layerGap * part, tilt, yaw: -side * 6 * c.hv,
      roll: r === 0 ? 0 : rr[2] * K.jitter, s: lerp(1, K.hoverScale, c.hv) * lerp(0.6, 1, c.en), hide: c.en < 0.02 || r >= K.restMax };
  }
  const pileOrder = (st) => { const n = st.prints.length, out = []; for (let j = 0; j < n; j++) out.push((st.top + j) % n); return out; };

  // ---------- hold (a first click: the camera glides in to the closest, the stack lifts and stays lit) · the gallery
  // (a second click on the held stack) · gather. The user, 2026-12-11: the straight-to-gallery click felt rushed.
  let open = null;
  const emitStop = (st) => pm.map.fire('photostop', { layer: st ? STOPS[st.i] : null });
  function holdStack(st) {
    if (open !== st) { open = st; emitStop(st); track('stack held', { place: String(st.s.place ?? '') }); }
    if (K.camMove === 'glide') { pm.setLookY(null); Object.assign(tgt, { lx: st.fx, lz: st.fz, dist: pm.P.zoomNear ?? 4.3 }); }
  }
  function openStack(st) { // the gallery (the lightbox)
    if (open !== st) holdStack(st);
    closeUp(st, st.top);
    track('gallery opened', { place: String(st.s.place ?? '') });
  }
  function gather(home = true) {
    if (!open) return; open = null; pm.setLookY(null); emitStop(null);
    if (home) pm.home();
  }

  // ---------- the close-up: a print flies between the land and the lightbox ----------
  const v3 = new THREE.Vector3();
  function quadOf(pr) { // the print's outline on screen: centre, width, height, turn
    pr.obj.updateWorldMatrix(true, false);
    const P = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([x, y]) => { v3.set(x, y, 0).applyMatrix4(pr.obj.matrixWorld).project(camera); return [((v3.x + 1) / 2) * canvas.clientWidth, ((1 - v3.y) / 2) * canvas.clientHeight]; });
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    return { cx: P.reduce((a, p) => a + p[0], 0) / 4, cy: P.reduce((a, p) => a + p[1], 0) / 4, w: Math.max(4, (d(P[0], P[1]) + d(P[3], P[2])) / 2), h: Math.max(4, (d(P[0], P[3]) + d(P[1], P[2])) / 2), rot: deg(Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0])) };
  }
  function figRect(fig) { // where the lightbox puts a print (its own transform, without the row's entrance) and how it looks there
    const t = fig.style.transform, m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(t) || [0, 0, 0], rot = +(/rotate\(([-\d.]+)deg\)/.exec(t)?.[1] ?? 0);
    const img = fig.querySelector('img'), W = fig.offsetWidth, H = fig.offsetHeight, iw = parseFloat(img?.style.width) || W, ih = parseFloat(img?.style.height) || H;
    return { x: +m[1], y: +m[2], rot, W, H, inset: [(W - iw) / 2, (W - iw) / 2, iw, ih], clip: fig.firstElementChild?.style.clipPath || '',
      img, shadow: getComputedStyle(fig).filter || 'none', cap: fig.querySelector('figcaption') };
  }
  // The print in flight is the lightbox's print to the pixel — the scalloped cut (clip on the paper, shadow on the
  // wrapper), the gallery's own tilt, shadow and caption — so that handing over to it changes nothing on screen.
  const FLY_IMG = { position: 'absolute', display: 'block', transition: 'opacity .15s linear' };
  function flyer(src, r) {
    const el = document.createElement('div'); el.className = 'fly'; el.style.width = `${r.W}px`; el.style.height = `${r.H}px`;
    const paper = document.createElement('div'); paper.className = 'fly-paper'; if (r.clip) paper.style.clipPath = r.clip;
    const im = document.createElement('img'); im.alt = ''; im.decoding = 'sync'; if (src) im.src = src; // (already drawn once: never blank)
    Object.assign(im.style, FLY_IMG, { left: `${r.inset[0]}px`, top: `${r.inset[1]}px`, width: `${r.inset[2]}px`, height: `${r.inset[3]}px` });
    paper.append(im);
    const cap = r.cap?.cloneNode(true); // the caption strip under the photo, lettered as in the gallery
    if (cap) { Object.assign(cap.style, { position: 'absolute', left: `${r.inset[0]}px`, top: `${r.inset[1] + r.inset[3]}px`, width: `${r.inset[2]}px` }); paper.append(cap); }
    el.append(paper); document.body.append(el);
    return { el, cap, sharpen: (url) => sharpenFly(paper, im, url) };
  }
  // the sharp photo laid over the thumbnail in flight, shown only once decoded: the swap never shows a blank frame
  function sharpenFly(paper, base, url) {
    if (!url || url === base.src || paper.querySelector(`img[data-sharp="${CSS.escape(url)}"]`)) return;
    const top = base.cloneNode(); top.dataset.sharp = url; top.style.opacity = '0'; top.src = url; paper.insertBefore(top, base.nextSibling);
    top.decode().then(() => { top.style.opacity = '1'; }, () => top.remove());
  }
  // until the gallery's own photo is decoded (it was hidden all through the flight, so the browser had not drawn it yet)
  async function decoded(img) {
    for (let i = 0; i < 3 && img; i++) {
      const src = img.src;
      await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
      if (img.src === src) return;
    }
  }
  const frames = (n) => new Promise((r) => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const SH_LOW = 'drop-shadow(0 1px 1.5px rgba(30,20,10,.3))', SH_HIGH = 'drop-shadow(0 14px 18px rgba(30,20,10,.32))';
  const clean = (s) => ({ id: String(s.id ?? s.place ?? ''), place: String(s.place ?? ''), title: String(s.title ?? ''),
    photos: s.photos.map((p) => ({ img: safeUrl(rel(p?.img)), thumb: safeUrl(rel(p?.thumb)), w: num(p?.w), h: num(p?.h), caption: String(p?.caption ?? '') })) });
  let lb = null; // { st, fly } while the close-up is open (fly: the print still on its way in)
  function closeUp(st, k) {
    const pr = st.prints[k], from = pr.obj.visible ? quadOf(pr) : null;
    lightbox.viewer(clean(st.s), k); const me = lb = { st, fly: null };
    if (reduced || !from) return;
    const fig = lbBox?.querySelector(`.pp-print[data-k="${k}"]`); if (!fig) return;
    const r = figRect(fig), f = flyer(srcOf(pr.ph), r), { el } = f;
    me.fly = el; fig.style.visibility = 'hidden'; st.flying = k;
    // the gallery swaps in the sharp photo while the print is in the air: the print in flight takes it too
    const sharp = () => { if (r.img?.currentSrc) f.sharpen(r.img.currentSrc); };
    r.img?.addEventListener('load', sharp); sharp();
    const a = el.animate([
      { transform: `translate(${from.cx - r.W / 2}px, ${from.cy - r.H / 2}px) rotate(${from.rot}deg) scale(${from.w / r.W}, ${from.h / r.H})`, filter: SH_LOW },
      { transform: `translate(${from.cx - r.W / 2 + (r.x - from.cx + r.W / 2) * 0.35}px, ${Math.min(from.cy, r.y + r.H / 2) - r.H / 2 - 40}px) rotate(${lerp(from.rot, r.rot, 0.7)}deg) scale(${lerp(from.w / r.W, 1, 0.5)})`, filter: SH_HIGH, offset: 0.45 },
      { transform: `translate(${r.x}px, ${r.y}px) rotate(${r.rot}deg) scale(1)`, filter: r.shadow },
    ], { duration: K.flyTime, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
    f.cap?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: K.flyTime, fill: 'forwards' }); // the caption comes into view as the print nears
    // landed: show the gallery's print under the one in flight, wait until its photo is decoded and drawn, then lift
    // the one in flight away (a short fade: the two are the same picture in the same place, so nothing seems to change)
    a.onfinish = async () => {
      r.img?.removeEventListener('load', sharp);
      await decoded(r.img);
      if (lb !== me || me.fly !== el) return; // put down before it landed: the close-up's own flight back has it
      fig.style.visibility = ''; st.flying = -1;
      await frames(2);
      me.fly = null;
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).onfinish = () => el.remove();
    };
  }
  if (lbBox) new MutationObserver(() => { // the close-up was put down: the print you were looking at flies back onto the pile
    if (!lb || lbBox.classList.contains('on')) return;
    const { st, fly } = lb; lb = null;
    fly?.remove(); // still on its way in (or waiting on its photo): the flight back starts from the gallery's place
    const fig = lbBox.querySelector('.pp-print:not(.peek):not(.away)'); const k = fig ? +fig.dataset.k : st.top;
    if (Number.isInteger(k) && st.prints[k]) st.top = k;
    if (!fig || !K.flyBack || reduced) { st.flying = -1; return; }
    const r = figRect(fig); fig.style.visibility = 'hidden';
    st.flying = st.top; const pr = st.prints[st.top];
    const f = flyer(r.img?.currentSrc || srcOf(pr.ph), r), { el } = f; // the photo as it was on screen, so the hand-over is seamless
    el.style.transform = `translate(${r.x}px, ${r.y}px) rotate(${r.rot}deg)`; el.style.filter = r.shadow;
    requestAnimationFrame(() => requestAnimationFrame(() => { // the pile has the print on top now: fly to where it stands
      const to = quadOf(pr);
      el.animate([
        { transform: `translate(${r.x}px, ${r.y}px) rotate(${r.rot}deg) scale(1)`, filter: r.shadow },
        { transform: `translate(${to.cx - r.W / 2}px, ${to.cy - r.H / 2}px) rotate(${to.rot}deg) scale(${to.w / r.W}, ${to.h / r.H})`, filter: SH_LOW },
      ], { duration: K.flyTime * 0.8, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }).onfinish = () => {
        // back on the pile: the 3D print shows under it and the paper one melts into it (the light on the land differs a little)
        st.flying = -1; el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }).onfinish = () => el.remove();
      };
      f.cap?.animate([{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }], { duration: K.flyTime * 0.8, fill: 'forwards' });
    }));
  }).observe(lbBox, { attributes: true, attributeFilter: ['class'] });

  // ---------- input: hover, click, Esc ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const objs = [];
    for (const st of STACKS) { if (st.en < 0.5) continue; objs.push(st.hit, ...(st.mk && K.marker ? st.mk.meshes : [])); for (const pr of st.prints) if (pr.obj.visible) objs.push(pr.mf, pr.mb); }
    const h = ray.intersectObjects(objs, false)[0];
    return h ? STACKS[h.object.userData.stack] : null;
  }
  let hover = null, hoverAt = 0, down = null;
  canvas.addEventListener('pointermove', (e) => {
    if (down) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) down.moved = true; return; }
    const h = pick(e); if (h !== hover) hoverAt = performance.now(); hover = h;
    canvas.classList.toggle('over', !!h);
  });
  canvas.addEventListener('pointerleave', () => { hover = null; canvas.classList.remove('over'); });
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, moved: false }; });
  canvas.addEventListener('pointerup', (e) => {
    const d = down; down = null; if (!d || d.moved || e.button !== 0) return;
    const st = pick(e);
    if (!st) { if (open) gather(false); return; } // elsewhere: the held stack drops back, the view stays
    if (open === st) openStack(st); else holdStack(st);
  });
  // (a double click: on the land the engine comes closer there, off the land it goes back to home)
  addEventListener('keydown', (e) => {
    if (lightbox.open || e.key !== 'Escape' || !open) return;
    if (document.querySelector('.fc-slip-w.list.open')) return; // the frame's stop list closes first
    gather(); e.stopPropagation();
  });

  // ---------- the trip (the frame's top tablet): one stop per stack, in photos.json order ----------
  const STOPS = STACKS.map((st) => ({ s: st.s, centre: () => st.i, deal: () => { if (pm.intro) pm.intro.cam = false; holdStack(st); } }));
  const map = { ...pm.map, // the engine's map, with the stops where these stacks stand
    latLngToContainerPoint(i) { const st = STACKS[i]; if (!st) return { x: -1e4, y: -1e4, distanceTo: () => Infinity }; v3.set(st.fx, st.base, st.fz).project(camera);
      const x = ((v3.x + 1) / 2) * canvas.clientWidth, y = ((1 - v3.y) / 2) * canvas.clientHeight; return { x, y, distanceTo: (q) => Math.hypot(q.x - x, q.y - y) }; } };

  // ---------- the opening: the stacks pop up as a trail out of Kabul once the map's own opening reaches them ----------
  let waiting = arriving, seenIntro = false;
  function arrive() {
    place(); const t = performance.now() + 60;
    const from = STACKS.find((st) => st.s.id === K.trailFrom) || STACKS[0]; if (!from) return;
    const d = new Map(STACKS.map((st) => [st, Math.hypot(st.px - from.px, st.pz - from.pz)])), far = Math.max(1e-6, ...d.values());
    let last = -Infinity;
    for (const st of [...STACKS].sort((a, b) => d.get(a) - d.get(b))) {
      last = Math.max((d.get(st) / far) * K.trail, last + K.trailGap);
      st.en = 0; st.enV = 0; st.enT = 0; st.enAt = t + last;
    }
  }

  // ---------- idle motion: now and then a stack on screen hops, while nobody touches the map ----------
  let lastInput = performance.now(), nextIdle = 0, lastIdle = null;
  for (const ev of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true, capture: true });
  const camMoving = () => Math.abs(cam.dist - tgt.dist) + Math.abs(cam.lx - tgt.lx) + Math.abs(cam.lz - tgt.lz) + Math.abs(cam.elev - tgt.elev) * 0.01 + Math.abs(cam.azim - tgt.azim) * 0.01 > 2e-3;
  function idleTick(now) {
    const kind = K.idle;
    if (!kind || kind === 'off' || reduced || waiting || open || lb || camMoving()) { nextIdle = Math.max(nextIdle, now + 600); return; }
    if (K.idleWhen !== 'untouched' && now - lastInput < K.idleAfter * 1000) { nextIdle = Math.max(nextIdle, lastInput + K.idleAfter * 1000); return; }
    if (!nextIdle) nextIdle = now + K.idleEvery * 1000 * 0.5;
    if (now < nextIdle) return;
    const free = STACKS.filter((st) => st.onScreen && st.en > 0.98 && st !== hover && !st.idleAt);
    nextIdle = now + K.idleEvery * 1000 * (0.6 + Math.random() * 0.8); // a loose rhythm, never a metronome
    if (!free.length) return;
    const pool = free.length > 1 ? free.filter((st) => st !== lastIdle) : free;
    const st = pool[Math.floor(Math.random() * pool.length)]; lastIdle = st;
    if (kind === 'trail') { // this one and the next few along the trip that are on screen
      const run = []; for (let j = 0; j < STACKS.length && run.length < K.idleTrail; j++) { const o = STACKS[(st.i + j) % STACKS.length]; if (free.includes(o)) run.push(o); }
      run.forEach((o, j) => { o.idleAt = now + j * K.idleTrailGap; o.idleKind = 'hop'; });
    } else { st.idleAt = now; st.idleKind = kind; st.idleShuffled = false; }
  }

  // ---------- every frame (the engine calls this after it moves the camera, before it renders) ----------
  let last = performance.now(), focusK = 0, focusV = 0, focusSt = null, fDist = null, roomOn = false, rects = [];
  pm.setFocus(() => fDist); // the tilt-shift focuses where we say
  pm.setNameAt((n) => { const st = STACKS.find((x) => x.name === n && x.cap); return st ? st.cap : null; }); // a stack's name is its caption
  const corner = new THREE.Vector3();
  function printsBox(st) { // the screen box of a stack's visible prints (css px), or null
    st.group.updateMatrixWorld(true);
    const W = canvas.clientWidth, H = canvas.clientHeight; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const pr of st.prints) {
      if (!pr.obj.visible) continue;
      for (const [cx, cy] of [[-0.5, 0], [0.5, 0], [-0.5, 1], [0.5, 1]]) {
        corner.set(cx, cy, 0).applyMatrix4(pr.mf.matrixWorld).project(camera); if (corner.z > 1) continue;
        const sx = ((corner.x + 1) / 2) * W, sy = ((1 - corner.y) / 2) * H; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
    }
    return x1 > x0 ? [x0, y0, x1, y1] : null;
  }
  pm.on('frame', ({ now }) => {
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (waiting) { if (pm.intro) { seenIntro = true; if (pm.intro.stacked) { waiting = false; arrive(); } } else if (seenIntro) { waiting = false; arrive(); } }
    idleTick(now);
    // focus: the stack under the mouse (after a moment) — sharp, its name dark, the rest step back
    const fs = lb ? null : (hover && K.focusFollow && now - hoverAt > K.focusDelay ? hover : null) || open;
    [focusK, focusV] = spring(focusK, focusV, fs ? 1 : 0, dt, 420, 1);
    if (fs) focusSt = fs;
    const fo = clamp01(focusK);
    let fTarget = cam.dist;
    if (focusSt && fo > 0.001) { v3.set(focusSt.fx, focusSt.base + K.size * 0.4, focusSt.fz).applyMatrix4(camera.matrixWorldInverse); fTarget = lerp(cam.dist, -v3.z, fo); }
    fDist = lerp(fDist ?? fTarget, fTarget, 1 - Math.exp(-dt / ((K.focusPull / 1000) * 0.3)));
    namesEl?.classList.toggle('focusing', fo > 0.02); namesEl?.style.setProperty('--dimN', (1 - K.dimNames * fo).toFixed(3));
    for (const st of STACKS) st.name?.el.classList.toggle('focus', !!K.darkName && st === focusSt && fo > 0.3);
    if (focusSt && fo > 0.001) { v3.set(focusSt.fx, focusSt.base + 0.6, focusSt.fz); pm.room(K.dimRoom * fo, v3); roomOn = true; } else if (roomOn) { pm.room(0); roomOn = false; }
    if (!fs && fo < 0.001) focusSt = null;
    const out = [], H = canvas.clientHeight, follow = 1 - Math.exp(-22 * dt);
    for (const st of STACKS) {
      st.hvT = st === hover || st === open ? 1 : 0; // hovered, or held
      [st.hv, st.hvV] = spring(st.hv, st.hvV, st.hvT, dt, st.hvT > st.hv ? K.rise : K.fall, st.hvT > st.hv ? 1 : K.bounce);
      if (st.enAt && now >= st.enAt) { st.enT = 1; st.enAt = 0; }
      [st.en, st.enV] = spring(st.en, st.enV, st.enT, dt, K.popTime, 0.5);
      const c = { hv: Math.max(0, st.hv), en: clamp(st.en, 0, 1.2), L: K.size * st.fit };
      // idle motion: this stack's turn (a hop of the whole stack, its pin, or its top print fluttering)
      let iH = 0, iSq = 0, iPin = 0, iFl = 0;
      if (st.idleAt && now >= st.idleAt) {
        const kind = st.idleKind, dur = K.idleTime * (kind === 'flutter' ? 1.5 : kind === 'pin' ? 0.85 : 1), u = (now - st.idleAt) / dur;
        if (u >= 1 || st === hover || st === open) { st.idleAt = 0; st.idleKind = ''; }
        else if (kind === 'flutter') iFl = flutterAt(u);
        else {
          const [h, sq] = hopAt(u, K.idleBounces);
          if (kind === 'pin') iPin = h * 2; else { iH = h; iSq = sq; if (K.idlePin) iPin = h * 0.6; }
          if (kind === 'shuffle' && !st.idleShuffled && u > 0.22) { st.idleShuffled = true; st.top = (st.top + 1) % st.prints.length; } // near the top of the hop: the next photo comes up
        }
      }
      const iy = iH * K.idleHeight * st.fit, isy = 1 - iSq * K.idleSquash, isx = 1 / Math.sqrt(Math.max(0.5, isy));
      st.group.position.set(st.fx, st.base + iy, st.fz); st.group.rotation.y = HOME.yaw; st.group.scale.set(isx, isy, isx);
      const pile = pileOrder(st), n = st.prints.length;
      const top0 = K.neat && n ? popup(0, st.prints[pile[0]], st.rs[pile[0]], c) : null; // neat: the rest squared up behind the top print
      const dimK = 1 - K.dimStacks * fo * (focusSt && st !== focusSt ? 1 : 0);
      st.prints.forEach((pr, k) => {
        const r = pile.indexOf(k), p = popup(r, pr, st.rs[k], c);
        if (top0 && r > 0) { // squared up behind the top one, a paper edge each; hover still parts them
          const t = 1 - clamp01(c.hv), s2 = (K.neatStep * c.L) / K.size;
          Object.assign(p, { x: lerp(p.x, top0.x, t), y: lerp(p.y, top0.y + r * s2 * 0.6, t), z: lerp(p.z, top0.z - r * s2, t), tilt: lerp(p.tilt, top0.tilt, t), yaw: lerp(p.yaw, 0, t), roll: lerp(p.roll, st.rs[k][2] * K.neatRoll, t), s: lerp(p.s, top0.s, t) });
        }
        if (st.flying === k) p.hide = true;
        const cur = pr.cur || (pr.cur = { ...p }); // a little smoothing, so a print changing places in the pile slides there
        for (const key of ['x', 'y', 'z', 'tilt', 'yaw', 'roll', 's']) cur[key] = lerp(cur[key], p[key], follow);
        const [w, h] = dims(pr, c.L);
        pr.mf.material.color.setScalar(dimK); pr.mb.material.color.setScalar(dimK);
        const fl = r === 0 ? iFl : 0; // flutter: the top print lifts back and settles (after the smoothing, so rest is exact)
        pr.obj.visible = !p.hide; pr.obj.position.set(cur.x, cur.y, cur.z); pr.obj.rotation.set(-rad(cur.tilt - fl * K.idleTilt), rad(cur.yaw), rad(cur.roll + fl * K.idleTilt * 0.25)); pr.obj.scale.set(w * cur.s, h * cur.s, 1);
      });
      const mkK = ({ full: 1, small: 0.8, none: 0 }[K.mkOnPile] ?? 1) * clamp01(st.en);
      st.mk.update({ fit: mkK, x: st.px, z: st.pz, hv: c.hv, open: open === st, dist: 9.8, yaw: HOME.yaw, elev: rad(HOME.elev), dt, visible: !!K.marker && mkK > 0.01, dim: dimK });
      if (iPin && st.mk.body) st.mk.body.position.y += iPin * K.idleHeight * 0.7 * st.fit; // the pin hops too (its shadow stays on the land)
      st.hit.position.set(st.fx, st.base + c.L * 0.45, st.fz); st.hit.scale.setScalar(c.L * 0.62); st.hit.visible = c.en > 0.5;
      // the names keep off the prints, and the stack's own name sits under it as its caption
      st.cap = null;
      const b = c.en > 0.3 ? printsBox(st) : null;
      st.onScreen = !!b && b[0] > 0 && b[1] > 0 && b[2] < canvas.clientWidth && b[3] < H;
      if (b) {
        out.push([b[0] - 3, b[1] - 3, b[2] + 3, b[3] + 3]);
        v3.set(st.px, heightAt(st.px, st.pz), st.pz).project(camera);
        if (v3.z < 1) st.cap = { x: ((v3.x + 1) / 2) * canvas.clientWidth, y: Math.max(b[3], ((1 - v3.y) / 2) * H + 6) + 1, sides: ['b', 'bl', 'br', 'bL', 'bR', 'T'], top: b[1] - 3 }; // under the pile, else nudged left / right, else just clear of it (a neighbour's pile below), else above it
      }
    }
    rects = out;
  });

  return {
    STACKS, stops: STOPS, map, K, arrive, holdStack, openStack, gather, get open() { return open; },
    idleNow: () => { nextIdle = -1; lastInput = -1e9; }, // (the spike: a hop now)
    rects: () => rects,
    escOk: () => !open && !lightbox.open, // the engine's own Esc (back to home) waits while a stack is open
    dblOk: (e) => !open && !lightbox.open && !pick(e),
  };
}
