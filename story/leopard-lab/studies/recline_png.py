"""Resting snow leopard, flat folk-print style, rendered straight to PNG.

Pose follows the reference (body to the left, head raised and turned so the
muzzle points left, forelegs stretched right, long tail curling along the
front).  Animal only: transparent background, lilac fill inside, one uneven
plum ink line, solid shadow shapes, rosettes.

Coordinates are written in the reference's 768 x 486 space and scaled by K.

    python3 recline_png.py [out.png] [--seed N] [--k 3]
"""
import argparse, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PLUM = (43, 22, 49)
LILAC = (205, 197, 230)


# ---------------------------------------------------------------- geometry
def catmull(pts, n=14, closed=False):
    P = [np.array(p, float) for p in pts]
    if closed:
        P = P[-1:] + P + P[:2]
    else:
        P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    if not closed:
        out.append(P[-2])
    return np.array(out)


def resample(P, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    if d[-1] < step:
        return P, d
    s = np.arange(0, d[-1], step)
    s = np.r_[s, d[-1]]
    return np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])], s


class Noise1D:
    def __init__(self, rng, octaves=3):
        self.ph = rng.uniform(0, 2 * np.pi, (octaves, 2))
        self.oct = octaves

    def __call__(self, s, scale):
        v = 0
        for o in range(self.oct):
            f = (2 ** o) / scale
            v = v + (0.55 ** o) * np.sin(s * f * 2 * np.pi + self.ph[o, 0]) * np.cos(s * f * 1.3 + self.ph[o, 1])
        return v / 1.6


