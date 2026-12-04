// Assets for the 3D spike (spike/tilt-3d.html): landmark vignettes that stand up as pop-up cards.
//   node tools/build-3d.mjs [ids…]      (default: jam mosque)
// For each standing landmark:
//   tiles/3d/<id>.png        the upright part of the vignette (above its foot line), transparent, at CARD× map scale
//   tiles/3d/<id>-p1.png     a patch of the whole t0 drawing around it at the plate scale (1.5×) without the flat
//   tiles/3d/<id>-p4.png     vignette (its ground part stays), and the same at the z2 tile scale (4×) for the
//                            sharp detail window — the viewer paints these over the plates / tiles
//   tiles/3d/landmarks.json  where everything goes, in map px
// The site's own tiles and plates are untouched.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { drawMap, composeSVG } from '../js/map/sketch-map.js';
import { terrainFrom } from '../js/map/terrain.js';
import { TIERS } from '../js/map/tiers.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'tiles/3d');
fs.mkdirSync(OUT, { recursive: true });
const RAW = path.join(ROOT, 'tiles/raw'); // scratch renders (never committed)
fs.mkdirSync(RAW, { recursive: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['jam', 'mosque'];

// same inputs as tools/build-tiles.mjs, so the strokes are the same ones
const SEED = process.env.MAP_SEED || 'marco';
const COLORS = { ink: '#37332e', paper: '#ebe7dd', red: '#b8432f', green: '#5f8c4e' };
const { _note, ...STYLE } = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/map-style.json')));
const SH = { tones: 0.42, grain: 1, ...(STYLE.shading || {}) };
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/afghanistan.json')));
const terrain = terrainFrom(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/afg-elevation.json'))));
const stops = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/photos.json'))).stacks.filter((s) => s.precision !== 'hidden').map((s) => [s.lon, s.lat]);
const parts = drawMap(data, { seed: SEED, terrain, parts: true, flaws: true, stops, style: STYLE, standing: ids, layers: { terrain: true, towns: true, wakhan: true, waters: true } });
const T0 = TIERS.find((t) => t.id === 't0').layers;

const CARD = 6, PLATE = 1.5, DETAIL = 4;
const render = (svg, scale, w, bg = 'rgba(0,0,0,0)') => new Resvg(svg, { fitTo: { mode: 'width', value: Math.round(w * scale) }, background: bg }).render();

const out = [], crops = [];
for (const s of parts.standing) {
  const card = { frame: parts.frame, groups: [{ layer: 'landmarks', svg: s.svg }], tones: s.tones.map((t) => ({ ...t, layer: 'landmarks' })), smudges: s.smudges.map((t) => ({ ...t, layer: 'landmarks' })), rng: parts.rng };
  // find the drawing's extent: render a generous window, trim to what has ink
  const W0 = [Math.floor(s.x - 110), Math.floor(s.foot - 130), 220, 130];
  const probe = render(composeSVG(card, { text: false, grain: SH.grain, tone: SH.tones, colors: COLORS, view: W0 }), 1, W0[2]);
  const px = probe.pixels, pw = probe.width, ph = probe.height;
  let x0 = pw, y0 = ph, x1 = 0, y1 = 0;
  for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) if (px[(j * pw + i) * 4 + 3] > 8) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  // card window: map px, whole numbers, bottom edge exactly on the foot line
  const box = [W0[0] + x0 - 2, W0[1] + y0 - 2, 0, 0];
  box[2] = W0[0] + x1 + 3 - box[0];
  box[3] = Math.ceil(s.foot - box[1]);
  box[1] = s.foot - box[3];
  const cardSvg = composeSVG(card, { text: false, grain: CARD * SH.grain, tone: SH.tones, colors: COLORS, view: box });
  const sprite = render(cardSvg, CARD, box[2]), file = path.join(OUT, `${s.id}.png`), shape = path.join(RAW, `3d_${s.id}_shape.png`);
  fs.writeFileSync(file, sprite.asPng());
  // a card is solid paper: the pencil grain thins the vignette's paper fills, and a minaret drawn as two lines has
  // nothing between them. Back the strokes with the drawing's own shape (no grain), gaps up to ≈6 map px closed, edge just inside the outline.
  fs.writeFileSync(shape, render(cardSvg.replace(/ filter="url\(#(pencil|carbon)\)"/g, ''), CARD, box[2]).asPng());
  execFileSync('python3', ['-c', `import sys
from PIL import Image, ImageFilter
ink = Image.open(sys.argv[1]).convert('RGBA'); a = Image.open(sys.argv[2]).getchannel('A').point(lambda v: 255 if v > 40 else 0)
w, h = a.size; k = ${CARD} / 2; sm = a.resize((round(w / k), round(h / k)), Image.BILINEAR).point(lambda v: 255 if v > 60 else 0)
pad = Image.new('L', (sm.width + 20, sm.height + 20), 0); pad.paste(sm, (10, 10))  # room, or the filters smear the edges
sm = pad.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.MinFilter(13)).filter(ImageFilter.MinFilter(3)).crop((10, 10, 10 + sm.width, 10 + sm.height))  # close gaps, sit just inside the outline
body = sm.resize((w, h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: 255 if v > 128 else 0).filter(ImageFilter.GaussianBlur(0.8))
paper = Image.new('RGBA', (w, h), (${[...Buffer.from(COLORS.paper.slice(1), 'hex')].join(', ')}, 255))
paper.putalpha(body)
Image.alpha_composite(paper, ink).save(sys.argv[1])`, file, shape]);
  // patch: everything t0 draws around the card (the flat vignette was ±2° rotated, so a little margin), on paper
  const pb = [2 * Math.floor((box[0] - 6) / 2), 2 * Math.floor((box[1] - 6) / 2), 0, 0];
  pb[2] = 2 * Math.ceil((box[0] + box[2] + 6 - pb[0]) / 2); pb[3] = 2 * Math.ceil((box[1] + box[3] + 4 - pb[1]) / 2);
  crops.push([s.id, pb]);
  out.push({ id: s.id, x: +s.x.toFixed(2), foot: +s.foot.toFixed(2), box: box.map((v) => +v.toFixed(2)), scale: CARD, patch: pb });
  console.log(`${s.id}: card ${box[2]}×${box[3].toFixed(1)} map px → ${sprite.width}×${sprite.height}, patch ${pb[2]}×${pb[3]}`);
}
// patches: render the whole t0 sheet without the flat vignettes (resvg can't crop through the border band's
// displacement filter), then cut the windows out
if (!process.env.NO_PATCH) for (const [sc, tag] of [[PLATE, 'p1'], [DETAIL, 'p4']]) {
  const t = Date.now(), file = path.join(RAW, `3d_t0_${tag}.png`);
  fs.writeFileSync(file, render(composeSVG(parts, { layers: T0, text: false, grain: sc * SH.grain, tone: SH.tones, colors: COLORS }), sc, parts.frame.w, COLORS.paper).asPng());
  const jobs = crops.map(([id, [x, y, w, h]]) => [path.join(OUT, `${id}-${tag}.png`), Math.round(x * sc), Math.round(y * sc), Math.round((x + w) * sc), Math.round((y + h) * sc)]);
  execFileSync('python3', ['-c', 'import sys,json\nfrom PIL import Image\nim=Image.open(sys.argv[1])\nfor f,*b in json.loads(sys.argv[2]): im.crop(tuple(b)).save(f)', file, JSON.stringify(jobs)]);
  console.log(`patches ${tag} (${sc}×) ${Date.now() - t} ms`);
}
fs.writeFileSync(path.join(OUT, 'landmarks.json'), JSON.stringify({ landmarks: out }, null, 1));
