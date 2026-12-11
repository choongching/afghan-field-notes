// The sun seal's face (top right of the frame): the day as Afghanistan sees it now, drawn live. The user's pick on
// spike/seal-faces.html (2026-12-11) = SEAL_FACE_DEFAULTS, pasted verbatim: the sun and moon as engraved spheres in the
// frame's green ink — midday sun with turning rays, the sun going down into the plain, tonight's real moon — chosen by the
// real sun altitude over the country. Hover: the light follows the cursor; click: a ripple of ink from the press.
// The shader and the sky maths are shared with the spike (it imports this file). 3D page only (three.js); the flat map
// keeps its rosette.
import * as THREE from '../../vendor/three-0.187.0/three.module.js';

export const SEAL_FACE_DEFAULTS = {"option":"E","density":60,"dot":3.4,"pix":2,"boil":0,"contrast":1.8,"tilt":1.95,"tones":2,"spin":1.2,"swell":0,"soft":0.12,"grain":0.35,"accent":1,"dash":12,"ink":2,"scene":"sphere","effect":"engrave"};

export const SCENES = { sphere: 0, window: 1, shamsa: 2 };
export const EFFECTS = { engrave: 0, stipple: 1, bayer: 2, grain: 3, dashes: 4 };
export const INKS = ['#37332e', '#7f979f', '#5b7360'];                // ink, slate (the user's dashed reference), the frame's green
export const PAPER = '#f1eee6', WASH = '#cfdccb';

// ---------------------------------------------------------------- the shader
export const FACE_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const FACE_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform float uDpr, uTime, uHover, uFace, uMoon, uMonth, uScene, uEffect;
uniform float uDensity, uDot, uPix, uBoil, uContrast, uTilt, uTones, uSpin, uSwell, uPress, uRing;
uniform float uSoft, uGrain, uAccent, uDash;
uniform vec2 uMouse, uPressAt;
uniform vec3 uInk, uPaper, uWash;

const float PI = 3.14159265, TAU = 6.2831853;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float ridge(float x, float s) { float n = 0.0, a = 0.6, f = 1.0;
  for (int i = 0; i < 4; i++) { n += a * (1.0 - abs(noise(vec2(x * f, s + 1.7 * float(i))) * 2.0 - 1.0)); f *= 2.1; a *= 0.45; } return n; }
float boilStep() { return uBoil > 0.0 ? floor(uTime * uBoil) : 0.0; }
vec3 lightDir() { return normalize(vec3(vec2(-0.35, 0.45) + uMouse * uTilt * uHover * 0.9, 0.8)); }

// a lit sphere: tone + latitude lines round its own axis
vec2 sphere(vec2 p, vec2 c, float R, vec3 L, float lo, float hi, float axisTilt) {
  vec2 q = (p - c) / R; float rr = dot(q, q);
  vec3 n = vec3(q, sqrt(max(1.0 - rr, 0.0)));
  float lam = max(dot(n, L), 0.0);
  vec3 ax = normalize(vec3(0.35 + axisTilt, 1.0, 0.25));
  return vec2(mix(lo, hi, pow(lam, 0.8)), asin(clamp(dot(n, ax), -1.0, 1.0)) * R * 0.75);
}

