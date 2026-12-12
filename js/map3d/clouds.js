// Clouds under the letter, that the camera sinks through on its way down to the map (technical spike, 2026-12-12:
// spike/cloud-descent.html over the folded-letter flight of spike/paper-fold.html; the study is research/clouds.md).
// The user's picture: "the paper floating in the sky with clouds beneath it, and when the paper refolds and the camera
// pans downwards, we move the camera down past layers and layers of soft clouds" — subtle, soft, delicate.
//
// One cloud deck (a slab of air between heights lo and hi, world units; the camera turns down at ≈ 22 and lands at ≈ 5)
// whose shapes come from ONE tiling 3D noise volume (64³: R = gradient-noise fBm, G = inverted Worley fBm, built here in
// ~0.2 s, in slices). Every way of drawing it reads the same field, so they show the same clouds:
//   sheets — horizontal paper-thin sheets slicing the field at a few heights (mont-fort.com's trick: big feathered noise
//            cards at different depths, here lying flat and lit), each softly lit from the sun, watercolour edges,
//            pigment granulation, optional pencil hatching in the shade, the sheet above casting onto the one below
//   puffs  — camera-facing soft sprites placed where the field is dense (mrdoob's 2010 "Clouds", drei's <Clouds>)
//   volume — the field ray-marched through the slab in a reduced-resolution pass, composited over the scene (Beer's law,
//            a few steps of light toward the sun, blue-noise jitter); optional pencil hatching and ink at the edges
// The way through: every layer fades as the camera nears it (near0 → near1) and as it crosses its height (`cross`),
// so no plane ever shows its edge; far off everything melts into the sky. The opening: a ragged hole round the landing
// point (or the middle of the screen, as mont-fort) eats the clouds from their thin parts outwards as `hole` goes 0 → 1.
//
// createClouds(pm, settings) → { S, set(patch), tick(now, { hole, center, sky, base }), visible, dispose() }
// The page calls tick() each frame AFTER it has placed the camera (pm.on('frame'), registered after its own).

// the user's pick, pasted 2026-12-12 from spike/cloud-descent.html (verbatim): E · Volume — big, billowy, torn-edged clouds
// in four decks low over the table (5.9 … 10.4), drifting from the south-east; the lens a touch tighter in the clouds
export const CLOUD_DEFAULTS = {
  style: 'volume',
  // the deck (world units: the map is 16 across; the letter's flight ≈ 24 up; the camera turns down at ≈ 22 and
  // lands at ≈ 5.2, crossing this deck in the last of its descent)
  lo: 5.9, hi: 10.4, layers: 4, slices: 2, sliceGap: 0.45,
  scale: 0.006,  // the noise's frequency: one tile of the field = 1/scale units (≈ 4 big clouds across it)
  cover: 0.69,   // how much of the sky is cloud
  soft: 0.1,     // how soft the edges are (0 = cut paper)
  billow: 0.73,  // 0 = wispy (gradient noise) … 1 = billowy (cauliflower Worley)
  erode: 0.87,   // fine detail eating the edges
  thin: 0.25,    // the upper layers sparser than the lower
  wind: 0.9, windDir: 147, // drift (units/s at the field's scale) and its direction (°)
  // light (sun from an azimuth, 0 = north, as the map's; lower than the map's own 61° so the clouds model)
  sunAz: 256, sunAlt: 32, lightK: 2, under: 0.3, bright: 1.3, lit: '#fbf8f1', shade: '#8c857a',
  // made by hand
  edgeInk: 0, edgeW: 0.14, grain: 0, hatch: 0, hatchGap: 0.16, hatchAng: 35, hatchW: 0.12, ink: '#37332e', cast: 0.25,
  // passing through
  near0: 0.3, near1: 1.6, cross: 0.6, far0: 55, far1: 120, haze: 0.45,
  // the opening (as the camera comes down)
  holeMode: 'world', holeR: 14, holeAt: 0.45, holeDur: 0.4, holeRag: 0.4, holeTop: 0.3, // holeTop: how far the top layer opens (the lowest opens fully)
  bandK: 1.85,   // the volume: how clear the air is between its layers (they are `layers` strata in lo … hi)
  // puffs
  puffN: 900, puffSize: 3.2,
  // volume
  steps: 56, res: 0.5, density: 6, lightStep: 0.5,
  // the camera (the page reads these): a breath of the lens through the clouds (°, + wider), the sky's colour on the way
  fovPunch: -2.5, sky: 0.08,
  sharp: 0.83,   // the page: the depth of field let go while in the clouds (1 = all sharp), back by landing
};

