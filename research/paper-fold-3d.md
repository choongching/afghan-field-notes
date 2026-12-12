# A folded journal sheet in the 3D scene: techniques

Question (2026-12-12): the opening journal should become one sheet of folded paper. It floats into the scene, unfolds
to show the handwritten entry, folds up again and drifts off while the map's camera moves in underneath, all in one
shot. How do we build that in three.js in this repo? (Technique only. The flow and storyboard come later, on a spike.)

## Summary: the recommended technique stack
- **Fold**: one subdivided plane with an analytic fold in the vertex shader, added to `MeshStandardMaterial` through
  `onBeforeCompile`. Each crease is a line with a small **hinge cylinder** (rounded crease, not a sharp hinge) and
  arc-length is preserved. Folds run in a fixed order, and the hinge radius gives the stacked flaps their gap. Normals
  are rotated **analytically** with the same rotations, and finite differences are used only for the small flutter on top.
- **Paper feel**: bends that go one way at a time (developable surfaces), a slow travelling flutter, a sag/tilt
  driven by speed, **crease memory** (the opened sheet keeps 5–10° at each crease plus a ridge/valley line in shading),
  and a deckled edge from an `alphaMap`.
- **Material**: the same paper tooth as `js/map/paper.js` (`toothTile`) used as a bump/roughness map, one cheap
  back-light term (Paperlab / Frostbite style), soft AO in the crease valleys and under the flaps, and ink as albedo
  *in* the paper (lit with it, thinned on the tooth peaks, faintly visible through the back of the sheet).
- **Writing**: Tegaki still writes onto its own paragraph canvases. Each frame, only the changed paragraph is copied
  into one page texture with `renderer.copyTextureToTexture` (a `texSubImage2D` of that rectangle), with mipmaps and
  max anisotropy. No SDF.
- **Architecture**: **(A) the sheet lives in the map's own scene, renderer and camera**. This needs a split of
  `createPaperMap` into a "stage" (renderer, scene, camera, loop, DoF) that exists early and a map that is built into it
  in slices while the sheet is on screen. The sheet's shadow on the map is a cheap soft projected shadow whose blur
  grows with height, not the sun's shadow map.
- **Motion**: springs for every fold angle (slight overshoot), overlapping panel timing, the sheet's tilt following its
  velocity, a camera rig that blends from "sheet-relative" into the map's orbit, and a rack focus done with the existing
  tilt-shift pass (with one fix for the halo it would draw round a sharp sheet).

---

## 0. What is in the repo today (facts the rest depends on)

- **three.js r187**, vendored at `vendor/three-0.187.0/three.module.js` (+ `three.core.js`). Imported by
  `js/map3d/paper-map.js` line 7. There are no addons: no `EffectComposer`, and the post pass is hand-written.
- **Renderer** (`paper-map.js` ~l.81): `WebGLRenderer({ canvas, antialias: true })`, pixel ratio `min(2, DPR)`,
  `PCFShadowMap`, `ACESFilmicToneMapping`, exposure 1.16. Sun `DirectionalLight` (az 284°, alt 61°, intensity 4,
  4096² shadow map, ortho ±12.5·S, normalBias 0.02·S), hemisphere 0.72 and ambient 0.28. Scene background `#b8b5af`, fog.
  World scale: the slab is `SW = 16` units across, `S = 1.25`.
- **Camera** (~l.903): `PerspectiveCamera(33.5°, …, near 0.12, far 175)` driven by an orbit state
  `cam {lx, ly, lz, dist, elev, azim}` that eases toward `tgt` (`k = 1 − e^(−9 dt)`). Home = `P.oEnd`
  `{lx 2.2, lz −1.6, dist 9.8, elev 32, azim −6}`. The intro dolly starts from `CAM_FROM.dolly`
  (`dist ≈ 26, elev 62`).
- **Tilt-shift DoF** (~l.1125): the scene renders into `dofRT` (HalfFloat, **samples: 0**, **DPR capped at 1.35**) with
  a `DepthTexture`, then a 12-tap golden-angle gather does the blur and **applies tone mapping + colour space in the post
  shader**. The focus distance is `uFocusDist` (a page can override it via `setFocus`).
- **At-rest skipping** (~l.1262): each frame the scene is hashed (`sceneSig`). Matrices, textures' `version`,
  `ShaderMaterial.uniforms` and the slab's `ENG_U` are included, but **uniforms added with `onBeforeCompile` to a standard
  material are not**. Hooks: `pm.on('frame')` fires before each render, plus `setLookY`, `setFocus`.
- **`warm()`** (~l.1352) already does `renderer.compileAsync` (KHR_parallel_shader_compile) and `initTexture` one
  texture per slice. Its own comment says "the shadow pass still compiles on the first frame". That is confirmed in
  r187: `WebGLRenderer.compile` only pre-renders shadow maps for node materials (`three.module.js` ~l.17223–17280).
- **Hand-off today** (`js/site-3d.js`): the overture (DOM + 2D canvases) starts at once. three.js (~2 MB) and the map's
  data are fetched once it plays. **The map is built from ~9 s in** (`buildAfter`: `sleep(9000)` or `atHandoff`). At
  `atHandoff`, the `#map` stage does a CSS fly-in (`--fly`, classes `waiting`/`flying`, `flyFrom 0.4`), then
  `overture.release()` and `pm.playIntro(); pm.start()`. Reduced motion, Data Saver, `?still` and `?nooverture` get no
  overture. No WebGL 2 sends the page to `flat.html`.
- **Tegaki** (`vendor/tegaki-1.1.0`): each paragraph is its own DOM canvas. On every `update({time})` the engine
  **clears and repaints the whole paragraph canvas** at `offsetWidth × DPR × quality.pixelRatio`
  (`core-Bh1a9AZq.mjs` `_render`, ~l.3254–3272). So the host element must be **laid out** (it can be invisible, but not
  `display:none`). `journal-camera.js` already knows where the pen is (`penAt(t)`) and uses `inkFor(zoom)` to size the ink.
- `js/map/paper.js` exports `toothTile(o, dpr)` and `mottleTile(o)`. These are the user-tuned paper (`PAPER_DEFAULTS`),
  so the sheet can use the same grain.

---

## 1. Folding a sheet in three.js

### Findings
**Four ways to do it**

| Approach | Crease quality | Stacked flaps | Normals | Shadows | Cost / fit |
|---|---|---|---|---|---|
| **Analytic fold in the vertex shader** (crease line + hinge cylinder) | Rounded crease of any radius; smooth if the grid is dense across the crease | Gap comes free from the hinge radius; order of folds = physics | Analytic (rotate the normal with the same rotation) or 2 finite-difference probes | Need the same code in `customDepthMaterial` (or no shadow-map shadow) | Cheapest at run time; a few uniforms per fold; **recommended** |
| Skinned mesh, one bone per panel | Bend at the hinge only as good as the weight falloff, so creases look rubbery or stretch | Manual offsets | Skinning handles them | Built in (skinning is in the depth shader) | Needs a rig built in code or a DCC tool; awkward to tune with knobs |
| Morph targets / baked animation (VAT) | Whatever the offline sim produced (can be beautiful) | Solved offline | Baked or CPU-recomputed | Free if CPU-updated | Fixed motion, no knobs, large files (Codrops crumpled paper: 50 frames, 3,500 points, a 1.7 MB EXR + a 1.2 MB FBX) |
| Separate rigid panel meshes hinged in a Group | **Sharp** hinges, a gap or overlap at every crease | Easy (offsets per mesh) | Flat per panel | Built in | Simple but looks like boards; driftime does this in one shader (see below) |