// --- scene 0: the sun and moon as spheres
vec2 sunDay(vec2 p) {
  float r = length(p), a = atan(p.y, p.x);
  vec2 o = vec2(0.8, p.y);
  float rot = uTime * 0.05 * uSpin + uHover * 0.5;
  float w = abs(fract((a + rot) / TAU * 12.0) - 0.5) * 2.0;
  float len = 0.86 + 0.07 * uHover;
  float ray = smoothstep(0.6, 0.12, w + (r - 0.5) * 0.9) * smoothstep(0.47, 0.52, r) * smoothstep(len, len - 0.12, r);
  float rc = (floor((a + rot) / TAU * 12.0) + 0.5) * TAU / 12.0;
  o = vec2(mix(o.x, 0.38, ray), ray > 0.5 ? (a + rot - rc) * r * 1.6 : o.y);   // switch the line field, never blend it (moiré)
  float R = 0.37 + 0.02 * uHover;
  if (r < R) o = sphere(p, vec2(0.0), R, lightDir(), 0.55, 1.0, uMouse.x * uHover * 0.4);
  else if (r < R + 0.045) o = vec2(r < R + 0.02 ? 0.25 : 0.97, r * 2.0);   // the sun's outline, then a clean margin
  return o;
}
vec2 sunDusk(vec2 p) {
  float hz = -0.1;
  vec2 o;
  if (p.y > hz) {
    o = vec2(mix(0.95, 0.62, smoothstep(hz, 1.0, p.y)), p.y);
    vec2 c = vec2(0.0, hz); float R = 0.4, r = length(p - c), a = atan(p.y - hz, p.x);
    float w = abs(fract((a + uTime * 0.03 * uSpin) / TAU * 18.0) - 0.5) * 2.0;
    float ray = smoothstep(0.5, 0.1, w) * smoothstep(R + 0.06, R + 0.1, r) * smoothstep(R + 0.32 + 0.08 * uHover, R + 0.2, r);
    float rc = (floor((a + uTime * 0.03 * uSpin) / TAU * 18.0) + 0.5) * TAU / 18.0;
    o = vec2(mix(o.x, 0.45, ray), ray > 0.5 ? (a + uTime * 0.03 * uSpin - rc) * r * 1.6 : o.y);
    if (r < R) { o = sphere(p, c, R, normalize(vec3(uMouse * uTilt * uHover * 0.6, 1.0)), 0.62, 1.0, 0.0); o.y = p.y; }
  } else {
    float d = hz - p.y;
    float row = floor(p.y * uDensity);
    float glitter = step(0.45, noise(vec2(p.x * 7.0 + row * 3.1, row * 0.7 + boilStep() * 3.0)));
    float path = smoothstep(0.36 + d * 0.5, 0.05, abs(p.x)) * glitter;
    o = vec2(mix(0.58 - d * 0.25, 0.97, path), p.y);
  }
  return o;
}
vec2 moonNight(vec2 p, float R) {
  vec2 o = vec2(0.56, p.y);
  vec2 g = floor(p * 14.0); vec2 f = fract(p * 14.0) - 0.5;
  float h = hash(g + 7.0);
  float tw = 0.6 + 0.4 * sin(uTime * (1.0 + h * 2.0) + h * 40.0);
  if (h > 0.9 && length(f) < 0.12 * tw) o.x = 1.0;
  vec2 c = vec2(0.0, 0.02); vec2 q = (p - c) / R; float rr = dot(q, q);
  if (rr < 1.0) {
    vec3 n = vec3(q, sqrt(1.0 - rr));
    float ry = uMouse.x * uTilt * uHover * 0.5;          // the moon turns a little under the cursor
    n.xz = mat2(cos(ry), -sin(ry), sin(ry), cos(ry)) * n.xz;
    vec3 Lm = vec3(sin(TAU * uMoon), 0.0, -cos(TAU * uMoon));
    float lit = smoothstep(-0.04, 0.12, dot(n, Lm));
    float mare = smoothstep(0.45, 0.75, noise(n.xy * 3.0 + 4.0)) * 0.25;
    float t = mix(0.5, 1.0 - mare, lit);
    if (rr > 0.94) t = min(t, 0.3);                     // the limb, inked
    o = vec2(t, asin(clamp(n.y, -1.0, 1.0)) * R * 0.75);
  }
  return o;
}
vec2 sphereScene(vec2 p, float f) {
  if (f < 0.5) return sunDay(p);
  if (f < 1.5) return sunDusk(p);
  return moonNight(p, 0.44);
}

