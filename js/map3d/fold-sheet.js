// The journal as a letter folded in three, floating in the 3D map's own scene — a TECHNICAL spike
// (spike/paper-fold.html; not wired into the site). Studied from 2025.driftime.com's "LetterFold": one sheet, folded
// analytically in a vertex shader (research/paper-fold-3d.md).
//
// One sheet of paper, the writing on its front. A real letter fold, writing inside: the bottom third folds up over the
// writing, the top third down over that. Each crease bends round a small radius instead of turning on a hinge, so a
// folded flap lies on the one under it a paper's thickness away (no z-fighting, no depth offsets) and the fold reads
// soft. The outer (top) flap bends round twice the radius, so it lies over the inner one. While it floats the sheet
// ripples slowly and its edges curl; a swinging flap bows like paper, not a board; an unfolded crease keeps a few
// degrees ("crease memory"). It is a MeshStandardMaterial patched in onBeforeCompile, so the map's own sun, fill light,
// tone mapping and depth of field act on it, and a matching depth material lets it cast its shadow on the map.
//
//   const page = await createLetterPage({ paras, ... })   // the handwriting (Tegaki), on a canvas
//   const sheet = createFoldSheet(pm, { page: page.canvas })
//   pm.scene.add(sheet.group); sheet.fold(open 0…1); sheet.tick(seconds); page.at(t) + sheet.refresh() when it writes

// the user's picks on spike/paper-fold.html (2026-12-12, their pasted settings): sharp creases, nearly no crease memory,
// no curl, no show-through, the flaps one after the other, a brighter paper
export const SHEET_DEFAULTS = {
  aspect: 1.414,      // height / width (A-series paper)
  bend: 0,        // crease bend radius, × the sheet's height (the inner flap; the outer one bends round ×2)
  memory: 0.5,          // ° a crease keeps once unfolded: a folded letter never lies quite flat
  flex: 0.045,         // how far a swinging flap bows, × height
  flutter: 0.0015,     // the slow ripple while it floats, × height
  curl: 0,        // the side edges curl toward the front, × height
  creaseInk: 0.07,    // how much the crease lines show on the open sheet
  showThrough: 0,  // the writing seen faintly through the back
  light: 0.62,        // the paper's own light (emissive) on top of the map's sun: keeps it paper-white facing away
  rough: 0.9,
  overlap: 0,      // the two flaps' motions overlap (0 = one after the other)
  paper: '#ebe7dd',
};

const GLSL = /* glsl */ `
uniform float uTop, uBot, uRt, uRb, uYt, uYb, uFlexT, uFlexB, uFlut, uCurl, uTime, uW, uH;
// walk s along the sheet past a crease that bends th radians round radius R: (along, toward the front, heading)
vec3 fsWalk(float s, float th, float R) {
  if (th < 1e-4) return vec3(s, 0.0, 0.0);
  if (R < 1e-6) return vec3(s * cos(th), s * sin(th), th); // a sharp hinge
  float L = R * th;
  if (s <= L) { float a = s / R; return vec3(R * sin(a), R * (1.0 - cos(a)), a); }
  vec2 e = vec2(R * sin(th), R * (1.0 - cos(th)));
  return vec3(e + (s - L) * vec2(cos(th), sin(th)), th);
}
// the sheet's slow ripple and curl, as a height over the FOLDED position: layers lying on each other move together
float fsRipple(vec2 q) {
  float rx = q.x / uW, ry = q.y / uH;
  return uFlut * (sin(rx * 5.1 + uTime * 1.3) * cos(ry * 3.7 - uTime * 0.9) + 0.6 * sin(ry * 7.3 + rx * 2.0 + uTime * 1.9))
       + uCurl * 4.0 * rx * rx;
}
void fsFold(vec3 p, out vec3 P, out vec3 N) {
  P = vec3(p.x, p.y, 0.0); N = vec3(0.0, 0.0, 1.0);
  if (p.y > uYt) {          // the top third: folds down over the front
    float s = p.y - uYt, len = uH * 0.5 - uYt;
    vec3 w = fsWalk(s, uTop, uRt);
    P.y = uYt + w.x; P.z = w.y; N = vec3(0.0, -sin(w.z), cos(w.z));
    P += N * uFlexT * sin(3.14159265 * clamp(s / len, 0.0, 1.0));
  } else if (p.y < uYb) {   // the bottom third: folds up over the front
    float s = uYb - p.y, len = uYb + uH * 0.5;
    vec3 w = fsWalk(s, uBot, uRb);
    P.y = uYb - w.x; P.z = w.y; N = vec3(0.0, sin(w.z), cos(w.z));
    P += N * uFlexB * sin(3.14159265 * clamp(s / len, 0.0, 1.0));
  }
  float e = uH * 0.01, h = fsRipple(P.xy);
  P.z += h;
  vec3 g = vec3(-(fsRipple(P.xy + vec2(e, 0.0)) - h) / e, -(fsRipple(P.xy + vec2(0.0, e)) - h) / e, 0.0);
  N = normalize(N + g * sign(N.z + 1e-4));
}
`;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => x * x * (3 - 2 * x);