**Paperlab** (Noor Mtir, Codrops Oct 2026, Apache-2.0) is the clearest primary source for the analytic fold. Its
rule: every bend **preserves arc length**: "a point at distance `s` along the sheet turns through `s / r`".
Naive sine displacement stretches the sheet and smears what is printed on it. Its `fold` deformer
(`packages/paperlab/src/deformers/fold.ts`) has a GLSL twin of the JS:
- A crease is `(angle, offset, foldAngle φ, radius r)`. For a point with `s = dot(p.xy, dir) − offset > 0`:
  inside the hinge (`s ≤ r`) the sheet wraps a cylinder of signed radius `R = r/φ`. Past it, the flap carries on
  **rigid** along the arc's end tangent. "Incoming z rides the rotated surface normal", so a fold applied after
  another fold carries the earlier flap with it.
- **Several folds = several instances in a fixed order.** Their letter-fold (`behaviors/letter-fold.ts`): the bottom
  third folds first, the top third second, and "the top flap … hinges on a wider crease (radius × 2.2) so it lies on top
  of it". An earlier overlapping schedule made the top flap pass through the bottom one. Their timing: bottom
  0–54 % of progress, top 46–100 % (8 % overlap). Angles stop at 179° / 177°, not 180°.
- Stacking for free: at φ = π the flap lies `2R = 2r/π` above the sheet. With a hinge radius of a few mm in sheet
  terms, that is a real, depth-safe gap. Our depth precision is far finer: near 0.12, a 24-bit buffer gives about 5e-6
  units at 3 units distance and about 5e-5 at 10, so gaps of 1e-3 never z-fight. `polygonOffset` does **not** help
  here, because it shifts the whole draw and the overlap happens inside one mesh.
- Normals: the hero path recomputes vertex normals on the CPU (their own loop: 0.18 ms for 16.6k vertices, against
  1.37 ms through three). The GPU path takes **two tangent probes** (`plDisplace(p + dx)`, `plDisplace(p + dy)`,
  cross product), because "exact normals of an arbitrary stack have no closed form". For **folds alone** there *is* a
  closed form: each region is a rotation about the crease axis, so the normal rotates by the same angle (see the
  prototype at the end).
- Grid density: `segmentsForArc(span, radius)`. The crease arc needs several vertices across it, and on a uniform grid
  "the density it needs is the density the whole sheet gets". Better for us: our creases are **known, fixed lines**,
  so build the plane with rows **packed around each crease** (e.g. 10–14 rows inside each hinge band, 20–30 rows over
  each panel). About 3–6k vertices gives smooth creases at little cost.

**driftime 2025** (the inspiration; I read its production bundle). The `LetterFold` component lazy-loads a small
R3F scene (`_next/static/chunks/0_hwfx2fk50vb.js`) with a hand-written `ShaderMaterial`:
- A **tri-fold** of a thin `BoxGeometry(aspect, 1, 0.002·aspect, 1, 240, 1)` (240 rows, a real paper thickness, so the
  edge shows when edge-on). The middle panel hinges on the top crease and the bottom panel on the middle panel.
  Angles are combined (`absolute = outer + inner`). **Hinges are sharp** (rigid panels, analytic panel normals
  `vec3(0, sin a, cos a)`).
- Unfold order is the reverse of the fold: "the outer fold opens first, then the inner fold … a slight overlap keeps it
  fluid" (outer over 0–55 %, inner over 45–100 %, each `smoothstep`ed).
- **Flex**: a swinging panel bows toward the camera by `flex·4u(1−u)·sin(along/panel·π)` (flex 0.06). It "peaks halfway
  through its motion and eases to nothing when folded or flat", so it flexes "like paper opening rather than a rigid
  board".
- **Stacking**: an explicit depth gap `0.012·uFold·clamp(cos(outer)·8, −1, 1)`, "whose sign flips as the pair passes
  edge-on", plus a hair-wide "seam" band in the fragment shader so no text leaks through a crease while folded.
- The fold progress comes from a **spring** (`stiffness 70, damping 20, mass 1`, driven by scroll). That is a damping
  ratio of about 1.2, so it is overdamped with **no overshoot**. The letter is the real DOM letter, rasterised with
  html-to-image into a `CanvasTexture` (LinearFilter, **no mipmaps**, max anisotropy). The transparent canvas's camera is
  placed (`fov 45`, `z = (1 + 2·margin) / (2·tan 22.5°)`) so the **flat sheet lands pixel-exactly on the DOM letter**,
  which is then swapped in. This is a separate-overlay design (our option B), and it works because the end state is a
  flat page in the DOM.
- There is also a fold sound (`/sounds/paper-fold-1.mp3`, `-2.mp3`) on its own channel at 0.05 volume.

**Page-curl shaders** are the same family as a fold: a cylinder rolled across the sheet. turngl (PDF pages as
`CanvasTexture` on a subdivided plane, vertices wrapped round a cylinder about the spine, "32 segments" controls curl
quality) and `webgl-page-curl` (`curlRadius`) are worth reading for the cylinder maths. Fragment-only page curls (the
alvarotrigo generator) don't give real geometry, so there are no shadows and no lighting, and they don't fit.

**Shadows with a custom vertex shader** (verified in the vendored source): r187's shadow pass uses
`object.customDepthMaterial` when set, otherwise its own `MeshDepthMaterial`, which **does not** see your vertex
changes. The `Object3D` doc comment says it outright: "if you are modifying vertex positions in the vertex shader you
must specify a custom depth material for proper shadows". The usual pattern is a `MeshDepthMaterial({ depthPacking:
RGBADepthPacking, alphaMap, alphaTest })` with the same `onBeforeCompile` fold injected at `#include <begin_vertex>`.
`paper-map.js` already does this for the slab's cut (`slab.customDepthMaterial`, l.424).

### Recommendation
Analytic vertex-shader folds, Paperlab-style (hinge cylinder + rigid flap, arc-length preserving, folds in a fixed
order), on a `MeshStandardMaterial` via `onBeforeCompile`, so it gets the map's sun, hemisphere, fog and tone mapping
for free. Rows packed at the creases. Analytic normals for the folds. Borrow driftime's **mid-swing flex**,
**underlap shade** and **seam band** as small refinements. Two or three creases are plenty: a letter (tri-) fold, or a
tri-fold then a half fold across for a "map fold". A cross fold needs the second fold to act on the already-folded
packet, which the sequential model handles. Keep it to ≤ 4 fold instances (uniform arrays of 4).

Sources: https://tympanus.net/codrops/2026/10/18/real-folds-real-fire/ ·
https://github.com/NourMtir0722/Paperlab (`deformers/fold.ts`, `behaviors/letter-fold.ts`, `core/normals.ts`,
`field/compose.ts`) · https://2025.driftime.com/ (bundle chunks `16weu28.5-48u.js`, `0_hwfx2fk50vb.js`) ·
https://tympanus.net/codrops/2026/09/19/crumbled-paper-houdini-vat-threejs/ · https://github.com/oguzhanT/turngl ·
https://npmjs.com/package/webgl-page-curl · https://alvarotrigo.com/fullPage/page-flip-effect/ ·
https://discourse.threejs.org/t/shadow-with-vertex-shader/25468 ·
https://discourse.threejs.org/t/customdepthmaterial-vertex-shader/45838 ·
https://discourse.threejs.org/t/why-must-specify-a-customdepthmaterial-for-proper-shadows-when-modifying-vertex-positions/70715 ·
https://threejs.org/docs/#api/en/core/Object3D.customDepthMaterial ·
https://apps.amandaghassaei.com/OrigamiSimulator/ (a physics sim; useful as a reference for how real creases look, too
heavy to use)

