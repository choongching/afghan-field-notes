#!/usr/bin/env node
// Real photos → the map's photo stacks.  `npm run photos` (add `-- --dry` to preview without writing anything).
//
// Input: your picks, kept OUTSIDE the repo (the repo is public): ~/.field-notes/photo-picks.json
//   { "source": "/path/to/the/photo/folder",
//     "stops": [ { "title": "The empty niche", "place": "Bamiyan",          // place name → its town/valley (default)
//                  "precision": "approx",                                    // approx (town/valley, default) | exact | hidden
//                  "at": [67.83, 34.82],                                     // optional: explicit lon, lat instead of place
//                  "dx": -40, "dy": -110, "rot": -4,                         // optional: where the pile sits (map px)
//                  "photos": [ { "file": "DSCF0196.jpg", "caption": "where the Buddha stood" } ] } ] }
//
// Output:
//   local-r2/public/p/<hash>-480|1600|2560.webp  — resized, rotated upright, ALL metadata stripped (GPS included);
//                                                   git-ignored, stands in for the public R2 bucket
//   data/photos.json                               — the stacks the site reads (trip order)
// Locations: "approx" stops sit on a named town/valley from the map (never the photo's exact GPS);
// "exact" uses the photos' GPS centroid. Exact GPS never leaves your machine unless you choose "exact".
// After a change in stops, rebuild the tiles (map-build) so the map leaves those places unmarked.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import exifr from 'exifr';
import { norm, findPlace, km, nearest } from './places.mjs';
import { createGeo } from '../js/map/geo.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const DRY = process.argv.includes('--dry');
const PICKS = arg('picks', path.join(os.homedir(), '.field-notes/photo-picks.json'));
const OUT = path.resolve(arg('out', path.join(ROOT, 'local-r2/public/p')));
const JSON_OUT = path.resolve(arg('json', path.join(ROOT, 'data/photos.json')));
const SIZES = [480, 1600, 2560]; // long edge: pile prints · lightbox · big screens
const SNAP_KM = 45; // approx: nearest named place within this distance, else a 0.1° grid

// gazetteer (every place the map knows by name): tools/places.mjs

// ---- read the picks ----
if (!fs.existsSync(PICKS)) { console.error(`No picks file at ${PICKS} — see the header of tools/photos.mjs for the format.`); process.exit(1); }
const picks = JSON.parse(fs.readFileSync(PICKS));
const SRC = picks.source;
const problems = [];
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);

const stops = [];
for (const [i, s] of (picks.stops || []).entries()) {
  const photos = [];
  for (const p of s.photos || []) {
    const file = path.isAbsolute(p.file) ? p.file : path.join(SRC, p.file);
    if (!fs.existsSync(file)) { problems.push(`stop ${i + 1} "${s.title || s.place}": missing ${p.file}`); continue; }
    const buf = fs.readFileSync(file);
    const ex = await exifr.parse(buf, { gps: true, tiff: true, exif: true, xmp: false, icc: false, iptc: false }).catch(() => null);
    photos.push({ file, buf, caption: String(p.caption ?? ''), when: ex?.DateTimeOriginal || null, gps: Number.isFinite(ex?.latitude) ? [ex.longitude, ex.latitude] : null });
  }
  if (!photos.length) { problems.push(`stop ${i + 1} "${s.title || s.place}": no photos`); continue; }
  const precision = ['approx', 'exact', 'hidden'].includes(s.precision) ? s.precision : 'approx';
  const gpsPts = photos.map((p) => p.gps).filter(Boolean);
  const centroid = gpsPts.length ? [gpsPts.reduce((a, p) => a + p[0], 0) / gpsPts.length, gpsPts.reduce((a, p) => a + p[1], 0) / gpsPts.length] : null;
  let at = null, place = s.place || '';
  if (Array.isArray(s.at)) at = s.at.map(Number);
  else if (precision === 'exact' && centroid) { at = centroid; if (!place) { const n = nearest(centroid); if (n.d <= SNAP_KM) place = `near ${n.g.name}`; } }
  else if (s.place) { const g = findPlace(s.place); if (g) { at = [g.lon, g.lat]; place = s.place; } else problems.push(`stop ${i + 1}: place "${s.place}" is not on the map — give "at": [lon, lat] or a nearby town`); }
  else if (centroid) { const n = nearest(centroid); if (n.d <= SNAP_KM) { at = [n.g.lon, n.g.lat]; place = n.g.name; } else at = centroid.map((v) => Math.round(v * 10) / 10); }
  if (!at) { if (!s.place) problems.push(`stop ${i + 1} "${s.title || ''}": no place, no "at" and no GPS in its photos`); continue; }
  if (precision === 'approx' && Array.isArray(s.at)) at = at.map((v) => Math.round(v * 10) / 10); // explicit point, but approx: ~10 km grid
  const first = photos.map((p) => p.when).filter(Boolean).sort((a, b) => a - b)[0] || null;
  stops.push({ s, photos, precision, at, place, first, gpsNote: centroid ? `GPS ${km(centroid, at).toFixed(1)} km from the shown spot` : 'no GPS' });
}

