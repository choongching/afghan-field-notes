# Landmarks that stand up in the 3D map

Question: in `spike/tilt-3d.html` the landmark vignettes (Blue Mosque, Bamiyan cliff, Minaret of Jam, Herat citadel,
Kabul) are part of the drawing that is laid over the terrain. When the sheet tilts they get squashed flat, which
looks wrong. How can they become separate upright objects that cast a soft shadow, so they look like part of the
world and don't stand out?

Checked 2026-12-04 against three r187 (vendored) and the repo.

---

## What the repo says

- The vignettes are **side views (elevations)**, not plans. `bamiyan`, `jam`, `citadel`, `mosque` and `kabul` in
  `js/map/sketch-map.js` each draw a building as seen from the front, with `y` = the foot line, everything above it
  filled with paper. That is a drawing made to **stand up**. Laying it on the ground is the only reason it looks wrong.
- Each one also draws some **ground detail below the foot line**: Jam's river, Bamiyan's valley floor, poplars and
  field edges, the citadel mound's base, the mosque's ground line. Those parts belong on the ground.
- `bandeAmir` is different: lakes and travertine dams seen from above. It stays on the ground.
- In 3D they reach the screen from two baked sources: the `marks` plate (`tiles/intro/marks.webp`, via `PLATES` in
  `tools/build-tiles.mjs`) and the z2 `t0` tiles used for the sharp detail window. Both would need a version
  **without** the landmarks, or they would show twice (flat and upright).
- The 3D light is fixed in the world, from the north-west (`light` in `tilt-3d.js`, the same direction as the 2D
  graphite slant). A shadow cast from that light falls to the **south-east** and stays put when the camera turns.
- History worth remembering: 3D cairns as stop markers were rejected for **"3D objects clashing"** with the
  drawing. Shading rule: **pencil, never airbrush.** Plain blurred grey blobs were rejected in 2D.

## The options

### A. Pop-up cards: the drawing itself, standing up (recommended)
Like a pop-up book or a paper theatre. Each vignette's upright part is rendered on its own, at 4× resolution with a
transparent background, onto a card that stands on the terrain at the foot line.
- **It stays hand-drawn**, because it is the same drawing with the same strokes. Nothing new to model.
- **It faces the camera by turning on its upright axis only** (a cylindrical billboard), so turning the map never
  shows it edge-on. Paper Mario and Don't Starve use this setup: flat drawn art in a 3D world.
- **It stands up as the sheet tilts.** At 0° tilt the card lies flat, so the map matches the 2D map. As the
  sheet tilts, the card rises to upright by about 35°. The opening tilt would make the buildings unfold like a pop-up
  book, which suits the "start flat, tilt the sheet in" opening.
- **Its foot follows the ground.** The card is split into vertical strips. The bottom of each strip sits on the
  terrain height at that point, 1–2 px below the surface, so a 100 px-wide vignette (Bamiyan, the citadel) never
  floats over a dip or cuts into a rise.
- **Rendering:** cut-out alpha (`alphaTest`, plus `alphaToCoverage` for smooth edges with MSAA) avoids the sorting
  problems of transparent objects. Use mipmaps and maximum anisotropy, because billboards look bad when they scale
  without them. The card gets the same paper tooth as the ground so its paper matches.
- **Weakness:** when you turn the map, a card stays the same drawing. It reads as "a drawing of the building",
  not a model. For a sketchbook that's the point.

### B. Low-poly 3D models with the pencil shader
Build simple shapes in code (stacked cylinders for the minaret, a box with domes for the mosque, walls and drums for
the citadel), then hatch them by surface direction and outline them.
- Real parallax when turning, and real shadows from three.js shadow maps.
- **Not recommended:** it throws away the drawn vignettes and their telling details. It means six models to tune.
  It is the "3D objects clashing" look the cairns already failed with.

### C. Drawn turnaround (several drawn views per landmark, swapped by angle)
The most convincing feel when turning, but every landmark needs about 8 drawings. The minaret is round, so one card
already works from every side. Keep this as a later polish for one hero landmark at most.

## Shadows: how to make them soft and part of the world

