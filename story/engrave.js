/* Engraver: renders stacked cut-out layers as ONE engraved print, in WebGL2.
 *
 * Each layer has a tone plate (R = ink amount 0..1, G = relief for bending lines,
 * A = coverage) over its own rectangle of stamp units. Every pixel of every layer is
 * engraved by the same rule — parallel lines whose width grows with tone, bent by
 * relief — so separate cut-outs read as a single printed artwork.
 *
 *   createEngraver(canvas, { ink, paper, desk }) → { addLayer(spec), render(view) }
 *   spec: { tex (canvas), x, y, w, h (domain in stamp units), pitch, angle, bend }
 *   render(state): state.layers[i] = { m: [a,b,c,d,e,f] } maps stamp → layer units
 *   (u' = a*u + c*v + e, v' = b*u + d*v + f), state.toStamp likewise maps screen px → stamp.
 */
window.createEngraver = function createEngraver(canvas, colors) {
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false });
  if (!gl) throw new Error('WebGL2 unavailable');
  const MAX = 8;

  const vs = `#version 300 es
  in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
  const fs = `#version 300 es
  precision highp float;
  out vec4 o;
  uniform vec2 res; uniform float dpr;
  uniform mat3 toStamp;                 // screen px → stamp units
  uniform int n;
  uniform sampler2D tex[${MAX}];
  uniform mat3 m[${MAX}];               // stamp → layer units
  uniform vec4 dom[${MAX}];             // x, y, w, h of plate
  uniform vec3 eng[${MAX}];             // pitch, angle, bend
  uniform vec3 ink, paper, desk;
  uniform mat3 clipM; uniform int clipBits;  // layers flagged in clipBits show only inside the stamp

  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }

  vec4 plate(int i, vec2 uv){
    ${Array.from({ length: MAX }, (_, i) => `if(i==${i}) return texture(tex[${i}], uv);`).join('\n    ')}
    return vec4(0);
  }

  void main(){
    vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / dpr;
    vec2 s = (toStamp * vec3(px, 1.)).xy;
    vec3 col = desk;
    vec2 fc = (clipM * vec3(s, 1.)).xy;
    bool inStamp = fc.x > 8. && fc.y > 8. && fc.x < 592. && fc.y < 852.;
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= n) break;
      if (!inStamp && ((clipBits >> i) & 1) == 1) continue;
      vec2 u = (m[i] * vec3(s, 1.)).xy;
      vec2 uv = (u - dom[i].xy) / dom[i].zw;
      if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) continue;
      vec4 t = plate(i, uv);
      if (t.a < .003) continue;
      float tone = t.r, relief = t.g;
      // one family of engraved lines, bent over the form by its relief
      float a = eng[i].y;
      vec2 dir = vec2(cos(a), sin(a));
      float wob = (noise(u * .045) - .5) * .35;            // hand-cut waver
      float v = dot(u, vec2(-dir.y, dir.x)) / eng[i].x + relief * eng[i].z + wob;
      float d = abs(fract(v) - .5) * 2.;                    // 0 at line centre, 1 between
      float fw = fwidth(v);
      float grain = (noise(u * 1.7) - .5) * .16;            // ink takes the paper unevenly
      float thr = clamp(tone * 1.06 + grain, 0., 1.);
      float lineInk = 1. - smoothstep(thr - fw, thr + fw, d);
      lineInk *= step(.025, tone);                          // pure paper stays clean
      // lines finer than ~1.3px average out to their tone instead of shimmering
      float avg = mix(lineInk, thr, smoothstep(.35, .75, fw));
      vec3 c = mix(paper, ink, avg);
      col = mix(col, c, t.a);
    }
    o = vec4(col, 1.);
  }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (name) => gl.getUniformLocation(prog, name);
  gl.uniform1iv(U('tex'), Array.from({ length: MAX }, (_, i) => i));
  gl.uniform3fv(U('ink'), colors.ink); gl.uniform3fv(U('paper'), colors.paper); gl.uniform3fv(U('desk'), colors.desk);

  const layers = [];
  function addLayer(spec) {
    const i = layers.length, t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, spec.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    layers.push(spec);
    gl.uniform4f(U(`dom[${i}]`), spec.x, spec.y, spec.w, spec.h);
    gl.uniform3f(U(`eng[${i}]`), spec.pitch, spec.angle || 0, spec.bend || 0);
    gl.uniform1i(U('n'), layers.length);
  }
  const mat = (a) => new Float32Array([a[0], a[1], 0, a[2], a[3], 0, a[4], a[5], 1]);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U('res'), w, h); gl.uniform1f(U('dpr'), dpr);
  }
  function render(state) {
    resize();
    gl.uniformMatrix3fv(U('toStamp'), false, mat(state.toStamp));
    state.layers.forEach((l, i) => gl.uniformMatrix3fv(U(`m[${i}]`), false, mat(l.m)));
    gl.uniformMatrix3fv(U('clipM'), false, mat(state.clip));
    gl.uniform1i(U('clipBits'), state.clipBits);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { addLayer, render };
};
