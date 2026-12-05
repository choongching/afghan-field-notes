// Local dev server: serves the site AND a stand-in for the future check-in Worker, AND the photo upload desk.
//   npm run dev            → http://localhost:5174/          (map)
//                             http://localhost:5174/checkin/  (your private check-in page)
//                             http://localhost:5174/upload/   (your private photo upload page)
//
// Photos (only you upload; there is no public upload path):
//   originals → ~/.field-notes/originals/<hash>.<ext>  (private, GPS intact, never served)
//   picks     → ~/.field-notes/photo-picks.json        (which photo goes where — the importer's input)
//   then the importer (tools/photos.mjs) writes local-r2/public/p/*.webp + data/photos.json, and the map tiles are
//   rebuilt in the background (npm run build:tiles) so the drawing leaves the new stops unmarked.
//
// Storage mirrors the planned R2 layout:
//   private history  → ~/.field-notes/checkins/<ts>.json   (OUTSIDE the served folder — never reachable by URL)
//   public view      → local-r2/public/checkin/latest.json (what the map reads; only publicView() output)
// Who may check in: locally, only this computer (the server listens on 127.0.0.1) and only pages served by
// this server (Origin check — another website open in your browser can't post here).
// In production the same rules run in a Worker behind Cloudflare Access (email code), which verifies your login.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import sharp from 'sharp';
import exifr from 'exifr';
import { RULES, validate, plausible, rateLimit, publicView } from '../js/checkin/core.js';
import { choices, findPlace, nearest, norm } from './places.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = +process.env.PORT || 5174;
const HOME = process.env.FIELD_NOTES_HOME || path.join(os.homedir(), '.field-notes');
const PRIVATE = path.join(HOME, 'checkins');
const PUBLIC_FILE = path.join(ROOT, 'local-r2/public/checkin/latest.json');

const ORIGINALS = path.join(HOME, 'originals');
const PICKS = path.join(HOME, 'photo-picks.json');
const MAX_PHOTO = 80 * 1024 * 1024; // one original (a GFX 50R JPG is ~6 MB)
const NO_TILES = !!process.env.NO_TILES; // tests: skip the ~90 s tile rebuild
const IMPORT_ARGS = [process.env.PHOTOS_JSON && ['--json', process.env.PHOTOS_JSON], process.env.PHOTOS_OUT && ['--out', process.env.PHOTOS_OUT]].filter(Boolean).flat();

fs.mkdirSync(PRIVATE, { recursive: true, mode: 0o700 });
fs.mkdirSync(ORIGINALS, { recursive: true, mode: 0o700 });
fs.mkdirSync(path.dirname(PUBLIC_FILE), { recursive: true });

const history = () => fs.readdirSync(PRIVATE).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(PRIVATE, f), 'utf8')));
const republish = () => { const view = publicView(history()); fs.writeFileSync(PUBLIC_FILE, JSON.stringify(view, null, 1)); return view; };
if (!fs.existsSync(PUBLIC_FILE)) republish();