---

## 2. Paper that isn't a flat plane

### Findings
- **Keep it developable.** Paper bends in one direction at a time (cylinders, cones). A dome or saddle needs
  stretching, and that is what makes a sheet read as cloth or rubber. Paperlab builds everything on this rule (bends
  preserve arc length; its "wave/drape" deformers "pull the sheet inward so it doesn't read as stretched").
  In practice: sag = one gentle cylindrical bow about one axis (radius ≫ sheet), plus at most one corner lift (a cone
  about a diagonal), each small.
- **Flutter while floating**: low-frequency, low-amplitude, and *travelling*. A bend wave that moves from the leading
  edge to the trailing edge (e.g. `bow(x − c·t)`), at about 0.2–0.5 Hz, plus a very slow roll/pitch of the whole sheet.
  High-frequency noise reads as jelly. Real falling sheets alternate between gliding along their own plane and pitching
  up at the end of each swing ("flutter" vs "tumble": Andersen, Pesavento & Wang, *J. Fluid Mech.* 2005). For a
  floating sheet: **tilt follows velocity** (the leading edge lifts into the motion) and **the trailing edge lags**
  (more bow the faster it moves). Drive both from the path's velocity, not from a clock.
- **Crease memory**: Paperlab's `memory.ts`. Paper is plastic: "a sheet folded to 180° and back … comes out pristine.
  That is correct for cloth and wrong for paper". A crease is "a FLOOR on the fold at its line": as the live fold
  opens, its angle stops at the remembered depth instead of 0. Their kraft constant: folded flat, it rests around 30°
  open (`180 × 0.85 × 0.2`). Our sheet is a writing paper held open to be read, so **5–10° residual** per crease looks
  right, plus a sharper crease radius than the live fold ("a crease is not a fold: … the line where [fibres] already
  gave up"; `CREASE_RADIUS 0.03` vs the fold's 0.04). In the fragment shader, a **signed** ridge/valley line ("positive
  draws a ridge and negative a groove … Unsigned strength is why every crease used to render as the same grey smudge").
  driftime does the same with a "pressed fold line": a fine bright crest (+0.01) with soft shadow just either side
  (−0.02), width 0.003.
- **Deckled / imperfect edge**: an `alphaMap` (a 1-D noise along each edge, rendered once into a canvas) with
  `alphaTest`, or `alphaToCoverage` for soft edges. Note that the DoF render target has **no MSAA** (`samples: 0`), so
  `alphaToCoverage` and edge AA do nothing while DoF is on (see §5). If the sheet casts into a shadow map, the depth
  material needs the same `alphaMap` + `alphaTest` (as the slab's).
- **Thickness**: a zero-thickness double-sided plane vanishes when edge-on, while a real sheet reads as a hairline.
  driftime uses a 0.002-thick box. For us, a single plane plus a thin edge strip (or the box) is fine. It is only visible
  for a frame or two while the sheet turns.

### Recommendation
Stack the deformations in this order: **folds (with crease-memory floors) → static sag (one bow) → flutter wave (scaled
by speed and by "how open" the sheet is, so a packet stays stiff) → velocity tilt** (on the object transform, not in the
shader). Ridge/valley crease shading always stays on (the folds happened). Deckled alpha edge, tuned to the user's
taste ("imperfect, uncluttered").

Sources: https://github.com/NourMtir0722/Paperlab (`deformers/memory.ts`, `surface/creases.ts`) ·
https://tympanus.net/codrops/2026/10/18/real-folds-real-fire/ · Andersen, Pesavento & Wang, "Unsteady aerodynamics of
fluttering and tumbling plates", J. Fluid Mech. 541 (2005), https://doi.org/10.1017/S002211200500594X ·
driftime bundle (as above)

---

## 3. The paper material

### Findings
- **Fibre and tooth**: we already have the user-tuned procedural paper (`js/map/paper.js`: tooth + fibres as a height
  field, broad mottle, seeded, seamless; `research/paper-texture.md`). `toothTile()` can be used as a `bumpMap` (or
  turned into a normal map once with a Sobel pass on a canvas) plus a `roughnessMap`. The slab shader also has a cheap
  `rNoise` tooth (l.510, l.576) that can be copied as-is. **Don't** put the screen-wide paper grain overlay
  (`mountPaper`) over a moving 3D sheet. `site-3d.js` already notes that over a moving 3D table "it would swim" (the
  shower-door effect from `research/paper-texture.md`).
- **Colour**: the map's paper uniform is `#ebe7dd` (`uPaperCol`). The sheet sits in the same light (sun 4.0, hemisphere,
  ACES Filmic, exposure 1.16), so its albedo must be **calibrated on screen**: a face-on, fully lit sheet should read
  about `#ebe7dd` in a screenshot. ACES compresses and desaturates bright warm tones, so the albedo will not be the hex
  you want to see. `toneMapped = false` does **not** escape it while DoF is on, because the post pass applies tone
  mapping itself.
- **Back-lighting / translucency without transmission**: Paperlab's `surface/translucency.ts`: "No refraction, no
  transmission pass, no `MeshPhysicalMaterial` … one dot product and an additive emissive term".
  `behind = clamp(−dot(n, L))`, scaled by `mix(0.25, 1, |dot(n, v)|)` (a grazing view passes less light), plus an
  ambient floor so a sheet edge-on to the lamp isn't black. Then **× an ink filter**: "what comes through a backlit
  sheet is the lamp MINUS whatever is printed on it", so the writing reads dark against the glow. This is the same family
  as Barré-Brisebois & Bouchard's GDC 2011 translucency approximation (Frostbite / Battlefield 3). Add a little
  **wrap lighting** (half-Lambert-style `(n·l + w)/(1 + w)`, w ≈ 0.2–0.3) so the panel facing away from the sun doesn't
  drop to flat ambient. Both are added in `onBeforeCompile` at `#include <lights_fragment_end>` (add to
  `reflectedLight.indirectDiffuse` / `totalEmissiveRadiance`).
- **Ink seen through the back**: on `!gl_FrontFacing`, sample the ink texture at the mirrored UV and darken ~6–10 %.
  This is how a written-on sheet really looks from behind, and it costs one texture read.
- **Crease AO and underlap**: no SSAO (the repo's single 12-tap DoF pass is the post budget). Use analytic terms:
  (1) in a **valley**, darken within ~2–3× the hinge radius by `k·(φ/π)`, i.e. stronger as the fold closes;
  (2) driftime's **underlap shade**: a strip of the base panel just past the folded flap's edge gets −6 % with a soft
  0.012 fade, "present only while folded, gone once flat"; (3) the ridge/valley line from §2.
- **Soft shadow of the sheet on the map**: the sun shadow map isn't the right tool. PCF penumbrae **don't widen with
  distance** (the sheet a few units up would cast a crisp shadow, and the sun at alt 61° offsets it by ~0.55 × height,
  often out of frame). Its shader also only compiles on the first shadow frame (§0), which is a hitch. three's answers
  are contact shadows (the `webgl_shadow_contact` example: render the object from below into a small RT, blur, show on
  a plane) and PCSS (`webgl_shadowmap_pcss`). For a sheet over relief, a plane would cut into the mountains, so:
  **render the sheet's silhouette top-down into a 256² render target with mipmaps, and sample it in the slab's and the
  floor's fragment shaders by world xz** with `textureLod(lod = f(height))`. Use two reads: a soft "sky" darkening
  straight under the sheet (high lod, weak) and the sun's shadow offset by `height · sunDir.xz / sunDir.y` (lod grows
  with height). Cost: one tiny extra render plus a mipmap generation per frame, while the sheet is above the land only.
  The slab already has an `onBeforeCompile` with `ENG_U` uniforms, so the hook is there.
- **Ink in the paper** (not printed on top): treat ink as **albedo** (mix the paper colour to `#37332e` by the ink mask,
  in linear space) so it takes the same light, shadow and translucency as the paper. Let the tooth thin it a little
  (`ink *= mix(1, toothMask, 0.15–0.3)`), as the slab does for graphite ("graphite only on the paper's tooth", l.512).
  Keep roughness high on ink too (dried ink is not glossy at this scale).

### Recommendation
`MeshStandardMaterial` (roughness ~0.9, the map's own paper look) + `onBeforeCompile` for: fold, tooth bump from
`toothTile`, ink-as-albedo, wrap + back-light with the ink filter, back-face ghost of the ink, crease line, valley AO and
underlap shade. Sheet shadow = top-down silhouette RT, mip-blurred by height, sampled by the slab/floor shaders. Set
`castShadow = false` on the sheet (no shadow-map hitch, no crisp wrong shadow). The flaps shadowing each other is
covered by the underlap and valley terms.

Sources: https://github.com/NourMtir0722/Paperlab (`surface/translucency.ts`) ·
https://ea.com/frostbite/news/approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look ·
Valve, "Shading in Valve's Source Engine" (half-Lambert), SIGGRAPH 2006 course notes,
https://cdn.cloudflare.steamstatic.com/apps/valve/2006/SIGGRAPH06_Course_ShadingInValvesSourceEngine.pdf ·
https://threejs.org/examples/#webgl_shadow_contact · https://threejs.org/examples/#webgl_shadowmap_pcss ·
https://discourse.threejs.org/t/shadow-contact-threejs/29505 · this repo: `research/paper-texture.md`,
`js/map/paper.js`, `js/map3d/paper-map.js`

---

## 4. The writing on the sheet

### Findings
- **Keep Tegaki** (the user's pen, stroke by stroke; the taste rule forbids masks/wipes). Its paragraph canvases are
  repainted in full on each `update()` and sized from layout (`offsetWidth × DPR × pixelRatio`). So: keep the `.ov-page`
  paragraphs in the DOM, laid out at the page's real column width but invisible (`visibility: hidden` or off-screen;
  **not** `display: none`). Set Tegaki's `quality.pixelRatio = texelsPerCssPx / devicePixelRatio` so each paragraph
  canvas is already at the page texture's texel density (no second resampling).
- **One page texture, only the dirty rectangle uploaded.** A full `CanvasTexture.needsUpdate` re-uploads the whole
  image: 2048 × 2896 RGBA is about 24 MB per frame. If Chrome has the 2D canvas on the GPU this is a GPU copy. If the
  canvas is CPU-backed (e.g. `willReadFrequently`, or Chrome's own heuristics) it is a real CPU→GPU transfer of several
  ms. r187's `renderer.copyTextureToTexture(src, dst, srcRegion, dstPosition)` does a `texSubImage2D` of just that
  region from a canvas source (verified in `three.module.js` ~l.19191–19420; it sets `UNPACK_SKIP_PIXELS/ROWS`, which
  WebGL 2 applies to DOM sources), and **regenerates the mipmaps** afterwards if `dst.generateMipmaps`. Each frame only
  the paragraph being written changes: a band of roughly 2048 × 150–250 texels, ~1–2 MB. Use `src` = a texture whose
  `image` is that paragraph's canvas, and `dst` = the page texture (allocated once with `renderer.initTexture`, never
  `needsUpdate` again).
  - Gotchas: `copyTextureToTexture` uses `dst.flipY` and `dst.premultiplyAlpha` for the upload, and with `flipY` the
    destination y is bottom-up. Set `flipY = false` on the page texture and flip v in the UVs. The paragraph canvas can
    change size (`_fitCanvasToInk`), so check its size each frame and clear the old rect when it shrinks.
  - The texture only needs the **ink mask** (alpha). The colour comes from the shader (`#37332e`), so colour space
    and premultiplication don't matter much (`colorSpace = NoColorSpace`).
- **Resolution.** The reading close-up decides it. Today the journal camera reads at zoom 1.3, and `inkFor(1.3) = 1.5`
  × DPR. On a 1512 × 982 CSS-px laptop at DPR 2, a sheet filling ~85 % of the height is ~1670 device px tall, and at a
  1.3× push ~2170. So a page texture **~2048–2900 texels tall** (A-ratio: ~1448–2048 wide) keeps ≥ ~1 texel per device
  pixel. WebGL 2 guarantees only `MAX_TEXTURE_SIZE ≥ 2048`, though laptops report 8k–16k. Pick the size from
  `renderer.capabilities.maxTextureSize` and the close-up; NPOT + mipmaps is fine in WebGL 2.
- **Filtering.** Mipmaps on (`LinearMipmapLinearFilter`): the sheet also goes small and steep as it drifts off over the
  map, and without mipmaps it shimmers. Anisotropy = `renderer.capabilities.getMaxAnisotropy()` (usually 16) for the
  steep angles. driftime turns mipmaps off because its sheet is always big; ours isn't. The mip regeneration after each
  sub-copy is a GPU `generateMipmap` on the page texture and costs little next to the upload.
- **The real sharpness limit is the DoF target, not the texture.** `dofRT` is rendered at **DPR ≤ 1.35** and then
  stretched to the canvas. Handwriting read close in 3D would be visibly softer than today's DOM overture (DPR 2 × 1.5).
  See §5 for the fix.
- **Alternatives considered.** SDF text (troika-three-text and the like) is for fonts: it can't do Tegaki's pressure,
  taper, boil and per-letter variation. Strokes as 3D geometry would be a rewrite of Tegaki. Running Tegaki in a worker
  on an OffscreenCanvas isn't possible as it stands, because it reads DOM layout. So: CanvasTexture plus dirty
  rectangles.

### Recommendation
Tegaki → per-paragraph canvas (at texel density) → `copyTextureToTexture` of the active paragraph's rect into one page
texture (ink mask, mipmapped, max anisotropy, `flipY false`) → the sheet shader uses it as ink-in-paper. The title can
stay DOM (written before the sheet arrives) or go on the sheet the same way. That is a flow decision for later.

Sources: https://threejs.org/docs/#api/en/textures/CanvasTexture ·
https://threejs.org/docs/#api/en/renderers/WebGLRenderer (`copyTextureToTexture`, `initTexture`, `compileAsync`,
`capabilities.getMaxAnisotropy`) · WebGL 2 spec, pixel-store parameters for uploads from `TexImageSource`:
https://registry.khronos.org/webgl/specs/latest/2.0/ · vendored sources (`vendor/three-0.187.0/three.module.js`,
`vendor/tegaki-1.1.0/core-Bh1a9AZq.mjs`) · driftime bundle (CanvasTexture settings)

