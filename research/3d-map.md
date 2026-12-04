# Making the sketch map "a bit more 3D" without losing the pencil

Question: how could the Afghanistan Field Notes sketch map gain some depth on the web while still reading as a
traveller's pencil sketch, and what would the code need so it can support a 3D renderer?

Legend: **[src]** means quoted or measured from the linked source. **[measured]** means I measured it myself
(the command is described). **[derived]** means I calculated it from repo code or source numbers.
**[tune]** means a suggested starting value or design choice, to be judged by eye.
Checked 2026-12-03 against three r187 (0.187.0), maplibre-gl 6.20.0, deck.gl 9.4.2 and cesium 1.148.1.

---

## My recommendation (for the owner)

- **Start with "plan oblique" relief, baked into the drawing you already have.** In plan oblique relief the
  mountains stand up off a flat map, the way old hand-drawn panoramas do (Berann, Raisz). Every point moves up
  the page in proportion to its height, and the pencil strokes are then drawn in that tilted geometry. The
  site, Leaflet, labels, zoom and load weight stay as they are. No 3D library is needed. This is the cheapest
  way to get "a bit more 3D" while every line stays a real pencil stroke. (§1a, §5 stages A–B)
- **Don't drape the sketch over a WebGL terrain as the main look.** Stretching a drawing over slopes smears the
  strokes on steep faces, adds library weight, and the usual 3D shading tricks (toon shading, outlines,
  hillshade) look machine-made. If you still want a map you can tilt and turn, build it later as an
  **opt-in `?view=3d`** with three.js (about 140 KB gzipped) behind the same data. (§1b, §5 stages C–D)
- **Make one structural change first: a small "view" seam.** Labels, photo stacks, the check-in pin and the
  opening should ask the view "where on screen is map point (x, y, height)?" instead of asking Leaflet. Then a
  plan-oblique 2D view and a 3D view can share everything else. (§4)
- **Judge each step by eye before building the next one.** Stage A is a one-day still image. If it doesn't
  look like your sketchbook, stop there.

---

## 0. What the current build means for 3D (facts from the repo)

- **One coordinate system.** `js/map/geo.js` uses equirectangular projection at cos 34°, followed by a seeded,
  smooth "drawn from memory" warp, onto a 2000×1300 sheet. `fromMap` inverts it with 12 fixed-point
  iterations. Everything, including pins, goes through `toMap`. This is the key enabler: if `toMap` gains a
  height term, the whole drawing follows it.
- **Map scale.** `projection()` gives k = min(1700 / (14.7·cos34°), 1000 / 9.25) = **108 px per degree of
  latitude**, so 1 map px ≈ **1.03 km** before the warp's ±5–16% magnification. **[derived]** from geo.js. The
  DEM step of 0.025° is about **2.7 map px**. **[derived]** Afghanistan's 7745 m maximum is only ~7.5 px of
  "height" at true scale, so any 3D treatment needs heavy vertical exaggeration (VE).
- **Peaks are already drawn standing up.** `pencil.js peak(x, y, h)` draws a side-view glyph whose base sits at
  (x, y) and whose apex sits above it. The tiles bake paper fill so that near peaks hide far ones. The map
  already uses the pictorial "mountains in profile on a plan map" convention. This matters for draping (§1c).
- **Runtime has no elevation today.** `terrain.js` is used only at build time. `data/afg-elevation.json` is
  592 KB raw / 380 KB gzip. **[measured]** (`gzip -9`)
