// The ink drop (first scene of the overture, js/overture.js): the screen starts covered in ink, and a blot of
// clean paper opens in the middle and spreads until the whole sheet shows — after the user's screen recording
// (2026-12-04): a hard but very ragged edge, rough at every scale, with little islands breaking off, the outline
// "boiling" (changing shape, not just growing) as it speeds outward. Then made watercolour (user: "watery and
// blurry", the hard edge was "too harsh"): a wide wet front that wicks unevenly, thinned pale wash near it, a soft
// darker tide line where pigment pools, paler blooms and granulation in the body.
//
// One full-screen WebGL quad. Per pixel: distance from the centre, pushed in and out by layered value noise
// (fixed in screen space, drifting with time for the boil); inside the growing radius the ink is gone.
// The ink itself is not flat: a faint mottle and paper tooth, and it pools a little darker at the blot's edge.
// Pure function of (progress, time) — scrubbable like everything else in the overture.
// No WebGL → the cover simply fades.

const VS = `attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }`;
const FS = `precision highp float;
uniform vec2 uRes; uniform float uDpr, uR, uT, uRough, uBoil, uSoft, uWash, uTide, uBloom; uniform vec3 uCol;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), u.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int k = 0; k < 5; k++) { s += a * n(p); p = p * 2.07 + vec2(17.3, 9.1); a *= .5; } return s; }
void main() {
  vec2 p = (gl_FragCoord.xy - uRes * .5) / uDpr;            // css px from the centre
  float b = uT * uBoil;
  // the blot's shape: big soft lobes + smaller bumps (watercolour edges are rounded, not frayed)
  float e = fbm(p / 230. + vec2(b * .25, -b * .16)) + .6 * fbm(p / 60. + vec2(-b * .5, b * .35) + 31.);
  e = (e / 1.6 - .5) * 1.6;
  float amp = uRough * (20. + uR * .18);
  float lobe = fbm(normalize(p + .001) * 1.6 + vec2(b * .18, -b * .12) + 3.) - .47;
  float d = length(p) + e * 2. * amp + lobe * uR * .45 * uRough - uR;   // > 0: ink · < 0: paper
  // wet: a wide, soft front that wicks unevenly into the paper
  float soft = uSoft * (14. + uR * .09);
  float wick = (fbm(p / 18. + vec2(b * .4, -b * .3) + 11.) - .5) * soft * 1.4;
  float dd = d + wick;
  float cover = smoothstep(-soft, soft * 1.2, dd);
  // thinned pigment near the front, full strength further in
  float body = smoothstep(soft * .3, soft * 2.6 + 18., dd);
  float alpha = cover * mix(1. - uWash * .7, 1., body);
  // the tide line: pigment pools where the wash dries — a soft darker band just inside the front
  float tide = uTide * exp(-pow((dd - soft * .15) / (soft * .3 + 2.), 2.));
  // blooms (paler cauliflower patches) and granulation in the body
  float bloom = smoothstep(.42, .78, fbm(p / 150. + vec2(b * .05, b * .03) + 5.));
  float gran = fbm(p / 2.5 + 40.) - .5;
  alpha *= 1. - uBloom * .1 * bloom * body;
  alpha *= 1. + gran * .18 * (1. - .5 * body);
  alpha = clamp(alpha + tide * .45 * smoothstep(-soft, 0., dd), 0., 1.);
  vec3 col = uCol * (1. - .3 * tide) * (1. + uBloom * .12 * bloom);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

export function createInkDrop(root) {
  const canvas = Object.assign(document.createElement('canvas'), { className: 'ov-drop' });
  root.append(canvas);
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  let prog = null, U = {};
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('ink drop: shader failed', gl.getProgramInfoLog(prog)); prog = null; }
  }
  if (prog) {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const k of ['uRes', 'uDpr', 'uR', 'uT', 'uRough', 'uBoil', 'uSoft', 'uWash', 'uTide', 'uBloom', 'uCol']) U[k] = gl.getUniformLocation(prog, k);
  }
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  // p: 0 → 1 spread; t: seconds (the boil); S: the overture settings
  function draw(p, t, S) {
    const show = p < 1;
    canvas.style.display = show ? '' : 'none';
    if (!show) return;
    if (!prog) { canvas.style.background = S.dropColor; canvas.style.opacity = (1 - p).toFixed(3); return; }
    const dpr = Math.min(2, devicePixelRatio || 1), w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    // radius: from a small blot to past the corners (plus the edge's reach), slow at first, then rushing out
    const half = Math.hypot(w, h) / 2, r0 = S.dropStart * half;
    const rMax = (half + S.dropRough * 20 + S.dropSoft * (14 + half * 0.09) * 1.6) / Math.max(0.4, 1 - S.dropRough * 0.2); // wet front included // the last corners clear right at the end (any speck left then simply goes) // clears the corners even at the rough edge's deepest dent
    const k = p ** 1.7;
    gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uR, r0 + (rMax - r0) * k); gl.uniform1f(U.uT, t);
    gl.uniform1f(U.uRough, S.dropRough); gl.uniform1f(U.uBoil, S.dropBoil);
    gl.uniform1f(U.uSoft, S.dropSoft); gl.uniform1f(U.uWash, S.dropWash); gl.uniform1f(U.uTide, S.dropTide); gl.uniform1f(U.uBloom, S.dropBloom);
    gl.uniform3fv(U.uCol, rgb(S.dropColor));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw, canvas };
}