const STYLES = ['sheets', 'puffs', 'volume'];

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- the field: 64³, tiling, R = gradient fBm, G = inverted Worley fBm ----------
export async function makeField(pm, N = 64) { // (exported for js/map3d/preface.js)
  const rnd = mulberry32(1939), n3 = N * N * N;
  const R = new Float32Array(n3), G = new Float32Array(n3);
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (const [P, amp] of [[4, 0.56], [8, 0.28], [16, 0.16]]) {
    const g = new Float32Array(P * P * P * 3);
    for (let i = 0; i < P * P * P; i++) {
      let x, y, z, l; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 0.01);
      l = Math.sqrt(l); g[i * 3] = x / l; g[i * 3 + 1] = y / l; g[i * 3 + 2] = z / l;
    }
    const k = P / N;
    for (let z = 0; z < N; z++) {
      const fz = z * k, z0 = Math.floor(fz), tz = fz - z0, uz = fade(tz);
      for (let y = 0; y < N; y++) {
        const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, uy = fade(ty);
        for (let x = 0; x < N; x++) {
          const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, ux = fade(tx);
          let v = 0;
          for (let c = 0; c < 8; c++) {
            const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
            const gi = ((((z0 + dz) % P) * P + ((y0 + dy) % P)) * P + ((x0 + dx) % P)) * 3;
            const d = g[gi] * (tx - dx) + g[gi + 1] * (ty - dy) + g[gi + 2] * (tz - dz);
            v += d * (dx ? ux : 1 - ux) * (dy ? uy : 1 - uy) * (dz ? uz : 1 - uz);
          }
          R[(z * N + y) * N + x] += v * amp;
        }
      }
      await pm.slice(); // (yields only once ~10 ms have gone by)
    }
  }
  for (const [P, amp] of [[4, 0.6], [8, 0.27], [16, 0.13]]) {
    const fp = new Float32Array(P * P * P * 3); for (let i = 0; i < fp.length; i++) fp[i] = rnd();
    const k = P / N;
    for (let z = 0; z < N; z++) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x * k, fy = y * k, fz = z * k, cx = Math.floor(fx), cy = Math.floor(fy), cz = Math.floor(fz);
        let m = 9;
        for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const ax = cx + dx, ay = cy + dy, az = cz + dz;
          const i3 = (((((az % P) + P) % P) * P + (((ay % P) + P) % P)) * P + (((ax % P) + P) % P)) * 3;
          const ex = ax + fp[i3] - fx, ey = ay + fp[i3 + 1] - fy, ez = az + fp[i3 + 2] - fz, d2 = ex * ex + ey * ey + ez * ez;
          if (d2 < m) m = d2;
        }
        G[(z * N + y) * N + x] += (1 - Math.min(1, Math.sqrt(m))) * amp;
      }
      await pm.slice(); // (yields only once ~10 ms have gone by)
    }
  }
  const norm = (A) => { let lo = Infinity, hi = -Infinity; for (const v of A) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < A.length; i++) A[i] = (A[i] - lo) / (hi - lo); };
  norm(R); norm(G);
  const data = new Uint8Array(n3 * 2);
  for (let i = 0; i < n3; i++) { data[i * 2] = Math.round(R[i] * 255); data[i * 2 + 1] = Math.round(G[i] * 255); }
  // the CPU twin of the shader's texture() (trilinear, wrapping), for placing puffs
  const at = (A, x, y, z) => {
    x = (((x * N - 0.5) % N) + N) % N; y = (((y * N - 0.5) % N) + N) % N; z = (((z * N - 0.5) % N) + N) % N;
    const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z), tx = x - x0, ty = y - y0, tz = z - z0;
    let v = 0;
    for (let c = 0; c < 8; c++) {
      const dx = c & 1, dy = (c >> 1) & 1, dz = (c >> 2) & 1;
      v += A[((((z0 + dz) % N) * N + ((y0 + dy) % N)) * N + ((x0 + dx) % N))] * (dx ? tx : 1 - tx) * (dy ? ty : 1 - ty) * (dz ? tz : 1 - tz);
    }
    return v;
  };
  return { data, N, sample: (x, y, z) => [at(R, x, y, z), at(G, x, y, z)] };
}