- **Weights.** Opening plates `tiles/intro/*.webp` are 3000×1950, 470 KB total. t0 tiles: z0 308 KB, z1
  1.1 MB, z2 4.2 MB on disk (only the visible ones load). Leaflet is 42.7 KB gzipped
  ([bundlephobia](https://bundlephobia.com/package/leaflet@1.9.4)). **[src]**
- **Labels** are live DOM (`L.divIcon` markers). `declutter()` in `js/site.js` only needs a screen point per
  label (`map.latLngToContainerPoint`) plus the element's size, so it already works independently of the
  renderer once it is handed a `project()` function.
- **CSP** (index.html meta): `default-src 'self'; script-src 'self'; img-src 'self' data: blob: …`. There is no
  `worker-src`, so workers fall back to `child-src` → `script-src` → `default-src`
  ([MDN worker-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/worker-src)).
  **[src]** In practice, same-origin workers are already allowed, and `blob:` workers are not.

---

## 1. The spectrum of "3D", light → heavy

| Option | Looks like | Added payload | CSP | Keeps pencil? | Verdict |
|---|---|---|---|---|---|
| CSS tilt of the sheet | sketchbook lying on a desk | 0 | fine | yes (flat) | flourish only; breaks Leaflet clicks |
| Parallax plates | layers slide apart on hover | 0 | fine | yes | gimmicky; motion |
| SVG/canvas hillshade (`feDiffuseLighting`) | airbrushed relief | 0 | fine | **no** (continuous tone) | reject |
| **Plan-oblique bake** | mountains stand up, map stays flat | ~0–40 KB | fine | **yes** (strokes drawn after shifting) | **do first** |
| Plan-oblique line relief (inclined profiles) | ridge "scan lines" | 0 | fine | yes, but busy | optional texture inside relief |
| three.js terrain + draped sketch | tiltable 3D model | ~140 KB gz + height | fine (no eval/worker/wasm) | partly (strokes stretch) | opt-in `?view=3d` later |
| MapLibre v6 + custom CRS + terrain | full 3D map engine | ~470 KB gz | needs same-origin worker | partly | heavier, experimental CRS API |
| deck.gl TerrainLayer | 3D tiles | ~550 KB gz | CDN workers by default | partly | no |
| CesiumJS | globe | ~1.4–1.8 MB gz | workers + assets | no | overkill |

### 1a. 2.5D options

**CSS 3D tilt (`perspective` + `rotateX`) of the Leaflet container.** It costs nothing and gives a convincing
"paper on a table" effect. The terrain itself doesn't rise, though: the whole sheet tilts. Two problems follow:
- Leaflet's `getMousePosition` converts clicks with
  `(e.clientX - rect.left) / (rect.width / offsetWidth)`, using the container's bounding box
  ([leaflet-src.js 1.9.4, `getScale`/`getMousePosition`](https://unpkg.com/leaflet@1.9.4/dist/leaflet-src.js)). **[src]**
  That assumes a plain 2D scale. Under `rotateX`, the box is the bounding box of a trapezoid, so drag,
  wheel-zoom and click-to-zoom land in the wrong place. **[derived]** The fix is to override
  `map.mouseEventToContainerPoint` with the inverse of the computed `DOMMatrix`, **[tune]** or to tilt only
  while the map is not interactive (for example at the end of the opening, flattening on first input).
- Labels and photo stacks tilt with the sheet, so text is foreshortened. That is honest for a sketchbook on a
  desk, but at 20°+ the small labels lose legibility. **[tune]** Keep the tilt ≤ 12° if used at all.
  Reduced-motion users should get no tilt animation
  ([MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion):
  "scaling or panning large objects can be vestibular motion triggers"). **[src]**

**Parallax plates.** The four opening plates (outline, water, relief, marks) are pixel-registered. Sliding the
relief plate a few px against the outline on pointer move does suggest depth, but it pulls rivers off their
valleys and it is motion for motion's sake. **[derived]/[tune]** Not recommended.

**SVG/canvas lighting hillshade.** `feDiffuseLighting` on a height image, or `terrain.shade()` (already in
terrain.js), produces continuous-tone shading. The owner has already rejected "blurred grey blobs" and
airbrush (sketch-map skill). Shading should stay as the `#graphite` hatch through `#carbon`. If a light
direction is wanted, use it only to vary **hatch density** in 3–4 steps, never as a grey ramp. **[tune]**

**Plan oblique relief (Jenny & Patterson 2007).** This is the closest fit to the brief.
- Definition: "a new digital technique for rendering three dimensional terrain" on "otherwise planimetric"
  maps. The base at sea level stays planimetrically correct, and a summit "would shift noticeably toward the
  top of the page". It uses a **parallel** projection, so there is no vanishing point: "parallel lines are
  parallel", and "objects in the foreground and the background [are] at the same scale". **[src]** Jenny, B. &
  Patterson, T. (2007), *Introducing Plan Oblique Relief*, Cartographic Perspectives 57, 21–40
  ([article](https://cartographicperspectives.org/index.php/journal/article/view/cp57-jenny-patterson),
  [PDF](https://cartographicperspectives.org/index.php/journal/article/download/cp57-jenny-patterson/pdf/1605)).
- Angle: "at angles above 60 degrees, the difference from conventional shaded relief is hardly noticeable.
  Angles between 30 and 50 degrees generally produce the most visually pleasing plan oblique relief." **[src]**
- Exaggeration and angle trade off: "26.6° produces results identical to … exaggerated vertically by a factor
  of 2 and then rendered with an inclination angle of 45 degrees". **[src]** This works out to
  tan θ′ = tan θ / k. **[derived]** from that example.
- Styles: the technique can appear "in several styles ranging from high contrast line drawings to continuous
  tone renderings". **[src]** So a pencil version is legitimate, not a hack.
- Costs named by the authors **[src]**:
  - planimetric displacement "makes it difficult to overlay data obtained from other sources";
  - foreground landforms can occlude background ones, though less than in a perspective view, and occlusion
    shrinks as map scale gets smaller;
  - it cannot be rotated;
  - solitary peaks "spike", which is fixed by smoothing or resampling the DEM.
- For this map **[derived]**: with screen shift Δy = VE · z / 1027 m · cot θ, θ = 45° and **VE ≈ 8 [tune]**:
  - the highest Wakhan summits (DEM max 7745 m) move up ~60 px;
  - ground at 5000 m (a high Hindu Kush crest) moves ~39 px;
  - ground at 1800 m (about Kabul's height) moves ~14 px;
  - ground at 500 m (the Sistan lowlands) moves ~4 px.
  On a 1300 px sheet this is visible but modest, about the size of the existing warp (±24 px). Smooth the DEM
  first (the paper's anti-spike advice) so ridges rise as masses, not needles.
- Web precedent: Jenny, Buddeberg, Hoarau & Liem describe a renderer that "drapes 2D map tiles onto the
  terrain. The result is a new set of map tiles with plan oblique geometry … that can be viewed with standard
  web mapping libraries", plus a WebGL client where "the terrain inclination angle … can be adjusted on the
  fly" ([AutoCarto 2014 abstract](https://cartogis.org/docs/proceedings/2014/Jenny_etal_AutoCarto2014%20Abstract.pdf);
  journal version [doi:10.1080/15230406.2015.1015169](https://doi.org/10.1080/15230406.2015.1015169)). **[src]**
  This is exactly the "pre-rendered tilted bake + Leaflet" route. The difference here is that the repo can do
  better than draping: it can **draw** the strokes in the displaced geometry, because drawMap is code.

**Inclined contours / ridge profiles (the hand-drawn cousin).** Tanaka's inclined contours ("traces of parallel
inclined planes") "are hybrids between typical contour lines and vertical profiles". The same paper warns
that they bring "distracting parallel lines that interferes with other map information". **[src]** (Jenny &
Patterson, above) A pencil variant would draw a few DEM profiles per ridge as plan-oblique silhouettes with
hidden-line removal. This is a texture for the `relief` plate, not a whole-map style. **[tune]** Use it
sparingly, at t1 ("relief" tier) only.

**Raised-relief / pop-up paper.** This would be a paper model look (folded sheet, cut-out mountain flaps). It
is not a geographic technique and no primary source was found. It is out of scope, but could make a later
landmark doodle.

### 1b. Real 3D terrain

**three.js.** This is the best fit if real 3D is ever built: one mesh, one texture set, and a camera you
control.
- Size: the whole library is 742,263 B min / 185,679 B gz
  ([bundlephobia three@0.187.0](https://bundlephobia.com/package/three@0.187.0)). **[src]**
- A tree-shaken bundle of what this map needs measured **561,476 B min / 139,209 B gz**. **[measured]** This
  was esbuild `--bundle --minify` of WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, ShaderMaterial,
  TextureLoader, Raycaster, CSS2DRenderer and MapControls.
- CSP: the bundle contains **no** `eval`/`new Function`, no `new Worker`, no `createObjectURL`, and no
  WebAssembly. **[measured]** (grep of the bundle) So it runs under `script-src 'self'` with no new
  directives.
- WebGL2 only: "WebGL 1 is not supported since r163", and `WebGL.isWebGL2Available()` is the capability check
  ([three r187 source](https://github.com/mrdoob/three.js/blob/r187/src/renderers/WebGLRenderer.js),
  `examples/jsm/capabilities/WebGL.js`). **[src]** WebGL2 global support is 97.29%, Safari/iOS from 15
  ([caniuse](https://caniuse.com/webgl2)). **[src]**
- Draping:
  - UV = (x / 2000, y / 1300), because both the tiles and the mesh live in map px.
  - Texture limits: WebGL2 `MAX_TEXTURE_SIZE` ≥ 4096 on 100% of reporting devices, ≥ 8192 on only **79% of
    Android**, ≥ 16384 on 7% of Android
    ([web3dsurvey MAX_TEXTURE_SIZE](https://web3dsurvey.com/webgl2/parameters/MAX_TEXTURE_SIZE); no sample
    date shown). **[src]**
  - The 3000×1950 plates fit in 4096. A 3×-zoom-sharp drape (≈ 6000×3900) does not: it must be split or
    tiled.
  - GPU memory: one 3000×1950 RGBA plate = 23.4 MB (≈ 31 MB with mipmaps). **[derived]** Keep one composited
    plate, not four.

**MapLibre GL JS v6.** This has changed a lot recently, so the details matter.
- Packaging: v6 "ships as ES modules only (`maplibre-gl.mjs`)", and the separate CSP bundle is gone: "the ESM
  build loads its worker as a real URL, so `worker-src blob:` is no longer required"
  ([CHANGELOG 6.0.0](https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md),
  [v5→v6 guide](https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/v5-to-v6-migration-guide.md)). **[src]**
  If self-hosted, `worker-src 'self'` is enough. Under a strict CSP, set the worker URL to a same-origin file
  ([docs, CSP directives](https://maplibre.org/maplibre-gl-js/docs/)). **[src]** The ESM bundle still
  contains `createObjectURL`, which it uses only for cross-origin loading per the guide. **[measured]** (grep)
- WebGL2 required; "the `Map` constructor throws a `GPUInitializationError`" without it. **[src]** (v6 guide)
- Size: `maplibre-gl.mjs` 1,120,720 B / **301,420 B gz**, `maplibre-gl-worker.mjs` 556,631 B /
  **159,450 B gz**, CSS 10,193 B gz. **[measured]** (gzip -9 of the unpkg dist) Bundlephobia reports
  303,447 B gz for the main file. **[src]**
- **Custom CRS (new, experimental):**
  - `addProjection` registers a planar CRS from `forward([lng,lat])` / `inverse([x,y])` plus a quad
    `tileMatrixSet`, and there is a built-in `identity` projection
    ([custom CRS guide](https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/custom-crs.md),
    [addProjection](https://maplibre.org/maplibre-gl-js/docs/API/functions/addProjection/),
    [identity example](https://maplibre.org/maplibre-gl-js/docs/examples/display-an-image-in-the-identity-projection/)). **[src]**
  - In principle, `forward = geo.toMap` and `inverse = geo.fromMap`.
  - The guide says "Terrain and hillshade render from DEM tiles served in the same grid". **[src]**
  - Limits **[src]**: tiles must be a square power-of-two quad grid, and "CRS units are taken as meters
    wherever the map converts meters: altitudes, elevations and the camera distance". So with map-px units the
    DEM would have to be re-encoded in px × VE. **[derived]**
  - The API "can still change in a minor release". **[src]**
  - I found no example combining a registered CRS with `setTerrain`, so terrain + custom CRS is **unverified**.
- Fit: MapLibre's strengths are vector tiles, symbol placement and big-area streaming, and this site uses none
  of them. Its hillshade layer is continuous tone, which is the airbrush look the owner rejected. On the plus
  side, it already does terrain occlusion of markers with a "CPU ray walk over the DEM" (changelog #8387) and
  CPU picking (#7640). **[src]** Those are good techniques to copy in three.js.

**deck.gl TerrainLayer.** The layer builds meshes from height images with `elevationDecoder` and an optional
`texture`. By default the loader "parses data using web workers, with code loaded from a CDN"
([TerrainLayer docs](https://deck.gl/docs/api-reference/geo-layers/terrain-layer)). **[src]** That conflicts
with the CSP unless workers are disabled (`core.worker: false`) or self-hosted (`workerUrl`)
([loaders.gl workers](https://loaders.gl/docs/developer-guide/using-worker-loaders)). **[src]** Size: deck.gl
551,299 B gz (bundlephobia), with `@deck.gl/geo-layers` alone at 229,937 B gz. **[src]** The docs don't say
whether it works in a non-geographic `OrthographicView`. **Unverified.** Not recommended.

**CesiumJS.** It needs static "web workers and SVG icons" served from `CESIUM_BASE_URL`
([quickstart](https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/)). **[src]** Bundle size is
1,364,529 B gz (bundlephobia) and `Cesium.js` is 1,781,824 B gz **[measured]**. That is beyond the whole
~1 MB page budget, and it is built for a WGS84 globe, not a warped sketch sheet. Overkill.

### 1c. Non-photorealistic rendering (NPR) and the "clinical" risk

- **Tonal art maps (TAM).** Praun, Hoppe, Webb & Finkelstein, *Real-Time Hatching*, SIGGRAPH 2001, pp. 581–586:
  "a sequence of mip-mapped hatch images corresponding to different tones", blended per pixel "to locally
  vary tone while maintaining both spatial and temporal coherence"
  ([project page](https://hhoppe.com/proj/hatching/)). **[src]** For a heightfield, the paper's lapped-texture
  parametrisation isn't needed, because planar map-px UVs suffice. **[derived]** If a 3D view ever shades by
  light, build the TAM **from `pencil.js` hatching itself** (3–4 tones of the `#graphite` pattern) so the
  strokes are the site's own. **[tune]**
- **Line extraction.** Suggestive contours extend contours "to account for 'nearby' viewpoints" (DeCarlo,
  Finkelstein, Rusinkiewicz, Santella, SIGGRAPH 2003, [project](https://gfx.cs.princeton.edu/proj/sugcon/)).
  **[src]** For terrain, the map already draws ridges and rivers from the DEM as pencil strokes, which is
  better than any screen-space edge pass.
- **three.js stock NPR.** The addons are `MeshToonMaterial` (`gradientMap`), `ToonShader`,
  `SobelOperatorShader`, `OutlinePass`/`OutlineEffect` and `EdgesGeometry(thresholdAngle)`
  (three r187 `examples/jsm/…`). **[src]** They produce uniform-width, evenly spaced, perfectly registered
  lines, which is exactly what the owner calls clinical. **[tune]** Don't use them for the look.
- **The bigger issue is draping itself.** A drawing draped on a 3D surface gets its strokes stretched on
  slopes that face the camera and squashed on back slopes. Jenny & Patterson note back slopes "appear
  shortened or partially invisible". **[src]** The profile-view peak glyphs (§0) are already "standing up",
  so draping them flat and then tilting the camera would lay them down on the slope. **[derived]** Two ways out:
  1. Draw in view space (the plan-oblique bake): strokes are generated after displacement, so line weight,
     hatch spacing and glyph shapes stay correct. **Preferred.**
  2. In a 3D view, split the drawing into **ground** plates (draped: border, rivers, deserts, oases, hatching)
     and **upright** marks (peaks, landmark vignettes, cairns) drawn as camera-facing sprites anchored at
     their base. **[tune]**
- **Shading in 3D.** Use an unlit material (`MeshBasicMaterial`/`ShaderMaterial` without lighting). Depth
  should come from silhouette and occlusion, not from a grey ramp. **[tune]**

---

## 2. Cross-cutting checks

| Concern | Plan-oblique bake (Leaflet) | three.js `?view=3d` | MapLibre v6 |
|---|---|---|---|
| Library weight (gz) | 0 | ~139 KB [measured] | ~471 KB main+worker+css [measured] |
| New data | heightmap ~37 KB for pins/clicks | heightmap 37–132 KB; reuse plates (470 KB, already loaded by the opening) | DEM tiles in the custom grid |
| CSP change | none | none (no eval/worker/wasm) | `worker-src 'self'` covered by fallback; module script |
| WebGL needed | no | WebGL2 (97.29%) | WebGL2 |
| Fallback | n/a | stay on Leaflet view | stay on Leaflet view |
| Mobile | as today | one ~100–160k-triangle mesh, unlit: light; **texture memory** is the risk | heavier engine, tiles |
| Reduced motion | as today | jump cuts, no camera tween, no idle drift | `animate:false` |

Heightmap sizes **[measured]** (zlib-9 of the DEM quantised to 8 bit): 596×380 → 131,845 B; 298×190 →
36,958 B. PNG is similar. 8 bits over 89–7745 m gives ~30 m steps, which is plenty at 1 km/px.

**WebGL context loss.** `webglcontextlost` fires when "the drawing buffer … has been lost"
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event)). **[src]**
In the 3D view, treat it as "fall back to the 2D view", not as something to restore. **[tune]** That is simpler
and always safe.

**SRI for a 3D bundle.** Ship the 3D renderer and three.js as one esbuild bundle (`vendor/three-r187/view3d.js`)
loaded by `<script type="module" integrity=…>` only when `?view=3d` is set. A static `import` of a separate
`three.module.js` would not carry SRI. **[tune]** I did not verify import-map `integrity` support across
browsers, so I'm not relying on it.

**Accessibility.** A WebGL canvas is opaque to screen readers. Keep labels, photo stacks and the today note as
DOM in every view. Keyboard keys (`0`, zoom buttons) must drive the same two states. Add a visible
"flat / raised" toggle and remember the choice. **[tune]**

---

## 3. Mapping today's pieces onto 3D

| Piece | 3D equivalent | Notes |
|---|---|---|
| `geo.toMap` warp | Mesh vertices on a **regular grid in map px**. Height per vertex = `terrain.sample(...geo.fromMap([x,y]))`, baked into `tiles/height.png` | The warp is applied by sampling through `fromMap` at build time, so mesh, tiles and labels share one space. ~1 vertex / 4 px → 500×325 = 162k verts. **[derived]** |
| z units | z_px = elevation_m · VE / 1027 | Same formula as the plan-oblique shift. **[derived]** |
| Baked tiles / plates | Texture: one composited 3000×1950 plate at the overview; t0 z1/z2 tiles streamed into a quadtree of textures at 3× | ≤ 4096 rule; 8192 not safe on Android (79%). **[src]** |
| Live labels | DOM, positioned by `project([x,y,z])`. Either `CSS2DRenderer`, or keep our own layer and call `Vector3.project` | CSS2DRenderer only hides labels outside the clip volume (`z ∈ [-1,1]`); it does **no terrain occlusion** (r187 source, `renderObject`). **[src]** It "only supports 100% browser and display zoom" ([docs](https://threejs.org/docs/pages/CSS2DRenderer.html)). **[src]** Prefer our own layer. |
| Collision (`declutter`) | Unchanged, fed by `project()` | With a **parallel (orthographic/oblique) camera**, panning is a pure 2D translation, so the label layout per zoom state stays stable, as it is today. A perspective camera reshuffles labels on every pan. **[derived]** |
| Occlusion of labels and pins | CPU ray-march from the anchor toward the camera over the heightmap | Same approach as MapLibre's "CPU ray walk over the DEM" (#8387). **[src]** Hide or fade a label whose anchor is behind a ridge. |
| Photo stacks | DOM at `project(anchor)`; `--s` from camera zoom | `photos.js` already uses `toLatLng(...geo.toMap())` + `setTransform`. Swap it for the view's `project`. |
| Opening animation | Play it **top-down** (the 3D view's flat state is identical to 2D) on the existing canvas, then ease the tilt in | Avoid `CanvasTexture` re-uploads of a 3000×1950 canvas each frame (23 MB/frame **[derived]**). If masks are needed in 3D, upload a low-res mask (e.g. 750×488) and multiply in the shader. **[tune]** |
| Two-state zoom | Camera tween fit ↔ 3× (`OrthographicCamera.zoom` 1 ↔ 3); instant under reduced motion | Pitch fixed per state: **[tune]** 40° at fit, 40° at 3×. Don't let users rotate (plan oblique is "non-rotatable"). **[src]** |
| Click → lon/lat | Ray-march the heightmap (not a `Raycaster` over 160k triangles), take the first hit (x, y), then `geo.fromMap` | In plan oblique every view ray has the same direction, so the march is a 1-D walk down the screen column. **[derived]** |

---

## 4. Architecture that supports 3D without breaking the 2D site

**Principle:** the drawing stays renderer-agnostic data in map px. A **View** turns map px (+ height) into
screen px and back. Leaflet is one View, plan-oblique Leaflet is the same View with a different `toMap`, and
three.js would be another.

```
build (node)                                runtime (browser)
──────────────────────────────────────      ──────────────────────────────────────────
geo.js   createGeo({ oblique })  ──┐        js/map/view.js        View interface (the seam)
terrain.js  sample / smooth        │          ├─ views/leaflet.js  today's site.js internals
sketch-map.js drawMap(geo3)  ──────┤          └─ views/three.js    lazy, ?view=3d, one bundle
build-tiles.mjs                    │        js/site.js  labels+declutter, photos, almanac,
  tiles/t*/…   (ground strokes)    │                    check-in pin, opening — all via View
  tiles/intro/* (plates)           │
  tiles/map.json (labels, + z)     │
  tiles/height.png  NEW (map px)   │
  tiles/scene.json  NEW ───────────┘   { frame, oblique:{angle,ve}, height:{url,w,h,min,max}, plates }
```

The View interface **[tune]**, kept small on purpose:

```js
// every consumer (labels, photos, pin, opening) talks only to this
view.project([x, y, z = 0])   // → { x, y, hidden }   screen px, hidden = behind terrain / off screen
view.unproject(sx, sy)        // → [x, y] map px of the visible surface, or null
view.state                    // 'fit' | 'close'
view.go(state, at, { animate })
view.on('settle' | 'move', fn)
view.pane(name)               // DOM layer for labels / photos / pin
view.setTierOpacity(id, op)   // tiers keep their reveal ranges
```

Plan oblique as **geometry, not a renderer** **[tune]**:
- `createGeo({ oblique: { angle: 45, ve: 8, height } })` returns a `toMap` that adds `[0, -z_px · cot θ]` after
  the warp. Because every layer already positions through `geo.toMap`, drawMap and labels need no changes.
- `fromMap` becomes "walk down the screen column from the top and take the first visible surface point" (the
  floating-horizon idea), then the existing warp inverse.
- `tests/geo.test.mjs` gains cases: round-trip on low ground, summits, and points hidden behind a ridge (these
  return the occluder).
- Hidden lines: when drawing rivers and borders, clip segments that fall below the running horizon of their
  column. This is a mask computed once from the heightmap. Peaks keep their paper fill and are drawn in
  north→south order so near ones cover far ones.

What stays exactly as is: Leaflet `CRS.Simple`, tiers and reveal ranges, label rules and `declutter`, two-state
zoom, CSP, the tile pipeline. Only `toMap` changes, and the tiles are re-baked.

---

## 5. Staged plan

Each stage ends with a **go/no-go** check. If it's a no, stop and keep what's already working.

**Stage A: plan-oblique still (spike, ~1 day, branch `explore/3d-map`)**
- Do: a build flag (`PO_ANGLE=45 PO_VE=8 node tools/build-tiles.mjs`) wraps geo with the oblique `toMap`. Use
  a DEM smoothed by about 3 cells. Skip occlusion clipping at first. Render the t0 whole-map at 1× and show it
  in `spike/plan-oblique.html` beside today's map (and in Map Studio with angle/VE sliders if cheap).
- Go/no-go: the owner looks at both side by side. Do mountains "stand up" while it still reads as a rough
  pencil sketch? Are the Wakhan corridor and the border still recognisable? Try VE 6/8/10 and θ 35/45.
- Payload: 0. Risk: crest lines crossing rivers behind them, which is the cue for Stage B clipping.

**Stage B: plan oblique on the real site (2D, ~3–5 days)**
- Do:
  - `createGeo({oblique})` with the `fromMap` column search;
  - `tiles/height.png` (298×190, ~37 KB) for runtime elevation, used by the check-in pin and click-to-lon/lat;
  - hidden-line mask for rivers and border;
  - re-bake all tiers and plates;
  - `npm test` with the new geo cases;
  - `visual-check` at 1× and 3×.
- Go/no-go:
  - tests are green;
  - zero label collisions (declutter unchanged);
  - slow-4G start stays ~3.8 s and the page stays ≤ ~1 MB (+37 KB);
  - a click on a known summit returns a lon/lat within ~5 km of it;
  - the owner prefers it to the flat map.
- Payload: +~40 KB. Risks:
  - city distances were checked against great-circle km, and the shift breaks that check for mountain towns
    by up to ~40 px (~40 km). Towns must still move with their valley, so accept it and document it next to
    the "drawn from memory" warp.
  - The opening guides (`intro.json`) must be rebuilt through the same `toMap`.

**Stage C: 3D spike behind `?view=3d` (three.js, ~3–5 days, only if a tiltable map is still wanted)**
- Do first, as a pure refactor: extract the View seam from `site.js`. Go/no-go for this step is screenshots
  identical to today.
- Then `views/three.js`:
  - height mesh from `height.png`;
  - the composited t0 plate as an unlit texture;
  - an orthographic camera at 40° pitch, no rotation;
  - labels via `project()` + `declutter`;
  - no opening, no photos yet;
  - the bundle served with SRI.
- Go/no-go:
  - ≥ 50 fps while panning on a mid-range Android phone; no GPU memory warnings with one 3000×1950 texture;
  - CSP console clean;
  - with WebGL2 disabled, the page silently stays on the 2D view;
  - **strokes on steep faces don't look smeared**. If they do, either add upright sprites for peaks or stop
    here and keep Stage B.
- Payload: ~139 KB gz + reused plates (already cached from the opening).

**Stage D: 3D prototype (~1–2 weeks)**
- Do:
  - fit ↔ 3× camera tween (instant under reduced motion);
  - tiled drape at 3× from t0 z1/z2 tiles (≤ 4096 textures);
  - DEM ray-march for clicks and label/pin occlusion;
  - photo stacks via `project()`;
  - opening played top-down, then the tilt eased in;
  - context loss → 2D;
  - a "flat / raised" toggle.
- Go/no-go: the owner's side-by-side with Stage B on desktop and phone. A 3D view that isn't clearly better
  than plan-oblique 2D is not worth its weight and its second code path.

**Stage E: integrate or archive.** Either ship `?view=3d` as an opt-in toggle, or archive it under `spike/` the
way the photo wall was.

---

## 6. Main risks

| Risk | Where | Mitigation |
|---|---|---|
| Sketch turns clinical | draping, toon/outline/hillshade shaders | draw strokes in view space (bake); unlit; own-pencil TAM only; no `feDiffuseLighting` ramps |
| Peaks drawn twice "up" | draped profile glyphs on a pitched mesh | plan-oblique bake, or upright sprites in 3D |
| Load weight | MapLibre (~470 KB), deck.gl (~550 KB), Cesium (>1.3 MB) | none of them; three.js lazy-loaded only for `?view=3d` |
| Label collisions | perspective camera reshuffles on pan | parallel projection; declutter unchanged; occlusion fades |
| CSP | CDN workers (deck.gl/loaders.gl), blob workers | three.js needs nothing new [measured]; self-host everything |
| Mobile GPU memory | 4 plates ≈ 94 MB; 8192 textures on 79% of Android | one composited plate at fit; ≤ 4096 tiles at 3× |
| Geography accuracy | plan-oblique displacement | it's the documented cost of the technique [src]; keep VE ≈ 6–10 and smooth the DEM |
| Two code paths rot | 2D + 3D renderers | the View seam; only the plan-oblique 2D path is the default |
| Motion sickness | tilt tweens, parallax | reduced motion = jump cuts, no idle camera drift |

---

## Sources

- Jenny & Patterson 2007, *Introducing Plan Oblique Relief*: https://cartographicperspectives.org/index.php/journal/article/view/cp57-jenny-patterson
- Jenny, Buddeberg, Hoarau & Liem, *Plan Oblique Relief for Web Maps* (AutoCarto 2014): https://cartogis.org/docs/proceedings/2014/Jenny_etal_AutoCarto2014%20Abstract.pdf
- Praun, Hoppe, Webb & Finkelstein 2001, *Real-Time Hatching*: https://hhoppe.com/proj/hatching/
- DeCarlo et al. 2003, *Suggestive Contours*: https://gfx.cs.princeton.edu/proj/sugcon/
- three.js r187 source and docs: https://github.com/mrdoob/three.js/tree/r187 · https://threejs.org/docs/pages/CSS2DRenderer.html
- MapLibre GL JS v6: changelog https://github.com/maplibre/maplibre-gl-js/blob/main/CHANGELOG.md · custom CRS https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/custom-crs.md · v5→v6 https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/v5-to-v6-migration-guide.md · raster-dem spec https://maplibre.org/maplibre-style-spec/sources/
- deck.gl TerrainLayer: https://deck.gl/docs/api-reference/geo-layers/terrain-layer · loaders.gl workers: https://loaders.gl/docs/developer-guide/using-worker-loaders
- CesiumJS quickstart: https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/
- Bundle sizes: https://bundlephobia.com (three, maplibre-gl, deck.gl, @deck.gl/geo-layers, cesium, leaflet); own gzip -9 measurements of unpkg dist files and an esbuild bundle
- Device limits: https://web3dsurvey.com/webgl2/parameters/MAX_TEXTURE_SIZE · https://caniuse.com/webgl2
- Leaflet 1.9.4 source (`getScale`, `getMousePosition`): https://unpkg.com/leaflet@1.9.4/dist/leaflet-src.js
- MDN: worker-src fallback, prefers-reduced-motion, webglcontextlost (URLs inline above)
