// Every place the sketch map knows by name — the gazetteer the photo importer (tools/photos.mjs) snaps stops to,
// and the list the upload page (upload/, via tools/dev-server.mjs) offers. One list, so a name you can pick is a
// name the importer will find.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLACES, PASSES } from '../js/map/sketch-map.js';
import { PLACES as WAKHAN_PLACES } from '../js/map/wakhan.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/afghanistan.json')));

export const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[-‐_’'.]/g, ' ').replace(/\s+/g, ' ').trim();
export const GAZ = [];
const addPlace = (name, lon, lat, kind = 'town') => { if (!GAZ.some((g) => norm(g.name) === norm(name))) GAZ.push({ name, lon, lat, kind }); };
for (const [name, lon, lat] of PLACES) addPlace(name, lon, lat);
for (const p of WAKHAN_PLACES) addPlace(p.name, p.at[0], p.at[1], 'wakhan');
for (const [name, lon, lat] of PASSES) addPlace(name.replace(/\s+[\d,]+ m$/, ''), lon, lat, 'pass');
for (const c of data.cities) addPlace(c.name, c.at[0], c.at[1]);
for (const l of data.lakes || []) addPlace(l.name, l.at[0], l.at[1], 'lake');
// a few sites/aliases people write differently from the data's spelling
const ALIAS = { bamian: 'Bamiyan', 'mazar i sharif': 'Mazar-i Sharif', mazar: 'Mazar-i Sharif', feyzabad: 'Faizabad', kondoz: 'Kunduz', sarhad: 'Sarhad-e Broghil', 'qala i panja': 'Qala-e Panja', salang: 'Salang Pass',
  'maidan shahr': 'Mayda Shahr', 'maidan wardak': 'Wardak', bamiyan: 'Bamiyan', 'pul i khumri': 'Pol-e Khomri', maymana: 'Meymaneh', gardez: 'Gardiz', sharana: 'Zareh Sharan', mehtarlam: 'Mehtar Lam', keshem: 'Kishim', keshm: 'Kishim', uchdrag: 'Uch Drag', 'uch darg': 'Uch Drag',
  'chehel kand': 'Chihil Kand', 'chilkand': 'Chihil Kand', purwakshan: 'Purwakhsh', purwakhshan: 'Purwakhsh', sargiz: 'Sargez', kharzar: 'Khar Zar', kharat: 'Kret', khret: 'Kret' };
addPlace('Kunduz', 68.86, 36.73); addPlace('Minaret of Jam', 64.516, 34.396, 'site');

// places the user asked for that the map doesn't draw: [name, lon, lat, kind]. The stop's diamond becomes their marker.
const EXTRA = [
  ['Bazgir', 71.463, 36.64, 'village'], // Ishkashim district, Badakhshan — west of the Ishkashim pass (GeoNames via Wikipedia)
  ['Baharak', 70.908, 37.003, 'town'], // Badakhshan, ~30 km SE of Faizabad (Wikipedia) — not the Baharak in Takhar
  ['Kishim', 70.104, 36.806, 'town'], // Keshem/Kishim, Badakhshan, on the Taloqan–Faizabad road (Wikipedia, NGA)
  ['Uch Drag', 71.7, 36.667, 'village'], // Badakhshan, at the mouth of the Wakhan ~9 km E of Ishkashim (Wikipedia)
  ['Khar Zar', 67.7, 34.283, 'village'], // خارزار, Behsud country on the Bamyan–Wardak line (Wikipedia: 34°17′N 67°42′E; approximate is fine)
];
for (const [name, lon, lat, kind] of EXTRA) addPlace(name, lon, lat, kind);

// the 34 provinces, each standing at its provincial capital (town level, like every stop). A capital the map draws
// is looked up by the map's own spelling; the rest carry their own coordinates.
const PROVINCES = [
  ['Badakhshan', 'Faizabad'], ['Badghis', 'Qala i Naw'], ['Baghlan', 'Pol-e Khomri'], ['Balkh', 'Mazar-i Sharif'],
  ['Bamyan', 'Bamiyan'], ['Daykundi', 'Nili', 66.13, 33.72], ['Farah', 'Farah'], ['Faryab', 'Meymaneh'], ['Ghazni', 'Ghazni'],
  ['Ghor', 'Chaghcharan'], ['Helmand', 'Lashkar Gah'], ['Herat', 'Herat'], ['Jowzjan', 'Sheberghan'], ['Kabul', 'Kabul'],
  ['Kandahar', 'Kandahar'], ['Kapisa', 'Mahmud-E Eraqi'], ['Khost', 'Khost', 69.92, 33.34], ['Kunar', 'Asadabad'],
  ['Kunduz', 'Kunduz'], ['Laghman', 'Mehtar Lam'], ['Logar', 'Pul-i-Alam', 69.02, 33.99], ['Nangarhar', 'Jalalabad'],
  ['Nimruz', 'Zaranj'], ['Nuristan', 'Parun', 70.92, 35.42], ['Paktia', 'Gardiz'], ['Paktika', 'Zareh Sharan'],
  ['Panjshir', 'Bazarak', 69.52, 35.31], ['Parwan', 'Charikar'], ['Samangan', 'Aybak'], ['Sar-e Pol', 'Sar-e Pol', 65.93, 36.22],
  ['Takhar', 'Taloqan'], ['Uruzgan', 'Tarin Kowt'], ['Wardak', 'Mayda Shahr'], ['Zabul', 'Qalat'],
];
export const CAPITAL = {}; // province → the capital it stands at
for (const [prov, cap, lon, lat] of PROVINCES) {
  const g = lon === undefined && GAZ.find((x) => norm(x.name) === norm(cap));
  const at = g ? [g.lon, g.lat] : [lon, lat];
  if (!GAZ.some((x) => norm(x.name) === norm(prov))) addPlace(prov, at[0], at[1], 'province'); // Kabul, Herat, Balkh… are towns already
  CAPITAL[prov] = cap;
}

// forgiving: "Wardak province", "bamyan valley", "Maidan Shahr" all find their place; a bare prefix ("Jalal") only when
// it can mean one place
const FILLER = /\b(afghanistan|province|wilayat|valley|city|town|district|village)\b/g;
export const findPlace = (name) => {
  const raw = norm(name), bare = raw.replace(/[,;()/]/g, ' ').replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
  for (const t of [raw, bare]) { const n = ALIAS[t] ? norm(ALIAS[t]) : t; const g = GAZ.find((x) => norm(x.name) === n); if (g) return g; }
  const pre = GAZ.filter((x) => norm(x.name).startsWith(bare));
  return bare.length >= 3 && pre.length === 1 ? pre[0] : undefined;
};
export const km = (a, b) => { const R = 6371, t = Math.PI / 180, dLat = (b[1] - a[1]) * t, dLon = (b[0] - a[0]) * t; const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
// what the upload page offers: one spelling per place (alternative spellings still work when typed)
export const choices = () => GAZ.filter((g) => !ALIAS[norm(g.name)] || norm(ALIAS[norm(g.name)]) === norm(g.name))
  .map((g) => ({ name: g.name, kind: g.kind, ...(g.kind === 'province' && { at: CAPITAL[g.name] }) })).sort((a, b) => a.name.localeCompare(b.name));
export const nearest = (ll) => GAZ.map((g) => ({ g, d: km(ll, [g.lon, g.lat]) })).sort((a, b) => a.d - b.d)[0];
