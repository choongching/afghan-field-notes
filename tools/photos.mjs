#!/usr/bin/env node
// Real photos → the map's photo stacks.  `npm run photos` (add `-- --dry` to preview without writing anything).
//
// Input: your picks, kept OUTSIDE the repo (the repo is public): ~/.field-notes/photo-picks.json
//   { "source": "/path/to/the/photo/folder", "tripStart": "2026-10-14",            // tripStart (optional) = Day 1
//     "stops": [ { "title": "The empty niche", "place": "Bamiyan",          // place name → its town/valley (default)
//                  "date": "Day 3",                                          // optional: else from the photos' dates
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
import { PLACES, PASSES } from '../js/map/sketch-map.js';
import { PLACES as WAKHAN_PLACES } from '../js/map/wakhan.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const DRY = process.argv.includes('--dry');
const PICKS = arg('picks', path.join(os.homedir(), '.field-notes/photo-picks.json'));
const OUT = path.resolve(arg('out', path.join(ROOT, 'local-r2/public/p')));
const JSON_OUT = path.resolve(arg('json', path.join(ROOT, 'data/photos.json')));
const SIZES = [480, 1600, 2560]; // long edge: pile prints · lightbox · big screens
const SNAP_KM = 45; // approx: nearest named place within this distance, else a 0.1° grid

// ---- gazetteer: every place the map knows by name ----
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/afghanistan.json')));
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[-‐_’'.]/g, ' ').replace(/\s+/g, ' ').trim();
const GAZ = [];
const addPlace = (name, lon, lat, kind = 'town') => { if (!GAZ.some((g) => norm(g.name) === norm(name))) GAZ.push({ name, lon, lat, kind }); };
for (const [name, lon, lat] of PLACES) addPlace(name, lon, lat);
for (const p of WAKHAN_PLACES) addPlace(p.name, p.at[0], p.at[1], 'wakhan');
for (const [name, lon, lat] of PASSES) addPlace(name.replace(/\s+[\d,]+ m$/, ''), lon, lat, 'pass');
for (const c of data.cities) addPlace(c.name, c.at[0], c.at[1]);
for (const l of data.lakes || []) addPlace(l.name, l.at[0], l.at[1], 'lake');
// a few sites/aliases people write differently from the data's spelling
const ALIAS = { bamian: 'Bamiyan', 'mazar i sharif': 'Mazar-i Sharif', mazar: 'Mazar-i Sharif', feyzabad: 'Faizabad', kondoz: 'Kunduz', sarhad: 'Sarhad-e Broghil', 'qala i panja': 'Qala-e Panja', salang: 'Salang Pass' };
addPlace('Kunduz', 68.86, 36.73); addPlace('Minaret of Jam', 64.516, 34.396, 'site');
const findPlace = (name) => { const n = ALIAS[norm(name)] ? norm(ALIAS[norm(name)]) : norm(name); return GAZ.find((g) => norm(g.name) === n) || GAZ.find((g) => norm(g.name).startsWith(n)); };
const km = (a, b) => { const R = 6371, t = Math.PI / 180, dLat = (b[1] - a[1]) * t, dLon = (b[0] - a[0]) * t; const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const nearest = (ll) => GAZ.map((g) => ({ g, d: km(ll, [g.lon, g.lat]) })).sort((a, b) => a.d - b.d)[0];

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

// trip order + "Day N" from the earliest photo (unless the stop says its own date)
stops.sort((a, b) => (a.first || Infinity) - (b.first || Infinity));
const day0 = picks.tripStart ? new Date(`${picks.tripStart}T12:00:00`) : stops.map((t) => t.first).filter(Boolean).sort((a, b) => a - b)[0]; // "tripStart": "2026-10-14" pins Day 1
const dayOf = (d) => (d && day0 ? `Day ${Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(day0.getFullYear(), day0.getMonth(), day0.getDate())) / 864e5) + 1}` : '');

// keep where each pile was placed before (same id), else a deterministic offset from the id
let prev = {};
try { prev = Object.fromEntries(JSON.parse(fs.readFileSync(JSON_OUT)).stacks.map((x) => [x.id, x])); } catch { /* first run */ }
const used = new Set();
const out = [];
for (const t of stops) {
  let id = t.s.id || slug(`${t.place || 'stop'}-${t.s.title || ''}`) || 'stop';
  while (used.has(id)) id += '-2';
  used.add(id);
  const h = parseInt(sha(Buffer.from(id)).slice(0, 6), 16), ang = (h % 360) * Math.PI / 180;
  const old = prev[id] || {};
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
    id, title: t.s.title || t.place, place: t.place, date: t.s.date || dayOf(t.first),
    lon: +t.at[0].toFixed(t.precision === 'exact' ? 4 : 2), lat: +t.at[1].toFixed(t.precision === 'exact' ? 4 : 2),
    dx: t.s.dx ?? old.dx ?? Math.round(Math.cos(ang) * 110), dy: t.s.dy ?? old.dy ?? Math.round(Math.sin(ang) * 90),
    rot: t.s.rot ?? old.rot ?? ((h >> 3) % 9) - 4, precision: t.precision, photos,
  });
}

// ---- report ----
for (const [i, s] of out.entries()) console.log(`${String(i + 1).padStart(2)}. ${s.date.padEnd(7)} ${s.place.padEnd(18)} ${String(s.photos.length).padStart(2)} photo(s)  ${s.precision.padEnd(6)} [${s.lon}, ${s.lat}]  ${stops[i].gpsNote}  — ${s.title}`);
if (problems.length) { console.log('\nNeeds a look:'); for (const p of problems) console.log(`  - ${p}`); }
if (DRY) { console.log('\n(dry run — nothing written)'); process.exit(problems.length ? 1 : 0); }
const note = 'Photo stacks pinned to the sketch map, one per place. GENERATED by tools/photos.mjs from ~/.field-notes/photo-picks.json — edit the picks and re-run (npm run photos). lon/lat: town/valley for approx, GPS for exact; dx/dy = where the stack sits relative to the spot, in map px (frame 2000x1300). precision: exact | approx | hidden.';
fs.writeFileSync(JSON_OUT, `${JSON.stringify({ _note: note, stacks: out }, null, 1)}\n`);
console.log(`\nWrote ${path.relative(ROOT, JSON_OUT)} (${out.length} stops, ${out.reduce((a, s) => a + s.photos.length, 0)} photos); images in ${path.relative(ROOT, OUT)}/`);
