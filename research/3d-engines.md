# 3D map engines vs our hand-rolled three.js spike

Question: which open-source WebGL 3D map/terrain engines (starting with flywave.gl) could render the Field Notes
sketch map in 3D, and is any of them a better foundation than `spike/tilt-3d.js`?

This builds on [3d-map.md](3d-map.md), which already covers MapLibre GL v6, deck.gl, CesiumJS, plain three.js,
plan-oblique relief, the CSP and the "View seam". Those aren't repeated here.

Legend (same as 3d-map.md): **[src]** quoted or read from the linked source (repo, npm tarball, docs).
**[measured]** I measured it myself (method given). **[derived]** calculated or reasoned from repo code or
sources. **[tune]** a suggested choice to judge by eye. **Unverified** means I could not confirm it.
Checked 2026-12-04. Sizes were measured with esbuild 0.28.2 (`--bundle --minify --format=esm`) and `gzip -9` in
a scratch folder, with each engine's three.js peer included.

---

## My recommendation (for the owner)

- **Keep our own three.js spike.** No engine I checked fits better. They are all built around real-world
  map tiles (lon/lat, web-mercator pyramids, globes). Our map is a single hand-warped sheet. Every engine would
  need either re-projecting everything or a fork. Most also start background workers in a way our security
  policy blocks.
- **flywave.gl is not a candidate.** It is a one-person fork of HERE's discontinued harp.gl, without
  attribution. It is about 850 KB gzipped plus a 546 KB worker, it fetches fonts and decoders from unpkg
  (`@latest`) by default, and it only works with three.js versions older than r182 (we use r187).
- **The one engine worth remembering is NASA-AMMOS `3d-tiles-renderer`.** It is actively maintained,
  Apache-2.0, adds about 58 KB, uses no workers or eval, and can show a flat, non-geographic picture pyramid
  ("Deep Zoom") in plain pixel space. Use it as a fallback if the 3× zoom ever needs true tile streaming. It
  does not do terrain in pixel space, so we would still write the height part ourselves.
- **What we're missing is small.** For one 2000×1300 sheet with two zoom states we need: a sharper texture
  at 3×, damped camera motion, and the existing label/click code. Three.js's own `MapControls` covers the
  camera (+5 KB). A second "detail" texture, built from the existing z1/z2 tiles around where you zoomed in,
  covers sharpness without a tile engine.
- **Next step (1–2 days):** add the 3× detail texture and MapControls-style damping to `spike/tilt-3d.js`.
  Bundle it with esbuild instead of loading the unminified three (about 419 KB → 138 KB gzipped). Then judge
  it on a phone.

---

## 1. What the spike is, and what it lacks

Facts from `spike/tilt-3d.js` **[src]**:
- three r187, imported from the vendored **unminified** `three.module.js` + `three.core.js` (658,900 + 1,474,799 B
  raw; **129,409 + 290,033 B gz**). **[measured]** gzip -9
- One mesh, a 335×218 vertex grid in map px (STEP 6). That is 73,030 vertices and 144,956 triangles.
  **[derived]** Heights are sampled via `geo.fromMap`, so the mesh lives in the drawing's own warped space.
- One 3000×1950 composited texture (the four opening plates) on an unlit `ShaderMaterial`, with procedural
  hatching on slopes facing away from a NW light.
- Orthographic or perspective camera with pitch and yaw. Drag orbits (at fit) or pans (at 3×). Click tweens
  to 3×. `Raycaster` against the whole mesh. DOM labels projected with `Vector3.project` and decluttered with
  boxes.

The same imports, tree-shaken, measured **533,412 B min / 132,433 B gz**. **[measured]** (entry importing
WebGLRenderer, Scene, both cameras, BufferGeometry/Attribute, Mesh, ShaderMaterial, MeshBasicMaterial,
CanvasTexture, Raycaster, Vector3, Color, BoxGeometry) So shipping the spike as a bundle saves about 287 KB gz
on its own.

