// Builds dist/: exactly what goes online (Cloudflare Pages), nothing else.
// The site is static, so this only copies a whitelist: the page, its code, fonts, the baked map tiles and the photo
// prints that data/photos.json uses (480 + 1600 px WebP). Not copied: tooling, spikes, the upload and check-in pages,
// raw data/tiles, the unused 2560 px prints and any photo you didn't pick.
// The front page is the 3D map (index.html, js/map3d/; flat.html = the flat map it falls back to). It also needs the country outline, the provinces and the elevation grid it is raised from.
// Usage: npm run build (→ dist/) · npm run deploy (build + wrangler pages deploy)
import { cpSync, rmSync, mkdirSync, readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');

const COPY = [
  'index.html', 'flat.html', '_headers', 'robots.txt', 'llms.txt', 'sitemap.xml', 'favicon.ico',
  'css', 'js', 'fonts', 'img', 'vendor',
  'tiles/map.json', 'tiles/intro.json', 'tiles/intro', 'tiles/t0', 'tiles/t1', 'tiles/t2',
  'data/photos.json', 'data/map-style.json',
  'data/afghanistan.json', 'data/afg-provinces.json', 'data/afg-elevation.json', // the 3D map
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const copy = (rel) => {
  const src = join(root, rel);
  if (!existsSync(src)) throw new Error(`missing: ${rel}`);
  cpSync(src, join(out, rel), { recursive: true, filter: (p) => !p.endsWith('.DS_Store') });
};
COPY.forEach(copy);

// the photo prints: only the files photos.json points at
const { stacks } = JSON.parse(readFileSync(join(root, 'data/photos.json'), 'utf8'));
const prints = new Set();
for (const s of stacks) {
  if (s.precision === 'hidden') continue;
  for (const p of s.photos) for (const u of [p.img, p.thumb]) {
    if (u && u.startsWith('./local-r2/public/p/')) prints.add(u.slice(2));
  }
}
prints.forEach(copy);

let bytes = 0, files = 0;
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); const st = statSync(p); if (st.isDirectory()) walk(p); else { files++; bytes += st.size; if (st.size > 25 * 1024 * 1024) throw new Error(`over Pages' 25 MiB limit: ${p}`); } } };
walk(out);
console.log(`dist/: ${files} files, ${(bytes / 1048576).toFixed(1)} MB (${prints.size} photo prints)`);