export function createFoldSheet(pm, settings = {}) {
  const { THREE } = pm;
  const S = { ...SHEET_DEFAULTS, ...settings };
  const W = 1, H = S.aspect;
  const geo = new THREE.PlaneGeometry(W, H, 24, 300);
  const tex = new THREE.CanvasTexture(settings.page);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = pm.renderer.capabilities.getMaxAnisotropy();
  const U = {
    uTop: { value: Math.PI }, uBot: { value: Math.PI }, uRt: { value: 0 }, uRb: { value: 0 },
    uYt: { value: H / 6 }, uYb: { value: -H / 6 }, uFlexT: { value: 0 }, uFlexB: { value: 0 },
    uFlut: { value: 0 }, uCurl: { value: 0 }, uTime: { value: 0 }, uW: { value: W }, uH: { value: H },
    uPaper: { value: new THREE.Color(S.paper) }, uShow: { value: S.showThrough }, uCreaseInk: { value: S.creaseInk }, uCreaseW: { value: H * 0.0025 },
  };
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: S.light, roughness: S.rough, metalness: 0, side: THREE.DoubleSide, fog: false }); // (always close to the camera: never in the far fog)
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL}\nvarying float vCrease;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 fsP, fsN; fsFold(position, fsP, fsN); objectNormal = fsN; vCrease = min(abs(position.y - uYt), abs(position.y - uYb));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = fsP;');
    // the back: blank paper with the writing showing faintly through; the creases: a faint pressed line
    const back = 'if (!gl_FrontFacing) fsC.rgb = mix(uPaper, fsC.rgb, uShow);';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uPaper; uniform float uShow, uCreaseInk, uCreaseW; varying float vCrease;')
      .replace('#include <map_fragment>', `vec4 fsC = texture2D(map, vMapUv); ${back} diffuseColor *= fsC;\ndiffuseColor.rgb *= 1.0 - uCreaseInk * smoothstep(uCreaseW * 3.0, 0.0, vCrease);`)
      .replace('#include <emissivemap_fragment>', `{ vec4 fsC = texture2D(emissiveMap, vEmissiveMapUv); ${back} totalEmissiveRadiance *= fsC.rgb * (1.0 - uCreaseInk * smoothstep(uCreaseW * 3.0, 0.0, vCrease)); }`);
  };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 fsP, fsN; fsFold(position, fsP, fsN); transformed = fsP;');
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true; mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh);

  let open = 0;
  function apply() {
    const o = clamp01(open), ov = clamp01(S.overlap), mem = (S.memory * Math.PI) / 180;
    const half = (1 + ov) / 2; // each flap takes `half` of the way; the top (outer) one first
    const tu = smooth(clamp01(o / half)), bu = smooth(clamp01((o - (1 - half)) / half));
    U.uTop.value = mem + (Math.PI - mem) * (1 - tu);
    U.uBot.value = mem + (Math.PI - mem) * (1 - bu);
    // (bend 0 = sharp creases; a hair of radius stays so the folded layers lie apart and never flicker through each other)
    U.uRb.value = Math.max(S.bend, 0.0008) * H; U.uRt.value = Math.max(S.bend * 2, 0.002) * H;
    U.uFlexT.value = S.flex * H * 4 * tu * (1 - tu);
    U.uFlexB.value = S.flex * H * 4 * bu * (1 - bu);
    U.uFlut.value = S.flutter * H; U.uCurl.value = S.curl * H;
    U.uShow.value = S.showThrough; U.uCreaseInk.value = S.creaseInk;
    mat.emissiveIntensity = S.light; mat.roughness = S.rough;
  }
  apply();
  return {
    group, mesh, material: mat, texture: tex, S, W, H,
    fold(o) { open = o; apply(); },            // 0 = folded shut … 1 = open
    get open() { return open; },
    tick(seconds) { U.uTime.value = seconds; },
    set(o) { Object.assign(S, o); apply(); },
    refresh() { tex.needsUpdate = true; },     // the page canvas changed (writing)
    dispose() { geo.dispose(); mat.dispose(); depth.dispose(); tex.dispose(); },
  };
}