// same-origin only: requests from another website carry its Origin and are refused
const sameOrigin = (req) => { const o = req.headers.origin; return !o || o === `http://localhost:${PORT}` || o === `http://127.0.0.1:${PORT}`; };
// DNS rebinding: a hostile page can point its own domain at 127.0.0.1 — its requests then carry that domain as Host
const localHost = (req) => [`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host);
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const body = (req, cap = RULES.maxBodyBytes) => new Promise((ok, no) => {
  if (+req.headers['content-length'] > cap) return no(Object.assign(new Error('request too large'), { code: 413 }));
  let n = 0; const chunks = [];
  req.on('data', (c) => { n += c.length; if (n <= cap) chunks.push(c); }); // over the cap: keep draining, answer 413 at the end
  req.on('end', () => {
    if (n > cap) return no(Object.assign(new Error('request too large'), { code: 413 }));
    try { ok(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null')); } catch { no(new Error('invalid JSON')); }
  });
});

// ---- photos ----
const rawBody = (req, cap) => new Promise((ok, no) => {
  if (+req.headers['content-length'] > cap) return no(Object.assign(new Error('photo too large (max 80 MB)'), { code: 413 }));
  let n = 0; const chunks = [];
  req.on('data', (c) => { n += c.length; if (n <= cap) chunks.push(c); });
  req.on('end', () => (n > cap ? no(Object.assign(new Error('photo too large (max 80 MB)'), { code: 413 })) : ok(Buffer.concat(chunks))));
  req.on('error', no);
});
const readPicks = () => { try { return JSON.parse(fs.readFileSync(PICKS, 'utf8')); } catch { return { source: ORIGINALS, stops: [] }; } };
const writePicks = (p) => fs.writeFileSync(PICKS, `${JSON.stringify(p, null, 1)}\n`, { mode: 0o600 });
const stacksNow = () => { try { return JSON.parse(fs.readFileSync(process.env.PHOTOS_JSON || path.join(ROOT, 'data/photos.json'), 'utf8')).stacks; } catch { return []; } };
const ID = /^[0-9a-f]{12}\.(jpg|png|webp|tif)$/;
const clean = (t, max) => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// one import at a time; tile rebuilds coalesce (a save during a rebuild queues exactly one more)
let chain = Promise.resolve();
const serial = (fn) => (chain = chain.then(fn, fn));
const runImporter = () => new Promise((ok) => execFile(process.execPath, [path.join(ROOT, 'tools/photos.mjs'), '--picks', PICKS, ...IMPORT_ARGS], { cwd: ROOT, maxBuffer: 4e6 },
  (err, stdout, stderr) => ok({ ok: !err, report: `${stdout}${stderr}`.trim() })));
const tiles = { state: 'idle', again: false, last: null };
function rebuildTiles() {
  if (NO_TILES) return;
  if (tiles.state === 'running') { tiles.again = true; return; }
  tiles.state = 'running'; tiles.again = false; const t = Date.now();
  console.log('photos: redrawing the map tiles (~90 s)…');
  execFile('npm', ['run', 'build:tiles'], { cwd: ROOT, maxBuffer: 2e7 }, (err, stdout, stderr) => {
    tiles.last = { ok: !err, at: new Date().toISOString(), secs: Math.round((Date.now() - t) / 1000), tail: err ? `${stdout}${stderr}`.trim().split('\n').slice(-8).join('\n') : '' };
    console.log(err ? `photos: tile rebuild FAILED\n${tiles.last.tail}` : `photos: tiles rebuilt in ${tiles.last.secs} s`);
    tiles.state = 'idle';
    if (tiles.again) rebuildTiles();
  });
}
const listing = () => {
  const made = Object.fromEntries(stacksNow().map((s) => [s.id, s]));
  return readPicks().stops.map((s) => ({ id: s.id, title: s.title || '', place: s.place || '',
    photos: (s.photos || []).map((p, i) => ({ caption: p.caption || '', thumb: made[s.id]?.photos?.[i]?.thumb || '' })) }));
};

async function photoApi(req, res, url) {
  if (req.method === 'GET' && url === '/api/photos/places') return send(res, 200, { places: choices() });
  if (req.method === 'GET' && url === '/api/photos/stops') return send(res, 200, { stops: listing(), tiles: { state: tiles.state, last: tiles.last, off: NO_TILES } });

  // 1. one original, as raw bytes: kept privately under its content hash; nothing public happens yet
  if (req.method === 'POST' && url === '/api/photos/original') {
    if (!/^(image\/|application\/octet-stream)/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'send an image' });
    let buf;
    try { buf = await rawBody(req, MAX_PHOTO); } catch (e) { return send(res, e.code || 400, { error: e.message }); }
    let meta;
    try { meta = await sharp(buf).metadata(); } catch { return send(res, 415, { error: 'not an image this tool can read — export it as JPG' }); }
    const ext = { jpeg: 'jpg', png: 'png', webp: 'webp', tiff: 'tif' }[meta.format];
    if (!ext) return send(res, 415, { error: `${meta.format} isn't supported — export it as JPG` });
    const id = `${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12)}.${ext}`;
    const file = path.join(ORIGINALS, id);
    if (!fs.existsSync(file)) fs.writeFileSync(file, buf, { mode: 0o600 });
    const ex = await exifr.parse(buf, { gps: true, tiff: true, exif: true, xmp: false, icc: false, iptc: false }).catch(() => null);
    const [w, h] = (meta.orientation || 1) >= 5 ? [meta.height, meta.width] : [meta.width, meta.height];
    let near = '';
    if (Number.isFinite(ex?.latitude)) { const n = nearest([ex.longitude, ex.latitude]); if (n.d <= 45) near = n.g.name; } // a suggestion only — no coordinates leave the server
    const when = ex?.DateTimeOriginal instanceof Date ? ex.DateTimeOriginal.toISOString().slice(0, 10) : '';
    console.log(`photos: original kept (${id}, ${(buf.length / 1e6).toFixed(1)} MB)`);
    return send(res, 200, { id, w, h, when, near });
  }

  // 2. a stop: place + photos + captions → picks → importer → map tiles
  if (req.method === 'POST' && url === '/api/photos/stop') {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'send JSON' });
    let b;
    try { b = await body(req, 64 * 1024); } catch (e) { return send(res, e.code || 400, { error: e.message }); }
    const g = findPlace(clean(b?.place, 60));
    if (!g) return send(res, 400, { error: `"${clean(b?.place, 60)}" isn't a place the map knows — start typing and pick one from the list` });
    const photos = (Array.isArray(b?.photos) ? b.photos : []).slice(0, 40).map((p) => ({ id: String(p?.id || ''), caption: clean(p?.caption, 80) }));
    if (!photos.length) return send(res, 400, { error: 'add at least one photo' });
    if (photos.some((p) => !ID.test(p.id) || !fs.existsSync(path.join(ORIGINALS, p.id)))) return send(res, 400, { error: 'a photo is missing — add it again' });
    const title = clean(b?.title, 60);
    const result = await serial(async () => {
      const picks = readPicks();
      picks.stops ||= [];
      // one stop per place: a stop already at this spot gets the photos — whatever its spelling ("Bamyan" the province
      // and "Bamiyan" the town are the same point) or title (the user: "why are there two Bamyan?")
      const samePlace = (s) => { const h = findPlace(s.place || ''); return h ? h.lon === g.lon && h.lat === g.lat : norm(s.place || '') === norm(g.name); };
      let stop = picks.stops.find((s) => (s.precision || 'approx') === 'approx' && samePlace(s));
      if (!stop) {
        let id = slug(`${g.name}-${title}`) || 'stop';
        while (picks.stops.some((s) => s.id === id)) id += '-2';
        stop = { id, place: g.name, ...(title && { title }), precision: 'approx', photos: [] };
        picks.stops.push(stop);
      }
      for (const p of photos) {
        const file = path.join(ORIGINALS, p.id);
        const had = stop.photos.find((x) => x.file === file);
        if (had) had.caption = p.caption; else stop.photos.push({ file, caption: p.caption });
      }
      writePicks(picks);
      const run = await runImporter();
      if (run.ok) rebuildTiles();
      return { ...run, id: stop.id, place: g.name };
    });
    console.log(result.ok ? `photos: stop "${result.id}" saved` : `photos: importer failed\n${result.report}`);
    return send(res, result.ok ? 200 : 500, { ...result, stops: listing() });
  }

  // remove a stop (its originals stay in ~/.field-notes/originals)
  const del = req.method === 'DELETE' && url.match(/^\/api\/photos\/stop\/([a-z0-9-]{1,60})$/);
  if (del) {
    const result = await serial(async () => {
      const picks = readPicks();
      const n = (picks.stops || []).length;
      picks.stops = (picks.stops || []).filter((s) => s.id !== del[1]);
      if (picks.stops.length === n) return { ok: false, code: 404, report: 'no such stop' };
      writePicks(picks);
      const run = await runImporter();
      if (run.ok) rebuildTiles();
      return run;
    });
    return send(res, result.code || (result.ok ? 200 : 500), { ...result, stops: listing() });
  }
  return send(res, 404, { error: 'unknown endpoint' });
}

