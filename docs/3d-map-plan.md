# 3D map rebuild: technical plan

Status: **draft for discussion** (2026-12-10). Branch `explore/3d-map-rebuild`. Nothing is built yet.
We work through it part by part: each part is a spike page with options and knobs, the owner picks, and only the
pick moves on.

Reference studied: [alexanderchen/paper-terrain](https://github.com/alexanderchen/paper-terrain) (MIT). Earlier
groundwork in this repo: `research/3d-map.md`, `research/3d-engines.md`, `research/3d-landmarks.md`,
`spike/tilt-3d.html` (our drawing draped on the real terrain, labels as live text).

---

## 1. Goal

Re-create the whole map experience as a **3D object**, the Afghanistan sketch map rising into real relief, while
it stays a traveller's pencil sketch.

Must-haves (owner, 2026-12-10):
- The whole country in 3D, with **zoom in 3D style**: home ↔ close-up, one gesture = one jump (as today).
- **Photo stacks / snippets on the map at the same time**, in the 3D scene, zooming and moving with it.
- **Animation**: the map draws itself, then the relief rises; flights between stops; stacks lift and fall.
- Hand-drawn, never clinical. The overture, frame, corner seals and music stay as they are.

Out of scope: free 360° orbit, a globe, other countries, redrawing the map's art, changing the overture/frame/music.

## 2. What stays, what is rebuilt

| | Files | Plan |
|---|---|---|
| **Keep as is** | `js/overture*.js`, `scribble.js`, `journal-camera.js`, `ink-drop.js`, `deco-frame.js`, `music.js`, `almanac.js`, `css/*` for those | Untouched. The 3D map sits inside the frame where the flat map sits now. |
| **Keep, used by 3D** | `geo.js` (toMap/fromMap, tested), `terrain.js`, `sketch-map.js` + `pencil.js` + `relief.js` + `wakhan.js` (the drawing generator = the art), `tiers.js` (layers per tier, `labelRule`), `data/*`, `tools/photos.mjs`, `tools/places.mjs`, `data/photos.json` | The drawing is still generated the same way; the build bakes extra **3D plates** from it. |
| **Keep, re-wired** | `frame-controls.js`, `soft-focus.js`, `paper.js`, `checkin-pin.js` | They talk to a **view** interface (§3.2) instead of to Leaflet. Soft focus is screen-space blur and should work unchanged. |
| **Rebuild** | the map view in `js/site.js` (Leaflet, tier fades, declutter, zoom), `opening.js`, `photos.js` (rendering part), `home-view.js` (becomes camera poses) | New modules in `js/map3d/` (§3.1). The pile maths (`pilePoses`, `printSize`, `dropEase`, `PILE_DEFAULTS`, `LIFT_DEFAULTS`) is reused. |
| **Keep as fallback** | today's Leaflet map, unchanged | Shown for reduced motion, Data Saver, no WebGL2, `?still`, `?f=`, and (D7) phones. |

Leaflet coupling today: ~40 `map.` calls in `site.js`, 17 in photos/frame-controls/soft-focus/paper/opening.
**[measured]** (grep). That is the size of the re-wiring.

## 3. Architecture

### 3.1 Modules (`js/map3d/`)
| Module | Job |
|---|---|
| `scene.js` | Renderer, resize, DPR cap, **render on demand** (draw only while something moves), WebGL2 check, context-loss recovery |
| `sheet.js` | Terrain mesh in **map px space** (2000 × 1300; grid step ~4–6 px), heights through `geo.fromMap` + `terrain`, vertical exaggeration with a soft cap (tanh, as Paper Terrain), country mask, the sheet's edge/skirt |
| `surface.js` | The material: drawing plates as textures, pencil hatching from the light (not smooth gradients), paper tooth, tier crossfade (Paper Terrain's two-texture blend), country/neighbour treatment |
| `camera.js` | View state `{x, y, zoom, tilt, heading}` in map px; poses (home, close-up) from `VIEW_DEFAULTS`; eased moves; `project`/`unproject` (the seam, §3.2) |
| `flight.js` | Port of Paper Terrain's flight choreographer (Hermite path + smoothing + clear-view check). MIT header + credit kept |
| `labels.js` | Live hand-lettered DOM labels from `tiles/map.json`, projected every moving frame; reuses `declutter()` and `labelRule()`; hidden when a ridge is in front |
| `stacks.js` | Photo stacks in the scene (D6), placeholder stacks first, real ones in Part 4 |
| `opening.js` | Draw-in on the flat sheet (today's plates + brush masks, as a shader mask), then the relief rises |
| `index.js` | `mountMap3d(deps)` → returns the **view** interface |

### 3.2 The view seam (do this first)
One interface, implemented by both the flat map and the 3D map, so everything around the map stops caring which
one is showing:

```
view.get() / set(o)            // today's window.__view contract, kept
view.home() / closeUp()        // the two states
view.center()                  // {x, y, f, zoom} in map px
view.project([x, y], h=0)      // map px (+ height) → screen px, plus "visible?" (not behind a ridge)
view.unproject([sx, sy])       // screen px → map px on the terrain (raycast), for click-to-lean-in
view.f()                       // home = 1, close-up = 3 (what tiers and labels read today)
view.on('move' | 'zoomstart' | 'zoomend', fn)
```
`frame-controls`, `photos`, `soft-focus`, `paper`, `checkin-pin` move to this. On the flat map it wraps Leaflet;
on the 3D map it wraps `camera.js`. This is also what keeps the fallback cheap.

### 3.3 Coordinates and height
- World units = **map px**. Every position goes through `geo.toMap`, so the drawing, mesh, labels and stacks share
  the same hand-made warp (rule 1 of the sketch-map skill still holds).
- Height = metres × px-per-metre × VE. 1 map px ≈ 1.03 km and 7,745 m ≈ 7.5 px at true scale
  (`research/3d-map.md` §0), so VE ~10–20× is needed; the spike settled on 14×. Soft cap so the Wakhan peaks
  don't spike.
- Elevation today: `data/afg-elevation.json`, 596 × 380 at 0.025° (~2.7 km). Fine at home, soft at the close-up.
  Plan: bake a finer grid (terrarium zoom 8–9, same free AWS source) clipped to the country, quantised, as a small
  binary file. **[tune]** resolution vs weight.

### 3.4 Surface (where the look lives)
- **Plates**: the build (`tools/build-tiles.mjs` + `tools/build-3d.mjs`) bakes the drawing per tier as textures.
  Home: one plate (today 3000 × 1950 ≈ 0.65 km/px). Close-up (2.55×, retina) needs ~2× that: a 2 × 2 or 3 × 2 set
  of 2048–4096 chunks for the tier-2/3 drawing, loaded when leaning in, crossfaded in like Paper Terrain's map years.
- **Doubled mountains** (D5): the drawing draws peaks standing up; real relief under them shows mountains twice.
  The 3D plates bake without (or with fainter) `mountains`/`highlands`/`hills` glyphs; the shader's slope
  hatching carries the relief. Landmarks become pop-up cards (`research/3d-landmarks.md` option A).
- **Smearing**: draped strokes stretch on steep faces (`research/3d-map.md` §1c). Mitigations: hatching computed in
  the shader from the light and slope (not stretched from the texture); cap the slope via the tanh height cap.
- **Light** (D4): one sun, NW by default; optional Kabul-time sun. Shading as pencil hatch density + paper, never airbrush.

### 3.5 Photo stacks with zoom
Options for Part 2, decided by the owner (D6):
- **A. Real prints in 3D**: textured planes with deckle alpha, lying on the terrain, real shadows; lift/gravity
  re-done as an animation curve (reuse `dropEase`).
- **B. DOM overlay**: today's `photos.js` + `css/photos.css` kept; each stack positioned via `view.project` every
  moving frame, scaled with zoom; hidden behind ridges. Cheapest; floats above the model.
- **C. Hybrid**: flat 3D prints at home; tilted up toward the camera on a short stand at the close-up / when open.

Common rules: real photo shape, ≤ 3 edges show, no tags or day numbers, size capped across zoom (knob), turquoise
diamond at the stop, lightbox stays DOM (unchanged). "Snippets" to be defined (D9).

### 3.6 Interaction and motion
- Two-state zoom = two camera poses; wheel / pinch / dblclick / Esc / lens seal / `0` map onto them. Click to lean in
  = `unproject` at the pointer. Drag pans within bounds. Optional small "peek" (tilt nudge), no orbit (D3).
- One clock for the opening: outline → rivers → relief → names → notes → piles (today's order), then the relief rises.
- Trip ‹ › = camera flights between stops (ported `flight.js`), clear-view check so no ridge hides the stack.
- Render loop sleeps when nothing moves (battery, laptop fans).

### 3.7 Budgets (targets to measure, **[tune]**)
| | Target |
|---|---|
| Frame rate | ≥ 55 fps on an M1-class laptop at DPR 2 during flights and the rise |
| JS | three.js: the vendored r187 is unminified, 409 KB gzipped **[measured]**; vendor the minified build (~140–170 KB gz, `research/3d-map.md`) and load it lazily during the overture |
| GPU memory | ≤ ~150 MB (one home plate ≈ 31 MB with mipmaps; close-up chunks loaded on demand) |
| Hand-off | the 3D map ready by the end of the overture, without a visible wait |

### 3.8 Security
CSP unchanged: no inline scripts (all in `js/`), no blob workers, three.js self-hosted, no new external hosts.
Borrowed Paper Terrain code keeps its MIT notice.

### 3.9 Testing
- `npm test` (geo) + new tests: `project(unproject(p)) ≈ p`, poses clamp, flights stay inside bounds.
- `visual-check` `live.mjs` with `GPU=1` for stills; frame-rate measurements per part.
- e2e: a `map3d` suite mirroring the 28 map checks (opening, zoom, stacks, trip, lightbox); the flat suite keeps
  running against the fallback.

## 4. Parts (order of work)

| Part | Spike | What gets decided | Exit | Rough time |
|---|---|---|---|---|
| **0. Foundations** | none (plumbing) | | view seam in place on the flat map (no visible change, e2e green); `js/map3d/` skeleton; finer DEM + 3D plates baked | 2–3 days |
| **1. The sheet as an object** | `spike/3d-sheet.html` | D1 object, D2 what rises, D3 tilt/height, D4 light, D5 drawn mountains | owner picks a still at home view | ~1 week (rounds of judging by eye) |
| **2. Zoom, with stacks on the map** | `spike/3d-zoom.html` | close-up pose, move curve, sharpness, labels, D6 stacks A/B/C | owner picks; ≥ 55 fps | ~1 week |
| **3. Motion** | `spike/3d-motion.html` | opening draw → rise, trip flights, opening a stack | owner picks timings | ~1 week |
| **4. Photo stacks in detail** | `spike/3d-stacks.html` | lift/gravity, dealt-out row, lightbox hand-off, D9 snippets | owner picks | ~1 week |
| **5. Into the site** | | D7 who gets 3D | behind `?view=3d` first, then default; fallback, e2e, perf, docs + skills updated | ~1 week |

Total roughly 4–6 weeks. Part 1 is the least predictable: it ends when the look is right.

### Milestones
Each milestone ends with something the owner can open and judge, and with the owner's pick or go-ahead. Dates are
**targets** from a start on 2026-12-11; they slide with review rounds, and every later date moves with them.

| # | Milestone | Done when | Owner's call | Target |
|---|---|---|---|---|
| M0 | Plan agreed | this plan settled; D1, D2, D8 answered | approve plan | 2026-12-11 |
| M1 | References | `research/3d-map-references.md`: relief maps, museum models, paper/pop-up topography, old Persian/Afghan maps, with images and what each suggests | which directions go into the Part 1 spike | 2026-12-12 |
| M2 | Foundations | view seam live on today's flat map with no visible change; `npm test` + flat e2e green; `js/map3d/` skeleton renders the plain terrain; finer DEM + 3D plates baked | none (plumbing); a short demo | 2026-12-16 |
| M3 | **The look** (gate) | `spike/3d-sheet.html` with every object/surface option + knobs + "Copy settings" | **go / no-go**: pick a look, or stop and keep the flat map | 2026-12-23 |
| M4 | Zoom with stacks | `spike/3d-zoom.html`: home ↔ close-up, sharp close-up, labels, placeholder stacks in options A/B/C, ≥ 55 fps measured | pick zoom feel + stack option (D6) | 2026-12-31 |
| M5 | Motion | `spike/3d-motion.html`: opening draw → rise, trip flights, opening a stack | pick timings | 2027-01-08 |
| M6 | Real stacks | `spike/3d-stacks.html`: real photos, lift/fall, dealt-out row, lightbox hand-off, snippets (D9) | pick | 2027-01-15 |
| M7 | In the site, opt-in | `index.html?view=3d` runs the whole experience; frame controls, music, overture hand-off; `map3d` e2e + perf green; fallback works | try it on your own machines | 2027-01-20 |
| M8 | Default | 3D is the default for laptops (D7); flat map is the fallback; CLAUDE.md, skills and file map updated; merged and deployed | ship it | 2027-01-22 |

The late-December dates fall over the holidays; move them if you're away.

## 5. Decisions (owner)

| # | Question | Options | My lean | Needed by |
|---|---|---|---|---|
| D1 | What is the object? | paper relief model · **a page of the journal** the country rises from · plaster relief · folded travel map | journal page (continues the overture) | Part 1 |
| D2 | What rises? | whole rectangle · **only Afghanistan**, neighbours flat paper | Afghanistan only, soft edge at the border | Part 1 |
| D3 | Tilt, height, camera freedom | gentle ~35° ↔ dramatic 55°+; VE 10–20×; fixed · small peek · orbit | between (knobs); small peek, no orbit | Part 1 |
| D4 | Light | fixed NW sun · Kabul-time sun | fixed first; Kabul time as an option to try | Part 1 |
| D5 | Drawn mountains and landmarks | keep · fainter · remove; landmarks flat · pop-up cards | fainter/removed; pop-up cards | Part 1 |
| D6 | Photo stacks | A real prints · B DOM overlay · C hybrid | C | Part 2 |
| D7 | Who gets 3D | laptops only · laptops + phones later | laptops; phones keep the flat map for now | Part 5 |
| D8 | Research pass before Part 1? | yes (relief maps, museum models, pop-up/paper topography, old Persian/Afghan maps) · no | yes, short | before Part 1 |
| D9 | What are "snippets"? | peek of the top photo on hover · a caption · a glimpse during flights | ask | Part 4 |

## 6. Risks

| Risk | Mitigation |
|---|---|
| It looks clinical / not hand-drawn | Part 1 is a gate: if no option looks like the sketchbook, stop and keep the flat map |
| Strokes smear on steep slopes | slope hatching in the shader, height cap, 3D-specific plates |
| Close-up too soft | finer DEM + close-up texture chunks |
| Stacks hidden behind ridges | clear-view flights, draw-on-top, D6 |
| Weaker laptops / GPUs | render on demand, DPR cap, DoF optional, flat fallback |
| Rebuild breaks settled behaviour | view seam first; flat map kept and tested; each part judged against today's site |
| Load weight | minified three.js, lazy load during the overture, plates on demand |