What an engine would add, and whether this sheet needs it:

| Engine feature | Spike today | Needed for one 2000×1300 sheet, two zoom states? |
|---|---|---|
| Quadtree LOD **geometry** | one 145k-tri mesh | **No.** 145k unlit triangles are light; the whole sheet is always within ~3× of the fit view **[derived]** |
| Tiled LOD **texture** (sharp at 3×) | one 3000×1950 texture, i.e. ~1.5 tex px per map px | **Yes, partly.** See below |
| Skirts / crack fixes | n/a (one mesh) | **No.** Cracks only appear between neighbouring tiles of different geometry LOD **[derived]** |
| Frustum culling | three culls per object (one object) | **No** for geometry; it matters only for which texture tiles to fetch |
| Tile cache / request queue | browser HTTP cache | **Barely.** 1–2 composited canvases, no per-frame streaming |
| Camera controls with inertia | own drag, no damping | **Nice to have.** `MapControls` (+5.3 KB gz) or ~20 lines of damping |
| Label / POI system | own DOM + box declutter | **No.** Ours uses our fonts and our rules; engine label systems draw text in WebGL |
| Picking | `Raycaster` over the mesh | **Have it.** A heightmap ray-march (3d-map.md §3) is cheaper; `three-mesh-bvh` (MIT) if ever slow |
| Context loss | none | **Yes,** but as "fall back to 2D" (3d-map.md §2). No engine does more than three does |

**Texture sharpness at 3× [derived]** from `js/site.js` (Leaflet `CRS.Simple`; t0 tiles are 256 px; z0 = 1 tex
px per map px, z1 = 2, z2 = 4) and `tiles/t0` (z1: 92 files / 1.1 MB, z2: 308 files / 4.1 MB):
- Desktop 2560×1440 at DPR 2: fit scale ≈ 1.06 css px per map px, so 3× needs ~6.4 tex px per map px.
  Leaflet also stops at z2 (4). The view covers ~800×450 map px, which at z2 is **~3200×1800 tex px**.
- Phone 390×844 at DPR 3: fit ≈ 0.19, so 3× needs ~1.7 tex px per map px, which is z1. The view covers
  ~700 map px across and the whole 1300 px sheet height, which at z1 is **~1400×2600 tex px**.
- A 40° orthographic tilt stretches the ground footprint by ~1/cos 40° ≈ 1.3 in one direction.

Both fit in one ≤ 4096 texture, the safe limit from 3d-map.md (web3dsurvey). So a "base + one detail window"
scheme is enough for this site: composite the z1/z2 tiles around the zoom target into one canvas, upload it
once per zoom-in, and pick it in the shader when the UV is inside the window. That replaces a quadtree.
**[tune]** Size it 2048² on phones (16 MB) and 4096² on desktop (64 MB, about 85 MB with mipmaps) **[derived]**.
The tier plates t1–t3 (relief/detail/margins) would be composited into the same detail canvas, with their
reveal opacity applied in 2D before upload.

What three.js already ships for the rest (r187, `examples/jsm`, MIT), measured as additions to the 132,433 B
baseline **[measured]**:

| Module | + gz | CSP | Notes |
|---|---|---|---|
| `controls/MapControls.js` | +5,300 B | clean | OrbitControls with map-style panning; `enableDamping` gives inertia **[src]** (r187 source) |
| `controls/OrbitControls.js` | +5,101 B | clean | same base |
| `renderers/CSS2DRenderer.js` | +910 B | clean | positions DOM by projection only, no occlusion or collision (3d-map.md §3) |
| all of the above + TextureLoader | 139,197 B total | clean | matches 3d-map.md's 139,209 B |

"Clean" means a grep of the bundle finds no `eval(`, `new Function`, `new Worker`, `createObjectURL`,
`WebAssembly` or CDN hosts. **[measured]**

---

## 2. Candidates

Summary (sizes include three.js and required peers; "Δ" is over the 132 KB spike baseline) **[measured]**
unless noted:

| Engine | Licence | Last release / activity | Size min / gz (Δ gz) | Workers / CSP | Pixel-space sheet? | Custom material? | Verdict |
|---|---|---|---|---|---|---|---|
| **flywave.gl** 0.0.11 | Apache-2.0 (harp.gl attribution removed) | npm 2025-12-27; branch commits to 2026-12-03; 1 contributor | 2.93 MB / **848 KB** + 546 KB gz decoder worker | worker file, **blob fallback**, `new Function`, unpkg `@latest` resources | no (lon/lat projections) | theme-driven | **reject** |
| harp.gl 0.28 | Apache-2.0 | **archived**; last release 2022-01 | — | worker decoders | no | theme-driven | dead |
| three-tile 0.12.2 | MIT (package.json only, no LICENSE file) | 2026-08; ~1 main dev | 605 KB / 155 KB (+23 KB); +plugin 217 KB | **inline blob → data: workers** in core | no (3857/4326 only) | via loader plugins | reject |
| geo-three 0.1.15 | MIT | npm 2024-10, last commit 2025-03; 1 main dev | 570 KB / 143 KB (+11 KB) | clean | **almost** (square quadtree, mercator-scaled) | default Phong; subclass nodes | possible but thin |
| three-geo 1.4.5 | MIT | 2022-06 | not measured | — | no (needs Mapbox token) | — | reject |
| threebox 2.2.7 | MIT | release 2022-06; dependabot only | — | — | no (Mapbox GL v2 layer) | — | reject |
| **3d-tiles-renderer** 0.5.4 | Apache-2.0 | 2026-11-03; 89 contributors; 1.39 M dl/month | 739 KB / **191 KB (+58 KB)** | clean (only GLTF image blobs → `img-src blob:`, already allowed) | **yes for imagery** (DZI, projection `none`) | yes (`load-model` event, custom-material example) | **best engine fallback** |
| Giro3D 2.0.9 | MIT | 2026-12-01 (3.0 beta); ~21 contributors | 966 KB / 269 KB (+136 KB) incl. ol + proj4 | blob workers by default (switchable per format) | yes (`CoordinateSystem.unknown`) | fixed LayeredMaterial | too heavy, too opinionated |
| iTowns 2.46 | CeCILL-B or MIT | 2025-10 release, commits 2026-11 | 1.28 MB / 361 KB (+228 KB) | WASM + worker files for point clouds | planar views with a proj4 CRS | fixed LayeredMaterial | too heavy |
| OpenGlobus 0.28.7 | MIT (npm) / Apache-2.0 (GitHub) | daily (1.0 RCs) | 963 KB / 223 KB (own engine, no three) | **blob workers** | no (planet/ellipsoid) | own GL programs | reject |
| Procedural GL 1.0.19 | MPL-2.0 | last push 2021-05 | 567 KB / 158 KB prebuilt (bundles three r114) | clean | no (fixed providers, key) | no | reject; read for ideas |
| MapLibre + three custom layer | BSD-3 | — | ~470 KB gz before three (3d-map.md) | same-origin worker | experimental custom CRS | yes in the layer | covered in 3d-map.md |

### 2a. flywave.gl (the link that started this)