// ---------- GLSL shared by every style ----------
const FIELD_GLSL = /* glsl */ `
  uniform highp sampler3D tField;
  uniform float uScale, uCover, uSoft, uBillow, uErode, uThin, uTime, uLo, uHi;
  uniform vec2 uWind, uRes;
  uniform vec3 uHoleC, uSun;
  uniform float uHole, uHoleR, uHoleRag, uHoleMode, uHoleTop, uBands, uBandK;
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  vec2 fieldAt(vec3 p) { return texture(tField, p * uScale + vec3(uWind.x, 0.0, uWind.y) * uTime).rg; }
  float holeDist(vec3 p) {
    if (uHoleMode > 0.5) { vec2 s = (gl_FragCoord.xy / uRes - 0.5) * vec2(uRes.x / uRes.y, 1.0); return length(s) * 2.0 * uHoleR; }
    return length(p.xz - uHoleC.xz);
  }
  // density > 0 inside a cloud, < 0 in clear air (≈ −1 … 1)
  float cloudAt(vec3 p) {
    vec2 n = fieldAt(p);
    float base = mix(n.r, n.g, uBillow);
    float h = clamp((p.y - uLo) / max(0.01, uHi - uLo), 0.0, 1.0);
    float cov = uCover * (1.0 - uThin * h);
    float d = (base - (1.0 - cov)) / max(0.05, cov);
    // layers of cloud with clear air between them (the volume: uBands strata, flat-bottomed, rounded on top)
    if (uBands > 0.5) { float b = fract(h * uBands * 0.999); d -= (1.0 - smoothstep(0.08, 0.3, b) * smoothstep(0.86, 0.55, b)) * uBandK; }
    if (d > -0.4) { float det = texture(tField, p * uScale * 3.7 + vec3(0.31, 0.17, 0.53) + vec3(uWind.x, 0.0, uWind.y) * uTime * 1.6).g; d -= uErode * (det - 0.35) * 0.6; }
    // the opening: a ragged hole that grows from nothing to uHoleR, eating the thin parts first
    float R = uHole * uHoleR;
    if (R > 0.001) {
      float rag = (texture(tField, vec3(p.xz * 0.045, 0.71)).r - 0.5) * uHoleRag * uHoleR;
      float o = clamp((holeDist(p) + rag - R * 0.45) / (R * 0.55), 0.0, 1.0);
      d -= (1.0 - o * o * (3.0 - 2.0 * o)) * 1.4 * mix(1.0, uHoleTop, h); // the lowest layer opens fully, the upper ones less: the camera still passes through them
    }
    return d;
  }
`;

const VERT_WORLD = /* glsl */ `
  varying vec3 vWorld;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;

// the look of one bit of cloud (sheets and the volume's surface), shared: hatching and granulation
const HAND_GLSL = /* glsl */ `
  uniform vec3 uLit, uShade, uInk, uSky;
  uniform float uBright, uEdgeInk, uEdgeW, uGrain, uHatch, uHatchGap, uHatchAng, uHatchW, uNear0, uNear1, uFar0, uFar1, uHaze, uCross;
  float grainAt(vec3 p) { return texture(tField, vec3(p.xz * 0.9, 0.13)).r; }
  float hatchAt(vec3 p, float shadeAmt) { // pencil strokes in the shade, on the cloud, slightly wavering
    float a = radians(uHatchAng); vec2 dir = vec2(cos(a), sin(a));
    float wob = (texture(tField, vec3(p.xz * 0.15, 0.4)).r - 0.5) * 1.2;
    float s = dot(p.xz, dir) / uHatchGap + wob;
    float fw = max(1e-4, fwidth(s));
    float dd = abs(fract(s) - 0.5);
    float line = 1.0 - smoothstep(uHatchW, uHatchW + fw * 1.5, dd);
    float broken = smoothstep(0.25, 0.55, texture(tField, vec3(p.xz * 0.6, 0.9)).g); // a pencil skips
    return line * broken * smoothstep(0.15, 0.75, shadeAmt) * uHatch;
  }
