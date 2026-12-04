// Stage A spike (research/3d-map.md): draw the whole-map sketch through a plan-oblique toMap.
import { drawMap, createGeo, FRAME } from '../js/map/sketch-map.js';
import { textures } from '../js/textures.js';
import { loadTerrain } from '../js/map/terrain.js';
import { crestLines, crestLayer, profileLines, profileLayer } from '../js/map/oblique.js';
import { rng } from '../js/engine.js';

const q = new URLSearchParams(location.search);
const panel = document.getElementById('panel'), host = document.getElementById('map'), view = document.getElementById('view');
if (q.has('bare')) document.documentElement.classList.add('chrome-less');
for (const k of ['angle', 've', 'smooth']) if (q.has(k)) panel[k].value = q.get(k);
if (q.has('flat')) panel.raised.checked = false;
if (q.has('relief')) panel.relief.checked = true;
if (q.has('nocrests')) panel.crests.checked = false;
if (q.has('profiles')) panel.profiles.checked = true;
document.documentElement.style.setProperty('--tex-paper', textures.paper());

const [data, terrain, style, photos] = await Promise.all([
  fetch('../data/afghanistan.json').then((r) => r.json()),
  loadTerrain('../data/afg-elevation.json'),
  fetch('../data/map-style.json').then((r) => r.json()),
  fetch('../data/photos.json').then((r) => r.json()),
]);
const { _note, ...STYLE } = style;
const stops = photos.stacks.filter((s) => s.precision !== 'hidden').map((s) => [s.lon, s.lat]);
const heights = new Map();
const heightFor = (n) => heights.get(n) || (heights.set(n, terrain.smoothed(n)), heights.get(n));

function render() {
  const f = Object.fromEntries(['angle', 've', 'smooth'].map((k) => [k, +panel[k].value]));
  for (const k in f) panel[`${k}O`].value = k === 'angle' ? `${f[k]}°` : k === 've' ? `×${f[k]}` : f[k];
  const raised = panel.raised.checked;
  const geo = createGeo({ frame: FRAME, seed: 'marco', flaws: true, oblique: raised ? { angle: f.angle, ve: f.ve, height: heightFor(f.smooth) } : null });
  const t = performance.now();
  let svg = drawMap(data, { seed: 'marco', terrain, flaws: true, geo, stops, style: STYLE, layers: { terrain: panel.relief.checked } });
  let nCrest = 0;
  if (raised && panel.crests.checked) {
    const lines = crestLines(geo, data); nCrest = lines.length;
    const at = svg.indexOf('<g class="layer-foothills"'); // under the peaks, whose paper fill covers them
    svg = svg.slice(0, at) + crestLayer(lines, rng('marco|crests'), q.has('debug') ? { color: 'var(--red)' } : {}) + svg.slice(at);
  }
  if (raised && panel.profiles.checked) {
    const at = svg.indexOf('<g class="layer-foothills"');
    svg = svg.slice(0, at) + profileLayer(profileLines(geo, data, { gap: +(q.get('pgap') || 16), minElev: +(q.get('pmin') || 1800) }), rng('marco|profiles'), q.has('debug') ? { color: 'var(--red)' } : {}) + svg.slice(at);
  }
  host.innerHTML = svg;
  const ms = performance.now() - t;
  const lift = (ll) => (geo.toMap.lift ? geo.toMap.lift(ll) : 0).toFixed(0);
  document.getElementById('tag').textContent = raised ? `raised · ${f.angle}° · ×${f.ve} · smooth ${f.smooth}${panel.crests.checked ? ' · skylines' : ''}${panel.profiles.checked ? ' · profiles' : ''}${panel.relief.checked ? ' · relief' : ''}` : `flat (today)${panel.relief.checked ? ' · relief' : ''}`;
  document.getElementById('stats').textContent = raised ? `Lift: Kabul ${lift([69.17, 34.53])} px · Hindu Kush ${lift([70.2, 35.6])} px · Wakhan ${lift([73.5, 37])} px · Sistan ${lift([62.2, 31])} px. ${nCrest} skylines. Drawn in ${ms.toFixed(0)} ms.` : `Drawn in ${ms.toFixed(0)} ms.`;
  fit();
  document.documentElement.dataset.ready = '1';
}
function fit() {
  const s = Math.min(view.clientWidth / FRAME.w, view.clientHeight / FRAME.h);
  host.style.transform = `translate(${(view.clientWidth - FRAME.w * s) / 2}px, ${(view.clientHeight - FRAME.h * s) / 2}px) scale(${s})`;
}
panel.addEventListener('input', () => { document.getElementById('tag').textContent = 'drawing…'; requestAnimationFrame(() => setTimeout(render)); });
addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'f') { e.preventDefault(); panel.raised.checked = !panel.raised.checked; render(); } });
addEventListener('resize', fit);
// never sit on a blank page: say what's happening, and don't wait more than 3 s for the web fonts
const tag = document.getElementById('tag');
tag.textContent = 'drawing… (2–4 s)';
await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]);
try { render(); } catch (e) { tag.textContent = `error: ${e.message} (see console)`; throw e; }
