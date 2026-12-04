// Copies handwriting font bundles into the site (fonts/hand/) for the opening overture.
//
// The overture writes its text with Tegaki (vendor/tegaki/), which needs each font as a "bundle":
// the glyphs' pen strokes + a subset .ttf. The bundles are made with Tegaki's generator, which
// is not on npm — run it from a clone of github.com/KurtGokhan/tegaki (needs bun):
//
//   cd tegaki/packages/generator
//   bun --conditions=tegaki@dev src/cli/index.ts generate "Reenie Beanie" -o <out>/reenie-beanie
//   bun --conditions=tegaki@dev src/cli/index.ts generate "Amatic SC" --weights=700 -o <out>/amatic-sc
//
// then:  node tools/hand-fonts.mjs <out>
// Every generated folder in <out> becomes fonts/hand/<slug>.json + its font file; Tegaki's own
// single-line pen fonts (EMS Allure, Hershey Script) are copied from node_modules/tegaki.
// fonts/hand/index.json lists them for the tuning panel's dropdowns.

import { readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DEST = join(ROOT, 'fonts/hand');
const src = process.argv[2];
if (!src) { console.error('usage: node tools/hand-fonts.mjs <folder of generated bundles>'); process.exit(1); }
mkdirSync(DEST, { recursive: true });

const index = [];
const write = (slug, meta, glyphData, ttf) => {
  // only what the engine reads; the font URL is filled in at runtime (relative to the page)
  const file = `${slug}.${ttf.split('.').pop()}`;
  const out = { version: 1, ...meta, file, glyphData };
  writeFileSync(join(DEST, `${slug}.json`), JSON.stringify(out));
  copyFileSync(ttf, join(DEST, file));
  index.push({ slug, name: meta.name });
  console.log(`${slug.padEnd(26)} ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
};

// 1 · generator output: bundle.ts (metadata) + glyphData.json + <slug>-<hash>.ttf (the subset)
for (const slug of readdirSync(src).sort()) {
  const dir = join(src, slug), ts = join(dir, 'bundle.ts');
  if (!existsSync(ts)) continue;
  const t = readFileSync(ts, 'utf8');
  const str = (k) => t.match(new RegExp(`\\b${k}: '([^']*)'`))?.[1];
  const num = (k) => { const m = t.match(new RegExp(`\\b${k}: (-?[\\d.]+)`)); return m ? +m[1] : undefined; };
  const subset = readdirSync(dir).find((f) => /-[0-9a-f]{8}\.ttf$/.test(f));
  const meta = { name: str('fullFamily') || str('family'), family: str('family'), lineCap: str('lineCap') || 'round',
    unitsPerEm: num('unitsPerEm'), ascender: num('ascender'), descender: num('descender') };
  const w = num('weight'); if (w) meta.weight = w;
  write(slug, meta, JSON.parse(readFileSync(join(dir, 'glyphData.json'), 'utf8')), join(dir, subset));
}

// 2 · Tegaki's built-in single-line pen fonts
const TG = join(ROOT, 'node_modules/tegaki/dist/fonts');
for (const slug of ['ems-allure', 'hershey-script']) {
  const { default: b } = await import(join(TG, slug, 'bundle.mjs'));
  const ttf = readdirSync(join(TG, slug)).find((f) => /\.(ttf|otf)$/.test(f));
  write(slug, { name: b.fullFamily || b.family.replace(/ Tegaki.*/, ''), family: b.family, lineCap: b.lineCap, unitsPerEm: b.unitsPerEm, ascender: b.ascender, descender: b.descender }, b.glyphData, join(TG, slug, ttf));
}

writeFileSync(join(DEST, 'index.json'), JSON.stringify(index, null, 1));
console.log(`${index.length} fonts → fonts/hand/`);