# ---------------------------------------------------------------- drawing
class Print:
    def __init__(self, k=3, ss=2, seed=7, W=768, H=486):
        self.k, self.ss = k, ss
        self.S = k * ss
        self.rng = np.random.default_rng(seed)
        self.W, self.H = W * self.S, H * self.S
        self.ink = Image.new('L', (self.W, self.H), 0)
        self.fill = Image.new('L', (self.W, self.H), 0)
        self.di = ImageDraw.Draw(self.ink)
        self.df = ImageDraw.Draw(self.fill)
        self.outline = None

    def P(self, pts):
        return [(x * self.S, y * self.S) for x, y in pts]

    # one uneven folk-print line: swelling width, tapered ends, slight wobble
    def line(self, pts, w=4.6, taper=(0.45, 0.35), smooth=True, wob=0.45, var=0.22, closed=False):
        S = self.S
        P = catmull(pts, closed=closed) if smooth else np.array(pts, float)
        P, s = resample(P * S, 1.2 * S)
        if len(P) < 2:
            return
        nz, nw = Noise1D(self.rng), Noise1D(self.rng)
        L = s[-1]
        tan = np.gradient(P, axis=0)
        tan /= np.maximum(np.hypot(*tan.T), 1e-6)[:, None]
        nrm = np.c_[-tan[:, 1], tan[:, 0]]
        P = P + nrm * (wob * S * nz(s, 60 * S))[:, None]
        u = s / max(L, 1e-6)
        prof = np.ones_like(u)
        if not closed:
            a, b = taper
            ta = 22 * S
            prof *= np.clip(a + (1 - a) * np.clip(s / ta, 0, 1) ** 0.6, 0, 1)
            prof *= np.clip(b + (1 - b) * np.clip((L - s) / ta, 0, 1) ** 0.6, 0, 1)
        width = w * S * prof * (1 + var * nw(s, 90 * S))
        r = width / 2
        Lp, Rp = P + nrm * r[:, None], P - nrm * r[:, None]
        for i in range(len(P) - 1):
            self.di.polygon([tuple(Lp[i]), tuple(Lp[i + 1]), tuple(Rp[i + 1]), tuple(Rp[i])], fill=255)
        for i in range(0, len(P), 2):
            x, y = P[i]
            self.di.ellipse([x - r[i], y - r[i], x + r[i], y + r[i]], fill=255)
        x, y = P[-1]
        self.di.ellipse([x - r[-1], y - r[-1], x + r[-1], y + r[-1]], fill=255)

    def solid(self, pts, smooth=True, closed=True, jag=0.0):
        P = catmull(pts, n=10, closed=True) if smooth else np.array(pts, float)
        if jag:
            P = P + self.rng.normal(0, jag, P.shape)
        self.di.polygon([tuple(p) for p in P * self.S], fill=255)

    def blob(self, cx, cy, rx, ry, rot=0.0, rough=0.12):
        n = 14
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        rr = 1 + rough * self.rng.uniform(-1, 1, n)
        pts = [(cx + rx * rr[i] * math.cos(a[i]) * math.cos(rot) - ry * rr[i] * math.sin(a[i]) * math.sin(rot),
                cy + rx * rr[i] * math.cos(a[i]) * math.sin(rot) + ry * rr[i] * math.sin(a[i]) * math.cos(rot))
               for i in range(n)]
        self.solid(pts)

    def rosette(self, cx, cy, r, w=3.0, rot=0.0, squash=0.8):
        """Snow-leopard rosette: one fat, uneven, broken ring (sometimes split in two)."""
        a0 = self.rng.uniform(0, 2 * np.pi)
        gap = self.rng.uniform(0.7, 1.4)
        arcs = [(a0, a0 + 2 * np.pi - gap)]
        if self.rng.random() < 0.4:                       # a second break
            m = a0 + self.rng.uniform(2.2, 3.8)
            arcs = [(a0, m - 0.35), (m + 0.35, a0 + 2 * np.pi - gap)]
        c, s_ = math.cos(rot), math.sin(rot)
        for (b0, b1) in arcs:
            a = np.linspace(b0, b1, max(5, int((b1 - b0) * 4)))
            rr = r * (1 + 0.12 * self.rng.uniform(-1, 1, len(a)))
            pts = []
            for ang, rad in zip(a, rr):
                x, y = rad * math.cos(ang), squash * rad * math.sin(ang)
                pts.append((cx + x * c - y * s_, cy + x * s_ + y * c))
            self.line(pts, w=w, taper=(0.55, 0.45), wob=0.2, var=0.3)
        if self.rng.random() < 0.3:
            self.blob(cx, cy, r * 0.22, r * 0.18, rough=0.2)

    def silhouette(self, pts):
        P = catmull(pts, n=12, closed=True)
        self.df.polygon([tuple(p) for p in P * self.S], fill=255)

    def render(self, out, lilac=True, bg=None):
        ss = self.ss
        W, H = self.W // ss, self.H // ss
        # rough the ink edge: soften at supersample, re-threshold with fine noise
        ink = self.ink.filter(ImageFilter.GaussianBlur(0.9 * ss))
        a = np.asarray(ink, np.float32) / 255
        g = self.rng.random((self.H // 3 + 1, self.W // 3 + 1)).astype(np.float32)
        g = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((self.W, self.H), Image.BILINEAR),
                       np.float32) / 255
        a = np.clip((a - 0.5 - 0.16 * (g - 0.5)) * 6 + 0.5, 0, 1)
        ink = Image.fromarray((a * 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
        if self.outline is not None:
            g = 9                                           # closes small gaps between strokes
            m = self.outline.resize((W, H), Image.BILINEAR).point(lambda v: 255 if v > 90 else 0)
            m = m.filter(ImageFilter.MaxFilter(g))
            ImageDraw.floodfill(m, (0, 0), 128)
            inside = m.point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(g + 4))
            fill = inside.filter(ImageFilter.GaussianBlur(0.6))
        else:
            fill = self.fill.filter(ImageFilter.MaxFilter(5)).resize((W, H), Image.LANCZOS)
        A_ink = np.asarray(ink, np.float32) / 255
        A_fill = np.asarray(fill, np.float32) / 255 if lilac else np.zeros_like(A_ink)
        # print texture: ink is slightly uneven, the odd pinhole where it skipped
        tex = np.asarray(Image.fromarray((self.rng.random((H // 6 + 1, W // 6 + 1)) * 255).astype(np.uint8))
                         .resize((W, H), Image.BICUBIC), np.float32) / 255
        pin = self.rng.random((H, W)) < 0.0012
        A_ink = A_ink * (1 - 0.06 * tex) * np.where(pin, 0.35, 1.0)
        alpha = np.maximum(A_ink, A_fill)
        col = np.empty((H, W, 3), np.float32)
        for c in range(3):
            base = LILAC[c] * (1 - 0.025 * tex)
            col[..., c] = (PLUM[c] * A_ink + base * A_fill * (1 - A_ink)) / np.maximum(alpha, 1e-6)
        rgba = np.dstack([col, alpha * 255]).clip(0, 255).astype(np.uint8)
        im = Image.fromarray(rgba)
        bbox = im.getbbox()
        pad = 12 * self.k
        im = im.crop((max(bbox[0] - pad, 0), max(bbox[1] - pad, 0), min(bbox[2] + pad, W), min(bbox[3] + pad, H)))
        im.save(out)
        if bg:
            for name, colour in bg.items():
                b = Image.new('RGBA', im.size, colour + (255,))
                b.alpha_composite(im)
                b.convert('RGB').save(out.replace('.png', f'-on-{name}.jpg'), quality=92)
        return im


# ---------------------------------------------------------------- the animal
def tufted(rng, path, amp=(5, 11), step=(13, 24), side=1, start=0.0, lean=0.7):
    """Points along `path` with irregular pointed fur tufts on one side."""
    P = catmull(path, n=10)
    P, s = resample(P, 1.0)
    tan = np.gradient(P, axis=0)
    tan /= np.maximum(np.hypot(*tan.T), 1e-6)[:, None]
    nrm = np.c_[-tan[:, 1], tan[:, 0]] * side
    out, pos, tip = [], start, False
    while pos < s[-1]:
        i = int(np.searchsorted(s, pos))
        i = min(i, len(P) - 1)
        if tip:
            off = rng.uniform(*amp) * rng.uniform(0.5, 1.0)
            out.append(tuple(P[i] + nrm[i] * off + tan[i] * off * lean * rng.uniform(0.4, 1.0)))
        else:
            out.append(tuple(P[i] + nrm[i] * rng.uniform(-1.5, 0.5)))
        pos += rng.uniform(*step) * (0.45 if tip else 0.75)
        tip = not tip
    out.append(tuple(P[-1]))
    return out


def draw(pr: Print):
    rng = pr.rng
    OUT, MID, FINE = 6.4, 4.8, 2.8      # line weights in reference px

    def L(pts, w=MID, **kw):
        pr.line(pts, w=w, **kw)

    # ---- whole outer contour (fill), clockwise from the forehead
    pr.silhouette([
        (441, 84), (444, 62), (456, 47), (470, 58), (500, 58), (530, 58), (544, 45), (555, 58), (556, 84),
        (563, 108), (576, 145), (589, 190), (598, 235), (603, 280), (605, 318), (630, 346), (662, 370),
        (686, 390), (696, 408), (682, 420), (640, 421), (600, 416), (540, 409), (470, 405), (412, 401),
        (396, 414), (350, 426), (290, 429), (220, 428), (150, 421), (98, 411), (70, 394), (70, 375),
        (92, 360), (135, 350), (160, 333), (180, 300), (205, 262), (235, 238), (275, 229), (310, 234),
        (350, 245), (400, 244), (440, 236), (468, 214), (484, 188), (490, 168), (470, 166), (448, 163),
        (430, 150), (420, 134), (421, 116), (432, 100)])

    # ---- shadows: smooth solid shapes with tapered fur flicks along the ragged edge
    def flicks(path, side=1, lean=0.6, length=(6, 14), spacing=(6, 11), w=(12.0, 17.0)):
        P = catmull(path, n=10)
        P, sl = resample(P, 1.0)
        tan = np.gradient(P, axis=0)
        tan /= np.maximum(np.hypot(*tan.T), 1e-6)[:, None]
        nrm = np.c_[-tan[:, 1], tan[:, 0]] * side
        pos = rng.uniform(0, spacing[0])
        while pos < sl[-1] - 3:
            i = min(int(np.searchsorted(sl, pos)), len(P) - 1)
            ln = rng.uniform(*length)
            hw = rng.uniform(*w) / 2
            ld = lean * rng.uniform(0.3, 1.0)
            b0 = P[i] - tan[i] * hw - nrm[i] * 4
            b1 = P[i] + tan[i] * hw - nrm[i] * 4
            tip = P[i] + nrm[i] * ln + tan[i] * ln * ld
            m0 = (b0 * 0.45 + tip * 0.55) + tan[i] * hw * 0.25 * np.sign(ld or 1)
            m1 = (b1 * 0.45 + tip * 0.55) + tan[i] * hw * 0.25 * np.sign(ld or 1)
            pr.solid([tuple(b0), tuple(m0), tuple(tip), tuple(m1), tuple(b1)], smooth=False)
            pos += rng.uniform(*spacing)

    # neck: the dark sweep from behind the jaw down into the back
    neck_edge = [(352, 252), (395, 262), (430, 276), (452, 276), (470, 258), (492, 236), (506, 208),
                 (511, 178), (510, 150)]
    pr.solid([(500, 146), (492, 182), (478, 210), (452, 233), (412, 245), (370, 248), (348, 248)]
             + neck_edge, smooth=True)
    flicks(neck_edge, side=-1, lean=0.75, length=(13, 22), spacing=(7, 12), w=(10.0, 14.0))
    # chest-to-forelegs pocket: fur hangs down from the chest
    chest_edge = [(486, 338), (520, 328), (560, 320), (598, 322), (618, 344)]
    pr.solid(chest_edge + [(626, 354), (606, 364), (578, 370), (548, 362), (516, 354), (492, 350)])
    flicks(chest_edge, side=-1, lean=-0.5, length=(6, 13))
    # belly, under the ribs and behind the near elbow
    belly_edge = [(300, 358), (340, 352), (380, 356), (420, 364), (446, 368)]
    pr.solid(belly_edge + [(452, 392), (420, 397), (380, 393), (340, 386), (316, 376)])
    flicks(belly_edge, side=-1, lean=-0.5, length=(5, 11))
    # pocket between thigh and hind foot
    hip_edge = [(176, 348), (196, 342), (214, 354), (232, 368)]
    pr.solid(hip_edge + [(210, 375), (186, 378), (168, 377)])
    flicks(hip_edge, side=-1, lean=-0.4, length=(4, 9), spacing=(6, 10), w=(9.0, 12.0))

    # ---- head
    # ears: rounded, the inner ear a dark wedge low in the ear
    L([(441, 86), (444, 66), (450, 53), (457, 47), (465, 52), (471, 62)], w=OUT, taper=(0.4, 0.8))
    L([(470, 60), (500, 57), (528, 60)], w=OUT, taper=(0.8, 0.8))
    L([(527, 61), (535, 50), (544, 45), (552, 50), (556, 64), (556, 86)], w=OUT, taper=(0.8, 0.9))
    pr.solid([(449, 70), (453, 59), (458, 55), (462, 61), (461, 70)])
    pr.solid([(536, 64), (541, 56), (547, 53), (550, 60), (548, 70)])
    # brow, nose bridge, short muzzle, chin
    L([(441, 84), (435, 98), (425, 111), (420, 124), (422, 138), (430, 149), (440, 158), (452, 163),
       (468, 164), (484, 159), (496, 150)], w=OUT, taper=(0.8, 0.8))
    pr.solid([(418, 118), (428, 114), (435, 121), (430, 131), (420, 130)])            # nose
    L([(429, 132), (432, 141)], w=FINE, taper=(0.5, 0.5))                              # philtrum
    L([(432, 145), (446, 151), (462, 150), (476, 144), (488, 136)], w=4.0, taper=(0.5, 0.35))  # smile
    L([(484, 140), (492, 140)], w=FINE, taper=(0.4, 0.4))
    L([(454, 105), (463, 99), (475, 99), (484, 104)], w=4.2, taper=(0.35, 0.3))       # closed eye
    L([(485, 104), (491, 99)], w=2.4, taper=(0.6, 0.3))                               # lash flick
    L([(452, 88), (464, 84), (476, 85)], w=FINE, taper=(0.3, 0.4))                     # brow
    L([(498, 118), (506, 130), (508, 146)], w=FINE, taper=(0.4, 0.4))                  # cheek fold
    for (x, y) in [(441, 133), (448, 136), (444, 126)]:                                # whisker dots
        pr.blob(x, y, 1.4, 1.3, rough=0.2)

    # ---- body outline
    # down the throat and chest to the far foreleg
    L([(556, 84), (562, 108), (575, 146), (588, 190), (597, 235), (602, 280), (604, 318), (614, 336),
       (638, 354), (664, 374), (684, 392)], w=OUT, taper=(0.9, 0.6))
    # neck (back edge) running into the spine
    L([(498, 146), (490, 180), (478, 208), (456, 230), (424, 242), (392, 246), (356, 247), (330, 242),
       (308, 234)], w=OUT, taper=(0.5, 0.8))
    # haunch round into the tail and along the front to its tip
    L([(312, 235), (282, 228), (252, 231), (226, 242), (206, 261), (190, 285), (176, 310), (160, 333),
       (138, 348), (108, 357), (82, 367), (69, 382), (73, 398), (94, 410), (132, 418), (184, 424),
       (244, 428), (302, 427), (352, 423), (386, 414), (404, 403), (410, 392)], w=OUT, taper=(0.8, 0.3))
    # thigh front
    L([(314, 240), (323, 268), (322, 302), (311, 332), (292, 352), (266, 366)], w=MID, taper=(0.3, 0.4))
    # hind leg top edge, into a tucked paw
    L([(124, 383), (150, 380), (190, 377), (250, 376), (288, 372)], w=MID, taper=(0.3, 0.8))
    L([(286, 373), (292, 364), (304, 359), (318, 359), (331, 365), (339, 376), (338, 388), (326, 394),
       (306, 395)], w=MID, taper=(0.8, 0.5))
    for (x0, y0, x1, y1) in [(306, 372, 304, 388), (320, 370, 320, 388)]:
        L([(x0, y0), (x1, y1)], w=FINE, taper=(0.5, 0.5))
    # hind leg underside = tail's upper edge
    L([(102, 390), (150, 394), (230, 397), (300, 397), (360, 395), (396, 396)], w=MID, taper=(0.4, 0.5))
    # shoulder / elbow
    L([(452, 286), (446, 318), (446, 350), (452, 376), (466, 394)], w=MID, taper=(0.3, 0.5))
    # near foreleg: top edge, underside, rounded paw
    L([(496, 349), (536, 360), (574, 376), (600, 389)], w=MID, taper=(0.4, 0.8))
    L([(598, 388), (614, 392), (632, 393), (646, 400), (650, 412), (640, 420), (620, 418)],
      w=MID, taper=(0.8, 0.5))
    L([(414, 401), (470, 405), (540, 409), (596, 414), (624, 418)], w=OUT, taper=(0.5, 0.6))
    for (x0, y0, x1, y1) in [(614, 402, 612, 416), (628, 401, 628, 417)]:
        L([(x0, y0), (x1, y1)], w=FINE, taper=(0.5, 0.5))
    # far paw, a little ahead and above
    L([(682, 390), (692, 398), (696, 410), (686, 420), (666, 421), (650, 418)], w=OUT, taper=(0.8, 0.5))
    for (x0, y0, x1, y1) in [(668, 404, 667, 419), (682, 402, 682, 418)]:
        L([(x0, y0), (x1, y1)], w=FINE, taper=(0.5, 0.5))
    # chest ruff: a few hanging tufts on the light chest
    for (x0, y0, x1, y1) in [(574, 296, 580, 312), (586, 300, 590, 318)]:
        L([(x0, y0), (x1, y1)], w=FINE, taper=(0.7, 0.2))

    pr.outline = pr.ink.copy()

    # ---- spots: sample free space inside the coat, motif by region
    sil = pr.fill.resize((768, 486), Image.BILINEAR)
    inkm = pr.ink.resize((768, 486), Image.BILINEAR).filter(ImageFilter.MaxFilter(19))
    free = (np.asarray(sil) > 200) & (np.asarray(inkm) < 20)
    ys, xs = np.nonzero(free)
    order = rng.permutation(len(xs))

    def kind(x, y):
        if y < 172 and x > 410:
            return 'head'
        if y > 398:
            return 'tail'
        if 362 < y <= 398 and x < 345:
            return 'hindleg'
        if x > 480 and y > 330:
            return 'foreleg'
        if x > 470:
            return 'chest'
        return 'body'

    spec = {  # min gap, spot radius range, rosette chance
        'head': (17, (3.0, 4.0), 0.0),
        'chest': (28, (7.0, 10.0), 0.45),
        'body': (33, (9.0, 12.5), 0.6),
        'foreleg': (19, (4.0, 5.4), 0.0),
        'hindleg': (18, (3.6, 4.4), 0.0),
        'tail': (24, (6.0, 8.0), 0.35),
    }
    pts = []
    for i in order:
        x, y = float(xs[i]), float(ys[i])
        kd = kind(x, y)
        gap, (r0, r1), p_ros = spec[kd]
        if any((x - px) ** 2 + (y - py) ** 2 < (0.5 * (gap + pg)) ** 2 for px, py, pg in pts):
            continue
        r = rng.uniform(r0, r1)
        if kd == 'tail':
            r = min(r, 7.0)
        pts.append((x, y, gap))
        rot = rng.uniform(-0.7, 0.7)
        if rng.random() < p_ros and r > 6.5:
            pr.rosette(x, y, r * 0.72, w=max(3.6, r * 0.4), rot=rot)
        else:
            pr.blob(x, y, r * 0.66, r * 0.54, rot=rot, rough=0.16)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out', nargs='?', default='snow-leopard-recline.png')
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--k', type=int, default=3)
    a = ap.parse_args()
    pr = Print(k=a.k, seed=a.seed)
    draw(pr)
    pr.render(a.out, bg={'lilac': LILAC, 'white': (250, 248, 244)})


if __name__ == '__main__':
    main()