---

## 5. Integration: two architectures

### (A) The sheet is a mesh in the map's own scene, renderer and camera
**For**: truly one shot. One camera, one light, one tone mapping, one DoF. The sheet's shadow lands **on the relief**.
The rack focus is a real focus pull through the existing tilt-shift pass. When the sheet lifts away, the land is
literally under it.

**Against**: the renderer, scene, camera and render loop must exist **before** the journal starts, while today they are
created inside `createPaperMap` together with the map, ~9 s in. And three.js (~2 MB) has to be loaded before the sheet
can appear. What it takes:
1. **Split `createPaperMap`**: a small `stage` (renderer, scene, camera rig, lights, DoF pass, `sceneSig` / loop,
   `warm`) made as soon as three.js is in. `createPaperMap({ stage, … })` then builds the slab, skirt, floor, names and
   stacks **into** that scene, in its existing `await slice()` steps. Two `WebGLRenderer`s on one canvas/context isn't
   supported (they share GL state without knowing it), so a real split is needed.
2. **A camera-rig hook** next to `setLookY` / `setFocus`, e.g. `setRig(fn)`: while set, the stage writes
   `camera.position` / `lookAt` from the sheet's shot instead of the orbit. Hand-off = blend the rig's **position and
   look point** into the orbit's (not its angles), then `playIntro({ from: current pose })` so the map's dolly carries
   on from wherever the shot is (today `CAM_FROM.dolly` is a fixed pose). The CSS fly-in (`flyFrom`, `waiting`/`flying`
   feathered edges) is no longer needed: the camera does the arriving.