// trip order: by each stop's earliest photo (no day numbers — the diary doesn't count days)
// one pile per place: approx stops that land on the same spot (another spelling, another title) become one stop —
// the first one in the picks keeps its name, title and offsets; the photos follow in the picks' order
for (let i = 0; i < stops.length; i++) for (let j = stops.length - 1; j > i; j--) {
  const a = stops[i], b = stops[j];
  if (a.precision !== 'approx' || b.precision !== 'approx' || a.at[0] !== b.at[0] || a.at[1] !== b.at[1]) continue;
  console.warn(`note: "${b.place}" is the same spot as "${a.place}" — merged into one stop (fix it in the picks to silence this)`);
  a.photos.push(...b.photos);
  a.first = [a.first, b.first].filter(Boolean).sort((x, y) => x - y)[0] || null;
  stops.splice(j, 1);
}
stops.sort((a, b) => (a.first || Infinity) - (b.first || Infinity));

// ---- where each pile sits: close to its own diamond, on the side with room ----
// Map px (frame 2000×1300), the same projection the drawing uses. Candidates ring the stop at a few short distances;
// the cheapest one covers the least of: other stops' diamonds, piles already placed, and the lettering (sizes as
// measured at 3×, where the piles are looked at). A stop's own "dx/dy/rot" in the picks always wins.
const META = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'tiles/map.json'))); } catch { return { seed: 'marco', labels: [] }; } })();
const geo = createGeo({ seed: META.seed || 'marco', flaws: true });
const FRAME = META.frame || { w: 2000, h: 1300 };
const printBox = (p) => { // same shape rule as js/map/photos.js printSize(): a print keeps its photo's proportions
  const a = Math.min(2.4, Math.max(0.5, p.w > 0 && p.h > 0 ? p.w / p.h : 57.2 / 39)), A = 57.2 * 39;
  return [Math.sqrt(A * a) + 6.8, Math.sqrt(A / a) + 19];
};
const LABEL_BOXES = (META.labels || []).filter((l) => !l.hide).map((l) => {
  const place = /t-place/.test(l.cls), cw = place ? 8 : 5.5, h = place ? 11 : 10, w = l.text.length * cw;
  const x0 = l.anchor === 'middle' ? l.x - w / 2 : l.anchor === 'end' ? l.x - w : l.x;
  const box = Math.abs(l.rot) > 30 ? [l.x - h, l.y - w / 2, l.x + h, l.y + w / 2] : [x0, l.y - h, x0 + w, l.y + 2]; // steep river names: a tall box
  box.at = [l.x, l.y]; box.w8 = place ? 10 : /t-town|t-pass|w-place/.test(l.cls) || (l.cls === 'w-small' && l.layer === 'wakhan' && !/^\(/.test(l.text)) ? 2.5 : 0.6; // city names > towns, Wakhan villages > rivers, notes
  return box;
});
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
function placePiles(list) {
  const at = list.map((t) => geo.toMap(t.at));
  const diamonds = at.map(([x, y]) => [x - 9, y - 9, x + 9, y + 9]);
  const piles = [];
  return list.map((t, i) => {
    const [x, y] = at[i], [pw, ph] = printBox(t.size);
    let best = null;
    for (const dist of [44, 56, 70, 86]) {
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * 2 * Math.PI, dx = Math.cos(ang) * (dist + pw / 4), dy = Math.sin(ang) * (dist + ph / 4);
        const box = [x + dx - pw / 2 - 4, y + dy - ph / 2 - 4, x + dx + pw / 2 + 4, y + dy + ph / 2 + 4];
        let cost = dist * 25; // nearer is better…
        cost += diamonds.reduce((c, d) => c + overlap(box, d) * 40, 0); // …but never on a diamond (its own included)
        cost += piles.reduce((c, b) => c + overlap(box, b) * 8, 0);
        // prints may cover a little lettering (they're objects on the sheet) — but never the stop's own name
        cost += LABEL_BOXES.reduce((c, b) => c + overlap(box, b) * (b.w8 > 1 && Math.hypot(b.at[0] - x, b.at[1] - y) < 40 ? 14 : b.w8), 0);
        if (box[0] < 0 || box[1] < 0 || box[2] > FRAME.w || box[3] > FRAME.h) cost += 1e6;
        if (!best || cost < best.cost) best = { cost, dx: Math.round(dx), dy: Math.round(dy), box };
      }
    }
    piles.push(best.box);
    return best;
  });
}

