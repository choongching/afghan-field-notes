# One paper layer over the whole map — how to do it properly

Question (2026-12-04): how to lay a broader, single paper texture over the entire screen (map, terrain, lettering)
with adjustable controls (roughness, surface…). Built in `js/map/paper.js`; tune with `index.html?paper`.

## What goes wrong with the naive way
- **A screen-fixed texture "shower-doors".** A paper overlay pinned to the viewport stays still while the drawing
  pans and zooms under it, so the drawing visibly slides *across* the paper. This is the classic problem in
  non-photorealistic animation: "the static background paper or canvas texture usually used … greatly impedes the
  sensation of motion and results in a disturbing 'shower door' effect" (Cunzi et al., GI 2003). Our old
  `.paper::before` grain was exactly this.
- **Glueing the texture to the map and scaling it** fixes the sliding, but at 3× the grain is 3× coarser (blurry,
  blobby), and the fine tooth already baked into the tiles stays the same size on screen — the two disagree.
- **A live SVG filter (`feTurbulence` + `feDiffuseLighting`) over a full-screen element** re-rasterises on every
  repaint; the repo's own realism notes already say: rasterise static textures once (`research/realism-techniques.md` §8).

## The approach used
1. **Procedural, seeded, rendered once to seamless tiles** (canvas, periodic value noise, so it tiles with no seam;
   ~60 ms at DPR 2, ~18 ms at DPR 1). Re-rendered only when a knob changes.
2. **Paper as a lit height field** — the standard bump/normal-map route: a procedural pattern gives a matching
   height map, its gradient gives normals, a directional light gives the shading (Gustavson, *Procedural textures in
   GLSL*). Height = fine tooth (3 octaves) + fibres (short curved strokes, drawn wrapped). Light comes from the
   north-west, the same light as the map's DEM hachures (`relief.js`), so the paper and the terrain agree.
3. **A separate broad mottle** (low-frequency noise, rendered tiny and upscaled smooth): uneven tone across the
   sheet plus a hint of age-warmth in its darker clouds. This is the "broad" part — it repeats only every ~1400 px.
4. **Both tiles are mid-grey-centred and blended `soft-light`** (0.5 grey = no change), so the paper darkens
   and lightens the drawing *and* the lettering the way real tooth does, without tinting the whole page.
5. **Stuck to the map, constant grain: the dynamic canvas.** Cunzi et al. approximate camera zoom "by zooming into
   the background texture" and use multi-frequency texture "to allow an infinite zoom". Here: the tooth tile is
   shown twice, one octave apart (×3 = our zoom jump). As the map scales, both grow; the coarser fades out and the
   finer fades in (smoothstep weights), so after the 1× → 3× jump the grain is exactly the 1× size again, and
   during the jump it feels like leaning in to the paper. The broad mottle just scales with the map (it is a
   property of the sheet). Pans move all layers with the anchor's screen position (Leaflet `move`); the zoom
   jump is followed frame by frame with Leaflet's own transition curve (`cubic-bezier(0,0,.25,1)`, 250 ms, with
   translate and scale interpolated linearly like CSS does).
6. **Layer order:** `z-index 750` — over the map, photo prints, title block and today note (all "on the paper"),
   under the buttons (800), the tuning panel (850) and the photo lightbox (900). `pointer-events: none`.
   The screen-fixed edge vignette (`.paper::after`) is kept: it reads as light falloff, not paper.

## Knobs (`PAPER_DEFAULTS` in js/map/paper.js)
| Knob | What it does |
|---|---|
| strength | opacity of the whole paper |
| rough | depth of the fine tooth (height + a little albedo) |
| grain | size of the tooth cells |
| relief | how strongly the light rakes the bumps (surface) |
| light / lightHeight | light direction (compass °) and elevation; low = raking light, more texture |
| fibres | cellulose fibres lying in the sheet |
| mottle / mottleSize | broad cloudy unevenness and its blotch size |
| warmth | age tint in the mottle (keep low — "too yellow" was rejected before) |
| blend | soft-light (gentle) · overlay · hard-light (strongest) |

`?paper` shows sliders; tweaks persist in localStorage *only with `?paper`* (visitors always get the defaults).
"Copy settings" puts the JSON on the clipboard → paste into `PAPER_DEFAULTS` to make it the site's look.

## Not done (options if wanted)
- **Ink breaking on the tooth** (graphite only on the peaks, so strokes go grainy in the valleys) is baked into the
  tiles already (`#carbon` / stroke-break filters in `composeSVG`). Driving it from *this* height field would need the
  tiles rendered through a WebGL pass — possible, but a bigger change.
- A scanned real paper texture instead of procedural: more realism, but a large file, a visible repeat, and no knobs.

## Sources
- Cunzi, Thollot, Paris, Debunne, Gascuel, Durand — *Dynamic Canvas for Non-Photorealistic Walkthroughs*, Graphics
  Interface 2003: https://graphicsinterface.org/wp-content/uploads/gi2003-15.pdf ·
  project page https://artis.inrialpes.fr/Members/Joelle.Thollot/dynamic_canvas/
- Bousseau, Kaplan, Thollot, Sillion — *Interactive Watercolor Rendering with Temporal Coherence and Abstraction*,
  NPAR 2006 (paper texture + avoiding the shower-door effect): https://hal-univ-tlse3.archives-ouvertes.fr/IMAG/inria-00510223
- Stefan Gustavson — *Procedural textures in GLSL* (noise, and bump maps from procedural patterns):
  https://itn-web.it.liu.se/~stegu76/TNM084-2019/Insights_ch7.pdf