// --- scene 1: a window onto the Hindu Kush sky
vec2 windowScene(vec2 p, float f) {
  vec2 m = uMouse * uTilt * uHover;
  float night = smoothstep(1.3, 1.9, f), dusk = max(0.0, 1.0 - abs(f - 1.0) * 1.6);
  float alt = f < 1.0 ? mix(0.7, 0.0, f) : mix(0.0, -0.9, f - 1.0);
  float top = mix(0.86, 0.4, night) - 0.14 * dusk;
  float hzn = mix(0.97, 0.5, night);
  vec2 o = vec2(mix(hzn, top, smoothstep(-0.3, 0.95, p.y)), p.y);
  vec2 sc = vec2(0.22 - m.x * 0.08, alt - 0.02 + m.y * 0.05);
  float sr = length(p - sc);
  o.x = mix(o.x, 1.0, (1.0 - night) * smoothstep(0.17, 0.14, sr));
  o.x = mix(o.x, 0.98, (1.0 - night) * 0.35 * smoothstep(0.45, 0.15, sr));
  if (night > 0.0) {
    vec2 g = floor(p * 16.0); vec2 fr = fract(p * 16.0) - 0.5; float h = hash(g + 3.0);
    if (h > 0.9 && length(fr) < 0.11 * (0.6 + 0.4 * sin(uTime * 1.7 + h * 30.0)) && p.y > 0.05) o.x = mix(o.x, 1.0, night);
    vec2 mc = vec2(-0.3 - m.x * 0.08, 0.45 + m.y * 0.05); vec2 q = (p - mc) / 0.17; float rr = dot(q, q);
    if (rr < 1.0) { vec3 n = vec3(q, sqrt(1.0 - rr)); vec3 Lm = vec3(sin(TAU * uMoon), 0.0, -cos(TAU * uMoon));
      o.x = mix(o.x, mix(0.32, 1.0, smoothstep(-0.04, 0.12, dot(n, Lm))), night); }
  }
  float side = sc.x > 0.0 ? 1.0 : -1.0;
  // the far ridge (snow on its peaks), then the near one: they slide against each other with the cursor
  float x1 = p.x - m.x * 0.05, e = 0.07;
  float r1 = -0.12 + 0.3 * ridge(x1 * 1.3 + 3.0, 1.0);
  if (p.y < r1) {
    float d = (ridge((x1 + e) * 1.3 + 3.0, 1.0) - ridge((x1 - e) * 1.3 + 3.0, 1.0)) / (2.0 * e);
    float facet = noise(vec2(x1 * 7.0 - p.y * 5.0 * side, p.y * 3.0)) - 0.5;   // spurs running down the slope
    float lit = clamp(0.5 - d * side * 0.25 + facet * 0.9, 0.0, 1.0);
    float t = mix(0.42, 0.88, lit) * mix(1.0, 0.55, night);
    float gully = (noise(vec2(x1 * 14.0, p.y * 3.0)) - 0.5) * 0.12;
    float snow = smoothstep(0.1, 0.03, r1 - p.y + gully) * smoothstep(0.08, 0.2, r1);
    o = vec2(mix(t, mix(0.98, 0.6, night), snow), p.y + p.x * 0.45 * side);
  }
  float x2 = p.x - m.x * 0.16;
  float r2 = -0.42 + 0.2 * ridge(x2 * 2.0 + 9.0, 5.0);
  if (p.y < r2) {
    float d = (ridge((x2 + e) * 2.0 + 9.0, 5.0) - ridge((x2 - e) * 2.0 + 9.0, 5.0)) / (2.0 * e);
    float facet = noise(vec2(x2 * 6.0 + p.y * 4.0 * side, p.y * 2.5 + 7.0)) - 0.5;
    float lit = clamp(0.5 - d * side * 0.2 + facet * 0.8, 0.0, 1.0);
    o = vec2(mix(0.28, 0.62, lit) * mix(1.0, 0.65, night), p.y - p.x * 0.8 * side);
  }
  return o;
}

