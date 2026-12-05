# A fast, scribbled title write-on — the options

Question (2026-12-05): the overture's title ("FIELD NOTES FROM" / "AFGHANISTAN", Tegaki 1.1.0 + Kalam) reads as
letters appearing one after another. The owner wants a **scribble-style write-on** instead: a real hand writing fast
and loosely, with one continuous pen motion. What can do that on a static, vanilla-JS page, and which options should we
prototype side by side?

Legend: **[src]** = stated by the linked primary source. **[code]** = read in this repo or in the library's source.
**[est]** = my estimate, to be checked in the spike.

---

## 1. Why the current title reads as "letters popping"

**What Tegaki does.** Its generator takes each glyph's *outline*, cuts it into faces and runs medial-axis and
straight-skeleton steps to get centerline strokes. It orders them "top-to-bottom, left-to-right … dots last" and
times each one from a fixed drawing speed. [code] [pipeline.ts](https://github.com/KurtGokhan/tegaki/blob/main/packages/generator/src/geometry/pipeline.ts),
[ordering.ts](https://github.com/KurtGokhan/tegaki/blob/main/packages/generator/src/geometry/ordering.ts).
- A stroke lasts `length / DRAWING_SPEED` (3000 font units/s), with a fixed `STROKE_PAUSE` of 0.15 s between strokes.
  [code] [constants.ts](https://github.com/KurtGokhan/tegaki/blob/main/packages/generator/src/constants.ts)
- At run time, glyphs are queued one after another: a stroke runs for its glyph's slot, then `glyphGap`, then the next
  glyph. [code] `Scheduler.flushGroup`, `vendor/tegaki-1.1.0/render-elements-h_jOHgVR.mjs` ~l.2730
- Progress along a stroke is its **arc-length fraction** (`t = cumLen / totalLen`), warped by one global
  `strokeEasing`. Speed along a stroke never depends on the shape: there is no slowing at curves.
  [code] same file ~l.1017, `strokeProgressAt` ~l.913

**What our settings do with that** (computed from `fonts/hand/kalam.json` and `OVERTURE_DEFAULTS`):
- The title has **50 strokes** with ~18 s of built-in drawing time. That time is squeezed into `titleSeconds − 0.2 = 2.2 s`,
  so the engine runs at **×8.3**. On average a stroke gets **~32 ms on screen, about 2 frames at 60 Hz**. [code]
- With `easing: 'expo'` (1 − 2^(−10t)), 88 % of a stroke is drawn in the first 30 % of its slot. So each stroke
  appears **in about one frame**, and then nothing moves until the next stroke. About 28 % of the time is pauses between strokes.
  The eye sees ~23 separate "stamps" a second: that is the "letters popping". [code]
- The pen also has to **start at full speed** (expo has its peak velocity at t = 0), which no hand does (§3). And while
  the pen is lifted nothing moves, because Tegaki draws no air travel between strokes.
- Kalam is an upright print face, and the title is **all capitals**. Capitals are not joined even in real handwriting. So
  "continuous motion" must come from rhythm: overlap, short pen-up times and no dead stops. It cannot come from joined letters
  unless the title is written in cursive lowercase ("Afghanistan"), which is the owner's call.

Note: CLAUDE.md records the decision "real pen strokes via Tegaki, not masks". Every option below keeps real pen
strokes. Options B and C replace Tegaki **for the title only**. The mask-over-a-scan technique (§4) would break that
decision, so it is not recommended.

---

## 2. Techniques and libraries

### 2.1 Single-line ("stroke") fonts
These fonts store the pen path itself rather than an outline, so you don't need a skeleton.
- **Hershey fonts**: 1960s plotter fonts by A. V. Hershey (US National Bureau of Standards). They can be used "by anyone
  for any purpose" as long as the acknowledgements ship with them. "Hershey Script 1-stroke" is a joined script. [src]
  metadata in [HersheyScript1.svg](https://gitlab.com/oskay/svg-fonts/-/raw/master/fonts/Hershey/HersheyScript1.svg).
  It is **already in the repo** as a Tegaki bundle (`fonts/hand/hershey-script.json`, 99 KB / 16 KB gz). [code]
- **EMS fonts** (Evil Mad Scientist / Sheldon B. Michaels) are single-line derivatives of OFL Google Fonts, in SVG-font format.
  [src] [svg-fonts README](https://gitlab.com/oskay/svg-fonts). EMS Allure is already bundled. The interesting casual
  *print* hands, which match our capitals, are **EMS Casual Hand** (from Covered By Your Grace), **EMS Tech** (Architects
  Daughter), **EMS Pancakes** (Short Stack), **EMS Neato** (Bad Script) and **EMS Delight** (Delius). All are OFL 1.1 [src]
  (metadata in each SVG file, e.g. [EMSCasualHand.svg](https://gitlab.com/oskay/svg-fonts/-/raw/master/fonts/EMS/EMSCasualHand.svg)).
  Each is 44–68 KB raw / 12–17 KB gz for the full set. [code: measured]
  Tegaki ships only Allure and Hershey Script. Any other EMS font needs a small converter (SVG `<glyph d>` →
  Tegaki `glyphData {w, t, s:[{p:[[x,y,w]], d, a}]}`; SVG fonts are y-up). [code/est]
- **Relief SingleLine**: an OFL single-line **geometric sans** for CNC and plotters (OTF-SVG, SVG font, TTF).
  [src] [repo](https://github.com/isdat-type/Relief-SingleLine). Well made, but it isn't a hand, so it doesn't fit here.

### 2.2 Skeletonising outline fonts
A thinning algorithm reduces a glyph to a centerline, e.g. Zhang & Suen,
["A fast parallel algorithm for thinning digital patterns", CACM 1984](https://doi.org/10.1145/357994.358023)
([scikit-image demo](https://scikit-image.org/docs/stable/auto_examples/edges/plot_skeleton.html)). AutoTrace can do this
from the command line (`autotrace -centerline`, GPL-2.0) [src] [autotrace](https://github.com/autotrace/autotrace).
**Tegaki already does this, better** (vector medial axis + straight skeleton, §1), so there's nothing to gain here. A skeleton
of a print font still gives tidy, font-perfect strokes, which are not loose ones.

### 2.3 SVG `stroke-dashoffset` write-on
Set the dash and the gap to the path length, then animate the offset to 0
[src] [Jake Archibald, 2013](https://jakearchibald.com/2013/animated-line-drawing-svg/). `pathLength="1"` normalises
the length [src] [SVG 2](https://www.w3.org/TR/SVG2/paths.html#PathLengthAttribute). GSAP's DrawSVG "control[s] the
stroke-dashoffset and stroke-dasharray" [src] [docs](https://gsap.com/docs/v3/Plugins/DrawSVGPlugin/). GSAP is now
free but under its own "Standard No Charge" licence, not OSS [src] [licensing](https://gsap.com/licensing/).
Anime.js has `svg.createDrawable` with a `draw: '0 1'` property [src] [docs](https://animejs.com/documentation/svg/createdrawable)
(MIT, 45 KB gz for the whole bundle [code: measured]).
**Limits:** a dash has one width, so there's no pressure or taper. Speed along a path is whatever the easing says. Text outlines
don't work; you need open single-line paths. It is a renderer, not a source of human motion.

### 2.4 Vara.js
MIT, v1.4.1, **10.6 KB / 3.5 KB gz** [src] [repo](https://github.com/akzhy/Vara) [code: measured]. Its fonts
(Satisfy, Pacifico, Parisienne, Shadows Into Light, ~27–32 KB JSON each) are single-line paths **traced by hand in
Inkscape** over a font [src] [creating fonts](https://vara.akzhy.com/creating-fonts/). Under the hood it is exactly 2.4:
`strokeDasharray = getTotalLength()`, then the offset is animated [code: vara.min.js]. You get a fixed `duration` per
text, uniform stroke width, and no pressure. The fonts are cursive lowercase. This does not improve on Tegaki for us.

### 2.5 Lottie / After Effects "write-on"
An animator draws the write-on in AE (Trim Paths or mask strokes) and Bodymovin exports JSON [src]
[lottie-web](https://github.com/airbnb/lottie-web) (MIT). Trim Path is supported on web SVG and canvas [src]
[supported-features.md](https://github.com/airbnb/lottie/blob/master/supported-features.md).
`lottie_light.min.js` is **168 KB / 46 KB gz** [code: measured]. Use the *light* build: the full SVG build contains `eval(` (for
expressions) [code], and our CSP has no `'unsafe-eval'`. The motion is only as human as the animator's keyframes, and you
need AE plus an animator. That's overkill for one title.

### 2.6 Recording a real hand (Pointer Events)
`PointerEvent.pressure` is 0–1 and Baseline-wide; a mouse reports a flat 0.5 [src]
[MDN pressure](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/pressure). `getCoalescedEvents()`
recovers the full-rate samples that the browser merged into one `pointermove`, which is what drawing apps need. It is
"not Baseline" and secure-context only, so add a fallback [src]
[MDN](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents).
A one-file capture page (`touch-action:none`; on `pointerdown/move/up` store `[x, y, pressure, t]` per sample and a
stroke break on `pointerup`; download as JSON) runs on an iPad with Apple Pencil in Safari, or on a Wacom tablet.
The title is ~2–3 s of pen time, so a few hundred samples, **~5–20 KB JSON** before simplification [est].
Replay is just "draw every sample with `t ≤ now`". That fits the overture's "everything is a function of one clock"
rule exactly. You get the **real** velocity profile, pen lifts, overshoot, wobble and slant for free. Scaling time
uniformly (e.g. ×0.8) keeps the shape of the profile.

### 2.7 Variable-width ink: perfect-freehand
MIT, v1.2.3, **4.5 KB / 2.0 KB gz** [src] [repo](https://github.com/steveruizok/perfect-freehand) [code: measured].
`getStroke(points, {size, thinning, smoothing, streamline, simulatePressure, start:{taper}, end:{taper}})` returns an
outline polygon that you fill on canvas (`Path2D`) or in SVG. Real pressure goes in as the third number when you set
`simulatePressure:false`. By default it simulates pressure from the distance between points [src], so when samples are
**equally spaced in time**, faster means thinner, as with a real pen. This is the renderer for options B and C.

### 2.8 rough.js and lazy-brush (support only)
- **rough.js**: MIT, "<9 kB", sketchy lines, curves and SVG paths on canvas or SVG [src]
  [repo](https://github.com/rough-stuff/rough) (27.7 KB / 8.9 KB gz [code: measured]). It draws shapes sketchily rather than
  writing over time, so it doesn't help with the motion. It could add a doubled-line "loose" look, but that would clash
  with the pencil map.
- **lazy-brush**: MIT, ~3 KB / 1 KB gz. The brush only follows the pointer once the pointer leaves a "lazy radius",
  which makes even mouse strokes smooth [src] [repo](https://github.com/dulnan/lazy-brush) [code: measured].
  It only matters if the recording in §2.6 is made **with a mouse or trackpad** and comes out jittery.

### 2.9 Handwriting synthesis (RNN)
Graves (2013) trained an LSTM on *online* handwriting (pen trajectories). Conditioned on text, it produces "cursive
handwriting in a wide variety of styles" [src] [arXiv:1308.0850](https://arxiv.org/abs/1308.0850).
[sjvasquez/handwriting-synthesis](https://github.com/sjvasquez/handwriting-synthesis) re-implements it: a pretrained
model, "biasing controls the neatness … priming controls the style", TensorFlow 1.6, SVG output only [src].
**There is no licence file** (GitHub API `license: null`), and without one "no one may reproduce, distribute, or create
derivative works" [src] [GitHub docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).
Its web demo now redirects to [calligrapher.ai](https://www.calligrapher.ai/), which draws generated pen trajectories live
on a canvas with Speed / Legibility / Style controls. It fetches a ~2.6 MB weights file (`/d.bin`) [code: page source].
**Use it as a reference for how fast loose cursive *moves*, not as a dependency.**

---

## 3. What makes a write-on read as a human hand

- **Each stroke starts and ends at rest; velocity is a bell.** The minimum-jerk model predicts "approximately straight
  [paths] with bell-shaped tangential velocity profiles … at points of high curvature, the tangential velocity is
  reduced" [src] [Flash & Hogan 1985](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985) (abstract on
  [PubMed 4020415](https://pubmed.ncbi.nlm.nih.gov/4020415/)). The position curve is s(τ) = 10τ³ − 15τ⁴ + 6τ⁵.
  Our `expo` easing, with its peak speed at τ = 0, is the opposite.
- **The bell is asymmetric (lognormal) in fast strokes.** Plamondon's kinematic theory: the neuromuscular systems
  have "a log-normal impulse response", and the delta-lognormal law "can reproduce almost perfectly the complete velocity
  patterns" [src] [Plamondon 1995](https://doi.org/10.1007/BF00202785) ([PubMed](https://pubmed.ncbi.nlm.nih.gov/7748959/)).
  The **sigma-lognormal** model writes handwriting as overlapping lognormal strokes. The overlap is what makes
  cursive continuous: the next stroke starts before the last one has stopped [src]
  [Plamondon & Djioua 2006](https://doi.org/10.1016/j.humov.2006.07.004) ([PubMed](https://pubmed.ncbi.nlm.nih.gov/17023083/)).
  In practice that means a fast rise, a longer tail, and the next stroke beginning in the tail.
- **The pen slows in curves (the two-thirds power law).** Angular velocity A = K·C^(2/3), equivalently tangential speed
  V = K·C^(−1/3) (C = curvature) [src] [Lacquaniti, Terzuolo & Viviani 1983](https://doi.org/10.1016/0001-6918(83)90027-6).
  It falls out of minimum jerk for the speed–curvature relation [src]
  [Viviani & Flash 1995](https://doi.org/10.1037/0096-1523.21.1.32) ([PubMed](https://pubmed.ncbi.nlm.nih.gov/7707032/)).
  So the pen is fast along the straight stems of A, F, H, N and almost stops at the bowl of G and the turns of S.
  Tegaki's constant arc-length speed hides exactly this.
- **Pen lifts take time, and the hand keeps moving.** Between strokes the pen travels through the air for roughly the
  same kind of bell-shaped movement. The ink stops but the *rhythm* doesn't. Fixed silent gaps (0.15 s stroke pause, `glyphGap`) are what
  read as "next letter, please". [craft]
- **Fast hands are sloppy in specific ways** [craft; visible in any recording and in calligrapher.ai at low legibility]:
  - overshoot at stroke ends (a flick or hook as the pen lifts),
  - corners rounded off,
  - crossbars that miss their stems,
  - letters drifting off the baseline and growing or shrinking along the word,
  - strokes overlapping in time.
- **Ink pools where the pen is slow:** a darker, wider dot at landings and at sharp turns, and thin fast strokes. perfect-freehand's
  simulated pressure (thinner when samples are far apart) gives this for free when the samples are time-uniform. [src §2.7 + craft]
- **Speed.** A *fast scribble* is fast in the stems and slows hard in curves; *careful lettering* is slow everywhere.
  At the current 2.2 s, the problem is not the total time. The problem is that the time goes into pauses and one-frame strokes instead of visible motion.
  A good test: each stroke should be visibly *moving* for ≥ 5–6 frames (~100 ms) [est].

---

## 4. Examples that can be verified, and how they were built

- **Tegaki** ([tegaki.ink](https://tegaki.ink), MIT): any font becomes centerline strokes "with its real width, in
  natural stroke order" [src]. Its look is careful lettering, not a scribble.
- **Vara.js demo** ([vara.akzhy.com](https://vara.akzhy.com)): single-line JSON traced by hand, written with dashoffset [src/code].
- **"Apple Hello Effect" component** ([shadcn.io](https://www.shadcn.io/components/apple-hello-effect)), a recreation
  of Apple's cursive "hello": "Each pen stroke is one path with `pathLength` set to 1". Each path "sets its own delay,
  duration and easing" from a hand-tuned per-stroke table; SVG and CSS only [src]. The lesson: the fluent feel
  comes from **hand-authored per-stroke timing**, not from the renderer.
- **calligrapher.ai** (by the author of sjvasquez/handwriting-synthesis): generated trajectories drawn live, with a
  speed slider [src/code]. The best freely visible reference for "fast, loose, continuous".
- **Ashley Kolodziej, "Lessons learned trying to animate handwritten letters in SVG" (2016)**
  ([post](https://gatsby-ashleykolodziej.netlify.app/blog/2016-02-13-lessons-learned-trying-to-animate-handwritten-letters-in-svg)):
  plain traced SVG strokes looked "very dead, very not-handwritten". She revealed a **scan of real handwriting**
  with animated mask strokes instead [src]. That conflicts with our "real strokes, not masks" decision, but it supports
  the main conclusion: **real handwriting is what reads as real.**

---

## 5. Sizes and licences at a glance

| Thing | Licence | Size (raw / gzip) |
|---|---|---|
| Tegaki 1.1.0 (vendored, core + renderer + features) | MIT | 282 KB / 88 KB [measured] |
| Kalam bundle + subset (current title) | OFL 1.1 | 69 KB + 20 KB / 28 KB + 14 KB |
| Hershey Script bundle (in repo) | Hershey notice | 99 KB / 16 KB |
| EMS Casual Hand / Tech / Pancakes (SVG font) | OFL 1.1 | 44–49 KB / 12–13 KB |
| Relief SingleLine (SVG font) | OFL 1.1 | 172 KB |
| perfect-freehand 1.2.3 | MIT | 4.5 KB / 2.0 KB |
| lazy-brush 2.0.2 | MIT | 3.0 KB / 0.9 KB |
| rough.js 4.6.6 | MIT | 27.7 KB / 8.9 KB |
| Vara.js 1.4.1 (+ ~27–32 KB per font) | MIT (fonts: Apache/OFL) | 10.6 KB / 3.5 KB |
| lottie-web 5.13 `lottie_light` | MIT | 168 KB / 46 KB |
| anime.js 5 (ESM bundle) | MIT | 131 KB / 45 KB |
| GSAP + DrawSVG | GSAP "No Charge" licence (not OSS) | — |
| handwriting-synthesis / calligrapher.ai model | **none** (all rights reserved) | ~2.6 MB weights |
| A recorded title (JSON) | ours | ~5–20 KB [est] |

---

## 6. Recommendation: what to put side by side in a spike page

Build `spike/scribble.html`: one stage that plays three title writers with the same ink colour, size and scrub clock as
the overture, plus a "speed" knob. All three render into a `<canvas>` inside `.ov-kicker` / `.ov-name`, so the
overture's title eraser (which snapshots `.ov-kicker canvas, .ov-name canvas`) keeps working unchanged. [code]

**1. B — Replay a recorded hand (best bet; replaces Tegaki for the title).**
Add a tiny capture page (§2.6): the owner writes "FIELD NOTES FROM / AFGHANISTAN" fast on an iPad with a Pencil 10–20
times, and we keep the best take. Replay it from the clock, cache finished strokes to an offscreen canvas, and render the live
stroke with perfect-freehand (2 KB gz) using real pressure. It is the only option where the velocity profile, curve slow-downs,
pen-lift rhythm, overshoot and looseness are all *true* rather than modelled, and it's the owner's own hand (fitting for
a personal diary). Risks: it needs a tablet session, and a fixed take is the same on every visit (which is arguably right for
a title). If recorded with a mouse, smooth it with lazy-brush.
*Partial-reuse variant:* encode the take as a one-glyph Tegaki bundle (each stroke `p:[[x,y,pressure·w]]`, `d` = its
start time, `a` = its duration). That keeps Tegaki's taper/boil/glow and the real stroke *timing*, but within a stroke
the speed goes back to uniform arc-length (§1). It's worth a toggle in the spike.

**2. C — A "pen simulator" over single-line strokes (reuses Tegaki's data, replaces its timing and renderer).**
Take the centerlines from a Tegaki bundle (Kalam, or a converted EMS Casual Hand, or the bundled Hershey Script) and
run them as one continuous pen:
- give each stroke a lognormal or minimum-jerk speed envelope, multiplied by V ∝ C^(−1/3) along it (§3);
- add invisible bell-shaped air travel to the next stroke, which starts ~30–50 % before the last one ends;
- add small seeded overshoot, jitter, baseline drift and size drift;
- sample at fixed time steps and render with perfect-freehand's simulated pressure (fast = thin, slow = pooled).

It works for any text and gives a different hand each visit if wanted. It is a few hundred lines of code, and it needs tuning to avoid a
"robotic" look. It is the fallback if no tablet take satisfies the owner, and the route to take if other titles are ever needed.

**3. A — Tegaki retuned (control, costs almost nothing; keeps Tegaki).**
Leave the engine as it is and change only the settings:
- `strokeEasing` = minimum-jerk 10τ³−15τ⁴+6τ⁵ (or a lognormal CDF) instead of `expo`;
- `overlap` 0.4–0.6 (Tegaki's `stagger.advance`);
- `glyphGap` ≈ 0, plus a plugin `timing` that shortens the 0.15 s in-glyph stroke pause;
- `titleSeconds` up to ~3–3.5 s so strokes move for ≥ 100 ms;
- try the bundled single-line fonts (Hershey Script, EMS Allure) next to Kalam.

This will look smoother and more fluent, but it stays uniform-speed tidy lettering. It answers "was it only the tuning?" before
anything is replaced.

**Not worth prototyping:**
- Vara.js and a hand-rolled dashoffset version: both are the same constant-speed renderer as A, minus pressure.
- Lottie/AE: it needs an animator plus 46 KB, and the motion would still be keyframed.
- RNN synthesis: no licence, and it writes cursive lowercase (use calligrapher.ai only as a motion reference).
- rough.js: wrong look.
- Mask reveal over a scan: it contradicts the "real strokes, not masks" decision.

**Ranking:** B > C > A for the likely result. Build A first, since it takes an hour and is the baseline that B and C must beat.
Then build B (the owner records a take), and C only if B's takes disappoint or the text needs to vary.