- **What it is.** The forum post (2025-12-10, user w12594822) calls it "an open-source 3D map rendering engine
  built with Three.js and TypeScript", with themes, terrain, 3D Tiles and a "modular architecture".
  [discourse](https://discourse.threejs.org/t/flywave-gl-a-3d-map-engine-built-with-three-js/88566) **[src]**
  Repo: https://github.com/flywave/flywave.gl, docs: https://flywave.github.io/flywave.gl/, npm `@flywave/flywave.gl`.
- **Lineage: it is harp.gl.** The package list matches harp.gl's `@here/harp-*` packages almost one-for-one
  (mapview, datasource-protocol, map-theme, text-canvas, lrucache, mapview-decoder, webtile-datasource,
  vectortile-datasource, geoutils, …). The mapview `src/` file names match harp's `lib/` (`PathBlockingElement`,
  `ScreenCollisions`, `ConcurrentDecoderFacade`, `MapViewPoints`, …). **[src]** I diffed three files against
  harp.gl master after renaming harp→flywave: `ScreenProjector.ts` (186 vs 183 lines), `PathBlockingElement.ts`
  and `ScreenCollisions.ts`. They differ in only 8–12 lines each. The main difference is the header: harp's
  "Copyright (C) 2019-2021 HERE Europe B.V." is replaced by "Copyright (C) 2025 flywave.gl contributors".
  **[measured]** Its webpack config still loads fonts from `@here/harp-fontcatalog`. **[src]** I found no
  mention of harp.gl or HERE in the README or docs (grep). **[measured]**
- **Licence risk.** Apache-2.0 §4(c) requires derivative works to "retain … all copyright, patent, trademark,
  and attribution notices from the Source form of the Work"
  ([Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)). **[src]** Stripping HERE's notices looks
  non-compliant. **[derived]** That's the author's problem, not ours, but it's a poor sign for a foundation.
- **Maturity.** 105 commits on `main` (last 2026-01-08), work since then on side branches (`feature/webgpu-support`
  2026-12-03). One contributor, 34 stars, 4 issues ever (one is "示例不可运行", "the examples don't run").
  Eleven npm releases, all 0.0.x, all in December 2025. 256 downloads/month. **[src]** (GitHub API, npm)
- **Fit.**
  - Projections are harp's: mercator, sphere, ellipsoid, equirectangular, transverse mercator, and an "identity"
    projection that is still lon/lat in radians. **[src]** (`flywave-geoutils/src/projection`)
  - The `Projection` abstract class has ~12 methods to implement, and tiling schemes are defined in lon/lat.
    Our map-px tiles are warped quads in lon/lat, so they don't map onto those tiles. **[derived]**
  - DEM terrain takes `raster-dem` XYZ tiles (mapbox/terrarium) with `bounds` in lon/lat. **[src]**
    (terrain-datasource README)
- **CSP and weight.** These are from a grep of the npm `dist` **[measured]**:
  - `flywave.gl.module.js` 2,803,589 B / 803,548 B gz, and with three r181 bundled 2,930,839 / **847,871 B gz**.
  - The `flywave-decoders.js` worker is 2,112,987 / **545,674 B gz**.
  - It contains `new Function` (×10, from rbush and a robust-predicates code generator).
  - `URL.createObjectURL` + `new Worker` with a "fetch script → blob URL" fallback.
  - `importScripts`/`eval.call` in a loaders.gl shim.
  - It sets `window.FLYWAVE_BASE_URL="https://unpkg.com/@flywave/flywave.gl@latest/dist"` and has a default
    Draco URL on `www.gstatic.com`.
  - The tarball ships `ammo.wasm`, `draco`, `basis`, `rhino3dm` WASM and 167 MB of fonts and resources.
  - Whether the `new Function` paths run on the default code path is **unverified**.
- **Peer dependency:** `three >= 0.169.0 < 0.182.0` **[src]** (npm), so it can't share our r187.
- **Verdict:** fails constraints 1, 3 (theme-driven materials, atmosphere and sky are core features), 5 and 6.
  Weak on 8.

### 2b. harp.gl (HERE)

The README opens with: "HERE is stopping its engagement on Harp.gl starting 03/01/2022 in favour of … HERE Maps
API for JavaScript". **[src]** ([repo](https://github.com/heremaps/harp.gl)) The repo has been archived since
2023-02. The last release is v0.28.0 (2022-01-17), on three ^0.129. **[src]** Dead. Its design ideas
(theme-driven vector tiles, worker decoders, WebGL text with screen-space collision) also point the wrong way
for a sketch.

### 2c. three-tile (sxguojf)