`;

export async function createClouds(pm, settings = {}) {
  const { THREE, scene, camera, renderer } = pm;
  const S = { ...CLOUD_DEFAULTS, ...settings };
  const field = await makeField(pm);
  const tex = new THREE.Data3DTexture(field.data, field.N, field.N, field.N);
  tex.format = THREE.RGFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;

  const col = (hex) => new THREE.Color(hex);
  const U = {
    tField: { value: tex }, uScale: { value: 0 }, uCover: { value: 0 }, uSoft: { value: 0 }, uBillow: { value: 0 }, uErode: { value: 0 }, uThin: { value: 0 },
    uTime: { value: 0 }, uLo: { value: 0 }, uHi: { value: 0 }, uWind: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) },
    uHoleC: { value: new THREE.Vector3() }, uBands: { value: 0 }, uHoleTop: { value: 1 }, uBandK: { value: 1.5 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uHole: { value: 0 }, uHoleR: { value: 0 }, uHoleRag: { value: 0 }, uHoleMode: { value: 0 },
    uLit: { value: col('#fff') }, uShade: { value: col('#888') }, uInk: { value: col('#333') }, uSky: { value: col('#b8b5af') },
    uBright: { value: 1 }, uEdgeInk: { value: 0 }, uEdgeW: { value: 0.1 }, uGrain: { value: 0 }, uHatch: { value: 0 }, uHatchGap: { value: 0.2 }, uHatchAng: { value: 30 }, uHatchW: { value: 0.1 },
    uNear0: { value: 0 }, uNear1: { value: 1 }, uFar0: { value: 40 }, uFar1: { value: 90 }, uHaze: { value: 0 }, uCross: { value: 1 },
    uLightK: { value: 1 }, uUnder: { value: 0 }, uCast: { value: 0 }, uGap: { value: 1 },
  };
  const skyBase = scene.background.clone(), fogBase = scene.fog.color.clone();
  const premult = (m) => Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });

  const root = new THREE.Group(); root.name = 'clouds'; scene.add(root);
  let built = null; // { kind, objs, dispose, before(now) }

  // ---------- sheets ----------
  const SHEET_FRAG = /* glsl */ `
    ${FIELD_GLSL}
    ${HAND_GLSL}
    uniform float uY, uLightK, uUnder, uCast, uGap;
    varying vec3 vWorld;
    void main() {
      vec3 p = vec3(vWorld.x, uY, vWorld.z);
      float dist = length(vWorld - cameraPosition);
      float fade = smoothstep(uNear0, uNear1, dist) * (1.0 - smoothstep(uFar0, uFar1, dist)) * smoothstep(0.0, uCross, abs(cameraPosition.y - uY));
      if (fade < 0.002) discard;
      float d = cloudAt(p);
      float g = grainAt(p);
      float dg = d + (g - 0.5) * uGrain * 0.35; // granulation / a deckled edge: the pigment settles unevenly at the rim
      float a = smoothstep(0.0, max(0.004, uSoft), dg);
      if (a < 0.002) discard;
      // light: brighter where the cloud thickens toward the sun, darker on the far side; lower sheets a little darker
      vec3 sd = normalize(vec3(uSun.x, 0.0, uSun.z));
      float d2 = cloudAt(p + sd * 1.4);
      float lit = clamp(0.62 + (d - d2) * uLightK, 0.0, 1.0);
      float h = clamp((uY - uLo) / max(0.01, uHi - uLo), 0.0, 1.0);
      lit *= mix(1.0 - uUnder, 1.0, h);
      // the sheet above casts its shadow along the sun
      if (uCast > 0.0) { float dc = cloudAt(p + vec3(0.0, uGap, 0.0) + uSun / max(0.2, uSun.y) * uGap); lit *= 1.0 - uCast * smoothstep(0.0, 0.3, dc); }
      vec3 c = mix(uShade, uLit, lit);
      // watercolour: the pigment pools darker at the edge
      float e = 1.0 - smoothstep(0.0, max(0.005, uEdgeW), dg);
      c = mix(c, uShade * 0.72, uEdgeInk * e);
      float ht = hatchAt(p, 1.0 - lit);
      c = mix(c, uInk, 0.55 * ht);
      c *= uBright;
      c = mix(c, uSky, uHaze * smoothstep(uFar0 * 0.35, uFar1, dist));
      a *= fade;
      a = clamp(a + (ign(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0);
      gl_FragColor = vec4(c * a, a);
    }`;
  function buildSheets() {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), objs = [];
    const n = Math.max(1, Math.round(S.layers)), m = Math.max(1, Math.round(S.slices));
    const gap = n > 1 ? (S.hi - S.lo) / (n - 1) : 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const y = S.lo + i * gap + j * S.sliceGap;
      const mat = premult(new THREE.ShaderMaterial({ uniforms: { ...U, uY: { value: y }, uGap: { value: j === m - 1 ? gap : S.sliceGap } }, vertexShader: VERT_WORLD, fragmentShader: SHEET_FRAG, side: THREE.DoubleSide }));
      const mesh = new THREE.Mesh(geo, mat); mesh.position.y = y; mesh.scale.set(260, 1, 260); mesh.frustumCulled = false; mesh.userData.y = y;
      root.add(mesh); objs.push(mesh);
    }
    return {
      kind: 'sheets', objs,
      before() { // farthest from the camera's height first (horizontal sheets: that is back to front)
        const cy = camera.position.y;
        const order = [...objs].sort((a, b) => Math.abs(b.userData.y - cy) - Math.abs(a.userData.y - cy));
        order.forEach((o, k) => { o.renderOrder = 900 + k; o.position.x = camera.position.x; o.position.z = camera.position.z; });
      },
      dispose() { for (const o of objs) { root.remove(o); o.material.dispose(); } geo.dispose(); },
    };
  }

  // ---------- puffs ----------
  const PUFF_VERT = /* glsl */ `
    attribute vec4 aPuff; attribute float aSeed;
    uniform vec2 uWind; uniform float uTime, uScale;
    varying vec2 vUv; varying vec3 vWorld, vCenter, vRight, vUp; varying float vSeed, vSize;
    void main() {
      vec3 c = aPuff.xyz + vec3(uWind.x, 0.0, uWind.y) * uTime / uScale;
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      float r = aSeed * 6.2831; vec2 q = mat2(cos(r), -sin(r), sin(r), cos(r)) * position.xy;
      vec3 w = c + (right * q.x + up * q.y) * aPuff.w;
      vUv = position.xy * 2.0; vWorld = w; vCenter = c; vRight = right; vUp = up; vSeed = aSeed; vSize = aPuff.w;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`;
  const PUFF_FRAG = /* glsl */ `
    ${FIELD_GLSL}
    ${HAND_GLSL}
    uniform float uLightK, uUnder;
    varying vec2 vUv; varying vec3 vWorld, vCenter, vRight, vUp; varying float vSeed, vSize;
    void main() {
      float r = length(vUv);
      float n = texture(tField, vWorld * uScale * 2.6 + vSeed).g;
      float n2 = texture(tField, vWorld * uScale * 7.0 + vSeed * 3.0).r;
      float a = smoothstep(0.0, 0.08 + 0.4 * uSoft, (1.0 - r) * 1.1 + (n - 0.5) * 1.2 + (n2 - 0.5) * 0.5 - 0.15); // a ragged rim, not a ball
      if (a < 0.003) discard;
      float dist = length(vWorld - cameraPosition);
      float fade = smoothstep(uNear0, uNear1 * 1.6, dist) * (1.0 - smoothstep(uFar0, uFar1, dist));
      // the opening thins the puffs in it from the middle out
      float R = uHole * uHoleR;
      if (R > 0.001) { float rag = (texture(tField, vec3(vCenter.xz * 0.045, 0.71)).r - 0.5) * uHoleRag * uHoleR; fade *= smoothstep(R * 0.45, R, holeDist(vCenter) + rag); }
      // a ball's light, the top of the deck brighter than its belly
      vec3 toCam = normalize(cameraPosition - vCenter);
      vec2 c = vUv; float z = sqrt(max(0.0, 1.0 - dot(c, c)));
      vec3 nrm = normalize(vRight * c.x + vUp * c.y + toCam * z);
      float lit = clamp(0.55 + 0.45 * dot(nrm, uSun) * uLightK * 0.7, 0.0, 1.0);
      float h = clamp((vCenter.y - uLo) / max(0.01, uHi - uLo), 0.0, 1.0);
      lit *= mix(1.0 - uUnder, 1.0, h);
      vec3 col = mix(uShade, uLit, lit);
      col = mix(col, uShade * 0.72, uEdgeInk * smoothstep(0.5, 0.95, r) * 0.6);
      col *= uBright;
      col = mix(col, uSky, uHaze * smoothstep(uFar0 * 0.35, uFar1, dist));
      a *= fade * 0.85 * mix(1.0, 0.6 + 0.8 * grainAt(vWorld), uGrain * 0.5);
      a = clamp(a + (ign(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0);
      gl_FragColor = vec4(col * a, a);
    }`;
  function buildPuffs() {
    const cx = pm.P.oEnd.lx, cz = pm.P.oEnd.lz, rnd = mulberry32(7);
    const pts = [], want = Math.round(S.puffN), base = (x, y, z) => { const [r, g] = field.sample(x * S.scale, y * S.scale, z * S.scale); return r * (1 - S.billow) + g * S.billow; };
    for (let k = 0; k < want * 30 && pts.length < want; k++) {
      const x = cx + (rnd() - 0.5) * 170, z = cz + (rnd() - 0.5) * 170 + 30, y = S.lo + rnd() * (S.hi - S.lo);
      const h = (y - S.lo) / Math.max(0.01, S.hi - S.lo), cov = S.cover * (1 - S.thin * h);
      const d = (base(x, y, z) - (1 - cov)) / Math.max(0.05, cov);
      if (d > 0.05 + rnd() * 0.25) pts.push([x, y, z, S.puffSize * (0.55 + 0.6 * Math.min(1, d) + 0.25 * rnd()), rnd()]);
    }
    const n = pts.length, quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry(); geo.index = quad.index; geo.setAttribute('position', quad.getAttribute('position'));
    const aPuff = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aSeed = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    aPuff.setUsage(THREE.DynamicDrawUsage); aSeed.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPuff', aPuff); geo.setAttribute('aSeed', aSeed); geo.instanceCount = n;
    const mat = premult(new THREE.ShaderMaterial({ uniforms: U, vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG }));
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 900; root.add(mesh);
    const order = pts.map((_, i) => i), depth = new Float32Array(n), cam = new THREE.Vector3();
    return {
      kind: 'puffs', objs: [mesh], count: n,
      before() { // back to front, every frame (a few hundred: cheap)
        cam.copy(camera.position); const ox = U.uWind.value.x * U.uTime.value / S.scale, oz = U.uWind.value.y * U.uTime.value / S.scale;
        for (let i = 0; i < n; i++) { const p = pts[i]; depth[i] = (p[0] + ox - cam.x) ** 2 + (p[1] - cam.y) ** 2 + (p[2] + oz - cam.z) ** 2; }
        order.sort((a, b) => depth[b] - depth[a]);
        for (let k = 0; k < n; k++) { const p = pts[order[k]]; aPuff.array.set([p[0], p[1], p[2], p[3]], k * 4); aSeed.array[k] = p[4]; }
        aPuff.needsUpdate = true; aSeed.needsUpdate = true;
      },
      dispose() { root.remove(mesh); mat.dispose(); geo.dispose(); quad.dispose(); },
    };
  }

  // ---------- volume ----------
  const VOL_FRAG = /* glsl */ `
    ${FIELD_GLSL}
    ${HAND_GLSL}
    uniform mat4 uInvProj, uCamWorld; uniform vec3 uCam;
    uniform float uSteps, uDensity, uLightStep, uUnder, uLightK;
    varying vec2 vUv;
    void main() {
      vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); v /= v.w;
      vec3 rd = normalize((uCamWorld * vec4(v.xyz, 0.0)).xyz), ro = uCam;
      float ry = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;
      float ta = (uLo - ro.y) / ry, tb = (uHi - ro.y) / ry;
      float t0 = max(0.0, min(ta, tb)), t1 = min(max(ta, tb), uFar1);
      if (rd.y < 0.0) t1 = min(t1, (0.6 - ro.y) / rd.y); // the land
      if (t1 <= t0) { gl_FragColor = vec4(0.0); return; }
      float dt = (t1 - t0) / uSteps, t = t0 + dt * ign(gl_FragCoord.xy);
      float T = 1.0, tHit = -1.0, litSum = 0.0, wSum = 0.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < 128; i++) {
        if (float(i) >= uSteps || T < 0.02) break;
        vec3 p = ro + rd * t;
        float d = cloudAt(p);
        if (d > 0.0) {
          d = min(d, 1.0) * smoothstep(uNear0, uNear1, t) * (1.0 - smoothstep(uFar0, uFar1, t));
          // light: a few steps toward the sun
          float od = 0.0;
          for (int j = 1; j <= 4; j++) od += max(0.0, cloudAt(p + uSun * uLightStep * float(j)));
          float tl = exp(-od * uDensity * uLightStep * uLightK);
          float h = clamp((p.y - uLo) / max(0.01, uHi - uLo), 0.0, 1.0), hb = uBands > 0.5 ? fract(h * uBands * 0.999) : h;
          // grey-bellied, bright-topped: darker low in each layer (and the lower layers a little darker still), and in its own shade
          float lit = mix(1.0 - uUnder, 1.0, smoothstep(0.1, 0.8, hb)) * mix(1.0 - 0.4 * uUnder, 1.0, h) * mix(0.3, 1.0, tl);
          vec3 c = mix(uShade, uLit, lit) * uBright;
          c = mix(c, uSky, uHaze * smoothstep(uFar0 * 0.35, uFar1, t));
          float a = 1.0 - exp(-d * uDensity * dt);
          acc += T * a * c; litSum += T * a * lit; wSum += T * a;
          T *= 1.0 - a;
          if (tHit < 0.0 && T < 0.6) tHit = t;
        }
        t += dt;
      }
      float alpha = 1.0 - T;
      if (tHit > 0.0 && uHatch > 0.0) { // pencil hatching where it lies in shade, drawn on the cloud's surface
        vec3 hp = ro + rd * tHit; float sh = 1.0 - litSum / max(1e-4, wSum);
        acc = mix(acc, uInk * alpha, 0.5 * hatchAt(hp, sh * 1.6));
      }
      gl_FragColor = vec4(acc, alpha);
    }`;
  const COMP_FRAG = /* glsl */ `
    uniform sampler2D tVol; uniform vec2 uTexel; uniform float uEdgeInk; uniform vec3 uShade;
    varying vec2 vUv;
    void main() {
      // four bilinear taps round the pixel: smooths the half-resolution march and its jitter
      vec2 o = uTexel * 0.6;
      vec4 c = 0.25 * (texture2D(tVol, vUv + vec2(o.x, o.y)) + texture2D(tVol, vUv + vec2(-o.x, o.y)) + texture2D(tVol, vUv + vec2(o.x, -o.y)) + texture2D(tVol, vUv - o));
      // watercolour: darker where the cloud's cover changes fast (its rim)
      float aL = texture2D(tVol, vUv - vec2(uTexel.x, 0.0)).a, aR = texture2D(tVol, vUv + vec2(uTexel.x, 0.0)).a;
      float aD = texture2D(tVol, vUv - vec2(0.0, uTexel.y)).a, aU = texture2D(tVol, vUv + vec2(0.0, uTexel.y)).a;
      float g = length(vec2(aR - aL, aU - aD));
      c.rgb = mix(c.rgb, uShade * 0.7 * c.a, uEdgeInk * smoothstep(0.01, 0.12, g));
      gl_FragColor = c;
    }`;
  const QUAD_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  function buildVolume() {
    const volU = { ...U, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSteps: { value: 48 }, uDensity: { value: 1 }, uLightStep: { value: 1 } };
    const volMat = new THREE.ShaderMaterial({ uniforms: volU, vertexShader: QUAD_VERT, fragmentShader: VOL_FRAG, depthTest: false, depthWrite: false });
    const volScene = new THREE.Scene(), volCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2);
    volScene.add(new THREE.Mesh(quad, volMat));
    let rt = null;
    const compMat = premult(new THREE.ShaderMaterial({ uniforms: { tVol: { value: null }, uTexel: { value: new THREE.Vector2() }, uEdgeInk: U.uEdgeInk, uShade: U.uShade }, vertexShader: QUAD_VERT, fragmentShader: COMP_FRAG, depthTest: false }));
    const comp = new THREE.Mesh(quad, compMat); comp.frustumCulled = false; comp.renderOrder = 1000 + (S.order || 0); root.add(comp); // (order: a second deck, nearer, drawn after: js/map3d/letter-entry.js)
    return {
      kind: 'volume', objs: [comp], U: volU,
      before() {
        const dpr = Math.min(1.35, renderer.getPixelRatio()), w = Math.max(16, Math.round(pm.canvas.clientWidth * dpr * S.res)), h = Math.max(16, Math.round(pm.canvas.clientHeight * dpr * S.res));
        if (!rt || rt.width !== w || rt.height !== h) {
          rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
          compMat.uniforms.tVol.value = rt.texture; compMat.uniforms.uTexel.value.set(1 / w, 1 / h);
        }
        volU.uRes.value.set(w, h);
        volU.uInvProj.value.copy(camera.projectionMatrixInverse); volU.uCamWorld.value.copy(camera.matrixWorld); volU.uCam.value.copy(camera.position);
        volU.uSteps.value = Math.round(S.steps); volU.uDensity.value = S.density; volU.uLightStep.value = S.lightStep;
        const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(volScene, volCam); renderer.setRenderTarget(was);
        renderer.setClearColor(scene.background, 1);
      },
      warm: () => renderer.compileAsync(volScene, volCam), // its own little scene: the page's warm-up never sees it
      dispose() { root.remove(comp); compMat.dispose(); volMat.dispose(); quad.dispose(); rt?.dispose(); },
    };
  }

  const BUILD = { sheets: buildSheets, puffs: buildPuffs, volume: buildVolume };
  const sig = () => (S.style === 'sheets' ? `s${S.layers}|${S.slices}|${S.sliceGap}|${S.lo}|${S.hi}` : S.style === 'puffs' ? `p${S.puffN}|${S.puffSize}|${S.lo}|${S.hi}|${S.scale}|${S.cover}|${S.billow}|${S.thin}` : 'v');
  let builtSig = '';
  function rebuild() {
    if (!STYLES.includes(S.style)) S.style = 'sheets';
    const k = sig(); if (built && k === builtSig) return;
    built?.dispose(); built = BUILD[S.style](); builtSig = k;
  }
  function uniforms() {
    Object.assign(U.uScale, { value: S.scale }); U.uCover.value = S.cover; U.uSoft.value = S.soft; U.uBillow.value = S.billow; U.uErode.value = S.erode; U.uThin.value = S.thin;
    U.uBands.value = S.style === 'volume' ? Math.max(1, Math.round(S.layers)) : 0; U.uBandK.value = S.bandK; U.uLo.value = S.lo; U.uHi.value = S.hi; U.uHoleR.value = S.holeR; U.uHoleTop.value = S.holeTop; U.uHoleRag.value = S.holeRag; U.uHoleMode.value = S.holeMode === 'screen' ? 1 : 0;
    const a = THREE.MathUtils.degToRad(S.sunAz), e = THREE.MathUtils.degToRad(S.sunAlt);
    U.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
    U.uLit.value.set(S.lit); U.uShade.value.set(S.shade); U.uInk.value.set(S.ink);
    for (const k of ['bright', 'edgeInk', 'edgeW', 'grain', 'hatch', 'hatchGap', 'hatchAng', 'hatchW', 'near0', 'near1', 'far0', 'far1', 'haze', 'cross', 'lightK', 'under', 'cast']) U[`u${k[0].toUpperCase()}${k.slice(1)}`].value = S[k];
  }
  function set(patch = {}) { Object.assign(S, patch); rebuild(); uniforms(); }
  set();
  renderer.compileAsync(scene, camera).catch(() => {}); // (in the background: a blocking compile hitched the page's animation)

  let visible = true;
  const wd = new THREE.Vector2();
  function tick(now, { hole = 0, center = null, sky = 0, base = null } = {}) {
    root.visible = visible;
    // the sky, paler on the way down (and back to the table's own colour once landed). base: the sky's own colour now
    // (js/map3d/opening-sky.js: a paper sky turning back to the table's on the way down); else the table's
    const k = S.sky * sky;
    scene.background.copy(base ?? skyBase).lerp(U.uLit.value, k * 0.6); scene.fog.color.copy(base ?? fogBase).lerp(U.uLit.value, k * 0.6);
    U.uSky.value.copy(scene.background);
    if (!visible) return;
    U.uTime.value = now / 1000;
    const a = THREE.MathUtils.degToRad(S.windDir); wd.set(Math.cos(a), Math.sin(a)).multiplyScalar(S.wind * 0.01); U.uWind.value.copy(wd);
    U.uHole.value = hole; if (center) U.uHoleC.value.copy(center);
    const dpr = Math.min(1.35, renderer.getPixelRatio()); U.uRes.value.set(pm.canvas.clientWidth * dpr, pm.canvas.clientHeight * dpr);
    built.before(now);
  }
  return {
    S, set, tick, get kind() { return built?.kind; }, get count() { return built?.count ?? built?.objs.length; },
    get visible() { return visible; }, set visible(v) { visible = v; },
    // compile and upload ahead of the first frame that shows them (the site: while the title is on screen)
    async warm() { renderer.initTexture(tex); const all = renderer.compileAsync(scene, camera); await built?.warm?.(); await all; },
    dispose() { built?.dispose(); scene.remove(root); tex.dispose(); scene.background.copy(skyBase); scene.fog.color.copy(fogBase); },
  };
}
