# Clouds the camera sinks through: research and the spike

Question (2026-12-12). After the folded letter has folded, the camera turns down onto the map, which is flat paper with
only its outline until the camera lands. In that shot, the user wants the camera to pass down through layers of cloud
before it lands: "the paper floating in the sky with clouds beneath it, and when the paper refolds and camera pans
downwards, we will then move the camera down pass those layers and layers of soft clouds". The clouds should be subtle
but beautifully rendered, soft and delicate. Reference: https://mont-fort.com/ (the user's screen recording, 2026-12-12).

The spike is `spike/cloud-descent.html` (the fold flight as it is, with a clouds panel added). The module is
`js/map3d/clouds.js`.

---

## 1. What mont-fort.com actually does (read from its shipped code)

Two passes read the bundle (`_astro/App.*.js`), its GLSL and its `.glb` scenes. The site is by Immersive Garden
([Awwwards Site of the Day, 23 June 2025](https://www.awwwards.com/sites/montfort)). Stack: Astro, plain **three.js**,
GSAP ScrollTrigger and Lenis smooth scroll. **No post-processing.** The renderer runs with `antialias: false`, DPR is
capped at 2, and the god-rays are drawn inside the cloud shader.

- **It is not volumetric.** Each cloud bank is a **huge flat quad** made in Blender (`Foreground` 3 instances,
  `Middleground` 6, `CloudSea` 4, `SparseClouds` 1). The quads are hundreds of units across, at different depths below
  the camera, and are drawn as instanced meshes with `depthTest: false`, `depthWrite: false` and a fixed `renderOrder`
  set in Blender. There are about 4 cloud draw calls in all.
- **Shapes come from thresholded, warped noise textures.** There are no fBm loops and no photographs. Two small
  greyscale tiling textures (a 256² value noise and a 512² Perlin) are sampled 5–8 times per pixel at different scales
  and drift speeds. They bend the card's UV, and one `smoothstep` cuts a soft, billowy edge out of the result:
  `dUv.y += .3*(noise(uv*.2 + drift*t) - .5); … clouds = smoothstep(.9 - .1*softness, .7, dUv.y)`. The softness is
  itself noise-modulated. Four more smoothsteps feather the card's own borders, so no card edge ever shows.
- **No lighting.** The colour is two flat colours, `mix(grey-blue, near-white, cloudDarkness)`, tinted per chapter.
  The volume you think you see comes entirely from several feathered layers at different depths sliding past each other
  (parallax).
- **No near-fade by distance.** A card fades only as it turns edge-on (`smoothstep(.88, .96, viewNormal.z)`), and
  through per-chapter uniforms.
- **The parting is a screen-space dissolve.** One full-screen layer computes
  `opening = smoothstep(.2, 1., .9*length(screenUv - .5) + .3*noiseEdge + chapterTerm)`: a round hole with a ragged
  noise edge, growing from the middle of the screen as the scroll uniform `uChapter` runs 2.8 → 3.5. At the same time
  the noise is "dezoomed" and the thresholds rise, so the puffs thin out. The globe sits behind the layer, and the
  camera never actually flies through the cloud.
- **Camera.** FOV 55°. Position and look-at follow Blender-drawn polylines turned into `CatmullRomCurve3`. Each page
  section owns a paused GSAP timeline that the scroll scrubs. A lerped mouse offset adds a little parallax, and a 512²
  ping-pong render target of the cursor's trail swirls the clouds' UVs.

**What to take from it:** the beauty is art direction, not expensive rendering. It comes from a few large soft noise
layers with real depth between them, a palette of only two colours, slow drift, and a hole that opens by moving a
*threshold* (the edges stay crisp while it grows) rather than by fading opacity.

## 2. The ways to draw clouds in a browser, and what each means for us

Costs below are from the spike, measured as the frame rate on this Mac (Apple-silicon GPU, headless Chrome, 1200×720,
the map's DoF buffer at 1.35× DPR). All six options held 60 fps. Treat that as "fits", not as a millisecond budget.

| Family | How it works | Flying *through* it | Fit for a paper map |
|---|---|---|---|
| **Feathered noise cards / sheets** (mont-fort; Awwwards Annual Awards 2021's "four layers moving at different speeds") | big transparent planes, a noise threshold per pixel | sheets must fade as the camera nears and crosses them, or their edge shows as a line | good: flat, paper-like, cheap; stylise the rims and grain |
| **Billboard puffs** ([mrdoob's Clouds](https://mrdoob.com/lab/javascript/webgl/clouds/): 8,000 merged sprites pre-sorted along the flight; [drei `<Clouds>`](https://github.com/pmndrs/drei/blob/master/src/core/Cloud.tsx): instanced, sorted every frame) | camera-facing soft sprites | the most parallax; sprites near the camera are huge and expensive; drei's near-fade has a step (a pop) | weak unless the sprite is truly painted: procedural puffs read as cotton balls |
| **Ray-marched volume** ([iq](https://www.shadertoy.com/view/XslGRr), [Horizon Zero Dawn / Nubis](https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf), [Maxime Heckel](https://blog.maximeheckel.com/posts/real-time-cloudscapes-with-volumetric-raymarching/), [three.js `webgl_volume_cloud`](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_volume_cloud.html)) | march a 3D density field per pixel, light toward the sun, Beer's law | a camera *inside* the cloud is physically right (it whites out): the truest pass-through | the most beautiful light, but photoreal by nature; needs half resolution and jitter; can be stylised (bands, hatching, inked rims) |
| **Full-screen pass + dissolve** (mont-fort's opening; [Active Theory](https://medium.com/active-theory/the-harmonic-state-9aee2ebda24f) rendered clouds into a small target and upsampled) | clouds in their own render target, composited | bounds the cost; the reveal is a threshold | a tool, used here for the volume and the opening |
| **Stylised** (watercolour: [Bousseau 2006](https://hal.science/inria-00510223), [Montesdeoca 2016/17](https://diglib.eg.org/handle/10.2312/npar2017a02); hatching: [Praun 2001](https://gfx.cs.princeton.edu/proj/hatching/hatching.pdf), [Codrops 2026](https://tympanus.net/codrops/2026/12/03/procedural-organic-texture/); [Ghibli clouds](https://80.lv/articles/tutorial-creating-ghibli-style-clouds-in-blender/)) | edge darkening (pigment pools at the rim), granulation (pigment settles in the paper's valleys), hatched shade | the same problems as the family underneath | the bridge to "hand-made, never clinical" |

[@takram/three-clouds](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md) is Earth-scale and photoreal,
with altitudes in metres above the ellipsoid. It is the wrong tool for a tabletop.

**A cultural lead, not built yet:** Persian and Timurid book art (Herat) took the Chinese **cloud-band (chi)** motif
into its illumination, and old map cartouches draw clouds with scalloped outlines and parallel hatching. Engraved
cloud bands in the frame's ink would be the most "this site" of all. That calls for a primary source first (the lead is
[Necipoğlu, *Ars Orientalis*](https://journals.publishing.umich.edu/ars/article/id/9312/print/)), as the frame did.

## 3. The craft of flying through (the problems, and what the spike does about them)

- **One field, many renderings.** Every option reads the same tiling 64³ noise volume, built in the page in about
  0.2 s, in slices: R = gradient-noise fBm (wispy), G = inverted Worley fBm (billowy). "Wispy ↔ billowy" mixes them,
  "Cover" sets the threshold, and "Torn edges" lets a finer octave eat the rim. The options differ only in how the
  field is drawn, so they can be compared fairly.
- **Never show a plane's edge.** Every layer fades as the camera nears it ("Gone when this near" → "Whole from"), and a
  sheet also fades as the camera crosses its height ("Fade at its height"). The sheets are re-centred under the camera
  every frame, so the deck has no border. Far off, everything melts into the sky colour.
- **Haze is the enemy.** The user rejected haze over the letter ("too much"). The first spike frames had soft,
  half-transparent clouds, and they read exactly as fog. Three things turned that round:
  - **density:** the clouds became opaque where they are cloud and clear where they aren't;
  - **clear air between the layers:** the volume is cut into `layers` strata, flat-bottomed and rounded on top, so the
    camera passes distinct decks instead of wading through one thick fog;
  - **a short near-fade.**
  The one moment that still reads as a veil is the half-second the camera spends *inside* the lowest deck outside the
  opening. That is the physical "pass through"; its length is a knob ("Opens at", "Its size", "Top layer opens").
- **Open by threshold, not by opacity.** The hole grows from the landing point with a ragged noise edge. It eats the
  thin parts of the cloud first, so the rims stay crisp while it opens. The lowest deck opens fully and the upper ones
  only partly ("Top layer opens" 0.3), so the camera still passes through the upper decks and looks down into the
  opening.
- **Sorting.** Horizontal sheets are sorted every frame by how far their height is from the camera's (for horizontal
  planes that is back to front). Puffs are sorted back to front each frame (900 of them, cheap). The volume needs no
  sort.
- **Light.**
  - *Sheets:* a two-sample derivative toward the sun (brighter where the cloud thickens toward the light), the lower
    sheets a little darker, and the sheet above casting onto the one below.
  - *Volume:* four light steps toward the sun with Beer's law; grey bellies and bright tops within each deck.
  - The sun comes from the map's own azimuth (284°), set lower (32°) so the clouds model.
- **Banding and jitter.** A ±½/255 hash dither is applied to every output. The volume's start is jittered per pixel
  (interleaved gradient noise) at half resolution, and the composite smooths it with four bilinear taps.
- **Depth of field.** The map's tilt-shift pass knows only the land's depth: clouds don't write depth, so they get
  blurred as if they were the land behind them. While the camera is in the clouds the page lets the blur go ("Sharp
  through the clouds") and brings it back by landing.
- **The handover.** The map is drawn once, underneath, the whole time, and is never crossfaded (no doubled lines).
  Under the clouds it is the flat sheet with only its outline (as in the fold flight). The clouds are gone by the time
  the camera has landed (hidden after `T.arrive + 0.5 s`), and the map's own drawing starts only then.

## 4. The camera

- **A true dolly zoom (vertigo) is the wrong move here.** It holds the subject's size by changing FOV against distance
  ([formula](https://docs.unity3d.com/2018.3/Documentation/Manual/DollyZoom.html): `distance = width / (2·tan(fov/2))`).
  A flat map seen from above has almost no depth to stretch, and the effect reads as unease rather than arrival.
- **What works is the fold flight's own move:** cruise level, turn down (pitch 6° up → 32° down), descend at an
  even speed through the decks, and ease out to a stop on home.
- **The spike adds a "breath" of the lens** ("Lens breathes through clouds", ±°): the FOV widens (or tightens) while in
  the clouds and is exactly home's 33.5° at landing. Widening exaggerates the cloud parallax, a sense of speed.
- **Timing is the biggest lever.** In the fold flight as tuned, the camera crosses the deck (heights 14 → 7.5) in about
  1.5 s, between t ≈ 11.2 and 12.7 s, while it looks from 12° to 34° down. A longer landing (the fold panel's "Landing
  takes", now 4.9 s) gives the layers room. The research suggests 3–5 s for 2–3 layers.
- **The clouds beneath the letter:** while the letter is out the camera is at height ≈ 24 and looks 6° *up*, so only
  the far edge of the cloud sea shows at the foot of the frame. To see more cloud under the letter, lower "Looks up
  while cruising" in the fold panel, or raise "Highest at".

## 5. The six options in the spike (what each looked like, 2026-12-12)

- **A · Watercolour sheets** — 4 layers × 2 sheets, lit, darker rims and pigment grain. Shapes read; the grain gives
  the rims a speckled, granulated edge. 8 draws.
- **B · Cut paper** — crisp, deckled sheets, each casting a shadow on the one below. Reads as torn paper lying in
  layers. 4 draws.
- **C · As mont-fort** — their method as it is: unlit two-colour cards and a round hole in the middle of the screen.
  Soft streaks, for reference. 12 draws.
- **D · Soft puffs** — 900 sorted billboards. They read as cotton balls: the weakest here; they would need painted
  sprites.
- **E · Volume** — ray-marched at half resolution, 56 steps, 3 decks with clear air between. The most like real cloud:
  bright tops, grey bellies, a real pass-through. 1 draw plus its own pass.
- **F · Volume, pencil-shaded** — E with wavering pencil hatching in the shade and inked rims. A direction, not finished:
  the hatching reads like ripples at grazing angles.

## 6. The user's pick (2026-12-12)

**E · Volume**, tuned on the spike and pasted (now `CLOUD_DEFAULTS`, verbatim):
- **The deck:** lower and thinner than the spike's first default (5.9 … 10.4, four decks, `bandK` 1.85).
- **The clouds:** much bigger (scale 0.006, a tile ≈ 170 units), billowy (0.73) and torn at the edges (0.87), cover 0.69.
- **Drift:** 0.9, from 147°. **Sun:** from 256°.
- **No hand-made marks:** rims, grain and hatching all off.
- **The camera:** the lens 2.5° tighter in the clouds; the sky a touch paler on the way (0.08); the depth of field 83 %
  let go in the clouds.

As played (headless, 1200×720), the letter flies over a far, soft cloud sea at the foot of the frame. After the turn
the frame fills with white cloud from about 11.4 to 12.4 s. The deck parts onto the map by 12.7 s, and the clouds are
gone before landing (13.8 s).

## Could not verify

- The date of mrdoob's demo.
- The exact Bousseau formula.
- Montesdeoca's filters beyond the abstracts.
- The film references (the aerial opening of *The Sound of Music*, Google Earth's fly-to, Ghibli cloud seas), which
  come from memory.
- A Herat-specific cloud-band source.
- The spike's costs, which are frame rates on one Mac, not a per-frame millisecond budget. Measure the GPU time (e.g.
  `EXT_disjoint_timer_query_webgl2`) before choosing for the site.
