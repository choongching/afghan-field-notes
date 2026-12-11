# Topographic texture for the paper slab: engraved contour lines in a shader

Question (2026-12-10): `spike/paper-afghanistan.js` renders Afghanistan as a cut paper slab (three.js r187,
`MeshStandardMaterial`, real DEM heights × exaggeration, ACES, PCF shadows). The owner wants the sketch surface to
gain a **topographic map texture**: dense, hair-fine contour lines that read as **engraved grooves** cut into a
sculpted sand/cream surface, lit relief, and a soft **elevation colour shift** (cream highs, tan lows), like
laser-engraved or CNC-carved topo wall art. This note gathers the conventions, the GPU technique, the pitfalls and a
recommended shader. It uses fresh sources only, not the older `research/3d-map*.md` notes.

Labels: **[snippet]** means the claim rests only on a search-result excerpt, because the page refused automated
reading. **[ours]** means our own analysis or measurement, not a cited claim.

---

## 1. Cartographic conventions

### Intervals and index contours
- **USGS (US Topo):** "An index contour is a thick, bold line, to indicate every fifth contour line and is labeled
  with the elevation"; the intermediate contour is "a thinner line between each index contour, drawn at the contour
  interval". Index lines are **0.504 pt** in RGB **145, 88, 40**; intermediate lines are **0.216 pt** in RGB
  **179, 134, 89**. The ratio is about 2.3:1, and the index line is darker as well as thicker
  ([USGS US Topo spec, Elevation](https://www.usgs.gov/ngp-standards-and-specifications/us-topo-cartographic-specifications-elevation)).
  The 250K OnDemand spec allows "every fourth or fifth contour line depending on the interval"
  ([USGS 250K spec](https://www.usgs.gov/ngp-standards-and-specifications/250k-ondemand-topo-cartographic-specifications-elevation)).
- **USGS on crowding:** "In steep areas an interval of 100 feet or more may be used to avoid coalescence or
  convergence of the contour lines", and "A map of a relatively flat area may have a contour interval of 10 feet"
  ([US Topo map symbol guide](https://www.usgs.gov/ngp-standards-and-specifications/us-topo-cartographic-specifications-map-symbol-guide)).
  The older USGS standards say that on nearly vertical slopes "some or all of the intermediate" contours may be
  omitted, and that at a cliff a single line may stand for several contours **[snippet]**
  ([govdocs copy](https://corpora.tika.apache.org/base/docs/govdocs1/533/533185.pdf)).
- **Swisstopo:** contours are brown. They turn black in scree and rock and blue on lakes and glaciers. The interval
  depends on scale: 1:10k uses 10 m; 1:25k uses 10 m in the Mittelland and Jura and 20 m in the Alps; 1:50k uses
  20 m; 1:100k uses 50 m; 1:200k uses 100 m. "The closer the contour lines are, the steeper the terrain"
  ([swisstopo, Contour lines](https://www.swisstopo.admin.ch/en/contour-lines)). That page says nothing about index
  lines.
- **Mapbox Terrain v2** tags every contour with `index` values of 1, 2, 5 or 10 ("Every fifth line", "Every tenth
  line"). The interval steps with zoom: z9 500 m, z10 200 m, z11 100 m, z12 50 m, z13 20 m, z14+ 10 m
  ([Mapbox Terrain v2](https://docs.mapbox.com/data/tilesets/reference/mapbox-terrain-v2/)).
  **maplibre-contour** works the same way and builds contours in the browser from DEM tiles. Its per-zoom
  `thresholds` are `[minor, major]` pairs, e.g. `11: [200, 1000], 12: [100, 500], 14: [50, 200]`. A line's `level`
  is the "highest index in thresholds array the elevation is a multiple of", so the line width comes from
  `["match", ["get","level"], 1, 1, 0.5]`. It runs marching squares "derived from d3-contour"
  ([maplibre-contour README](https://github.com/onthegomap/maplibre-contour)).
- **Imhof:** *Cartographic Relief Presentation* (de Gruyter 1982, ed. H. J. Steward; German edition 1965) is the
  standard reference. Its contents include sections on the vertical interval and on "combined interval systems"
  **[snippet]** ([de Gruyter record](https://www.degruyterbrill.com/document/doi/10.1515/9783110844016-fm/pdf)).
  One 2006 paper applies Imhof's minimum-interval equation at 1:50k: a 0.3 mm line and a 0.4 mm minimum gap give
  about 26.6 m **[snippet]**
  ([Mackaness & Steven 2006](https://cartogis.org/docs/proceedings/2006/mackaness_steven.pdf); the PDF was not
  machine-readable here). The takeaway is the same as USGS: **line width plus a minimum gap sets the smallest
  readable interval.** In a shader this becomes a minimum gap in pixels (§2.4).

### Illuminated (Tanaka) contours
- **Tanaka, K. (1950).** "The Relief Contour Method of Representing Topography on Maps." *Geographical Review*
  40(3): 444–456 ([doi:10.2307/211219](https://doi.org/10.2307/211219); JSTOR would not render for us). Kennelly &
  Kimerling summarise it as "black and white contours of varying thickness on a gray background" that approximate
  oblique hillshading ([Kennelly & Kimerling, Mountain Cartography Workshop 2002](https://carto.geogr.msu.ru/cmc/mt_hood/abstracts/kennelly.html)).
- **Kennelly & Kimerling (2001).** "Modifications of Tanaka's Illuminated Contour Method." *CaGIS* 28(2): 111–123
  ([doi:10.1559/152304001782173709](https://doi.org/10.1559/152304001782173709)). Their main change ties line
  thickness to the cosine of the angle between the **surface normal** and the illumination vector, the same term as
  analytical hillshading. In other words they use the full 3D Lambert term instead of aspect alone **[snippet]**
  ([Penn State record](https://pure.psu.edu/en/publications/modifications-of-tanakas-illuminated-contour-method/), HTTP 403).
  They also add layer tinting (2002 abstract above).
- **What the algorithms compute (source code):**
  - The `tanaka` R package draws "white contours on the north-west side" and "black contours on the south-east
    side", and cites Tanaka 1950 and Kennelly & Kimerling 2001
    ([tanaka README](https://archive.linux.duke.edu/cran/web/packages/tanaka/readme/README.html)).
  - metR's `geom_contour_tanaka` uses the angle between the light and the contour tangent:
    `relative.angle := sun.angle - atan2(dy, dx)`, then `shade := sin(relative.angle)`, colour from
    `colour_ramp(c(dark, light))(shade)` and `size := abs(shade)` rescaled to `range = c(0.01, 0.5)`
    ([metR source](https://github.com/eliocamp/metR/blob/master/R/geom_contour_tanaka.R)). The sine against the
    tangent equals the **cosine between the contour's horizontal normal and the light**.
  - Anita Graser's QGIS recipe: segments that face the light are white and segments in shadow are black. "Lines in
    the sun or shadow should be wider … than those in orthogonal direction" (width 1 vs 0.2)
    ([anitagraser.com, 2015](https://anitagraser.com/2015/05/24/how-to-create-illuminated-contours-tanaka-style)).
- **Why it reads as stepped or engraved [ours]:** each contour behaves like the edge of a horizontal terrace. The
  edge is bright where its face turns to the light and dark where it turns away, which is exactly how the rim of a
  stacked-card model or a cut groove catches oblique light. An **incised** groove lit from one side shows a dark
  wall on the side nearest the light and a bright wall on the far side. A **raised** ridge shows the reverse. On our
  slab the real lights can do this for us if we tilt the normal inside the line (§3), so we don't need to paint it.

---

## 2. GPU isolines in a fragment shader

### 2.1 Basic stripe, anti-aliased with derivatives
- **Evan Wallace, "Anti-Aliased Grid Shader"** (the link prisoner849 gives for terrain contours on the
  [three.js forum](https://discourse.threejs.org/t/how-to-add-contour-lines-to-terrain/58484)). For a height-line
  variant he picks `coord = vertex.y`:
  ```glsl
  float line = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
  float color = 1.0 - min(line, 1.0);
  ```
  He notes that "`fwidth()` … is equivalent to `abs(dFdx(p)) + abs(dFdy(p))`". The GPU runs fragments in 2×2
  blocks, so each derivative costs one subtraction ([madebyevan.com/shaders/grid](https://madebyevan.com/shaders/grid/)).
- **CesiumJS `ElevationContour` material** (real engine source):
  ```glsl
  float distanceToContour = mod(materialInput.height, spacing);
  float dxc = abs(dFdx(materialInput.height));
  float dyc = abs(dFdy(materialInput.height));
  float dF = max(dxc, dyc) * czm_pixelRatio * width;
  float alpha = (distanceToContour < dF) ? 1.0 : 0.0;
  ```
  This gives a hard edge with no AA, and the line sits on one side of the level only
  ([ElevationContourMaterial.glsl](https://github.com/CesiumGS/cesium/blob/main/packages/engine/Source/Shaders/Materials/ElevationContourMaterial.glsl)).
  Note the `czm_pixelRatio` factor: widths are specified in CSS px and scaled to device px.

### 2.2 Distance to the isoline (constant width everywhere)
- **Inigo Quilez, "distance estimation":** for an implicit curve `f = 0`, the distance is about `|f| / |∇f|`:
  ```glsl
  float v = f(x); vec2 g = grad(x); float de = abs(v)/length(g);
  float eps = /*size_of_a_pixel*/; return smoothstep(1.0*eps, 2.0*eps, de);
  ```
  The gradient can come from central differences, "or using dFdx(x) and dFdy(x) if you don't care about precision
  too much". Without the gradient, lines come out "thin on steep parts and thick on flat parts"
  ([iquilezles.org/articles/distance](https://iquilezles.org/articles/distance/)).
- **Ricky Reusser, "Adaptive Contouring in Fragment Shaders"** (2020, MIT). Dividing by the screen-space gradient
  gives "the signed distance, in pixels, to the nearest contour", and "thresholding this at, say, 1.5 pixels gives us
  uniform-width antialiased contour lines everywhere on screen". He warns that `fwidth` has "about a 40% anisotropy
  in diagonal directions", so `length(vec2(dFdx(f), dFdy(f)))` "is preferable for the best quality"
  ([notebook](https://rreusser.github.io/notebooks/adaptive-contouring-in-fragment-shaders);
  [source](https://github.com/rreusser/notebooks/tree/main/src/notebooks/adaptive-contouring-in-fragment-shaders)).
  The pattern is `(0.5 - abs(fract(f/spacing) - 0.5)) / (|∇f|/spacing)`, i.e. the distance to the nearest level in
  pixels, fed through `linearstep(width + aa/2, width - aa/2, d)`.

### 2.3 Index lines
Evaluate the same function twice, at `I` and `5·I`, and take the max (index wins). This is maplibre-contour's
"highest threshold the elevation is a multiple of" rule moved into the shader. Because the index family is a separate
call, index lines survive where the intermediates are dropped (§2.4), which is the USGS remedy.

### 2.4 Crowding, moiré and zoomed-out views
- **Spacing in pixels** is `I / |∇h|_px`. When it falls under a few pixels the lines alias into moiré or fill in
  solid. Reusser: "Most regions, if zoomed in, would appear as nothing but a solid color."
- **Reusser's octave fix:** choose the spacing per pixel with a log-ceil-exp transform,
  `N = ceil(log_D(m·|∇f|))`, `δ = D^N` (`D` = divisions per octave, `m` = minimum spacing in px). In GLSL:
  ```glsl
  float localOctave = ceil(log2(screenSpaceGrad * minSpacing) / log2(divisions));
  float contourSpacing = pow(divisions, localOctave);
  ```
  He then blends neighbouring octaves with weights `smoothstep(0,1,t) * smoothstep(n, n-1, t)` where
  `t = i + 1 - fract(localOctave)`. With **D = 5**, the octaves are 200 → 1,000 → 5,000 m, so the coarser octave is
  exactly the index family **[ours]**.
- **Ben Golus, "Pristine Grid"** (source gist by the author; the Medium article returned 403):
  ```hlsl
  float2 drawWidth = clamp(targetWidth, uvDeriv, 0.5);            // never thinner than one pixel
  float2 lineAA   = max(uvDeriv, 0.000001) * 1.5;
  float2 grid2    = smoothstep(drawWidth + lineAA, drawWidth - lineAA, gridUV);
  grid2 *= saturate(targetWidth / drawWidth);                     // thinner than a pixel: dim, don't shrink
  grid2  = lerp(grid2, targetWidth, saturate(uvDeriv * 2.0 - 1.0)); // denser than pixels: fade to average tone
  ```
  ([gist bgolus/d49651f5…](https://gist.github.com/bgolus/d49651f52b1dcf82f70421ba922ed064)). The two key ideas
  for hair-fine lines are (a) clamp to ≥1 px and scale the intensity by `target/draw`, and (b) fade to the mean
  coverage instead of letting the lines beat into moiré. On a slab, (b) turns crowded slopes into a soft darker tone,
  which reads like slope shading and is visually close to Imhof-style relief tone **[ours]**.
- **Flat areas:** `|∇h| → 0` makes the distance huge, so no line is drawn. That is correct, but guard the division
  and any `normalize(∇h)`. A plateau that sits exactly on a level would flood. Our smoothed DEM has no exact flats
  inside the country: the minimum is 255 m **[ours, measured]**.
- Forum reports: a Unity user found that `fwidth` lines "get noisy and break up" when zoomed far in, as derivatives
  stop being constant (via search, [Unity discussions](https://discussions.unity.com/t/adding-hard-lines-to-a-gradient/797292))
  **[snippet]**. prisoner849 posted a constant-width TSL isoline demo in Dec 2025
  ([three.js forum](https://discourse.threejs.org/t/isolines-of-constant-width-tsl/88867)). Its code lives in a
  CodePen we did not read. **Shadertoy** examples were not readable by automated fetch, so none are cited.

---

## 3. The engraved look

Three things work together. Each maps onto a stock three.js hook.

1. **Groove as a normal tilt inside the line.** Let `r = h − I·round(h/I)` (signed metres; `r > 0` means the pixel
   is uphill of the line). Let `û` be the steepest-ascent direction *along the surface*. For an incised groove the
   uphill wall faces downhill, so tilt `n' = normalize(n − k·sign(r)·cov·û)`; for a raised ridge use `+k`. The
   standard lights then make the wall facing the sun bright and the other dark, Kennelly-style, with real 3D
   Lambert. `û` comes from projecting world-up into the tangent plane:
   `û = normalize(up_v − n·dot(up_v, n))`, with `up_v = (viewMatrix·(0,1,0,0)).xyz`. There are no derivative signs
   to get wrong **[ours]**.
   - three.js already has a screen-space bump routine, `perturbNormalArb(surf_pos, surf_norm, dHdxy, faceDirection)`,
     from Mikkelsen's "Bump Mapping Unparametrized Surfaces on the GPU". It returns
     `normalize(abs(fDet) * surf_norm - vGrad)`. However, it is compiled only `#ifdef USE_BUMPMAP`
     ([bumpmap_pars_fragment r187](https://github.com/mrdoob/three.js/blob/r187/src/renderers/shaders/ShaderChunk/bumpmap_pars_fragment.glsl.js);
     [Mikkelsen paper](https://mmikk.github.io/papers3d/mm_sfgrad_bump.pdf)). To use it you would copy it under a new
     name and feed `dHdxy = g'(r)·(dFdx(h), dFdy(h))` (chain rule, analytic), *not* `dFdx(g)`, which is noisy at
     1–2 px widths. The tangent-tilt form above is simpler and does the same job.
   - At 1 px width each pixel sees only one wall, so the groove becomes a 1 px light/dark **emboss pair** once lines
     are about 2 px or wider. Below that it shimmers, so scale `k` by the sharp coverage only, never by the faded tone.
2. **Tanaka tint (albedo):** `facing = dot(normalize(n_w.xz), normalize(sun_w.xz))`, where the horizontal part of
   the world normal points downhill. Mix the line colour from ink (facing away from the sun) to a light cream
   (facing the sun), and scale the width by `mix(1, 0.35 + 0.65·|facing|, k_t)` (metR and Graser above). This still
   reads at hair-fine widths where (1) cannot.
3. **Burn or ink darkening in the groove.** Laser relief engraving maps grey to depth: "a deep engraving with
   differing heights, which are created by gray shades". Wood darkening is a separate pass that gives "a nicely
   discolored engraving result" ([Trotec, Relief engraving](https://www.troteclaser.com/en-us/learn-support/helpcenter/relief-engraving)).
   For laser-on-wood use a brown ink at moderate strength. For sand/plaster CNC, keep the ink faint and let (1) do
   the work.

Light matters **[ours]**. The spike's default sun is az 249°, alt 66°. That high sun gives small wall contrast,
because Lambert's cos changes little for a ±20° tilt near the zenith. Grooves read best at alt 25–40°. Tanaka and
the cartographic convention light from the NW, about 315°.

---

## 4. Visual references (what real pieces show)
1. **Below the Boat** (Kara & Robbie Johnson) are laser-cut **Baltic birch** bathymetric charts. Contour layers are
   cut, glued in a stack and hand-finished, with water painted blue and roads **etched** into the land layers
   ([Make:](https://makezine.com/article/craft/laser-cut-bathymetric-charts)). The look: pale birch, dark laser-charred
   edge at every step, so each contour reads as a thin dark line.
2. **Esri, "How to make those cool wood-cut terrain models"** (Hawaii): "the darker lines are cut through and the
   fainter lines are etched" as stacking guides **[snippet]**
   ([ArcGIS Blog](https://www.esri.com/arcgis-blog/products/arcgis-pro/mapping/how-to-make-those-cool-wood-cut-terrain-models), HTTP 403).
   This is two line weights: the cut edge (index-like) and a faint etch (intermediate-like).
3. **Wooden topographic map guide (aramsey118):** the interval is chosen from the elevation range divided by the
   layer count, so Yosemite (478–3,440 m) ÷ 8 layers gives 370 m, rounded to **400 m**. "A few iterations may be
   necessary" ([guide](https://aramsey118.github.io/wooden_topo_map/making_a_map.html)). Stacked models therefore
   show only **~8–15 lines across the whole relief**. Engraved art is far denser.
4. **CNC-carved relief, Carbide 3D community:** a 10″×15″ Douglas fir relief of Mission, BC, roughed with a 1/4″ bit
   and finished with a 1/8″ ball-nose. It has no drawn contours, and low-angle light shows the relief
   ([thread](https://community.carbide3d.com/t/an-experiment-in-topography/34470)). Makers add lines afterwards as a
   V-bit pass (15–30° bits suggested) or by laser-etching onto the carved surface, projecting the SVG onto the STL in
   Fusion 360 **[snippet for the V-bit details]**
   ([LightBurn forum](https://forum.lightburnsoftware.com/t/using-a-diode-laser-and-cnc-router-to-laser-etch-lines-on-3d-topographic-map/32743)).
5. **Paper Terrain** (Alexander Chen, MIT), the base of our spike, is the cream paper slab lit by a low sun
   ([repo](https://github.com/alexanderchen/paper-terrain)).

Takeaway for density **[ours]**: hand-built stacks use a few lines. The engraved wall-art look the owner describes
needs **~1 line every 3–8 px** at the resting view, with index lines clearly heavier. Colours run from pale wood or
cream to a dark brown burn, close to the USGS browns (145, 88, 40 and 179, 134, 89).

---

## 5. Pitfalls

- **Use real metres, not exaggerated height [ours, from the spike code].** The spike sets
  `y = pow(norm(E), 0.9) · maxY · (1 + (M − 1)·country)` (`setHeights`). The `pow` makes equal-metre steps unequal
  in `y`. The **country mask** also scales `y` near the border, so contours computed from `y` would bend and bunch
  along the frontier, and the `layers` terrace mode would quantise them. Pass `E[n]` (metres, already smoothed twice,
  the same surface the geometry and lighting use) as a vertex attribute. The plan positions are then true, and
  `ve` / `capK` / `rise` only change the 3D shape.
- **Piecewise-linear isolines.** A varying `h` is linear inside each triangle, so isolines are straight within a
  triangle and `|∇h|` jumps at edges. With a 400-column grid (~3.4 km per vertex) a triangle is ~2.7 css px at rest
  (invisible) but ~10 px in a close-up (faint kinks) **[ours]**. If that shows, sample `h` from a float texture
  instead, e.g. the spike's 1000-column `contourGrid()`, with `HalfFloatType` + `LinearFilter`. three.js only gates
  linear filtering for `FloatType` on `OES_texture_float_linear`
  ([WebGLTextures r187](https://github.com/mrdoob/three.js/blob/r187/src/renderers/webgl/WebGLTextures.js);
  [extension](https://registry.khronos.org/webgl/extensions/OES_texture_float_linear/)). Half-float's 4 m step at
  4–8 km height is fine for a 200 m interval.
- **Crowding on steep slopes.** Measured on our twice-smoothed DEM inside the border **[ours]**, the slope
  percentiles are p25 0.5°, p50 1.4°, p75 3.4°, p90 5.8° and p99 10.9°. The plan spacing at **200 m** is then
  24.5 / 8.0 / 3.4 / 2.0 km at p25 / p50 / p75 / p90. At **100 m** it is 12.3 / 4.0 / 1.7 / 1.0 km. The remedy is
  the USGS and Golus one: fade intermediates below a minimum gap and keep the index family.
- **Aliasing.** Use `length(vec2(dFdx,dFdy))`, not `fwidth`, which is 40% anisotropic (Reusser). Clamp the drawn
  width to ≥1 device px and dim instead (Golus). Work in **device px**: `dFdx` is per drawing-buffer pixel, so
  multiply CSS-px widths by the pixel ratio, as Cesium does with `czm_pixelRatio`. MDN notes that non-integer
  `devicePixelRatio` "can cause moiré artifacts"
  ([MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)).
- **Performance on M1 [ours, unmeasured].** The added cost per fragment is two `dFdx/dFdy` pairs, two `fract`s, a
  few `smoothstep`s and one `normalize`, which is small next to the standard BRDF plus PCF shadow lookups the
  material already does. The real lever is fill rate: the renderer runs at `min(2, dpr)`. MDN's advice holds:
  "Do as much work as you can in the vertex shader", and if you must trade quality for speed, render "into a smaller
  back buffer". Shadows use `customDepthMaterial`, so the depth pass is untouched.
- **Colour and tone mapping.** `new THREE.Color('#hex')` converts sRGB to the linear working space, but ACES then
  compresses and shifts light creams. Tune the colours by eye on the slab, not in a picker.
- **onBeforeCompile in r187.**
  - `Material.onBeforeCompile(shaderobject, renderer)` is called "immediately before the shader program is
    compiled". `customProgramCacheKey()` defaults to `this.onBeforeCompile.toString()`
    ([Material.js r187](https://github.com/mrdoob/three.js/blob/r187/src/materials/Material.js)). Return a fixed key
    and drive everything through uniforms, so slider changes never recompile.
  - `WebGLRenderer` calls it right before `acquireProgram`
    ([WebGLRenderer.js](https://github.com/mrdoob/three.js/blob/r187/src/renderers/WebGLRenderer.js)).
  - The doc comment recommends TSL/WebGPU for new work, but onBeforeCompile remains supported for `WebGLRenderer`.
- **Chunk order in r187 `meshphysical` fragment** (used by MeshStandardMaterial via `#define STANDARD`):
  `map_fragment → color_fragment → alphamap/alphatest → roughnessmap → metalnessmap → normal_fragment_begin →
  normal_fragment_maps → clearcoat… → emissivemap_fragment → lights_physical_fragment → lights_fragment_begin →
  lights_fragment_maps → lights_fragment_end → aomap_fragment`
  ([meshphysical.glsl.js](https://github.com/mrdoob/three.js/blob/r187/src/renderers/shaders/ShaderLib/meshphysical.glsl.js)).
  - `normal_fragment_begin` declares `faceDirection`, the view-space `normal` and
    `vec3 nonPerturbedNormal = normal;`
    ([normal_fragment_begin](https://github.com/mrdoob/three.js/blob/r187/src/renderers/shaders/ShaderChunk/normal_fragment_begin.glsl.js)).
  - `normal_fragment_maps` only acts under normal-map or bump-map defines
    ([normal_fragment_maps](https://github.com/mrdoob/three.js/blob/r187/src/renderers/shaders/ShaderChunk/normal_fragment_maps.glsl.js)).
  - `lights_physical_fragment` reads `diffuseColor` *after* the normal chunks, so one block injected after
    `#include <normal_fragment_maps>` can change both the albedo and the normal.
  - The vertex shader has `#include <begin_vertex>`, which is where to copy the attribute.
  - The fragment prefix declares `uniform mat4 viewMatrix; uniform vec3 cameraPosition;`
    ([WebGLProgram.js](https://github.com/mrdoob/three.js/blob/r187/src/renderers/webgl/WebGLProgram.js)).
  - `common` defines `inverseTransformDirection` as a macro for
    `transformDirectionByInverseViewMatrix(dir, viewMatrix)`
    ([common.glsl.js](https://github.com/mrdoob/three.js/blob/r187/src/renderers/shaders/ShaderChunk/common.glsl.js)).
  - All of this was checked against `vendor/three-0.187.0/three.module.js` in the repo.

---

## 6. Recommended for our slab

### Scale and defaults [ours]
- **The spike's real scale:** the slab is `SW = 16` world units across the Afghanistan bbox. The country spans
  60.49–74.89°E, about **1,330 km** E–W at 34°N, so the slab is about **1,350 km** across with the margin. That makes
  **1 world unit ≈ 84 km**, not 2,000 km at 8 m/unit, and `realW` in the spike holds the exact figure.
- **Screen scale** (camera fov 33.5°, 1000 css px tall view):
  - rest (`dist` 24.4): ≈ **1.2 km / css px**
  - top view: ≈ 1.6 km/px
  - stack close-up (`dist` 6.9): ≈ 0.35 km/px
- **Interval 200 m, index every 5th (1,000 m).**
  - At rest the median spacing is ~6 px and the steep quarter is ≤ 3 px. Intermediates fade there and index lines
    (≥ 4 px even at p99) carry the mountains.
  - In close-up, 200 m lines are ≥ 5 px almost everywhere.
  - This matches the spike's current `ci: 200` and maplibre-contour's `[200, 1000]` at z11.
  - The twice-smoothed DEM inside the border runs 255–5,944 m (the smoothing cuts the 7,490 m Noshaq peak), which
    gives ~28 levels and 5 index lines (1,000–5,000 m).
- **Widths (css px):** intermediate **0.6**, index **1.2**, roughly the USGS ratio of 0.216 : 0.504 pt.
  **Minimum gap 3 px**: fade out between 3 and 6 px.
- **Colours (sRGB):**
  - highs cream `#F4EBD6`, lows tan `#C9A779`, a tint ramp over 250–5,000 m
  - ink `#7A5434`, between the USGS index brown `#915828` and a burn
  - Tanaka light `#FFF8E8`
- **Groove** `k = 0.8` (engraved; negative = raised). **Ink strength** 0.55. **Tanaka** 0.5. **Sun** for
  showing the grooves: az ≈ 300–315°, alt ≈ 30–40°.

### JS wiring
```js
slabGeo.setAttribute('elevM', new THREE.BufferAttribute(E, 1)); // metres, same vertex order as Y[] in setHeights()
const topo = {
  uInterval: { value: 200 }, uIndexEvery: { value: 5 },
  uLineW: { value: 0.6 }, uIndexW: { value: 1.2 }, uMinGap: { value: 3 }, uDpr: { value: renderer.getPixelRatio() },
  uCrowdTone: { value: 0.6 }, uGroove: { value: 0.8 }, uInk: { value: 0.55 }, uTanaka: { value: 0.5 },
  uTint: { value: 1 }, uReveal: { value: 1 }, uElevRange: { value: new THREE.Vector2(250, 5000) },
  uHigh: { value: new THREE.Color('#F4EBD6') }, uLow: { value: new THREE.Color('#C9A779') },
  uInkCol: { value: new THREE.Color('#7A5434') }, uLitCol: { value: new THREE.Color('#FFF8E8') },
  uSunW: { value: new THREE.Vector3(0, 1, 0) }, // update in placeSun(): sun.position − sun.target.position, normalised
};
slab.material.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, topo);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float elevM;\nvarying float vElevM;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvElevM = elevM;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\n' + TOPO_PARS)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + TOPO_MAIN);
};
slab.material.customProgramCacheKey = () => 'topo-1'; // knobs are uniforms: no recompiles
```

### Fragment: `TOPO_PARS`
```glsl
varying float vElevM;
uniform float uInterval, uIndexEvery, uLineW, uIndexW, uMinGap, uDpr, uCrowdTone;
uniform float uGroove, uInk, uTanaka, uTint, uReveal;
uniform vec2 uElevRange;
uniform vec3 uHigh, uLow, uInkCol, uLitCol, uSunW;

// One family of isolines h = k*I. Returns (sharp line coverage, crowded tone); r = signed metres to the level.
// gpx = metres per device pixel. Distance = |r| / |grad h| (Quilez, Reusser); >= 1px clamp + dimming and the fade
// to mean coverage follow Golus' Pristine Grid.
vec2 topoLines(float h, float I, float widthPx, float gpx, out float r) {
  r = h - I * floor(h / I + 0.5);
  float d   = abs(r) / gpx;                                  // device px to the line centre
  float w   = max(widthPx, 1.0);
  float cov = clamp(0.5 * w + 0.5 - d, 0.0, 1.0) * (widthPx / w);
  float gap = I / gpx;                                       // device px between neighbours
  float keep = smoothstep(uMinGap * uDpr, 2.0 * uMinGap * uDpr, gap);
  return vec2(cov * keep, min(widthPx / gap, 1.0) * (1.0 - keep));
}
```

### Fragment: `TOPO_MAIN` (after `#include <normal_fragment_maps>`)
```glsl
{
  float h   = vElevM;
  float gpx = max(length(vec2(dFdx(h), dFdy(h))), 1e-3);    // length(), not fwidth() (Reusser)

  // Tanaka facing: horizontal downhill direction of the *unperturbed* world normal vs the sun's azimuth
  vec3  nW     = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
  vec2  aspect = nW.xz / max(length(nW.xz), 1e-4);
  float facing = dot(aspect, normalize(uSunW.xz + 1e-5));   // +1: slope faces the sun
  float wK     = mix(1.0, 0.35 + 0.65 * abs(facing), uTanaka); // Tanaka: lines across the light are thinner

  float rI, rX;
  vec2 lI = topoLines(h, uInterval,               uLineW  * uDpr * wK, gpx, rI);
  vec2 lX = topoLines(h, uInterval * uIndexEvery, uIndexW * uDpr * wK, gpx, rX);
  float sharp = max(lI.x, lX.x) * uReveal;
  float tone  = max(lI.y, lX.y) * uCrowdTone * uReveal;
  float r     = lX.x >= lI.x ? rX : rI;

  // 1) sculpted surface colour: tan lows -> cream highs (layer tint, Kennelly & Kimerling)
  vec3 tint = mix(uLow, uHigh, smoothstep(uElevRange.x, uElevRange.y, h));
  diffuseColor.rgb = mix(diffuseColor.rgb, tint, uTint);

  // 2) line colour: ink, lifted toward light cream on sun-facing slopes (Tanaka), burnt into the groove
  vec3 lineCol = mix(uInkCol, uLitCol, uTanaka * max(facing, 0.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, lineCol, clamp(sharp * uInk, 0.0, 1.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, uInkCol, clamp(tone * uInk, 0.0, 1.0));

  // 3) groove: tilt the normal inside the line; uphill wall faces downhill when engraved (uGroove > 0)
  vec3  upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  vec3  upS = upV - normal * dot(upV, normal);              // steepest ascent along the surface (view space)
  float sl  = length(upS);
  if (sl > 1e-3) normal = normalize(normal - uGroove * sign(r) * sharp * (upS / sl));
}
```
Notes:
- `diffuseColor` already holds the sketch `map`. `uTint = 1` replaces it with the sculpted tint; `0.3` keeps the
  pencil showing through.
- `uReveal` can follow the spike's `rise` so the lines engrave in as the slab rises.
- The groove uses only `sharp`, never `tone`, so crowded slopes don't shimmer.

### Knobs to expose (spike panel, "Copy settings")
| Knob | Default | Range | Why |
|---|---|---|---|
| Interval (m) | 200 | 50–500 | density; 100 for close-ups |
| Index every | 5 | 4, 5, 10 | USGS 4th/5th; Mapbox 5/10 |
| Line / index width (css px) | 0.6 / 1.2 | 0.3–2 / 0.6–3 | hair-fine vs bold |
| Min gap (css px) | 3 | 1.5–8 | where intermediates drop (USGS/Imhof) |
| Crowded → tone | 0.6 | 0–1 | 0 = drop lines, 1 = Golus mean tone |
| Groove depth | 0.8 | −1.5–1.5 | engraved (+) / raised (−) |
| Ink | 0.55 | 0–1 | laser burn vs clean CNC sand |
| Tanaka | 0.5 | 0–1 | lit/shadowed lines + width by aspect |
| Tint | 1 | 0–1 | sketch map vs sculpted colour |
| Tint range (m) | 250–5000 | — | where cream starts |
| High / low / ink colours | `#F4EBD6` / `#C9A779` / `#7A5434` | pickers | sand, birch, plaster |
| Sun az / alt | 315° / 35° (for this look) | existing sliders | grooves need a low sun |

Optional later: Reusser's blended octaves with `divisions = 5` instead of the fade, so 200 m lines hand over to the
1,000 m family smoothly as you zoom. Also: the half-float height texture if close-up kinks show.
