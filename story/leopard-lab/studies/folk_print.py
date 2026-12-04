"""Resting snow leopard, folk-print style, drawn with the claude-drawing skill's Linocut engine.
One block, plum ink on lilac paper: the whole block is cleared, then the outline, inner lines, solid shadows,
oval spots, the moon and the sparkles are left standing and printed by hand (uneven film, paper tooth, emboss).
Drawn by hand in an 800 x 520 design space (scaled x2). The leopard faces left, head raised, eyes closed,
its thick tail wrapped along the front.

python3 folk_print.py [out.jpg] [--seed N] [--rosettes]   (the lab shows seeds 7, 21, 42)
Needs ~/.claude/skills/claude-drawing (numpy, Pillow).
"""
import os, sys
sys.path.insert(0, os.path.expanduser('~/.claude/skills/claude-drawing/lib'))
import numpy as np
from linocut import Linocut
from core import spline, blur

args = [a for a in sys.argv[1:]]
SEED = int(args[args.index('--seed') + 1]) if '--seed' in args else 7
out = args[0] if args and not args[0].startswith('--') else os.path.join(os.path.dirname(os.path.abspath(__file__)), f'folk-print-s{SEED}.jpg')

S = 2.0
W, H = int(800 * S), int(520 * S)
PAPER = '#CDC5E6'
PLUM = '#2B1631'
# the key block's ink multiplies the paper; divide by the paper so the print lands on the plum we want
pc = np.array([int(PAPER[i:i + 2], 16) for i in (1, 3, 5)]) / 255
ic = np.array([int(PLUM[i:i + 2], 16) for i in (1, 3, 5)]) / 255
ink = '#' + ''.join(f'{int(v * 255):02x}' for v in np.clip(ic / pc, 0, 1))
L = Linocut(W, H, block=(-40, -40, W + 40, H + 40), seed=SEED, paper=PAPER, ink=ink, rim=4)
rng = np.random.default_rng(SEED)


def P(pts):
    return np.array([(x * S, y * S) for x, y in pts], np.float32)


def closed(pts, per=12):
    """Catmull-Rom loop through pts (no kink at the start)"""
    m = len(pts)
    q = [pts[-1]] + list(pts) + [pts[0], pts[1]]
    c = spline(q, per)
    return c[per:per * (m + 1) + 1]


def line(pts, w, taper=(0.06, 0.08), smooth=True, jitter=0.16):
    """one inked line (left standing on the block), w in design units"""
    L.gouge(P(pts), w * S, tool='v', cut=False, taper=taper, smooth=smooth and len(pts) > 2, jitter=jitter)


def outline(curve, w=(4.2, 5.4), pieces=7):
    """a closed contour inked as several overlapping hand strokes of slightly different weight"""
    n = len(curve); step = n // pieces
    for k in range(pieces):
        a = k * step - int(step * 0.12); b = (k + 1) * step + int(step * 0.12)
        idx = [i % n for i in range(a, b)]
        L.gouge(curve[idx] * S, rng.uniform(*w) * S, tool='v', cut=False,
                taper=(0.03, 0.03), smooth=False, jitter=0.2)


def mask(curve):
    return L.poly(curve * S)


def solid(pts, smooth=True):
    c = closed(pts, 8) if smooth else np.array(pts, np.float32)
    L.leave(L.poly(c * S))