const used = new Set();
const out = [];
for (const t of stops) {
  let id = t.s.id || slug(`${t.place || 'stop'}-${t.s.title || ''}`) || 'stop';
  while (used.has(id)) id += '-2';
  used.add(id);
  const h = parseInt(sha(Buffer.from(id)).slice(0, 6), 16);
  const photos = [];
  for (const p of t.photos) {
    const hash = sha(p.buf);
    const meta = await sharp(p.buf).rotate().metadata();
    const [w, hgt] = (meta.orientation || 1) >= 5 ? [meta.height, meta.width] : [meta.width, meta.height];
    if (!DRY) {
      fs.mkdirSync(OUT, { recursive: true });
      for (const size of SIZES) {
        const f = path.join(OUT, `${hash}-${size}.webp`);
        if (fs.existsSync(f)) continue;
        await sharp(p.buf).rotate().resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).webp({ quality: size === 480 ? 74 : 80, alphaQuality: 100 }).toFile(f);
        const check = await sharp(f).metadata();
        if (check.exif || check.xmp || check.iptc) throw new Error(`metadata survived in ${f} — refusing to continue`);
      }
    }
    const rel = path.relative(ROOT, OUT).split(path.sep).join('/');
    photos.push({ img: `./${rel}/${hash}-1600.webp`, thumb: `./${rel}/${hash}-480.webp`, w, h: hgt, caption: p.caption });
  }
  out.push({
    id, title: t.s.title || t.place, place: t.place,
    lon: +t.at[0].toFixed(t.precision === 'exact' ? 4 : 2), lat: +t.at[1].toFixed(t.precision === 'exact' ? 4 : 2),
    dx: t.s.dx ?? 0, dy: t.s.dy ?? 0, rot: t.s.rot ?? ((h >> 3) % 9) - 4, precision: t.precision, photos,
  });
}

{ // piles without an explicit dx/dy in the picks: as close to their place as the neighbours allow
  const free = out.map((s, i) => ({ s, t: stops[i] })).filter(({ t }) => t.s.dx === undefined || t.s.dy === undefined);
  const spots = placePiles(free.map(({ s }) => ({ at: [s.lon, s.lat], size: s.photos[0] })));
  free.forEach(({ s }, i) => { s.dx = spots[i].dx; s.dy = spots[i].dy; });
}

// ---- report ----
for (const [i, s] of out.entries()) console.log(`${String(i + 1).padStart(2)}. ${s.place.padEnd(18)} ${String(s.photos.length).padStart(2)} photo(s)  ${s.precision.padEnd(6)} [${s.lon}, ${s.lat}]  ${stops[i].gpsNote}  — ${s.title}`);
if (problems.length) { console.log('\nNeeds a look:'); for (const p of problems) console.log(`  - ${p}`); }
if (DRY) { console.log('\n(dry run — nothing written)'); process.exit(problems.length ? 1 : 0); }
const note = 'Photo stacks pinned to the sketch map, one per place. GENERATED by tools/photos.mjs from ~/.field-notes/photo-picks.json — edit the picks and re-run (npm run photos). lon/lat: town/valley for approx, GPS for exact; dx/dy = where the stack sits relative to the spot, in map px (frame 2000x1300). precision: exact | approx | hidden.';
fs.writeFileSync(JSON_OUT, `${JSON.stringify({ _note: note, stacks: out }, null, 1)}\n`);
console.log(`\nWrote ${path.relative(ROOT, JSON_OUT)} (${out.length} stops, ${out.reduce((a, s) => a + s.photos.length, 0)} photos); images in ${path.relative(ROOT, OUT)}/`);