async function api(req, res) {
  // same-origin only: no CORS headers are ever sent, so other sites can't call this from a browser
  if (!sameOrigin(req)) return send(res, 403, { error: 'not allowed from another site' });
  const now = Date.now();
  if (req.url.startsWith('/api/photos/')) return photoApi(req, res, req.url.split('?')[0]);
  if (req.method === 'POST' && req.url === '/api/checkin') {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'send JSON' });
    let rec;
    try { rec = validate(await body(req)); } catch (e) { return send(res, e.code || 400, { error: e.message }); }
    const h = history();
    const limited = rateLimit(h, now);
    if (limited) return send(res, 429, { error: limited });
    const odd = plausible(rec, h.at(-1), now);
    if (odd) return send(res, 409, { error: odd, needsConfirm: true });
    const ts = new Date(now).toISOString();
    const { confirm, ...keep } = rec;
    fs.writeFileSync(path.join(PRIVATE, `${ts.replace(/[:.]/g, '-')}.json`), JSON.stringify({ ts, ...keep }), { mode: 0o600 });
    console.log(`check-in saved (${rec.show})`); // never log coordinates
    return send(res, 200, { ok: true, public: republish(), mode: RULES.mode });
  }
  if (req.method === 'DELETE' && req.url === '/api/checkin/last') {
    const files = fs.readdirSync(PRIVATE).filter((f) => f.endsWith('.json')).sort();
    if (!files.length) return send(res, 404, { error: 'nothing to undo' });
    fs.unlinkSync(path.join(PRIVATE, files.at(-1)));
    console.log('last check-in removed');
    return send(res, 200, { ok: true, public: republish() });
  }
  if (req.method === 'GET' && req.url === '/api/checkin/last') {
    const last = history().at(-1);
    return send(res, 200, { last: last ? { ts: last.ts, name: last.town.name || last.exact.name, show: last.show } : null, public: JSON.parse(fs.readFileSync(PUBLIC_FILE, 'utf8')), mode: RULES.mode });
  }
  return send(res, 404, { error: 'unknown endpoint' });
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
function serveStatic(req, res) {
  let url;
  try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); } // malformed %-escapes
  let file = path.join(ROOT, url);
  if (!file.startsWith(ROOT + path.sep) && file !== ROOT) { res.writeHead(403); return res.end(); } // no ../ escapes
  if (/(^|\/)(node_modules|\.)/.test(path.relative(ROOT, file))) { res.writeHead(404); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  if (!fs.realpathSync(file).startsWith(fs.realpathSync(ROOT) + path.sep)) { res.writeHead(403); return res.end(); } // no symlink escapes
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

const SECURITY = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN' }; // SAMEORIGIN: the spike/ design pages show the live site in a frame; other sites still can't
http.createServer((req, res) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
  if (!localHost(req)) { res.writeHead(421); return res.end('use http://localhost'); }
  try { return req.url.startsWith('/api/') ? api(req, res).catch(() => send(res, 500, { error: 'server error' })) : serveStatic(req, res); }
  catch { if (!res.headersSent) { res.writeHead(500); res.end(); } }
})
  .listen(PORT, '127.0.0.1', () => console.log(`dev server: http://localhost:${PORT}/  ·  check-in: http://localhost:${PORT}/checkin/  ·  photos: http://localhost:${PORT}/upload/  (this computer only)`));