3. **At-rest skipping**: the sheet's `onBeforeCompile` uniforms aren't in `sceneSig`. Either add a `sigExtra` hook or
   run `lazy: false` until the sheet is gone. (The page texture's `version` is hashed already.)
4. **Building the map behind the sheet without hitches**: the CPU parts are already sliced. The GPU parts:
   `compileAsync` (`warm()`) for the slab, skirt and stacks; `initTexture` one per slice (also `warm()`); the 4096²
   shadow map allocation and its depth-shader compile on the **first shadow render** (not covered by `compile` in
   WebGL). Force that first shadow render at a planned quiet moment (e.g. while the sheet is held still and being read)
   by rendering once with the slab visible, or keep the slab hidden until after a pre-render. **Measure it**
   (`visual-check` perf run): a 50–150 ms stall in the middle of a slow flutter would show.
5. **If the map isn't ready** when the sheet is done: the sheet keeps floating (its idle flutter) instead of the pencil
   "still coming" loader. That is a physical way to wait.
6. **DoF changes for this shot**:
   - **Resolution**: during the sheet, render `dofRT` at the full pixel ratio (≤ 2) and drop back to 1.35 after
     `introend` (one reallocation at a quiet moment). The map isn't drawing much while the sheet fills the frame.
   - **MSAA**: `dofRT` has `samples: 0`, so the sheet's thin bright edges against the dark map would crawl as it moves.
     Use `samples: 4` while the sheet is on screen. r187 resolves the depth of multisampled targets when a
     `depthTexture` is attached (`resolveDepthBuffer`, blit ~l.13159–13221). Or turn on `alphaToCoverage` for the
     deckled edge.
   - **Halo**: in the gather, a nearer sample always counts in full (`w = (sd < d) ? 1.0 : …`). Around a **sharp
     sheet over a blurred map** that bleeds the sheet's colour outward as a pale halo. Gate near samples by their own
     CoC: `w = (sd < d) ? smoothstep(0., 1., sCoc*uMaxBlurPx/ max(1., length(off/texel)) ) : …` (a near sample only
     spreads as far as its own blur reaches).
   - Rack focus = animate `uFocusDist` (the `setFocus` hook exists). Note `uBlurScale` goes to 0 above elev 58–88°, so
     a top-down shot is always sharp.

**Perf budget (A)**: the sheet is ~3–6k vertices with one standard material, ~nothing. Text upload ~1–2 MB/frame.
Shadow RT 256² + mips, ~nothing. Tegaki repaint, as today. DoF at full DPR is the main cost (12 taps at ~3000 × 2000):
fine on Apple silicon, a few ms on older Intel iGPUs. Hold 60 fps by keeping the map's heavy draws hidden (or
`visible = false`) until the sheet starts lifting.

### (B) A separate transparent WebGL canvas on top, camera matched at hand-off
**For**: no refactor of the map. The sheet can start as soon as three.js loads. The map is built exactly as now.
driftime does exactly this (an `alpha: true` canvas over the page, its camera fitted so the flat sheet lands on a DOM
element, then swapped).

**Against**:
- **No real shadow on the map.** A fake needs a second overlay with `mix-blend-mode: multiply` (the sheet's canvas can't
  multiply itself without darkening its own paper), and it won't follow the relief.
- **Two light setups and two tone mappings** to keep identical by hand.
- **DoF can't relate the two**: the overlay sheet would need its own blur (CSS `filter: blur()` on the overlay works for
  a sheet at roughly one depth).
- **Two WebGL contexts**: double GPU memory for anything shared. The sheet's renderer must render in the same rAF as the
  map's, after `pm.on('frame')`, copying `pm.camera.matrixWorld` / `projectionMatrix`, or the sheet judders one frame
  against the land. After the hand-off, `renderer.forceContextLoss()` and remove the canvas.
- The seam shows whenever the sheet should pass behind something. It never should here, but it also can never touch
  the land.
- CSS 3D (OriDomi-style hinged divs) is a lighter B: sharp text from the DOM, but sharp hinges, no bend and no real
  light. It would read as "software" to this user.

### Recommendation
**A.** The user's brief ("as if the paper was floating above the map and moved off to reveal it"; physically plausible,
never clinical) is exactly what a shared scene gives: one light, one lens, a shadow on the land. B is the fallback if
the split of `paper-map.js` turns out too risky, or a quick way to try the fold and the writing on a spike before
touching the engine. Either way: design it first on a spike page (`spike/paper-fold.html`, all knobs + "Copy
settings", over the live map), as the repo's rules require.

**Fallbacks (unchanged)**: no WebGL 2 → `flat.html` (which keeps its DOM overture). Reduced motion, Data Saver,
`?still`, `?nooverture` → no overture, the finished map. Any error building the sheet → today's DOM overture
(`startOverture().catch` already falls back), so the existing overture code stays as the fallback path.

Sources: this repo (`js/map3d/paper-map.js`, `js/site-3d.js`, `js/overture.js`, `js/journal-camera.js`) ·
https://threejs.org/docs/#api/en/renderers/WebGLRenderer (`compileAsync` uses KHR_parallel_shader_compile; confirmed in
vendored source ~l.17342) · https://threejs.org/docs/#api/en/renderers/WebGLRenderTarget (`samples`,
`depthTexture`) · driftime bundle (overlay camera fit) ·
https://www.sitepoint.com/creating-folded-paper-effect-oridomi (CSS 3D folding precedent)

---

## 6. Motion: making it physical and cinematic

### Findings and techniques
- **Springs, not tweens, for every fold angle.** Use `x'' = −k(x − target) − c·x'`, and give each crease its own
  spring. Damping ratio ζ = c / (2√(k·m)): driftime's (70, 20, 1) gives ζ ≈ 1.2, so no overshoot. For paper landing open,
  **ζ ≈ 0.6–0.8** gives one small overshoot (2–4° past the resting angle) and a settle. A heavier, stiffer packet
  closing can use ζ ≈ 0.9–1. Because the targets include the crease-memory floor, the sheet "falls back" a few degrees
  after opening flat, which is what a real letter does.