- "A lightweight 3D tile map … three-tile is more like LOD terrain from game development", "Under 70KB … after
  bundling (excluding plugins)", "Only one external dependency: threejs".
  [README](https://github.com/sxguojf/three-tile) **[src]** Core +23 KB gz over our baseline, +84 KB with the
  plugin package. **[measured]**
- `ProjectionType = "3857" | "4326"`. Sources are XYZ templates with lon/lat `bounds`. Loaders are pluggable
  (`ITileMaterialLoader`, `ITileGeometryLoader`). **[src]** (`dist/index.d.ts`) An `IProjection` interface
  exists and `TileMap.projection` has a setter, so a custom map-px projection might be injectable, but the
  type union and `ProjectFactory` only know the two EPSG codes. **Unverified.**
- **CSP blocker:** the core bundle has three Vite-inlined workers. Each tries `new Worker(URL.createObjectURL(blob))`,
  then falls back to `new Worker("data:text/javascript,…")`. **[measured]** (bundle source) Our CSP allows
  neither (3d-map.md §0), so we'd have to fork.
- **Licence:** npm says MIT. The GitHub repo has no LICENSE file, and the API reports `license: null`. **[src]**
  It's fine to use, but ask for a file before vendoring.
- **Health:** last commit 2026-08-26, 4 contributors (one dominant), 401 stars. Docs are partly in Chinese.
  **[src]**

### 2d. geo-three (tentone)

- A quadtree `MapView extends Mesh` with modes PLANAR / SPHERICAL / HEIGHT / HEIGHT_SHADER / MARTINI, LOD
  controllers (raycast, radial, frustum, and orthographic-frustum since 2025-03), and an abstract
  `MapProvider.fetchTile(zoom, x, y)`. Height comes from terrain-RGB tiles. **[src]**
  ([repo](https://github.com/tentone/geo-three), `build/*.d.ts`)
- **Nearest to our data [derived].** Our t0 pyramid is already a quadtree in map px: a z-level tile covers
  256 / 2^z map px, from the top-left origin.
  - With a root covering a 2048² map-px square (the sheet padded), geo-three level L = our z + 3.
  - So a custom `MapProvider` could return `tiles/t0/{L-3}/{x}/{y}.webp` directly.
  - Height would need per-tile terrain-RGB in the same pyramid, generated at build time.
- Against it:
  - The world is scaled to `EARTH_PERIMETER` (mercator metres) **[src]**, so we'd rescale the mesh.
  - Height nodes default to `MeshPhongMaterial` (lit) **[src]**, so we'd subclass nodes for our unlit pencil
    shader.
  - The skirt option exists **[src]**, but for one sheet we don't need LOD geometry at all.
- **CSP clean, +11 KB gz. [measured]**
- **Health:** one main author (316 of ~350 commits), 41 open issues, last commit 2025-03. **[src]** It's a
  usable library, but we'd be using 20% of it and fighting its geographic assumptions.

### 2e. three-geo, threebox, Mapbox/MapLibre custom layers

- **three-geo**: "The geometry of the terrain is based on the RGB-encoded DEM … provided by the Mapbox Maps API",
  and `tokenMapbox` "must be provided". **[src]** ([repo](https://github.com/w3reality/three-geo)) Last release
  2022. Fails constraint 2.
- **threebox**: "A Three.js plugin for Mapbox GL JS … using the CustomLayerInterface", updated to Mapbox GL JS
  v2.2. **[src]** ([repo](https://github.com/jscastro76/threebox)) Mapbox GL JS v2+ isn't open source and needs
  a token. The MapLibre variant of the custom-layer pattern is costed in 3d-map.md (~470 KB gz, experimental
  custom CRS). Release 2022-06; recent commits are dependabot only. Reject.

### 2f. 3d-tiles-renderer (NASA-AMMOS): the one worth knowing

- "Renderer for 3D Tiles in Javascript using three.js, Babylon.js, and r3f". Apache-2.0, v0.5.4 (2026-11-03),
  2,552 stars, 89 contributors. One main maintainer (gkjohnson, ~2,650 of ~3,060 commits), backed by NASA
  JPL. 1.39 M npm downloads/month. **[src]** ([repo](https://github.com/NASA-AMMOS/3DTilesRendererJS), GitHub
  and npm APIs)
- **Pixel-space imagery works out of the box.** `GeneratedSurfacePlugin` "generates tiled surface geometry
  from a tiling scheme". `DeepZoomOverlay` "renders a Deep Zoom Image (DZI) as a tiled overlay".
  `ProjectionScheme('none')` is the non-cartographic case. **[src]**
  ([plugins API](https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/three/plugins/API.md),
  `images/utils/ProjectionScheme.js`) The official `example/three/deepZoom.js` shows a flat DZI with
  `EnvironmentControls` (damping) and an ortho↔perspective `CameraTransitionManager`. **[src]**
  - [derived] Our t0 pyramid could be emitted as a DZI at build time. The DZI levels for an 8000×5200 z2 sheet
    are 0–13, with z2 = 13, z1 = 12, z0 = 11, and 256 px tiles named `{level}/{x}_{y}.webp`.
  - Each tier would be its own overlay. `ImageOverlay` has an `opacity` option **[src]**, which fits the
    tier reveal ramps.
- **Terrain is geographic only.** `TerrainRGBMeshPlugin` builds an `XYZImageSource` (mercator XYZ). It displaces
  "a smooth surface mesh on the GPU with a subview of the texture", using `SkirtedPlaneGeometry`, and has an
  `unlit` option. **[src]** For our sheet we'd swap tile materials in the `load-model` event for our own
  `ShaderMaterial` that displaces from a single map-px heightmap. It's plausible because the custom-material
  example exists, but whether overlay texturing survives a material swap is **unverified**.
- **CSP clean** **[measured]**: no `eval`/`Function`/`Worker`/WASM. The single `createObjectURL` is
  GLTFLoader's embedded-image path (`img-src blob:`, already allowed). Draco/KTX2 are opt-in only
  (`GLTFExtensionsPlugin` takes loaders you pass in) **[src]**.
- **Size:** TilesRenderer + EnvironmentControls + GeneratedSurfacePlugin + DeepZoomOverlay + UpdateOnChangePlugin
  = 739,138 B min / **190,734 B gz (+58 KB)**. The terrain variant is 194,034 B gz. **[measured]** The npm
  peer list includes react, playcanvas and babylon, but these are only needed by their own entry points.
  **[src]**
- **Verdict:** this is the only engine whose model (local scene, any camera, plugins, no workers) suits a
  static, strict-CSP site. Keep it as the fallback if we ever stream many tiles: deeper zoom, a bigger sheet,
  or several detail sheets.

### 2g. Giro3D, iTowns, OpenGlobus, Procedural GL

- **Giro3D** (MIT, GitLab, 2.0.9 on 2026-12-01 and a 3.0 beta) has a real non-georeferenced mode:
  `CoordinateSystem.unknown` is "used for non-georeferenced scenes". **[src]** (`CoordinateSystem.d.ts`)
  - A `Map` entity on an `Extent` takes color and elevation layers.
  - Lighting is off by default, but the material is Giro3D's own; there is no custom-shader option in
    `MapOptions` **[src]**.
  - Image decoding and terrain formats use base64-inlined **blob** workers by default. `enableWorkers: false`
    exists per format **[src]**, but whether every path can be switched off is **unverified**.
  - It requires OpenLayers + proj4: 965,692 B / **268,840 B gz**. **[measured]** Too heavy for a ~1 MB page.
- **iTowns** (CeCILL-B or MIT) has a `PlanarView` over a proj4 extent; we could define a local CRS.
  1,279,463 B / **360,602 B gz** with proj4, and the bundle contains WebAssembly and worker code for point
  clouds **[measured]**. Its LayeredMaterial is fixed. Reject.
- **OpenGlobus** is its own WebGL engine (not three.js): planet/ellipsoid quadtrees, blob workers
  (`new Worker(URL.createObjectURL(blob))`, ×7). 223,474 B gz for Globe + XYZ + terrain + controls.
  **[measured]** Reject.
- **Procedural GL JS** (Felix Palmer, MPL-2.0): "Novel GPU powered level-of-detail system", "built on top of
  THREE.js", datasource `provider: 'maptiler'` with an API key **[src]**
  ([repo](https://github.com/felixpalmer/procedural-gl-js)). Prebuilt min 566,719 B / 157,949 B gz with three
  r114 baked in. No workers. **[measured]** Last push 2021-05. Reject. The LOD idea is interesting but not
  needed here.

### 2h. Small helpers that are worth knowing (not engines)

- `three-mesh-bvh` 0.10.0 (MIT, gkjohnson): fast raycasts on big meshes, if clicks ever lag. **[src]** (npm)
- `@mapbox/martini` 0.2.0 (ISC): RTIN mesh from a heightmap, giving fewer triangles on flat deserts.
  Not needed at 145k triangles. **[src]** (npm)

---

## 3. Judged against the constraints

| | spike + three addons | 3d-tiles-renderer | geo-three | flywave.gl |
|---|---|---|---|---|
| 1 map-px coordinates via geo.toMap | **yes** (native) | yes for imagery (DZI, `none`); height is ours | after rescaling a mercator world | no |
| 2 own tiles + DEM, no tokens | yes | yes | yes (custom provider) | yes, but default resources come from unpkg |
| 3 unlit pencil shader | yes | via `load-model` material swap (**unverified** with overlays) | subclass nodes | theme materials |
| 4 project/unproject, raycast | `Vector3.project`, `Raycaster` | three camera + `raycast` on tiles | three + `MapView.raycast` | own pick system |
| 5 strict CSP | **clean** | **clean** | clean | **fails** |
| 6 weight (gz, incl. three) | 132–139 KB | 191 KB | 143 KB | 848 KB + 546 KB worker |
| 7 WebGL2, ≤ 4096 textures, context loss | ours to control | tile textures are small; context loss is ours | same | heavy GPU use (atmosphere, text) |
| 8 licence / health | MIT, three.js team | Apache-2.0, active | MIT, quiet, bus factor 1 | Apache-2.0 with stripped attribution, bus factor 1 |

---

## 4. Recommendation

**Keep the hand-rolled three.js view. Add only these, in this order:**

1. **Bundle it.** Build an esbuild bundle of the spike's imports plus `MapControls`, as in 3d-map.md (139 KB gz,
   with SRI). Today's unminified vendor files are ~419 KB gz. **[measured]**
2. **3× detail window.** On zoom-in, composite the visible t0 (and revealed t1–t3) z1/z2 tiles around the
   target into one canvas (≤ 2048² on phones, ≤ 4096² on desktop). Upload it and bind it as `detailMap` with
   its map-px rect. The fragment shader picks `detailMap` when inside the rect, else the base plate.
   Free it on zoom-out. This is about 60–100 lines and the only "LOD" this sheet needs. **[tune]/[derived]**
3. **Damping.** Either `MapControls` (`enableDamping`, `screenSpacePanning: false`) restricted to our two
   states, or ~20 lines of velocity decay in our own drag handler. The second fits the "one gesture = one jump"
   rule better. **[tune]**
4. **GPU displacement (borrowed idea).** Move the height into a vertex shader that samples a heightmap texture
   (the `TerrainRGBMeshPlugin` approach: "displace a smooth surface mesh on the GPU … so elevation scale …
   only require[s] texture changes" **[src]**). VE changes then stop rebuilding normals on the CPU. Compute
   normals in the shader from neighbouring texels. **[tune]**
5. **Picking and occlusion:** heightmap ray-march as in 3d-map.md §3. Keep `Raycaster` as the fallback.

**What to borrow, with licence notes.** Copy ideas, not code, unless a file is lifted whole. If one is,
keep its header (and for Apache-2.0, its NOTICE):
- 3d-tiles-renderer (Apache-2.0): `SkirtedPlaneGeometry` and GPU-displacement pattern; `EnvironmentControls`
  zoom-to-cursor/pivot logic; `CameraTransitionManager` (ortho↔perspective blend).
- MapLibre (BSD-3): CPU ray walk for marker occlusion (3d-map.md).
- geo-three (MIT): `LODFrustumOrthographic` if a tile quadtree is ever needed.

**When to switch to an engine:** only if the design grows past "one sheet, two states". Examples: a z3/z4
tier, several detail sheets, or free zoom. Then try 3d-tiles-renderer with `GeneratedSurfacePlugin` +
`DeepZoomOverlay`, plus our own height material, in a one-day spike. Go/no-go:
- CSP console clean;
- ≤ +60 KB gz;
- the pencil shader works on overlay tiles;
- labels stay ours.

**Main risks**

| Risk | Mitigation |
|---|---|
| Detail canvas memory on phones (a 4096² canvas is 64 MB + mips) | 2048² cap on coarse pointers; no mipmaps for the detail texture (it's only shown at 3×) **[tune]** |
| Seam where the detail window meets the base plate | blend over a few texels at the rect edge; same tiles, so colours already match **[tune]** |
| Re-uploading the canvas each zoom-in causes a jank frame | build it while the camera tween runs; `texSubImage` in strips if needed **[tune]** |
| Hand-rolled code grows into a bad engine | the View seam (3d-map.md §4) caps scope; switch to 3d-tiles-renderer instead of growing a quadtree |
| Spike still loads unminified three (~419 KB gz) | step 1 above |

---

## Sources

- flywave.gl: forum post https://discourse.threejs.org/t/flywave-gl-a-3d-map-engine-built-with-three-js/88566 ·
  repo https://github.com/flywave/flywave.gl · docs https://flywave.github.io/flywave.gl/ · npm
  https://www.npmjs.com/package/@flywave/flywave.gl (0.0.11 tarball inspected)
- harp.gl: https://github.com/heremaps/harp.gl (README, `@here/harp-mapview/lib/*.ts` on master)
- Apache License 2.0 §4: https://www.apache.org/licenses/LICENSE-2.0
- three-tile: https://github.com/sxguojf/three-tile · https://www.npmjs.com/package/three-tile (0.12.2)
- geo-three: https://github.com/tentone/geo-three · https://tentone.github.io/geo-three/docs/
- three-geo: https://github.com/w3reality/three-geo · threebox: https://github.com/jscastro76/threebox
- 3d-tiles-renderer: https://github.com/NASA-AMMOS/3DTilesRendererJS · plugins API
  https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/three/plugins/API.md · examples
  `example/three/deepZoom.js`, `terrainrgb.js`, `customMaterial.js`
- Giro3D: https://gitlab.com/giro3d/giro3d · https://www.npmjs.com/package/@giro3d/giro3d
- iTowns: https://github.com/iTowns/itowns · OpenGlobus: https://github.com/openglobus/openglobus
- Procedural GL JS: https://github.com/felixpalmer/procedural-gl-js
- three.js r187 (`examples/jsm/controls/MapControls.js`, `OrbitControls.js`, `renderers/CSS2DRenderer.js`):
  https://github.com/mrdoob/three.js/tree/r187
- three-mesh-bvh: https://github.com/gkjohnson/three-mesh-bvh · martini: https://github.com/mapbox/martini
- Repo facts: `spike/tilt-3d.js`, `js/site.js`, `js/map/geo.js`, `tiles/map.json`, `tiles/t0/`,
  `vendor/three-0.187.0/`, and [3d-map.md](3d-map.md)
- Health numbers: GitHub REST API (`repos/*`, `contributors`, `commits`, `releases`), GitLab API, npm registry
  and `api.npmjs.org/downloads` (last month), all read 2026-12-04
