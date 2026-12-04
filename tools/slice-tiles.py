"""Cut tiles/raw/<tier>_<z>.png into 256 px WebP tiles: tiles/<tier>/<z>/<x>/<y>.webp
Fully transparent tiles are skipped (the viewer shows nothing there anyway) — about three in four.
Which tiles exist is then written into tiles/map.json ("tiles": one bit per tile), so the viewer never
asks for a blank one: those requests used to 404 (and a host that answers unknown paths with index.html,
like Cloudflare Pages without a 404.html, would send the whole page for each).
    python3 tools/slice-tiles.py              # slice + write the list
    python3 tools/slice-tiles.py --manifest   # only rewrite the list from the tiles on disk
"""
import base64, glob, json, os, re, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', 'tiles')
TILE = 256
# pencil marks on transparent paper: the alpha channel needn't be lossless (it was ~half of every file);
# quality 70 alpha is visually identical (mean diff <0.3/255) and halves the bytes. method 6 = slower, smaller.
WEBP = dict(quality=80, method=6, alpha_quality=70)


def write_manifest():
    """tiles/map.json "tiles": {"t0/1": {"nx", "ny", "bits"}} — bit (y * nx + x) set = the tile exists.
    A tier/zoom with no tiles at all is simply absent. Read from disk: the rebuild clears old tiles first."""
    have = {}
    for f in glob.glob(os.path.join(ROOT, 't[0-9]', '*', '*', '*.webp')):
        m = re.search(r'(t\d)[/\\](-?\d+)[/\\](\d+)[/\\](\d+)\.webp$', f)
        if m:
            have.setdefault(f'{m[1]}/{m[2]}', set()).add((int(m[3]), int(m[4])))
    out = {}
    for key in sorted(have):
        xy = have[key]
        nx, ny = max(x for x, _ in xy) + 1, max(y for _, y in xy) + 1
        bits = bytearray((nx * ny + 7) // 8)
        for x, y in xy:
            i = y * nx + x
            bits[i >> 3] |= 1 << (i & 7)
        out[key] = {'nx': nx, 'ny': ny, 'bits': base64.b64encode(bytes(bits)).decode()}
    path = os.path.join(ROOT, 'map.json')
    with open(path, encoding='utf-8') as fh:
        meta = json.load(fh)
    meta['tiles'] = out
    with open(path, 'w', encoding='utf-8') as fh:  # same layout as build-tiles.mjs (JSON.stringify(…, null, 1))
        fh.write(json.dumps(meta, indent=1, ensure_ascii=False))
    print(f'tile list → tiles/map.json: {sum(len(v) for v in have.values())} tiles in {len(out)} tier/zooms')


if '--manifest' in sys.argv:
    write_manifest()
    sys.exit(0)

from PIL import Image
total = skipped = 0
for path in sorted(glob.glob(os.path.join(ROOT, 'raw', 't*_*.png'))):
    tier, z = re.match(r'(t\d)_(-?\d+)\.png', os.path.basename(path)).groups()
    im = Image.open(path).convert('RGBA')
    W, H = im.size
    for tx in range((W + TILE - 1) // TILE):
        for ty in range((H + TILE - 1) // TILE):
            tile = Image.new('RGBA', (TILE, TILE), (0, 0, 0, 0))
            tile.paste(im.crop((tx * TILE, ty * TILE, min(W, (tx + 1) * TILE), min(H, (ty + 1) * TILE))), (0, 0))
            total += 1
            if tile.getchannel('A').getbbox() is None:
                skipped += 1
                continue
            out = os.path.join(ROOT, tier, z, str(tx))
            os.makedirs(out, exist_ok=True)
            tile.save(os.path.join(out, f'{ty}.webp'), 'WEBP', **WEBP)
    print(f'{tier} z{z}: {W}x{H}')
# opening-scene plates: one image each, shown whole at the overview
os.makedirs(os.path.join(ROOT, 'intro'), exist_ok=True)
for path in sorted(glob.glob(os.path.join(ROOT, 'raw', 'intro_*.png'))):
    name = os.path.basename(path)[6:-4]
    Image.open(path).convert('RGBA').save(os.path.join(ROOT, 'intro', f'{name}.webp'), 'WEBP', quality=72, method=6, alpha_quality=70)
    print(f'intro {name}: {os.path.getsize(os.path.join(ROOT, "intro", name + ".webp")) / 1e3:.0f} kB')
size = sum(os.path.getsize(f) for f in glob.glob(os.path.join(ROOT, 't*', '**', '*.webp'), recursive=True))
print(f'{total - skipped} tiles written ({skipped} empty skipped), {size / 1e6:.1f} MB')
write_manifest()
