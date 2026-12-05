// Wakhan labels without a full build (a few seconds per draw, not ~85 s).
//   node .claude/skills/map-build/scripts/wakhan-labels.mjs                 # which Wakhan labels get lettered
//   node .claude/skills/map-build/scripts/wakhan-labels.mjs --without Kret  # …if one PLACES entry were gone
//   node .claude/skills/map-build/scripts/wakhan-labels.mjs --fit Kret      # nudge grid around Kret's `at`:
//        which spots (±~4 km) letter it AND keep every name lettered now; nearest first
// Same inputs as tools/build-tiles.mjs (seed marco, map-style.json, photo stops), so it predicts the build.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../..');
const { drawMap, extractLabels } = await import(path.join(ROOT, 'js/map/sketch-map.js'));
const { terrainFrom } = await import(path.join(ROOT, 'js/map/terrain.js'));
const W = await import(path.join(ROOT, 'js/map/wakhan.js'));
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f)));
const { _note, ...STYLE } = read('data/map-style.json');
const data = read('data/afghanistan.json');
const terrain = terrainFrom(read('data/afg-elevation.json'));
const stops = read('data/photos.json').stacks.filter((s) => s.precision !== 'hidden').map((s) => [s.lon, s.lat]);
const labels = () => extractLabels(drawMap(data, { seed: process.env.MAP_SEED || 'marco', terrain, parts: true, flaws: true, stops, style: STYLE,
  layers: { terrain: true, towns: true, wakhan: true, waters: true } })).filter((l) => l.layer === 'wakhan').map((l) => l.text);

const [flag, name] = process.argv.slice(2);
const entry = name && W.PLACES.find((p) => p.name === name);
if (name && !entry) { console.error(`no PLACES entry "${name}" in js/map/wakhan.js`); process.exit(1); }

if (flag === '--without') W.PLACES.splice(W.PLACES.indexOf(entry), 1);
if (flag !== '--fit') { console.log(labels().join(' | ')); process.exit(0); }

const now = labels(), [lon0, lat0] = entry.at, hits = [];
for (const dlon of [-0.045, -0.03, -0.015, 0, 0.015, 0.03, 0.045]) for (const dlat of [-0.03, -0.015, 0, 0.015, 0.03]) {
  entry.at = [+(lon0 + dlon).toFixed(3), +(lat0 + dlat).toFixed(3)];
  const t = labels(), lost = now.filter((x) => x !== name && !t.includes(x));
  const km = Math.hypot(dlon * 89, dlat * 111); // ~89 km per degree of longitude at 37°N
  hits.push({ at: entry.at.join(', '), km, ok: t.includes(name) && !lost.length, why: !t.includes(name) ? `${name} not lettered` : lost.length ? `pushes out ${lost.join(', ')}` : 'fits' });
}
for (const h of hits.sort((a, b) => b.ok - a.ok || a.km - b.km)) console.log(`${h.ok ? '✓' : '·'} [${h.at}]  ${h.km.toFixed(1)} km  ${h.why}`);