// ---------- the page: the journal in the overture's own hand (Tegaki), composited on one paper-coloured canvas ----------
// Each paragraph is a Tegaki engine in a hidden column (as the overture lays it out); `at(t)` sets how much is written
// (Infinity = all of it) and redraws the canvas. Live writing = call at(t) every frame and sheet.refresh().
// width: the paper's width in css px at the overture's body size (wider = longer lines, shorter paragraphs);
// aspect: the least height / width; foot: px kept free under the writing (for a note: page.makeNote).
// The page also gives: width, height, margin, top, scale, ink, lh (line height px), textBottom (px), makeNote(text, size),
// and `overlay` — set it to fn(ctx) to draw on the page (in page px) after the writing, every draw().
export async function createLetterPage({ paras, host, width = 700, scale = 2.4, aspect = SHEET_DEFAULTS.aspect, margin = 64, top = 70, foot = 0, speed = 6, pause = 0.7, settings = {} }) {
  const { OVERTURE_DEFAULTS, loadHandFont, penPlugins, EASINGS } = await import('../overture.js');
  const S = { ...OVERTURE_DEFAULTS, ...settings };
  const col = width - 2 * margin;
  Object.assign(host.style, { position: 'fixed', left: '0px', top: '0px', width: `${col}px`, fontSize: `${S.bodySize}px`, lineHeight: S.lineHeight,
    letterSpacing: `${S.bodySpacing}em`, color: S.ink, opacity: '0', pointerEvents: 'none', zIndex: '-1' });
  host.textContent = '';
  const font = await loadHandFont(S.bodyFont);
  const timing = { glyphGap: S.glyphGap, wordGap: S.wordGap, lineGap: S.wordGap, strokeEasing: (EASINGS[S.easing] || EASINGS.expo).fn };
  const plugins = penPlugins(S);
  const { TegakiEngine } = await import('../../vendor/tegaki-1.1.0/core/index.mjs');
  const engines = paras.map((text, i) => {
    const p = document.createElement('p');
    p.style.margin = `0 0 ${S.paraSpacing * 0.55}em`;
    if (i === paras.length - 2) p.style.marginTop = '0.9em';
    host.append(p);
    const engine = new TegakiEngine(p, { text, font, time: 0, pressure: S.pressure, plugins, seed: 20 + i, timing, quality: { smoothing: true, pixelRatio: scale } });
    return { p, engine, dur: engine.duration, at: 0 };
  });
  await new Promise(requestAnimationFrame);
  // the sheet is as tall as the writing needs (never shorter than the paper's own proportion): the last line never falls off
  const textH = host.getBoundingClientRect().height;
  const height = Math.max(Math.round(width * aspect), Math.ceil(top + textH + foot + top * 0.8));
  let t0 = 0;
  for (const e of engines) { e.dur = e.engine.duration; e.at = t0; t0 += e.dur / speed + pause; }
  const total = t0 - pause;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  // the paper: its colour and a fine tooth, drawn once
  // (page.repaper(fn): the paper drawn again, then fn(g, w, h) over it, e.g. the site's own paper grain: js/map3d/opening-sky.js)
  const paperC = document.createElement('canvas'); paperC.width = canvas.width; paperC.height = canvas.height;
  const toothN = document.createElement('canvas'); toothN.width = toothN.height = 256;
  {
    const ng = toothN.getContext('2d'), id = ng.createImageData(256, 256);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < id.data.length; i += 4) { const v = rnd() < 0.5 ? 0 : 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 8 + rnd() * 10; }
    ng.putImageData(id, 0, 0);
  }
  function paint(extra) {
    const g = paperC.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#ebe7dd'; g.fillRect(0, 0, paperC.width, paperC.height);
    g.fillStyle = g.createPattern(toothN, 'repeat'); g.fillRect(0, 0, paperC.width, paperC.height);
    if (extra) { g.save(); extra(g, paperC.width, paperC.height); g.restore(); }
  }
  paint();
  function draw() {
    ctx.drawImage(paperC, 0, 0);
    const hb = host.getBoundingClientRect();
    for (const e of engines) {
      const c = e.engine.canvas, r = c.getBoundingClientRect();
      if (!r.width || !c.width) continue;
      ctx.drawImage(c, (margin + r.left - hb.left) * scale, (top + r.top - hb.top) * scale, r.width * scale, r.height * scale);
    }
    if (page.overlay) { ctx.save(); ctx.scale(scale, scale); page.overlay(ctx); ctx.restore(); }
  }
  // a short note in the same hand, written on its own clock (note.write(0…1)); drawn by whoever sets page.overlay:
  // note.box = the text's box {w, h} in page px, note.drawAt(ctx, x, y) puts it with its box's top-left at x, y
  function makeNote(text, size = 1) {
    const box = document.createElement('div'), el = document.createElement('span'); // (Tegaki's root fills its parent's width: the box shrinks to the words)
    Object.assign(box.style, { position: 'absolute', left: '0px', top: '0px', width: 'max-content' });
    Object.assign(el.style, { display: 'inline-block', whiteSpace: 'nowrap', fontSize: `${S.bodySize * size}px`, lineHeight: '1.3' });
    box.append(el); host.append(box);
    const engine = new TegakiEngine(el, { text, font, time: 0, pressure: S.pressure, plugins, seed: 77, timing, quality: { smoothing: true, pixelRatio: scale } });
    const dur = engine.duration;
    let v = -1;
    const note = {
      get box() { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; },
      write(k) { const nv = Math.max(0, Math.min(1, k)) * dur; if (nv === v) return false; engine.update({ time: nv }); v = nv; return true; },
      get written() { return v <= 0 ? 0 : v / dur; },
      drawAt(g, x, y) {
        if (v <= 0) return;
        const c = engine.canvas, r = c.getBoundingClientRect(), b = el.getBoundingClientRect();
        if (r.width && c.width) g.drawImage(c, x + r.left - b.left, y + r.top - b.top, r.width, r.height);
      },
      dispose() { box.remove(); },
    };
    return note;
  }
  let last = null;
  function at(t) {
    let changed = false;
    for (const e of engines) {
      const v = t === Infinity ? e.dur : Math.max(0, Math.min(e.dur, (t - e.at) * speed));
      if (v !== e.v) { e.engine.update({ time: v }); e.v = v; changed = true; }
    }
    if (changed || last === null) draw();
    last = t;
    return changed;
  }
  const page = { canvas, at, total, engines, draw, repaper(fn) { paint(fn); draw(); }, aspect: height / width, width, height, margin, top, scale, ink: S.ink,
    lh: S.bodySize * S.lineHeight, textBottom: top + textH, makeNote, overlay: null };
  return page;
}