| Technique | Fit here |
|---|---|
| **Painted shadow mask sampled by the terrain shader** | **Chosen.** Draw each card's shadow at load time into a small mask texture covering the map, the same way the country mask works. The terrain shader samples the mask, so the shadow hugs the real slopes. It costs nothing per frame, and its strength can follow how upright the card is. |
| three.js shadow maps (`DirectionalLight`, PCF soft / VSM) | Our terrain is a custom `ShaderMaterial`, so it would need the shadow chunks wired in by hand. Cut-out cards need `customDepthMaterial` with `alphaTest` and `shadowSide: DoubleSide`. Worse, a card that turns to face the camera would make its shadow swing around as you turn. |
| Contact shadows (three's `webgl_shadow_contact`: render from below, blur) | It only works on a flat ground plane. Our ground is mountains. |
| SSAO / post-processing | Heavy, and it looks like a computer render. |

**What the shadow looks like:** two marks, both graphite, not grey:
1. **Contact shadow.** A short, dark, tight smudge along the foot line. This is what really grounds the object;
   without it, anything looks pasted on. Most games use a blob shadow at the feet for this.
2. **Cast shadow.** The card's silhouette, skewed away from the north-west light toward the south-east,
   about 0.6 × its height, then blurred (soft, diffuse) so it fades with distance from the foot.

Both are broken up by the paper tooth and rubbed in with a slight diagonal grain in the shader, so they read as
**smudged pencil, not an airbrushed blob**. This respects the "pencil, never airbrush" rule while giving the soft,
diffuse look asked for. A fallback that stays fully in the pencil language is to feed the shadow into the existing
slope-hatching term, so the shadow becomes hatching. We can choose by eye.

## Other cues that help the objects belong rather than stand out
- The same paper colour and grain on the card as on the ground, with no white cut-out edge.
- Line weight on screen matches the ground drawing. The card scales with the map like everything else drawn.
- Optional: a slight fade toward the paper for cards far away when tilted, the way the far ridges already read
  lighter. Judge by eye.

## What it takes (spike, about a day)
1. `sketch-map.js`: each vignette returns `{ up, ground }` (the strokes above the foot line and those below). The
   2D site draws both exactly as today, with the same random draws, so the 2D map does not change.
2. `build-tiles.mjs`: bake a landmark-free `marks` plate and z2 `t0` tiles for 3D, plus one transparent sprite per
   landmark at 4× (`tiles/3d/landmarks/*.webp` + a JSON of each foot point, width and height in map px). The
   ground parts stay in the drape.
3. `tilt-3d.js`: cards (strip meshes, foot following the terrain, turning toward the camera, rising with the tilt),
   the shadow mask sampled in the terrain shader, and landmark labels anchored at the card's foot.
4. Look at it with `visual-check` at the overview and at 3× over Bamiyan, Jam and Mazar, tilted and turned.

Out of scope here: the mountain peak glyphs are also side views lying flat. The same card idea could stand them up
later, but that is a much bigger change to the look.

## Sources
- three.js forum: alpha-masked planes casting shadows need `customDepthMaterial` + `alphaTest`, and planes need
  `shadowSide: DoubleSide`:
  [1](https://discourse.threejs.org/t/cast-shadow-through-alpha-masked-mesh-customdepthmaterial/12760),
  [2](https://discourse.threejs.org/t/cast-a-shadow-from-a-semi-transparent-texture/49818)
- Contact shadows work only on a flat ground plane:
  [three.js forum](https://discourse.threejs.org/t/shadow-contact-threejs/29505),
  [Needle docs](https://engine.needle.tools/docs/how-to-guides/components/contact-shadows)
- Flat art in a 3D world, and grounding with a soft shadow at the feet:
  [Born of Bread (Unreal interview)](https://www.unrealengine.com/developer-interviews/born-of-bread-is-a-paper-mario-inspired-rpg-made-entirely-with-blueprints),
  [2D characters in 3D worlds](https://sozai.app/transcript/2d-characters-3d-worlds-improvements/index.md),
  [Mixing 2D billboards and 3D environments (80.lv)](https://80.lv/articles/mixing-2d-billboards-and-3d-environments-in-a-game/),
  [Paper Mario, 2.5D (Kinephanos)](https://www.kinephanos.ca/2015/fold-flip-stick/)