def tube(center, w0, w1):
    c = spline(center, 10)
    t = np.linspace(0, 1, len(c))[:, None]
    w = (w0 + (w1 - w0) * t) / 2
    tg = np.gradient(c, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-6
    nr = np.stack([-tg[:, 1], tg[:, 0]], 1)
    return c, np.concatenate([c + nr * w, (c - nr * w)[::-1]]), nr, w


def oval(x, y, rx, ry, rot, n=16):
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    r = 1 + 0.12 * (rng.random(n) - 0.5)
    u, v = np.cos(a) * rx * r, np.sin(a) * ry * r
    c, s = np.cos(rot), np.sin(rot)
    return np.stack([x + u * c - v * s, y + u * s + v * c], 1).astype(np.float32)


def star(x, y, r, p=2.6, n=72):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    c, s = np.cos(t), np.sin(t)
    return np.stack([x + r * np.sign(c) * np.abs(c) ** p, y + r * np.sign(s) * np.abs(s) ** p], 1).astype(np.float32)


# ---------------------------------------------------------------- the drawing (hand-placed, design units)
def ss(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)


def body_t(x, y):
    """shorten and lift the body behind the shoulder (the first sketch was too long and low)"""
    f = ss(290, 360, x)
    if x > 330: x = 330 + (x - 330) * 0.82
    return x, 411 - (411 - y) * (1 + 0.07 * f)


def head_t(x, y, w=1.0):
    """bigger head, pivoting on the base of the neck"""
    hx, hy = 255 + (x - 255) * 1.28 - 6, 205 + (y - 205) * 1.28 + 12
    return x + (hx - x) * w, y + (hy - y) * w


def T(pts, w=0.0):
    out = []
    for x, y in pts:
        if w: x, y = head_t(x, y, w)
        out.append(body_t(x, y))
    return out


HEAD = [(147, 152), (152, 134), (166, 116), (188, 102), (212, 96),                 # nose, forehead, crown
        (227, 90), (233, 74), (244, 68), (254, 76), (258, 92), (268, 112)]          # ear, back of skull
NECK = [(282, 146), (299, 180), (322, 210), (358, 230)]                              # nape to withers
BACK = [(414, 238), (474, 236), (530, 230), (582, 236), (624, 258),
        (652, 296), (660, 338), (650, 374), (628, 398), (598, 410),
        (520, 411), (420, 411), (330, 411), (250, 411), (190, 412)]
PAW = [(132, 413), (104, 412), (90, 407), (86, 399), (89, 393), (86, 386), (93, 379), (110, 375), (144, 373), (182, 370)]
CHEST = [(208, 356), (222, 322), (226, 284), (216, 246), (198, 216)]
CHIN = [(178, 192), (164, 180), (153, 170)]
OUT = (T(HEAD, 1) + T(NECK[:1], 0.5) + T(NECK[1:]) + T(BACK) + T(PAW) + T(CHEST) + T(CHIN, 1))

FAR_PAW = T([(106, 370), (99, 362), (102, 354), (99, 347), (108, 339), (136, 336), (184, 339), (236, 346), (236, 372), (122, 379)])
SHOULDER = T([(326, 238), (306, 266), (298, 302), (301, 338), (312, 366)])
ELBOW = T([(298, 410), (291, 392), (272, 378), (244, 371), (212, 369)])
THIGH = T([(556, 250), (520, 280), (500, 320), (502, 360), (520, 388), (548, 401)])
HIND_TOP = T([(596, 397), (550, 393), (504, 392), (468, 394)])
HIND_TOE = T([(468, 394), (457, 400), (459, 411)])
HIND_SLITS = [T([(478, 395), (476, 407)]), T([(492, 394), (491, 406)])]
FRONT_SLITS = [T([(89, 393), (103, 394)]), T([(92, 403), (104, 403)])]
FAR_SLITS = [T([(102, 354), (115, 355)])]
EYE = T([(176, 126), (184, 133), (195, 135), (206, 130)], 1)
LASH = T([(206, 130), (213, 125)], 1)
BROW = T([(181, 117), (192, 112), (203, 113)], 1)
NOSE = T([(146, 144), (157, 142), (160, 150), (153, 157), (146, 153)], 1)
MOUTH = T([(154, 166), (162, 171), (172, 171), (180, 166)], 1)
EAR_IN = T([(234, 90), (239, 79), (247, 80), (251, 92)], 1)
MUZZLE = T([(165, 156), (171, 159), (168, 151)], 1)
FACE_C = T([(176, 150)], 1)[0]
TAIL = [(548, 300), (590, 326), (606, 366), (594, 404), (556, 426), (490, 432), (410, 431), (330, 428),
        (266, 422), (220, 408), (196, 388), (202, 366), (220, 356)]
XCUT = 545                        # left of this the tail lies in front of the leopard, right of it behind
MOON = (468, 112, 34)
ROSETTES = '--rosettes' in args
SPARKS = [(70, 236, 13), (700, 150, 13), (726, 300, 11), (566, 88, 8), (338, 60, 9), (110, 92, 7), (640, 420, 7)]


def fur(n, jag, lo=2, hi=6):
    """a furry edge: triangular tufts of random length and depth"""
    out = np.zeros(n); k = 0
    while k < n:
        L_ = int(rng.integers(lo, hi + 1)); a = jag * rng.uniform(0.35, 1.0)
        tri = 1 - np.abs(np.linspace(-1, 1, L_ + 1))[:-1]
        m = min(L_, n - k); out[k:k + m] = (tri[:m] - 0.25) * a; k += L_
    return out


def near(curve, p):
    return int(np.argmin(((curve - np.array(p)) ** 2).sum(1)))


def inner_band(curve, i0, i1, wmax, jag, inside_mask, shape=lambda t: np.sin(np.pi * t) ** 0.7, step=3):
    """a solid shadow hugging the outline from i0 to i1, with a furry zig-zag inner edge"""
    seg = curve[i0:i1 + 1]
    tg = np.gradient(seg, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-6
    nr = np.stack([-tg[:, 1], tg[:, 0]], 1)
    mid = seg[len(seg) // 2] + nr[len(seg) // 2] * 6
    if inside_mask[int(mid[1] * S), int(mid[0] * S)] < 0.5: nr = -nr
    t = np.linspace(0, 1, len(seg))
    w = wmax * shape(t)
    zz = fur(len(seg), jag) * np.clip(w / wmax * 3, 0, 1)
    inner = seg + nr * (w + zz)[:, None]
    outer = seg - nr * 3
    return np.concatenate([outer, inner[::-1]])


def ground_band(x0, x1, hmax, jag, n=26):
    xs = np.linspace(x0, x1, n)
    f = fur(n, jag, 1, 3)
    top = [(x, 411 - hmax * np.sin(np.pi * k / (n - 1)) ** 0.6 - f[k] * np.sin(np.pi * k / (n - 1)))
           for k, x in enumerate(xs)]
    return np.array(top + [(x1, 413), (x0, 413)], np.float32)


# ---------------------------------------------------------------- carve and ink
L.stage('paper', blocks=[])
L.clear(L.rect(-40, -40, W + 40, H + 40), chatter=0.012, angle=8)     # everything that stays lilac is cut away
L.stage('cleared', blocks=[L.key])

# moon and sparkles
mx, my, mr = MOON
L.leave(L.disc(mx * S, my * S, mr * S))
for x, y, r in SPARKS:
    L.leave(L.poly(star(x * S, y * S, r * S)))

# tail, first pass: all of it, behind the leopard (its root disappears behind the haunch)
c, tp, nr, tw = tube(TAIL, 34, 25)
n = len(c); tip0 = int(n * 0.84)
tail_sides = [c + nr * tw, (c - nr * tw)]
tip_poly = np.concatenate([c[tip0:] + nr[tip0:] * tw[tip0:], (c[tip0:] - nr[tip0:] * tw[tip0:])[::-1]])
tspots = []
for k, i in enumerate(range(16, tip0 - 6, 11)):
    off = (1 if k % 2 else -1) * tw[i][0] * 0.38
    d = c[min(n - 1, i + 2)] - c[i]
    tspots.append(oval((c[i][0] + nr[i][0] * off) * S, (c[i][1] + nr[i][1] * off) * S, 6.2 * S, 4.2 * S, np.arctan2(d[1], d[0]) + rng.uniform(-0.3, 0.3)))


def draw_tail(region=None):
    L._draw([tp * S], True, region=region)
    L._draw([tip_poly * S], False, region=region)
    L._draw([oval(c[-1][0] * S, c[-1][1] * S, tw[-1][0] * S, tw[-1][0] * S, 0)], False, region=region)
    L._draw(tspots, False, region=region)
    for side in tail_sides:
        for a in range(0, n - 1, n // 4):
            seg = side[max(0, a - 3):min(n, a + n // 4 + 4)]
            L.gouge(seg * S, rng.uniform(4.0, 5.0) * S, tool='v', cut=False, taper=(0.03, 0.03), smooth=False, jitter=0.2, region=region)
    cap = np.array([c[-1] + np.array([np.cos(a), np.sin(a)]) * tw[-1][0] for a in np.linspace(0, 2 * np.pi, 40)])
    L.gouge(cap * S, 4.4 * S, tool='v', cut=False, taper=(0.02, 0.02), smooth=False, region=region)


draw_tail()

# far front paw (behind the body)
fp = closed(FAR_PAW, 10)
L.clear(mask(fp), chatter=0)
outline(fp, (3.8, 4.6), 4)
for s in FAR_SLITS: line(s, 2.6, taper=(0.15, 0.4))

# body
body = closed(OUT, 12)
bodyM = mask(body)
L.clear(bodyM, chatter=0)
i_nape = near(body, T([(282, 146)], 0.5)[0]); i_back = near(body, T([(440, 238)])[0])
NECK_SHADOW = inner_band(body, i_nape, i_back, 24, 11, bodyM, shape=lambda t: np.sin(np.pi * t ** 0.75) ** 0.8)
sh_line = spline(SHOULDER, 10)
CHEST_SHADOW = np.concatenate([sh_line, (sh_line + np.array([-1, 0]) * (np.sin(np.linspace(0.15, 3.0, len(sh_line))) * 11
                                + fur(len(sh_line), 9) * np.sin(np.linspace(0.15, 3.0, len(sh_line))))[:, None])[::-1]])
BELLY = ground_band(*[body_t(x, 0)[0] for x in (300, 452)], 26, 9)
PIT = T([(212, 369), (232, 360), (240, 368), (252, 356), (262, 368), (276, 380), (244, 372)])
for sh in (NECK_SHADOW, CHEST_SHADOW, BELLY):
    L.leave(L.poly(np.asarray(sh, np.float32) * S))
solid(PIT)

# spots: dart-throwing inside the body, kept off lines, shadows and the face; a few open rosettes
line_polys = []
for pts, w in ((SHOULDER, 4), (ELBOW, 4), (THIGH, 4.2), (HIND_TOP, 4), (EAR_IN, 3), (EYE, 3), (BROW, 3)):
    line_polys.append(L.stroke(P(pts), w * S + 18, 'knife'))
blocked = L.mask_of(line_polys)
for sh in (NECK_SHADOW, CHEST_SHADOW, BELLY, closed(PIT, 8)):
    blocked = np.maximum(blocked, L.poly(np.asarray(sh, np.float32) * S))
blocked = np.maximum(blocked, L.disc(FACE_C[0] * S - 30, FACE_C[1] * S + 24, 36 * S))   # muzzle kept clean
inside = blur(bodyM, 7) > 0.97
free = inside & (blur(blocked, 3) < 0.02)
ys, xs = np.nonzero(free[::2, ::2]); ys = ys * 2; xs = xs * 2
order = rng.permutation(len(xs))
spots = []
hx_max = T([(275, 0)], 1)[0][0]


def spot_r(x, y):
    X, Y = x / S, y / S
    if X < hx_max and Y < 215: return 3.7                                # head: small dots
    if Y > 368: return 4.4                                               # legs and paws
    if X < 240: return 5.0                                               # chest front
    return 6.4


for i in order[:80000]:
    x, y = float(xs[i]), float(ys[i])
    r = spot_r(x, y) * S * rng.uniform(0.82, 1.15)
    rr = r * 1.25
    if not (free[int(min(H - 1, y + rr)), int(x)] and free[int(max(0, y - rr)), int(x)]
            and free[int(y), int(min(W - 1, x + rr))] and free[int(y), int(max(0, x - rr))]):
        continue
    k_ = 2.6 if (x / S < hx_max and y / S < 215) else 1.62
    if any((x - a) ** 2 + (y - b) ** 2 < ((r + cc) * k_ + 8) ** 2 for a, b, cc in spots):
        continue
    spots.append((x, y, r))
polys, holes = [], []
for x, y, r in spots:
    ax, ay, rot = r * rng.uniform(1.1, 1.35), r * rng.uniform(0.78, 0.92), rng.uniform(-0.6, 0.6)
    if ROSETTES and r > 6.4 * S and rng.random() < 0.14:                              # snow-leopard rosette: a broken ring
        ax, ay = ax * 1.3, ay * 1.3
        holes.append(oval(x + ax * 0.12, y - ay * 0.08, ax * 0.42, ay * 0.36, rot))
    polys.append(oval(x, y, ax, ay, rot))
L._draw(polys, False)
L._draw(holes, True)

# inner lines
line(SHOULDER, 3.6, taper=(0.25, 0.3))
line(ELBOW, 4.2, taper=(0.02, 0.3))
line(THIGH, 4.4, taper=(0.12, 0.06))
line(HIND_TOP, 4.0, taper=(0.04, 0.02))
line(HIND_TOE, 4.0, taper=(0.02, 0.2))
for s in HIND_SLITS + FRONT_SLITS: line(s, 2.6, taper=(0.15, 0.45))
outline(body, (4.4, 5.6), 9)

# face
line(EYE, 3.4, taper=(0.2, 0.12))
line(LASH, 2.4, taper=(0.05, 0.7))
line(BROW, 2.4, taper=(0.3, 0.4))
solid(NOSE)
line(MOUTH, 2.8, taper=(0.12, 0.45))
line(EAR_IN, 2.8, taper=(0.3, 0.3))
L._draw([oval(x * S, y * S, 2.1 * S, 1.8 * S, 0) for x, y in MUZZLE], False)
L.stage('leopard', blocks=[L.key])

# tail, second pass: the part that lies on the ground in front of the paws
yy, xx = np.mgrid[0:H, 0:W]
front = (np.clip((XCUT * S - xx) / 30, 0, 1)).astype(np.float32)
draw_tail(region=front)
L.stage('tail', blocks=[L.key])

L.save(out)
print('spots', len(spots), '->', out)