// --- scene 2: the shamsa, the little sun of Herat manuscripts
vec2 shamsaScene(vec2 p, float f) {
  float r = length(p), a = atan(p.x, p.y);                 // angle from the top, clockwise
  float glintA = uHover > 0.01 ? atan(uMouse.x, uMouse.y) : uTime * 0.35 * uSpin;
  float glint = pow(max(cos(a - glintA), 0.0), 10.0);
  float lobeR = 0.9 + 0.08 * pow(abs(cos(a * 12.0)), 0.6);
  vec2 o = vec2(1.0, r);
  if (r > lobeR) return vec2(0.97, p.y);
  if (r > 0.8) {                                            // the 24 lobes, embossed: lit on one side of each
    float la = fract(a / TAU * 24.0) - 0.5;
    float t = 0.62 + 0.3 * sin(la * PI) * sign(cos(a - glintA + 1.2)) + 0.45 * glint;
    o = vec2(clamp(t, 0.15, 1.0), r * 3.0 + la * 0.2);
    if (r > lobeR - 0.025) o.x = 0.15;
  } else if (r > 0.64) {                                    // the twelve months: this one washed, a rule between
    float k = fract(a / TAU * 12.0 + 0.5 / 12.0 * 0.0);
    float idx = floor(mod(a / TAU * 12.0 + 0.5, 12.0));
    float t = idx == uMonth ? 0.55 + 0.3 * glint : 0.9 + 0.1 * glint;
    if (abs(fract(a / TAU * 12.0 + 0.5) - 0.5) > 0.47) t = 0.1;
    if (r < 0.66 || (r > 0.78 && r < 0.8)) t = 0.12;
    o = vec2(t, r * 4.0);
  } else {                                                  // the field, and the day's face at its heart
    o = sphereScene(p / 0.62, f);
    o.y *= 0.62;
    if (r > 0.6) o.x = 0.2;
  }
  return o;
}

vec2 scene(vec2 p) {
  float f = uFace;
  if (uScene < 0.5) return sphereScene(p, f);
  if (uScene < 1.5) return windowScene(p, f);
  return shamsaScene(p, f);
}

float shade(vec2 p) {                                       // the tone as ink sees it: contrast, the hover swell, the press
  float t = scene(p).x;
  t = clamp((t - 0.5) * uContrast + 0.5 - 0.1 * uSwell * uHover, 0.0, 1.0);
  float pr = length(p - uPressAt);
  t = mix(t, 1.0 - t, uPress * exp(-pow((pr - uRing) * 6.0, 2.0)));
  return t;
}

// grain: colour for the time of day (four stops each), and the crisp sun on top
vec3 stops(float t, vec3 a, vec3 b, vec3 c, vec3 d) { return t < 0.33 ? mix(a, b, t / 0.33) : t < 0.66 ? mix(b, c, (t - 0.33) / 0.33) : mix(c, d, (t - 0.66) / 0.34); }
vec3 pal(float t, float f) {
  vec3 day = stops(t, vec3(0.27, 0.3, 0.27), vec3(0.46, 0.58, 0.5), vec3(0.72, 0.8, 0.76), vec3(0.96, 0.94, 0.88));
  vec3 dusk = stops(t, vec3(0.26, 0.22, 0.28), vec3(0.66, 0.36, 0.34), vec3(0.88, 0.6, 0.42), vec3(0.97, 0.87, 0.72));
  vec3 night = stops(t, vec3(0.11, 0.13, 0.19), vec3(0.22, 0.27, 0.37), vec3(0.47, 0.53, 0.63), vec3(0.93, 0.91, 0.84));
  return f < 1.0 ? mix(day, dusk, f) : mix(dusk, night, f - 1.0);
}
float accent(vec2 p, float px) {
  if (uAccent < 0.5) return 0.0;
  float f = uFace, show = 1.0 - smoothstep(1.15, 1.5, f);
  if (show <= 0.0) return 0.0;
  vec2 c; float R;
  if (uScene < 0.5) { c = mix(vec2(0.0), vec2(0.0, -0.1), clamp(f, 0.0, 1.0)); R = 0.17; if (f > 0.5 && p.y < -0.1) return 0.0; }
  else if (uScene < 1.5) {
    vec2 m = uMouse * uTilt * uHover; float alt = f < 1.0 ? mix(0.7, 0.0, f) : mix(0.0, -0.9, f - 1.0);
    c = vec2(0.22 - m.x * 0.08, alt - 0.02 + m.y * 0.05); R = 0.12;
    float x1 = p.x - m.x * 0.05; if (p.y < -0.12 + 0.3 * ridge(x1 * 1.3 + 3.0, 1.0)) return 0.0;
  } else { c = vec2(0.0); R = 0.1; }
  return show * (1.0 - smoothstep(R - px, R + px, length(p - c)));
}