- **Overlapping panel timing.** The fold that was made last opens first (outer before inner). Start the next panel when
  the previous one is ~45–60 % through (driftime overlaps by 10 %, Paperlab by 8 %; a little more reads as one hand
  opening the sheet rather than a machine). Folding back up runs in the reverse order, a bit quicker. **Mid-swing flex**
  (driftime's `4u(1−u)` bow) on each moving panel, toward the side it's moving from (air resistance), sized by the
  spring's velocity rather than by `u`.
- **The sheet's path.** A smooth spline (Catmull-Rom/Bezier) sampled by arc length, with an ease that matches real
  drift: arrive with some speed, **decelerate into the reading pose**, then a slow bob (0.15–0.3 Hz, a few mm). Its
  **attitude follows the velocity** (pitch and roll toward the direction of travel, a little lag) and the trailing-edge
  bow grows with speed. On leaving: an ease-*in* (it gathers speed), with a slight turn as it catches the air. It leaves
  the frame physically, never by fading (the taste rule).
- **Camera language** (techniques for the spike's options, not a storyboard):
  - While reading: the camera is **parented to a rig that follows the sheet** (it reads the writing the way
    `journal-camera.js` does today: aim from `penAt(t)`, a Gaussian lag/lead, handheld breathing). The push-in is a
    real dolly (distance), not a zoom.
  - Hand-off: **blend two rigs** (sheet rig → map orbit) by a weight with ease-in-out, mixing position and look-at
    point. The sheet lifts up and out of frame while the camera tilts down and dollies toward the land. Because the
    camera is moving down and the sheet is moving up and away, the parallax sells the depth.
  - Avoid moving the camera and the sheet at the same speed in the same direction (the sheet looks glued to the screen,
    like the shower-door effect). Let the sheet lead or lag.
- **Rack focus.** Animate `uFocusDist` from |camera − sheet| to the land's distance (the orbit's `cam.dist`) over
  ~1–1.5 s with an ease-in-out, **starting slightly before** the sheet starts to lift (a focus puller anticipates).
  With the current knobs (sharp zone 0.085 of focus distance, full blur at 0.48), a sheet at ~3 units over land at ~10
  blurs the land fully while reading (|10 − 3|/3 ≈ 2.3 > 0.48). A very small FOV change during the pull (focus
  breathing, < 1°) is optional realism.
- **Sound** (optional, after the user decides): driftime plays a short paper-fold sample per fold on a quiet channel
  (0.05). A rustle on each unfold would suit the hand-made feel. It needs the same "visitor has clicked" gate as the
  music.

Sources: driftime bundle (spring constants, panel overlap, flex, fold sounds) · Paperlab `letter-fold.ts` (overlap,
order) · Andersen, Pesavento & Wang 2005 (glide/pitch of falling plates) · this repo `js/journal-camera.js`,
`.claude/skills/taste` (no fades or wipes; things leave physically)

---

## Open questions / risks
1. **Refactor size (A)**: splitting `createPaperMap` into a stage + map touches the engine that the rest of the site
   relies on (stacks, surround, seal face, frame controls via `pm.map`). It needs care, plus the e2e/perf checks.
2. **Load order**: three.js (~2 MB) must be in before the sheet appears. Today the overture deliberately doesn't wait for
   it (slow 4G: 19 s vs 6 s). The ink drop and title can stay DOM while it loads, but if the sheet is the *first* thing,
   slow networks wait longer.
3. **First shadow-render hitch** and the map's GPU uploads while the sheet is moving. They must be placed and measured.
4. **Handwriting sharpness in 3D** vs today's DOM overture: it needs the full-DPR DoF target during the sheet; check
   at DPR 2 and on a 4K external screen.
5. **Colour under ACES**: the sheet's albedo must be tuned by screenshot to read ~`#ebe7dd`. The map's paper and the
   sheet must not disagree.
6. **The DoF halo fix** changes a shared pass. Check the map's own look (stacks, hover focus) after it.
7. **Readability vs motion**: a sheet that flutters while being read is harder to read. The flutter should calm right
   down during reading (spike knob).
8. **Skip**: the sketched Skip must still work. It should fold the sheet and send it off quickly (physically), not fade
   it. Today `skipOut` fades `.ov-cam`, which would need a 3D equivalent.
9. **Accessibility**: the words must stay in the DOM for screen readers (they already are, in `.ov-page`).

---

## Minimal technical prototype (outline)

### Geometry
```js
// A-ratio sheet in local xy (z = out of the front face), rows packed at the creases
const W = 1.2, H = 1.7;                       // world units (the slab is 16 wide); tune on the spike
const creasesY = [-H / 6, H / 6];             // letter fold
const ys = packedRows(-H / 2, H / 2, creasesY, { band: 0.03, inBand: 12, perPanel: 24 });
const geo = gridGeometry(W, ys, 40);          // 41 columns × ys.length rows, uv 0..1, normal +z
```

### Vertex shader: folds with rounded creases + analytic normals (injected via onBeforeCompile)
```glsl
// up to 4 folds, applied in order (order = physics). Each: dir (travel, unit, in sheet xy), offset, phi (signed
// angle, rad), r (hinge width). phi = max(spring angle, memory floor). Applied in "current" coordinates (Paperlab).
uniform vec2  uFDir[4];  uniform float uFOff[4];  uniform float uFPhi[4];  uniform float uFR[4];  uniform int uFN;
uniform float uFlex[4];  // mid-swing bow per fold (driftime), from spring velocity
uniform float uSag, uWaveAmp, uWaveK, uWaveC, uTime;
varying float vCrease;   // distance to the nearest crease in rest space (for crease line / valley AO)

// rotate (d, z) by a about the hinge axis: shared by position (about the axis) and normal (pure rotation)
void foldOne(inout vec3 p, inout vec3 n, vec2 dir, float off, float phi, float r, float flex, float panelLen) {
  if (abs(phi) < 1e-5) return;
  float d = dot(p.xy, dir), s = d - off;
  if (s <= 0.0) return;
  float R = r / phi;                       // signed hinge radius: the 2R gap stacks flaps (2r/π when flat)
  float a = (s <= r) ? (s / r) * phi : phi; // the angle this point turns through
  float sn = sin(a), cs = cos(a);
  float newD, newZ;
  if (s <= r) { newD = off + (R - p.z) * sn;                       newZ = R * (1.0 - cs) + p.z * cs; }
  else        { float rest = s - r;
                newD = off + R * sn + rest * cs - p.z * sn;       newZ = R * (1.0 - cs) + rest * sn + p.z * cs;
                // mid-swing flex: bow the flap along its own normal, 0 at the hinge and at the tip
                newD += -sn * flex * sin(clamp(rest / panelLen, 0.0, 1.0) * 3.14159);
                newZ +=  cs * flex * sin(clamp(rest / panelLen, 0.0, 1.0) * 3.14159); }
  p.xy += dir * (newD - d);  p.z = newZ;
  // the normal turns by the same angle in the (d, z) plane (exact, no finite differences)
  float nd = dot(n.xy, dir);
  float nd2 = nd * cs - n.z * sn, nz2 = nd * sn + n.z * cs;
  n.xy += dir * (nd2 - nd);  n.z = nz2;    // (the flex term tilts it slightly: ignore, or probe it below)
}

void paperShape(vec3 p0, out vec3 p, out vec3 n) {
  p = p0; n = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < 4; i++) { if (i >= uFN) break; foldOne(p, n, uFDir[i], uFOff[i], uFPhi[i], uFR[i], uFlex[i], 0.57); }
  // secondary, developable, small: one bow + a travelling wave along y (both bend about x only)
  float h = uSag * (p0.x * p0.x) + uWaveAmp * sin(uWaveK * p0.y - uWaveC * uTime);
  vec2 g = vec2(2.0 * uSag * p0.x, uWaveAmp * uWaveK * cos(uWaveK * p0.y - uWaveC * uTime)); // ∂h/∂x, ∂h/∂y (rest space)
  p += n * h;                               // along the folded normal
  n = normalize(n - vec3(g, 0.0) * 1.0);    // small-slope normal tweak (exact enough for |g| ≪ 1)
}

// onBeforeCompile:
//   '#include <beginnormal_vertex>' → 'vec3 pF, nF; paperShape(position, pF, nF); vec3 objectNormal = nF;'
//   '#include <begin_vertex>'       → 'vec3 transformed = pF;'
//   (the same chunk in a MeshDepthMaterial's begin_vertex only if the sheet ever casts into the sun's shadow map)
//   vCrease = min(abs(position.y - (-H/6)), abs(position.y - H/6));
```

### Fragment additions (sketch)
```glsl
// after <map_fragment>: ink as albedo, in the paper
float ink = texture2D(uInk, vInkUv).a;
if (!gl_FrontFacing) ink = texture2D(uInk, vec2(1.0 - vInkUv.x, vInkUv.y)).a * 0.08; // seen through the back
float tooth = texture2D(uTooth, vInkUv * uToothRep).r;
ink *= mix(1.0, smoothstep(0.2, 0.8, tooth), 0.2);
diffuseColor.rgb = mix(diffuseColor.rgb, uInkCol, ink);           // uInkCol = #37332e in linear
// crease line (signed ridge/valley) + valley AO + underlap shade
float crest = smoothstep(uLineW, 0.0, vCrease), flank = smoothstep(uLineW * 3.0, uLineW, vCrease) * (1.0 - crest);
diffuseColor.rgb *= 1.0 - flank * 0.02 - uValley * smoothstep(uFR0 * 3.0, 0.0, vCrease);
// after <lights_fragment_end>: wrap + back-light through the paper, filtered by the ink
float behind = clamp(-dot(nW, uSunDir), 0.0, 1.0) * mix(0.25, 1.0, abs(dot(nW, vV)));
totalEmissiveRadiance += uSunCol * uTransl * behind * (1.0 - ink * 0.9);
```

### The writing → texture loop
```js
// once
const page = new THREE.CanvasTexture(blankCanvas(TW, TH));          // TW×TH from maxTextureSize and the close-up
Object.assign(page, { flipY: false, colorSpace: THREE.NoColorSpace, generateMipmaps: true,
  minFilter: THREE.LinearMipmapLinearFilter, anisotropy: renderer.capabilities.getMaxAnisotropy() });
renderer.initTexture(page);                                          // allocate once; never needsUpdate again
const src = engines.map((e) => ({ tex: new THREE.Texture(e.canvas), rect: rectOnPage(e.el), last: -1 }));
const region = new THREE.Box2(), at = new THREE.Vector2();

// each frame (pm.on('frame') in architecture A), after the overture clock has run the Tegaki engines
for (const [i, e] of engines.entries()) {
  if (e.last === src[i].last) continue;                              // this paragraph's ink didn't move
  src[i].last = e.last;
  const c = e.canvas;                                                // Tegaki repainted it at texel density
  region.min.set(0, 0); region.max.set(c.width, c.height);
  at.set(src[i].rect.x, src[i].rect.y);                              // top-down, since flipY = false
  renderer.copyTextureToTexture(src[i].tex, page, region, at);       // texSubImage2D of that band (+ mipmaps)
}
```

### The shadow under the sheet (sketch)
```js
// a 256² RT with mipmaps; an ortho camera looking straight down over the sheet's footprint; the sheet drawn black
shadowRT.texture.generateMipmaps = true; shadowRT.texture.minFilter = THREE.LinearMipmapLinearFilter;
// each frame while the sheet is over the land: render the sheet alone (override material: black) into shadowRT,
// then in the slab's and the floor's fragment shaders (their onBeforeCompile):
//   vec2 uv0 = (vWP.xz - uShMin) / uShSize;                         // straight under: the sky's soft shadow
//   vec2 uv1 = (vWP.xz + uSunXZ * uShH - uShMin) / uShSize;         // offset along the sun
//   float sh = 0.25 * textureLod(tSh, uv0, 6.0).a + 0.5 * textureLod(tSh, uv1, clamp(log2(1.0 + uShH * 24.0), 1.0, 6.0)).a;
//   diffuseColor.rgb *= 1.0 - sh * uShK;
```

---

## Source list
- Codrops, "Real Folds, Real Fire: Building a React Library for Sheets That Bend and Burn" (Noor Mtir, 2026):
  https://tympanus.net/codrops/2026/10/18/real-folds-real-fire/
- Paperlab (Apache-2.0): https://github.com/NourMtir0722/Paperlab
- driftime 2025: https://2025.driftime.com/ (production JS read on 2026-12-12)
- Codrops, "Crumpled paper with Houdini VAT and three.js" (Toi Nagasawa, 2026):
  https://tympanus.net/codrops/2026/09/19/crumbled-paper-houdini-vat-threejs/
- turngl: https://github.com/oguzhanT/turngl · webgl-page-curl: https://npmjs.com/package/webgl-page-curl ·
  Page Flip generator: https://alvarotrigo.com/fullPage/page-flip-effect/
- three.js forum on shadows with vertex shaders: https://discourse.threejs.org/t/shadow-with-vertex-shader/25468 ·
  https://discourse.threejs.org/t/customdepthmaterial-vertex-shader/45838 ·
  https://discourse.threejs.org/t/why-must-specify-a-customdepthmaterial-for-proper-shadows-when-modifying-vertex-positions/70715
- three.js docs and examples: https://threejs.org/docs/ (CanvasTexture, WebGLRenderer, WebGLRenderTarget,
  Object3D.customDepthMaterial) · https://threejs.org/examples/#webgl_shadow_contact ·
  https://threejs.org/examples/#webgl_shadowmap_pcss · https://discourse.threejs.org/t/shadow-contact-threejs/29505