float moonMask(vec2 p, float px) {                         // the lit part of tonight's moon, for the grain faces
  float night = smoothstep(1.3, 1.8, uFace); if (night <= 0.0 || uAccent < 0.5) return 0.0;
  vec2 c = uScene < 0.5 ? vec2(0.0, 0.02) : uScene < 1.5 ? vec2(-0.3, 0.45) - uMouse * uTilt * uHover * vec2(0.08, -0.05) : vec2(0.0);
  float R = uScene < 0.5 ? 0.3 : uScene < 1.5 ? 0.15 : 0.12;
  vec2 q = (p - c) / R; float rr = dot(q, q); if (rr > 1.0) return 0.0;
  vec3 n = vec3(q, sqrt(1.0 - rr)); vec3 Lm = vec3(sin(TAU * uMoon), 0.0, -cos(TAU * uMoon));
  return night * smoothstep(-0.03, 0.08, dot(n, Lm)) * (1.0 - smoothstep(1.0 - px / R * 2.0, 1.0, rr));
}

float B2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float B4(vec2 a) { return B2(0.5 * a) * 0.25 + B2(a); }
float B8(vec2 a) { return B4(0.5 * a) * 0.25 + B2(a); }

vec3 inkUp(float t, float ink) {                            // paper, or the wash under the middle tones, then the ink
  vec3 ground = uTones > 2.5 ? mix(uPaper, uWash, smoothstep(0.9, 0.55, t)) : uPaper;
  return mix(ground, uInk, ink);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float px = 2.0 / uRes.x;
  float alpha = 1.0 - smoothstep(1.0 - px, 1.0, r);
  if (alpha <= 0.0) discard;
  vec3 col;
  float b = boilStep();
  if (uEffect < 0.5) {                                      // engraved lines
    vec2 s = scene(p);
    float t = shade(p);
    float wob = uBoil > 0.0 ? (noise(p * 5.0 + b * 7.1) - 0.5) * 0.04 : 0.0;
    float v = (s.y + wob) * uDensity;
    float fw = fwidth(v);
    float cov = 1.0 - t;
    float d = abs(fract(v) - 0.5);
    float ink = 1.0 - smoothstep(0.46 * cov - fw, 0.46 * cov + fw, d);
    if (cov > 0.62) {                                       // cross-hatching in the darks
      float v2 = dot(p, vec2(0.71, -0.71)) * uDensity * 1.15;
      float fw2 = fwidth(v2), c2 = (cov - 0.62) / 0.38 * 0.4;
      ink = max(ink, 1.0 - smoothstep(0.5 * c2 - fw2, 0.5 * c2 + fw2, abs(fract(v2) - 0.5)));
    }
    col = inkUp(t, ink);
  } else if (uEffect < 1.5) {                               // stipple: a jittered grid of dots, each sized by its shade
    vec2 q = vUv * uRes;
    float cell = uDot * uDpr * (1.0 + 0.15 * uSwell * uHover);
    vec2 ci = floor(q / cell);
    float ink = 0.0, tHere = 1.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 c = ci + vec2(float(i), float(j));
      vec2 jit = vec2(hash(c + b * 1.37), hash(c.yx + 17.0 + b * 2.11)) - 0.5;
      vec2 ctr = (c + 0.5 + jit * 0.7) * cell;
      vec2 pc = ctr / uRes * 2.0 - 1.0;
      float t = shade(pc);
      if (i == 0 && j == 0) tHere = t;
      float rad = cell * 0.66 * sqrt(1.0 - t);
      ink = max(ink, 1.0 - smoothstep(rad - 0.8, rad + 0.8, length(q - ctr)));
    }
    col = inkUp(tHere, ink);
  } else if (uEffect < 2.5) {                               // ordered (Bayer) dither, in two or three inks
    float pix = uPix * uDpr;
    vec2 q = floor(vUv * uRes / pix);
    vec2 pc = ((q + 0.5) * pix) / uRes * 2.0 - 1.0;
    float t = shade(pc);
    float th = B8(q + vec2(b * 3.0, b * 5.0));
    if (uTones > 2.5) {
      col = t < 0.5 ? mix(uInk, uWash, step(th, t * 2.0)) : mix(uWash, uPaper, step(th, t * 2.0 - 1.0));
    } else col = mix(uInk, uPaper, step(th, t));
  } else if (uEffect < 3.5) {                               // grain: a random blur, then grain between neighbouring colours
    vec2 q = vUv * uRes;
    vec2 jit = (vec2(hash(q + b * 13.1), hash(q.yx + 5.3 + b * 7.7)) - 0.5) * uSoft * 2.0;
    float t = shade(p + jit);
    t = clamp(t + (hash(q * 1.37 + 2.0 + b) - 0.5) * uGrain, 0.0, 1.0);
    col = pal(t, uFace);
    col = mix(col, vec3(0.91, 0.72, 0.24), accent(p, px * 1.2));
    col = mix(col, vec3(0.95, 0.93, 0.86), moonMask(p, px));
  } else {                                                  // dashes: wavy horizontal lines, broken where the tone is light
    float y = p.y * uDensity;
    float wob = (noise(vec2(p.x * 2.6, floor(y) * 0.37)) - 0.5) * 0.7 + (noise(vec2(p.x * 9.0, floor(y) * 1.3)) - 0.5) * 0.15;
    float yy = y + wob, row = floor(yy), fy = fract(yy) - 0.5;
    float t = shade(vec2(p.x, (row + 0.5 - wob) / uDensity));
    float n = smoothstep(0.22, 0.78, noise(vec2(p.x * uDash + row * 17.3, row * 3.7 + b * 1.9)));
    float tt = smoothstep(0.35, 0.82, t);                  // light stays clean paper, dark fills in
    float on = smoothstep(tt - 0.04, tt + 0.04, n);
    float thick = 0.15 + 0.15 * (1.0 - t);
    float fwy = fwidth(yy);
    float ink = on * (1.0 - smoothstep(thick - fwy, thick + fwy, abs(fy)));
    col = mix(uPaper, uInk, ink);
  }
  gl_FragColor = vec4(col * alpha, alpha);
}`;

// ---------------------------------------------------------------- the sky over Afghanistan, today
export function sunAltitude(date, lat = 34.5, lon = 66) {                       // degrees, the country's middle
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const n = (date - start) / 864e5;
  const decl = -23.44 * Math.cos((2 * Math.PI / 365) * (n + 10)) * Math.PI / 180;
  const solar = date.getUTCHours() + date.getUTCMinutes() / 60 + lon / 15;
  const H = (15 * (solar - 12)) * Math.PI / 180, phi = lat * Math.PI / 180;
  return Math.asin(Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(H)) * 180 / Math.PI;
}
export const faceFromAlt = (alt) => alt > 15 ? 0 : alt > 0 ? (15 - alt) / 15 : alt > -12 ? 1 + (-alt) / 12 : 2;
export function moonPhase(date) { const age = ((date - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588853; return (age + 29.530588853) % 29.530588853 / 29.530588853; }
export function afghanMonth(date) {                                              // Hamal = 0 … Qaws = 8 … Hut = 11
  const y = date.getUTCFullYear(); let start = Date.UTC(y, 2, 21); if (date < start) start = Date.UTC(y - 1, 2, 21);
  let days = Math.floor((date - start) / 864e5); const len = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29]; let m = 0;
  while (m < 11 && days >= len[m]) { days -= len[m]; m++; }
  return m;
}
export const phaseName = (m) => m < 0.03 || m > 0.97 ? 'new moon' : m < 0.22 ? 'waxing crescent' : m < 0.28 ? 'first quarter' : m < 0.47 ? 'waxing gibbous' : m < 0.53 ? 'full moon' : m < 0.72 ? 'waning gibbous' : m < 0.78 ? 'last quarter' : 'waning crescent';

// ---------------------------------------------------------------- uniforms
export function faceUniforms(dpr) {
  return {
    uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: dpr }, uTime: { value: 0 }, uHover: { value: 0 },
    uFace: { value: 0 }, uMoon: { value: 0.5 }, uMonth: { value: 8 }, uScene: { value: 0 }, uEffect: { value: 0 },
    uDensity: { value: 16 }, uDot: { value: 3 }, uPix: { value: 2 }, uBoil: { value: 0 }, uContrast: { value: 1 },
    uTilt: { value: 1 }, uTones: { value: 2 }, uSpin: { value: 1 }, uSwell: { value: 0.5 }, uSoft: { value: 0.12 },
    uGrain: { value: 0.35 }, uAccent: { value: 1 }, uDash: { value: 12 },
    uPress: { value: 0 }, uRing: { value: 0 }, uMouse: { value: new THREE.Vector2() }, uPressAt: { value: new THREE.Vector2() },
    uInk: { value: new THREE.Color(INKS[0]) }, uPaper: { value: new THREE.Color(PAPER) }, uWash: { value: new THREE.Color(WASH) },
  };
}
// the knobs into a face's uniforms; w = the face's width in css px (fewer lines on a small face, so they stay lines)
export function applySettings(u, S, w, reduced = false) {
  u.uScene.value = SCENES[S.scene] ?? 0; u.uEffect.value = EFFECTS[S.effect] ?? 0;
  u.uDensity.value = S.density * Math.pow(w / 210, 0.7);
  u.uDot.value = S.dot; u.uPix.value = S.pix; u.uBoil.value = reduced ? 0 : S.boil;
  u.uContrast.value = S.contrast; u.uTilt.value = S.tilt; u.uTones.value = S.tones; u.uSpin.value = S.spin; u.uSwell.value = S.swell;
  u.uSoft.value = S.soft; u.uGrain.value = S.grain; u.uAccent.value = S.accent; u.uDash.value = S.dash;
  u.uInk.value.set(INKS[S.ink] ?? INKS[0]);
}
// now in Afghanistan: the face (0 midday … 1 dusk … 2 night), tonight's moon, the Afghan month
export function skyNow(date = new Date()) {
  return { face: faceFromAlt(sunAltitude(date)), moon: moonPhase(date), month: afghanMonth(date) };
}

// ---------------------------------------------------------------- the site: the face inside the sun seal
// Waits for the frame controls' sun seal (.fc-seal.fc-todayb), lays a small canvas inside its inner ring (over the
// rosette and the sun icon) and draws the face: ~15 frames a second at rest (the rays turn slowly), every frame while
// hovered or rippling; one still frame with reduced motion. Its own small WebGL context.
export function mountSealFace(win = window, settings = SEAL_FACE_DEFAULTS, { reduced = false, selector = '.fc-seal.fc-todayb' } = {}) {
  const doc = win.document, S = { ...SEAL_FACE_DEFAULTS, ...settings };
  const style = doc.createElement('style');
  style.textContent = `.fc-seal.has-face .ic, .fc-seal.has-face .fc-petals { display: none; }