- Barré-Brisebois & Bouchard, "Approximating Translucency for a Fast, Cheap and Convincing Subsurface Scattering Look",
  GDC 2011: https://ea.com/frostbite/news/approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look
- Mitchell, McTaggart & Green, "Shading in Valve's Source Engine", SIGGRAPH 2006:
  https://cdn.cloudflare.steamstatic.com/apps/valve/2006/SIGGRAPH06_Course_ShadingInValvesSourceEngine.pdf
- Andersen, Pesavento & Wang, "Unsteady aerodynamics of fluttering and tumbling plates", J. Fluid Mech. 541 (2005):
  https://doi.org/10.1017/S002211200500594X
- Origami Simulator (Ghassaei et al.): https://apps.amandaghassaei.com/OrigamiSimulator/
- OriDomi / CSS 3D folding: https://www.sitepoint.com/creating-folded-paper-effect-oridomi
- WebGL 2 specification: https://registry.khronos.org/webgl/specs/latest/2.0/
- This repo: `js/map3d/paper-map.js`, `js/site-3d.js`, `js/overture.js`, `js/journal-camera.js`, `js/map/paper.js`,
  `vendor/three-0.187.0/`, `vendor/tegaki-1.1.0/`, `research/paper-texture.md`

## 7. What the technical spike showed (2026-12-12)
`spike/paper-fold.html` + `js/map3d/fold-sheet.js`: architecture A (the sheet is a mesh in the map's own scene), one
clock, scrubbable (`?t=`), the journal in the overture's own Tegaki hand on a paper-coloured canvas texture.
- **Works in one shot**: the folded letter drifts in over the map → unfolds (outer flap first, the inner one overlapping)
  → is read → folds back up → the map's own `playIntro()` dolly runs under it, bound to the same clock (the spike holds
  `pm.intro.t0`). The sheet is placed in the camera's frame until the dolly starts, then left in the sky: the camera
  dives away beneath it and it leaves through the top of the frame. No extra canvas, no CSS fly-in.
- **Rounded creases give the stacking gap for free**: bend radius r (inner flap) and 2r (outer flap) → a closed flap
  lies 2r / 4r off the middle; no z-fighting, no driftime-style sign-flipping depth offset.
- **Lighting**: the map's sun + fill act on the sheet (a patched MeshStandardMaterial); a flap greys as it turns away,
  as on driftime. A small emissive term (`light` .42) keeps it paper-white facing the camera under ACES.
- **Depth of field**: `pm.setFocus()` racks from the sheet to the map (the engine's own tilt-shift pass): the map is
  soft while the letter is read, sharp as the dolly lands.
- **The writing**: six paragraphs at the overture's size fit one sheet (it grows to fit; A-proportion is too short by
  one line). Legible at 1440×860 with the sheet at 86 % of the view height (~20 px letters). "Written live" mode
  re-composites the page canvas and re-uploads the texture while the hand writes.
- **Timing found**: if the dolly starts before the letter has closed, the camera's dive takes the sheet out of frame
  within ~0.5 s while it is still half folded — the dolly must start after the refold (spike default +0.4 s).
- **Not yet solved**: (1) the map is a blank flat sheet while the letter is read (the opening's first frame) — what
  the visitor sees below the letter is a flow question; (2) the sun's shadow of the sheet lands off-screen (far above
  the map, low sun) — a soft blob shadow drawn under it (§3/§6 above) is the way if wanted; (3) the DoF pass renders
  at DPR ≤ 1.35 without MSAA (§5): the writing is softer than the DOM overture's; (4) SwiftShader stills only — frame
  rates need `perf-3d.mjs` on the real GPU.

### driftime, as recorded (the user's screen recording, 2026-12-12)
Scroll-driven, fully reversible: a closed packet (a third of the letter's height, tilted back ~7°) rises into view →
the outer flap swings up past edge-on (greying as it turns from the light) → the bottom third unfurls → a flat white
letter with faint crease lines, swapped for the DOM letter. Scrolling back refolds it in reverse. Fold sounds at
fold .725 and .275. Spring stiffness 70 / damping 20 (no overshoot).

### The flight (the user's direction, 2026-12-12)
"Think of it like a flying paper in the air … moving slowly from one point to the other point which is the Afghanistan
map itself … from further to closer at the same time", and the map not visible at all when the paper enters. The spike
now flies: the camera starts far out over the table and high (`fromDist`, `fromHigh`, `fromSide`), looking out level, so
the map lies below the frame and past the engine's far fog — plain air. The letter flies in from far and off-centre
over `flyIn` seconds, unfolds, is read, folds up; the camera's path (two quadratic Béziers: position and look point)
tilts down onto the land as it rises (the map's `playIntro`, its camera parked, its state set from the spike's clock
every frame via `introAt(t)`) and lands exactly on home. A thick haze over the flight (fog thinned to reveal the land,
wisps for speed) was tried and dropped: "too much".
Gotcha: binding `playIntro` by re-setting `intro.t0` each frame is not enough — at a low frame rate the engine's own
tick passes `intro.end` between two frames, ends the opening and the next frame restarts it (the land flashes flat).
Park `t0` in the future and call `introAt(t)` from the page's frame hook instead.
- **Map only after the letter has folded** (the user, 2026-12-12; `reveal: 'folded'`, now the spike's default; the
  earlier tilt-all-the-way is `'early'`): the camera cruises level, pitched up ~6° (with it at ~22–34 units up, the
  frame's lower edge meets the table only past the far fog, so nothing but air is in view), at an even speed along
  the same Bézier; once the letter is folded (`turnAt`) it turns down — position continues on a Hermite ease whose
  start speed matches the cruise, orientation slerps from the cruise view to home's — and lands exactly on home.
  Seen in the stills: ~1.5 s of empty air after the letter leaves before the table shows (the turn's ease-in), and the
  land has already risen by the time it's in view (`mapAt` −1.5 s before the turn) — both are knobs.
- **Revised the same day** ("at the re-folding stage, the map should start to appear from this folded paper's back";
  "the travels of the camera is a bit too far"): the turn now starts with the refold (`turnAt` 0 after it starts) and
  has its own length (`turnDur` 2.4 s, the camera facing the map) while the position glides on to home over `land`
  6 s; the letter rides with the camera through the turn, so the land comes up behind it as it folds, and is left in
  the sky 0.3 s after it is folded. The flight is half as long (`fromDist` 34, `fromHigh` 20; `pitch` 9° keeps the
  table out of the cruise). The land starts rising 0.5 s into the turn, in view. Seen: as the camera glides on, it
  passes close under the left-behind letter (big and soft, top-left, ~0.5 s) before it is gone.

### The visitor moves it on (2026-12-12)
The user: "users must self click in order to proceed and continue the journey" — no auto-play to the map any more. The
spike's clock eases to a stop at two stops — the folded letter has flown in (`unfoldAt`) and the letter is open — and
waits; the letter stays alive (sway and ripple on a free clock; folded, its flap lifts a little now and then, more under
the pointer: `beckon`). The ask (`js/map3d/fold-prompt.js` + `css/fold-prompt.css`) appears after `delay1` / `delay2`;
a click on it, or on the letter itself, moves on (stray clicks elsewhere never do). Three styles to pick from: A a
pencilled loop with an arrow (Skip's family), B lettered in the air with a pencil arrow curving to the letter, C a green
seal on the packet's flap that breaks when clicked (halves fall), and a seal at the open letter's foot. Words are knobs
("Open the letter" / "Continue"). The timed "Held to read" knob is gone: the open letter waits for the visitor.
- **Revised the same day** (the user: "remove the first part, let the paper flaps open itself"; "continue … should be
  on the paper itself … almost like part of the journal writing … somewhere at the corner"; "make the width of the paper
  wider"): one stop only, the open letter. "continue" is written onto the page by the same hand (Tegaki, a note on the
  page canvas) `askDelay` s after it opens, then a pencil arrow; hover = a pencil loop drawn round it (run back on
  leave), click = the loop closes and the letter folds. An invisible button over it on screen takes the pointer and
  keyboard. Three places: A the bottom-right corner (a P.T.O.), B right under the last line (a sign-off), C a green
  seal pressed into the corner with the word beside it. The paper is 860 px wide (was 700, A4): paragraphs of 2–3
  lines, the letter ~0.85 as tall as it is wide; the writing stays the same size on screen whatever the width.