.fc-face3d { position: absolute; left: 50%; top: 50%; translate: -50% -50%; border-radius: 50%; pointer-events: none; z-index: 1; }`;
  doc.head.append(style);
  let seal = null, canvas = null, renderer = null, mat = null, scene = null, raf = 0, nap = 0, last = 0, stopped = false;
  const st = { hover: 0, hoverT: 0, mx: 0, my: 0, pressT: -10, sky: skyNow(), w: 0 };
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const dpr = Math.min(win.devicePixelRatio || 1, 3);
  const skyTimer = win.setInterval(() => { st.sky = skyNow(); wake(); }, 60000);

  const size = () => { // the face fills the seal's inner ring (circleShape: R − 0.6 − ring)
    const R = seal.offsetWidth / 2, ring = R * 0.3;
    const d = Math.max(8, Math.round(2 * (R - 0.6 - ring) + 1));
    if (d === st.w) return;
    st.w = d; canvas.style.width = canvas.style.height = `${d}px`;
    renderer.setSize(d, d, false);
    mat.uniforms.uRes.value.set(d * dpr, d * dpr);
    applySettings(mat.uniforms, S, d, reduced);
    wake();
  };
  const pos = (e) => { const r = canvas.getBoundingClientRect(); st.mx = ((e.clientX - r.left) / r.width) * 2 - 1; st.my = 1 - ((e.clientY - r.top) / r.height) * 2; };
  const on = {
    pointerenter: (e) => { st.hoverT = 1; pos(e); wake(); }, pointermove: (e) => { pos(e); wake(); },
    pointerleave: () => { st.hoverT = 0; wake(); }, focus: () => { st.hoverT = 1; wake(); }, blur: () => { st.hoverT = 0; wake(); },
    click: (e) => { if (e.detail === 0) { st.mx = 0; st.my = 0; } st.pressT = win.performance.now() / 1000; mat.uniforms.uPressAt.value.set(st.mx, st.my); wake(); },
  };

  function draw(ms) {
    raf = 0;
    if (stopped) return;
    const t = ms / 1000, dt = Math.min(0.1, t - last); last = t;
    st.hover += (st.hoverT - st.hover) * (1 - Math.exp(-dt * 8));
    const u = mat.uniforms, since = t - st.pressT, busy = Math.abs(st.hoverT - st.hover) > 0.002 || st.hover > 0.01 || since < 2;
    u.uTime.value = reduced ? 0 : t; u.uHover.value = st.hover;
    u.uMouse.value.lerp(new THREE.Vector2(st.mx, st.my), 1 - Math.exp(-dt * 10));
    u.uFace.value = st.sky.face; u.uMoon.value = st.sky.moon; u.uMonth.value = st.sky.month;
    u.uPress.value = since < 2 ? Math.exp(-since * 2.2) : 0; u.uRing.value = since * 1.6;
    renderer.render(scene, cam);
    if (busy) raf = win.requestAnimationFrame(draw);                       // hovered or rippling: every frame
    else if (!reduced) nap = win.setTimeout(() => { nap = 0; wake(); }, 66); // at rest: ~15 fps, asleep in between
  }
  function wake() { if (nap) { win.clearTimeout(nap); nap = 0; } if (!raf && renderer && !stopped) raf = win.requestAnimationFrame(draw); }

  function attach(el) {
    seal = el;
    canvas = doc.createElement('canvas'); canvas.className = 'fc-face3d'; canvas.setAttribute('aria-hidden', 'true');
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true }); }
    catch (err) { console.warn('the sun seal\'s face:', err); return; }
    renderer.setPixelRatio(dpr); renderer.setClearColor(0x000000, 0);
    mat = new THREE.ShaderMaterial({ vertexShader: FACE_VERT, fragmentShader: FACE_FRAG, uniforms: faceUniforms(dpr), transparent: true, depthTest: false });
    scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    seal.append(canvas); seal.classList.add('has-face');
    for (const [k, f] of Object.entries(on)) seal.addEventListener(k, f);
    ro.observe(seal);
    size(); wake();
  }
  const ro = new win.ResizeObserver(() => seal && size());
  const found = doc.querySelector(selector);
  let mo = null;
  if (found) attach(found);
  else { mo = new win.MutationObserver(() => { const el = doc.querySelector(selector); if (el) { mo.disconnect(); mo = null; attach(el); } }); mo.observe(doc.body, { childList: true, subtree: true }); }

  return {
    S, get sky() { return st.sky; },
    preview(face) { st.sky = face == null ? skyNow() : { ...st.sky, face }; wake(); }, // tests / tuning: 0 midday · 1 dusk · 2 night; null = now
    set(patch) { Object.assign(S, patch); if (mat) { applySettings(mat.uniforms, S, st.w, reduced); wake(); } },
    stop() {
      stopped = true; mo?.disconnect(); ro.disconnect(); win.clearInterval(skyTimer); if (raf) win.cancelAnimationFrame(raf); if (nap) win.clearTimeout(nap);
      if (seal) { for (const [k, f] of Object.entries(on)) seal.removeEventListener(k, f); seal.classList.remove('has-face'); }
      canvas?.remove(); style.remove(); mat?.dispose(); renderer?.dispose();
    },
  };
}
