---
name: sketch-map
description: How the hand-drawn Afghanistan sketch map is built and how to change it without breaking its look, its zoom tiers or its coordinate system. Use this whenever the user asks to add, remove, move or restyle anything on the map (the 3D front page index.html or the flat map flat.html) — places, labels, mountains, hills, rivers, landmarks, doodles, notes, the Wakhan, the route, zoom reveal behaviour, pins, the opening/preloader animation, the photo stacks, the "Afghanistan, today" note, the background music, the frame controls (the seals: ♪, lens/zoom, sun/today; the trip tablet ‹ ◆ Place ▾ ›) — or mentions "the map", "sketch", "pencil", "tiers", "zoom in details", even if they just send a screenshot of the map with a comment.
---

# Sketch map — architecture & conventions

> **Since 2026-12-11 the front page `index.html` is the 3D map** (`js/site-3d.js` + `js/map3d/`; see
> `references/files.md`). This skill's flat sketch map — Leaflet, baked tiles, the two-state zoom — now lives at
> **`flat.html`** + `js/site.js`, and is what the 3D page hands over to without WebGL 2 (`FLAT_PAGE` in site-3d.js). The
> overture, frame, seals, music, paper and lightbox are shared by both pages.

## The 3D page (index.html) — the user's rules
Files and engine API: `references/files.md` → *The 3D map*. Tune on `spike/paper-afghanistan.html` (engine) and
`spike/photo-stacks-3d.html` (stacks) first; `DEFAULTS` (paper-map.js) and `STACK_DEFAULTS` (stacks.js) are the user's picks.
- **Zoom**: smooth wheel/pinch between home (camera 9.8) and closest 4.3, never out past home. Double click on the land =
  closer there (×`P.dblZoom`); **off the land = home**. Esc and the lens seal = home (from a view dragged or turned away too).
- **A stack, step by step** (the user, 2026-12-11: straight to the gallery felt "too hasty and rushed"): click a stack/pin →
  **held** (`holdStack`: the camera glides to the closest zoom on it, the stack stays lifted and lit — the hover look, its
  name dark, the rest dimmed) → a **second click** on it = the gallery (`openStack` → the lightbox; the top print flies off
  the pile, keeping its scalloped cut, and flies back on close). A click elsewhere drops it, the view stays; Esc / the lens /
  a double click off the land = home. The trip tablet ‹ › holds too (never opens the gallery by itself).
  Never hold a stack's prints up big in the air over the land ("too cluttered": the map disappears).
- **Things stay put**: stacks and pins never turn, rise, resize, shift or merge as the camera moves; only hover, click
  and the idle shuffle move them. Crowding is solved by a fixed layout, never by camera-driven motion.
- **Idle motion** (the user asked for it, 2026-12-11; picked on `spike/stack-idle.html`): after 3 s with no input, every
  ~2.6 s a stack on screen hops once and the next photo comes up on top (`idle: 'shuffle'`); the pin stays still. Motion
  *in place*, never with the camera; paused while the camera moves, a stack is held, the gallery is open, the opening
  plays, or with reduced motion. Other styles (hop, pin, flutter, trail) stay in the module for the spike.
- **Focus**: the tilt-shift sharp zone stays wide (dofNear .22 / dofFar .8 / 5.5 px); the hovered or held stack is always
  sharp wherever it is on screen, and the rest step back (names dim, a lamp on it).
- **Writing read up close is drawn at the screen's full resolution** (the user, 2026-12-13, the letter on a retina screen:
  "not sharp and crisp at all"). The tilt-shift's buffer is capped at 1.35× DPR, so anything with handwriting read near
  the camera goes through `pm.onTop(mesh)` (paper-map.js: its own layer, drawn after the tilt-shift straight to the screen,
  lit by the same lights; it casts no shadow on the map). The Preface renders at ≤ 2× with its clouds held at 1.5×
  (`CLOUD_DPR` in preface.js). Check text at `DPR=2` (`live.mjs`), crop to 1:1, never at 1×.
- **The opening**: the map's own dolly + rise + names, then the stacks pop up as a **trail out of Kabul** to the Wakhan
  (ends at Sarhad-e Broghil): `trailFrom`, `trail` (ms to the farthest), `trailGap`, `popTime` in `STACK_DEFAULTS`.
- **The table round the country** (the user's pick, 2026-12-11, on `spike/map-surround.html`): `js/map3d/surround.js` draws on
  the engine's floor from distance fields — coastal hatching, a soft shadow, the neighbours + names, a graticule (no
  numbers), the table's tone; water-lining is there but off. `SURROUND_DEFAULTS` = their pasted settings; site-3d.js mounts
  it before `warm()` (built in ~10 ms slices behind the overture), `window.__surround.set({...})` live. The tilt-shift blurs
  the far table: anything new out there must sit near the land or be bold.
- **The folded letter and the clouds under it** (2026-12-12): in the site (`js/map3d/letter-flight.js`, wired in
  `js/site-3d.js`; `?journal` = the old journal on the page), tuned on `spike/paper-fold.html` (the letter: `FOLD_DEFAULTS`) and `spike/cloud-descent.html` (the same
  flight plus clouds: `js/map3d/clouds.js`, `CLOUD_DEFAULTS` = the user's pick, **E · Volume**). The clouds live in the
  map's own scene and are drawn over it (a half-resolution ray-march into their own target, composited by a full-screen
  quad); the map is never crossfaded under them; they are gone by landing, and only then the map draws. The DoF knows
  only the land's depth, so the page lets it go while in the clouds (`sharp`). The camera crosses the deck (5.9 … 10.4)
  in the last of its descent: lengthen the fold's `land` before thickening the clouds. Study: `research/clouds.md`.
  The site's flow: the overture runs with `journal: false` (title only); the map is built once the title is written,
  and the overture **gates** the written title (`ov.gate`) until the letter is built, so no build hitch shows while it
  is unwritten; at the hand-off the stage flies in onto the sky. **No Skip button on the 3D site** (the user,
  2026-12-12: "remove the 'Skip' action"; `mountSkip` is gone from `index.html` / `site-3d.js`): the story plays and the
  letter waits for "continue". `flight.skip()` (a quick landing: the clock 4× in the air, 1.8× down) stays for tests
  (`walk-3d.mjs SKIP=1`). The frame, seals, title lettering and music come in at `flight.mapStart` (the land rising).
- **The opening is the Preface** (the default since 2026-12-12; the user's pick B · crane straight down, tuned, on
  `spike/preface.html` = `PREFACE_DEFAULTS` in `js/map3d/preface.js`): its own renderer on `canvas#preface` (z 1005, over
  the paper grain; its "continue" `.fp-hit` above it, `html.preface`) in the overture's place — the title written in the
  sky and left hanging, the crane down through the bank to the letter, open → "continue" → fold → down into its sea of
  cloud. The map is built once the letter is open (`prefaceAt('openEnd')`); at `downEnd + PREFACE_HANDOVER` the map's
  flight starts with no letter, already on its way down (`flight.start({ inCloud: PREFACE_IN_CLOUD })`, seated on its 2nd
  frame by the top of the clouds) and the Preface's canvas fades out over it (.8 s), then is disposed. The land starts rising as the
  clouds part, `PREFACE_RISE_AT` −1.8 s from landing over `PREFACE_RISE_DUR` 2 s (it rose on landing over 2.8 s: ≈ 2.3 s of
  flat land showed, "a blank state interval", 2026-12-13); `?rise=at,dur` tunes it; frame, seals and title come with it. The page's paper grain
  (`.paper-layer`) never shows on the Preface's way (`html.no-grain`, set with `html.preface` and kept: it flashed over
  the clouds as the Preface melted away and the grain lifted, 2026-12-13). The music fades in once "continue" is written
  (`music.early()`, if the visitor has clicked), else on the click on "continue"; the ♪ seal comes later with the frame. The colours of the two
  whiteouts match within a few levels: re-check that seam after any colour/grade change on either side. `?nopreface`,
  `?sky=`, `?entry=`, `?journal` = the old overture path below (the spikes opening-sky / letter-entry rely on it).
- **(Superseded by the Preface, 2026-12-12) the title and the letter in one sky.** The title's paper page with the sky
  flying in as a feathered picture read as "a window entering another new world"; the user wants one world. Two spikes
  play the live site in a frame and patch it through the query string — the site without the param is unchanged:
  `spike/opening-sky.html` → `?sky=<json>` → `js/map3d/opening-sky.js` (`SKY_DEFAULTS`: the hand-off, the sky's colour,
  the veil, when the grain lifts; the user's call: grain only on paper, `grain: 'page'`, baked into the letter's own
  paper) and `spike/letter-entry.html` → `?entry=<json>` → `js/map3d/letter-entry.js` (`ENTRY_DEFAULTS`: `way: 'dolly'`
  = the user's storyboard, the camera cranes down and pushes in to a letter hanging still; `title: 'sky' | 'card'` =
  the title written in the 3D sky by `js/map3d/sky-title.js`, **no ink drop** — `.ov.title-sky`/`html.title-sky`, the
  clouds come up out of the sky's colour, `SKY_APPEARS`; the camera sets off `goAt` before the unwriting; after
  "continue" a quick refold and the camera pans/dollies down past the letter, which stays where it hangs; the land
  rises `riseAt` −1 s before landing; `askMark` = a more obvious "continue"). Every knob, timing and pitfall:
  `references/files.md` (search "one world" / "camera dolly"). A pick becomes the defaults verbatim and the param
  plumbing stays for the spikes.
  The flight drives the map's `playIntro` on its own clock: keep the engine's intro clock **in step** (`I.t0 = now -
  it`), never parked — the engine's `introTick` runs before the page's frame handlers, and a parked clock flattened
  the land for them each frame (the stacks seated themselves on flat paper, half sunk in the relief).
  A pick made on the spikes is pasted into `FOLD_DEFAULTS` in `letter-flight.js` (and `CLOUD_DEFAULTS` in `clouds.js`).
- Check with `visual-check`'s `walk-3d.mjs` / `perf-3d.mjs` (real GPU); `GL=1` for software WebGL stills.

The map is **generated**, not drawn by hand: real geography (Natural Earth + an elevation
grid) → one coordinate system → pencil-stroke primitives → SVG layers → baked into image tiles
per zoom tier → shown in Leaflet with live hand-lettered labels on top.

## The user's taste (most important)
The whole of it — style, motion, interaction, how to work, what was rejected — is the **`taste`** skill; below are the
map-specific consequences.
- It must look like a **normal traveller's pencil sketch**: rough, imperfect, never clinical.
  Stroke pressure, wobble, re-traces, pen-lifts, smudges, carbon shading are all deliberate.
- **Tidy over decorative**: the red sample route + "Day N" notes are *hidden* (`trip: false` default in `drawMap`,
  also absent from the opening) until the real itinerary; the "circled twice" Band-e Amir loop was deleted.
  Placeholder content → hide behind a switch; decorative clutter → delete.
- **Size tweaks by feel, in moderate steps**: "2× bigger" on the today note turned out "too big!" → settled at 1.4×.
  When asked to scale UI, check it against the map at 1440×860 for overlaps before reporting.
- **Less is more.** The user repeatedly removed clutter (chai doodle, "must see!!", extra hills,
  inset boxes). Prefer a few well-placed marks; add detail through zoom tiers, not at 1×.
- **The country must read as mountainous at 1×**: layer `highlands` (t0, plate `relief`) scatters real DEM summits
  (`terrain.peaks({radius:10,minElev:3000})`, ~60) as smaller, fainter peaks (h 8–17, o .58, half get a lower shoulder),
  skipping the RIDGES, towns/landmarks and the Wakhan. Main chains stay the strongest marks.
- **Hills are lopsided silhouettes** (`hillCluster`): one steep side, ground line trailing off both feet, slanted hatch on
  the shadow side. Symmetric arcs with tick marks read as eyebrows — don't go back.
- **Rivers** (layer `rivers`, t0): inland rivers meander (double `wobble` on a 4 px resample) and **taper** thin→full
  downstream (direction from the DEM). Main: Helmand, Harirud, Kabul, Arghandab. Tributaries drawn lighter: data
  `MINOR_RIVERS` (Kunduz, Kokcha, Balkh) + hand-traced `TRIBUTARIES` (Kunar, Panjshir, Logar, Murghab, Khash Rud, Tarnak)
  + Farah. `RESERVOIRS` (Kajaki, Naghlu) = small lakes upstream of the dam. Amu Darya/Panj are the border — kept exact.
  `riverGeom` keeps the drawn lines so later layers sit on them.
- **Oases** (layer `waters`, t2): two rows of furrowed plots edge to edge along each bank inside `OASES` boxes
  (outer row thins out), occasional poplar rows; plus tributary names along their lines (`t-river`). Scattered single
  plots read as confetti — keep them touching.
- But **no dead zones**: when an area looks empty at 1× (e.g. the south), add *light, sparse*
  landscape detail (small hills, dunes, lakes, rivers) — not doodles.
- Labels must never collide or cross borders; the Wakhan must read as a long, narrow corridor.
- **Colour**: aged paper, but only a *hint* of warmth — "too yellow" was rejected. Palette (travel-journal reference:
  pencil + two crayons) ink `#37332e`, paper `#ebe7dd`, red `#b8432f`, **green `#5f8c4e`** (crayon, for fertile valleys
  only), **turquoise `--tile` #1aa0b4** (Blue Mosque tiles — photo-stop diamonds only, so stops pop; flat.html only),
  defined in places that must match: `COLORS` in `tools/build-tiles.mjs`, `:root` in `flat.html`,
  `spike/map-lab.html` and `checkin/index.html` (paper is baked into tiles as the fill that lets near peaks hide far ones).
- **Green = life along water**: layer `oases` (t0, plate `water`, drawn under the rivers) = soft broad green crayon ribbons
  (4 offset waxy passes) along the `OASES` stretches; the t2 oasis fields and poplars are green too. Don't spread green
  elsewhere — it's an accent, not a fill colour.
- **Title block** (flat.html, screen-fixed top-left; the green "2026 / a traveller's sketchbook"
  line was removed at the user's request):  Amatic SC 700 kicker "FIELD NOTES FROM", "AFGHANISTAN" in Amatic SC 700 80px with a text-stroke, pencil
  rules from `brush()` (thin + heavy). Fades with `html.zoomed`; settles in at 1.7 s in the opening.
- **Shading is pencil, never airbrush**: carbon tones render as the `#graphite` diagonal-hatch
  pattern through the `#carbon` filter (grain + feathered edge). Blurred grey blobs were rejected.
- **Main city names are "pressed harder"**: Architects Daughter has no bold, so `.lbl.heavy`
  adds a same-colour `-webkit-text-stroke`. (True bold alternative if asked: Kalam 700.)
- **Range names sit on the range**: HINDU KUSH follows the real crest (Shibar → Salang → Mir Samir), north of Kabul
  and Charikar — not in the Kabul basin. Big range names (`t-region--range`, `t-region--wakhan`) fade out by ~2× (`hide`).
- **Landmark vignettes stay small and on their spot**: e.g. the Bamiyan cliff (two niches, monks' caves, poplars) sits
  right over the town (off [-4,-18], ~100 map px wide); a wider one ran into the Shibar/Charikar area. `LANDMARKS[].lab`
  moves a caption that would collide with a place name.
  Vignette style (Bamiyan, Jam): compact, paper-filled bodies in front of what's behind, a few telling details from the real
  site (niches + caves + poplars; Jam's plinth, brick lattice, inscription band, balcony, lantern, gorge walls, river), light shading.
- **Drawings instead of words** where they're nicer (the Marco Polo sheep is a skull in the Wakhan, no caption). A
  doodle needs a paper-fill backing if it sits on peaks, must be *inside the border* (`pointInRings` for its whole bbox),
  and must not push out labels — check the Wakhan label list before/after (see map-build).
- **Geography is accurate** — city distances were verified against great-circle km (all within the
  deliberate ~5–15% "drawn from memory" warp). If something *looks* too close, fix the lettering
  (e.g. `LABEL_LEFT` puts BAMIYAN's name on the left), don't move the place.
- When the user sends a screenshot with "remove/fix these", find the generating code, fix it,
  rebuild, and verify visually (see `visual-check`).

## Files
| File | Role |
|---|---|
| `js/map/geo.js` | `createGeo()` → `toMap([lon,lat])` / `fromMap([x,y])`; projection + seeded "drawn from memory" warp |
| `js/map/pencil.js` | `brush` (pressure stroke), `roughLine` (multi-stroke line, `steady` option), `peak`, `flicks`, `S`, `handLettering`, `FX` (carbon tones/smudges) |
| `js/map/sketch-map.js` | `drawMap(data, opts)` — every layer; `composeSVG(parts, {layers,text,grain,colors})`; `extractLabels(parts)` |
| `js/map/terrain.js` | elevation grid: `sample`, `contours`, `peaks`, `profile`, `shade` |
| `js/map/relief.js` | DEM hachures (tier 1) |
| `js/map/wakhan.js` | Wakhan detail (tier 2): valley line, peaks, passes, lakes, doodles, label placer |
| `js/map/tiers.js` | `TIERS` (layers per zoom tier + reveal range + baked zooms), `labelRule()` |
| `flat.html` + `js/site.js` | **the flat map page** (markup/CSS in flat.html; all logic in js/site.js — no inline scripts, CSP): Leaflet `CRS.Simple`, tier fades, live labels, declutter, two-state zoom, `html.zoomed` class |
| `js/map/photos.js` + `data/photos.json` | photo **stacks** per place (`stacks[].photos[]` = `{img, thumb?, caption}`; deckle-edged prints, map units, scale with zoom): messy pile → hover only loosens → **click** (pile or diamond) deals a tidy grid (zooms to 3× first at the overview) → click a print = held up close (a row of scalloped prints, neighbours peeking in; see **Lightbox** below) → Esc / map click gathers. At 3× opening a stack glides it to the middle (`glide()`). Placed via `geo.toMap`; `dx/dy` offset + pencil leader to the stop's turquoise diamond; `precision: hidden` skips a stack. All JSON input is sanitised (`esc`, `num`, `safeUrl`) |
| `js/map/frame-controls.js` | the **frame controls** (2026-12-05, user's pick B "Corner seals" on `spike/frame-controls.html`; see *The frame controls*): ♪ / view / today / trip built into the frame as engraved pieces. `mountControls(win, kind, opts, common, deps)`; defaults `CONTROLS` / `COMMON` / `OPTIONS.seals.o`; the other five options (crown, foot, tabs, band, rail) live here for the spike. Replaced `trip-strip.js` (dark pill), the ♪ paper note, the fixed today note and + − ⤢ |
| `js/map/opening.js` | opening scene: reveals 4 baked **plates** (`tiles/intro/*.webp`) on a canvas through brush masks that follow real geometry (`tiles/intro.json` from `introGuides()` in sketch-map.js); `SCHEDULE` = timings |
| `js/map/checkin-pin.js` | live **"I was here!" margin note** (user's choice over ring/pushpin/pulse/footprints): a bowed red pencil arrow from open paper (74 css px, 8 candidate directions, picks the one whose note covers fewest labels/stacks/diamonds) stopping short of the spot (gap grows with the stop's diamond at zoom), "I was here!" + "5 days ago" at the tail; zoomed adds place + “note”. Re-laid out on zoomend; arrow draws in (dashoffset). Polls `local-r2/public/checkin/latest.json` every 30 s (5 min while it's 404); text via textContent only. Rules: `js/checkin/core.js` |
| `js/map/paper.js` | **the sheet**: one procedural paper layer (lit tooth + fibres, broad mottle, soft-light) over map, lettering and notes (z 750, under buttons). Stuck to the map with a two-octave "dynamic canvas" so grain stays the same size at 1× and 3× (no shower-door). Knobs `PAPER_DEFAULTS`; `index.html?paper` = sliders (localStorage, ?paper only) + "Copy settings". Why: `research/paper-texture.md` |
| `js/music.js` + `css/music.css` | **background music** (2026-12-05, from `spike/music.html`): one looping YouTube track (`MUSIC_DEFAULTS`: rubab gsXmKcNalW4 from 0:00, vol 35, fade-in 4 s / out 1.5 s, `ytHidden: true`); `#music` in index.html holds only the player — the switch is the ♪ seal of the frame controls (`api.toggle()`; the seal reads `#music.on` / `.invite`). `mountMusic(root)` → `prepare()` (site.js: 8 s into the overture, idle; not with Data Saver) + `early()` (3D site: once the letter's "continue" is written, and on its click; 2026-12-13) + `cue()` (when `op-play` is added — the map starts drawing; without the opening, once the map is shown). Sound needs a prior click (Skip counts): clicked → fades in, else `#music` gets `.invite` and the ♪ seal whispers "play music?". Off = remembered (`localStorage fieldnotes-music-off`). Stall/error → reload where it was, fade back (≤ 4 tries/min). None with `?still`, `?t=`, `?nomusic`. `window.__music` for tests |
| `js/map/almanac.js` | "Afghanistan, today": Kabul time (`Asia/Kabul`), date (`Intl`), temperature °C + humidity from Open-Meteo (no key; Kabul coords only). `mountAlmanac(host)` → `{ stop() }`; since 2026-12-05 mounted by the frame controls into the sun seal's slip (no longer fixed bottom-right; the hint is centred again); its time is copied to "Kabul 5:35 pm" beside the seal |

## Rules that keep it working
1. **Everything positions through `geo.toMap` (`P` inside `drawMap`).** Never project on your own —
   pins and the drawing must share the same distortion. `npm test` checks round-trip & no folds.
2. **Each layer block starts with `layerSeed('<key>')`** so its strokes are identical in every tier
   combination. New layer = new `layerSeed` + an `out.push('<g class="layer-NAME">…</g>')`.
3. **Put the new layer in a tier** in `tiers.js` (`t0` always visible; `t1` relief ~1.3–1.7×;
   `t2` detail ~1.8–2.2×; `t3` margins ~2.3–2.7×). Unlisted layers are never baked.
4. **Text is `<text class="…">`** inside a layer; it is stripped from tiles and becomes a live label.
   Give it a class the viewer knows (`FONT` map in `js/site.js`) and a rule in `labelRule()`.
5. **Drawing at another scale** (like the Wakhan at 2.5×): wrap in `<g transform>`, set
   `FX.xform` while drawing so carbon tones land in the right place, and add `data-map="ox oy s"`
   on the layer group so `extractLabels` maps label coords back.
6. **Sizes are map px at the tier's reveal zoom**: t0 marks ~1.5–3 px strokes; t2 detail is drawn at
   2.5× then scaled down.
7. Terrain lookups must stay inside `T.bounds` (outside the grid slopes are garbage → stripe artefacts).
8. Density knobs: `RIDGES[i].step` (peak spacing) and `.foothills` (rows); `HILLS` / `HILLS_SOUTH`;
   peak stroke width is capped in `pencil.peak`. Declutter by lowering these before deleting features.
9. Label side/anchor: `text-anchor="end"` / `"middle"` are honoured by the viewer (`.lbl.end/.mid`).
    Collision footprint = circles of 0.5 × font size along the baseline; priority 0 wins.
10. Use `pointInRings(lon, lat, data.afghanistan)` to keep marks inside the country.

## Page UI conventions (flat.html = markup/CSS · js/site.js = logic)
- **Overlays are lettered, not boxed**: notes on the paper follow the hand-drawn map-legend reference — caps label,
  dotted leader, handwritten value; no card, frame or shadow. Controls are the exception: they are **pieces of the frame**
  (engraved seals/tablets, green wash + hatching), never floating web buttons.
- **General details step aside when zoomed in**: `html.zoomed` is toggled on `zoomanim` (so fades run *with*
  the camera) and on `zoomend`; overlays like `.hint` / `.title-block` fade out under it. New screen-fixed UI
  should do the same, or it will cover stacks and labels at 3× — or live in the frame (the controls stay, in the corners).
- **The frame** (`js/map/deco-frame.js`, 2026-12-05, user's pick on `spike/frame.html`: option A "Bank note, 1939", tuned thin —
  13 px band, green wash, rosette blocks, stepped notches, small blank tablet = `FRAME_DEFAULTS`): one SVG border round the screen (z 790:
  over the prints 760 and soft focus 770, under `.ui` 800 and the lightbox 900), masked to the band's shape, with its own copy of
  the paper tiles fixed to the screen. `mountFrame(document)` in site.js adds `html.df-frame`, which moves title block, hint and back note
  inside it (`--df-i`, `--df-t` under the tablet; the controls place themselves on `frameGeometry()`) and insets the soft-focus layers. Hidden
  until `op-play` (closes in with the drawing) or `show()` without an opening. Recipes = rings (rule/hatch/solid/beads/…) +
  furniture (corner pieces, tablet, mid-side cartouches); tune on the spike (it loads the site with `?noframe`). `?noframe` = none.
- **The frame controls** (`js/map/frame-controls.js`, 2026-12-05, option B "Corner seals"): music, the view, today and the
  trip are built INTO the frame (z 795: over the frame 790, under `.ui` 800). Three seals (R 25, rosette petals, `inset` .4
  into the band): **sun** top right (Kabul time lettered beside it; click unrolls the today slip with `almanac.js`), **lens**
  bottom right (one view toggle: lean in ↔ whole map — + − ⤢ are gone, `0` still = whole map), **♪** bottom left (petals
  turn while it plays). The stock tablet is switched off (`frame.options.tablet = 0`) and replaced by the controls' own top
  tablet (blank → the trip at 3×; **on the 3D page the blank is the toranj** since 2026-12-12 — the letter again, below).
  Disclosure in steps: rest → hover a pencilled Reenie Beanie name → click acts/opens; one
  slip open at a time, Escape / click outside closes. site.js mounts it with deps (`map, stacks, frame, music{el,toggle},
  view, almanac`) at `op-play` (seals settle in at 4.3 s, the tablet at 1.3 s) or at once without the opening;
  `window.__controls` / `__controlDeps` (the spike remounts other options with them). Engraving: SVG per piece (wash .28,
  hatch 6.2, ring 7.5, paper tooth .42, shadow .35), redrawn on resize. New controls: design them on the spike first.
- **The letter again** (3D page only; the user's pick on `spike/letter-reread.html`, 2026-12-12 = `REREAD_DEFAULTS` in
  `js/map3d/letter-reread.js`, their pasted settings): the tablet's rest face `.fc-orn` (— ◇ —) is replaced by a **toranj**
  (the Herati book-cover medallion on its side, ×1.15, the fine lines out to the shoulders kept; no word on hover), at home
  only — zoomed in the tablet is the trip, as ever; frame-controls.js itself is untouched. Click = the opening's folded
  letter (fold-sheet.js, the journal read from `#overture .ov-page p`, so `?nooverture` works) lowered out from under the
  tablet on a thread (`way: 'hung'`, a small swing), opening as it settles; the map dims (`pm.room`), names/title/hint step
  aside (`html.rr-reading`); **the camera never moves**. "close" (fold-prompt.js) in its corner, a click off it
  (`.rr-veil`), the toranj or Esc (kept from the engine via `escOk`) = it folds back up into the tablet. Mounted by
  `startControls()` in site-3d.js; built in idle time only once the opening is over (`openingOver`), the mark inert
  before. `window.__reread` = the mount (a Promise until built): `open()`, `close()`, `isOpen`, `set(patch)`.
  `?reread=<json>` (the spike) patches the defaults. Details: `references/files.md` → *The letter again*.
- **Home view** (`js/map/home-view.js`, 2026-12-05, user's pick on `spike/map-view.html`): the page no longer settles on the
  whole sheet — home leans in on the north where the photos are (`VIEW_DEFAULTS` zoom 1.86 × the fitted sheet, centre map px
  (1066, 461), close-up 2.55×). minZoom = home, maxZoom = close-up; every step back (dblclick, Esc, lens seal, `0`, wheel)
  goes to `goHome()`. `f()` is remapped so tiers/labels read home as 1 and the close-up as 3 (as whole map / 3× did) —
  `?f=3` still means the close-up. `?view=zoom,x,y,close` overrides; `window.__view` (`get/set/home/closeUp/center`) drives
  the spike. Labels under the bottom `#hint` are decluttered away until the first zoom (Kandahar sat under it).
- **Layer order**: map panes labels 450 · lens 455; the **paper texture** (`.paper-layer`, body, z 750) covers all of that;
  the **photo stacks live ABOVE the paper** in their own body-level layer (`.photo-overlay`, z 760; under `.ui` 800 and the
  lightbox 900) — the user wants prints untouched by the sheet's tooth. Leaflet keeps every pane inside one transformed
  map pane, so `photos.js` creates the 'photos' pane inside `.photo-overlay` and mirrors the map pane's pan offset
  (`move/zoom/viewreset`), Leaflet's zoom-anim class (`.zoom-anim`) and the overture's fly-in transform on `#map`
  (MutationObserver). Measured drift vs `latLngToContainerPoint`: 0 px after pans/zooms. Side effect: stacks sit above the
  title block (700).
- **Photo stacks layering**: `.ps-pile` z 3 over its `.ps-stop` diamond z 2 over its `.pp-lead` z 0 (a dealt-out spread used to sit
  under its own diamond — user: "the pin layer is on top of the photo stacks"); an open pile hides its leader path.
  `.pp-paper` has `isolation: isolate`. Clicked prints: no focus ring (`:focus-visible` only).
- **Tidy piles + hover lift** (2026-12-06, user's pick on `spike/pile-tidy.html`; the old piles were "messy": every print
  under the top turned 8–30°, all 12 edges showing): `PILE_DEFAULTS` in photos.js = scatter, tilt 3–18.5°, alternating
  sides, slide 5.5, **only 3 edges show** (deeper prints get `.pp-deep`, hidden under the top until the pile opens), fit .55
  (prints under the top shrink so portraits poke out less), top tilt × 1.95. `LIFT_DEFAULTS`: hover lifts the pile 13.5 map
  px, × 1.12, its shadow dropping away (one drop-shadow on `.ps-pile`), no fan-out, rise 560 ms ease-out; mouse out = it
  **falls under gravity** (t², `dropEase()` → a CSS `linear()` curve) with a small paper bounce (.9), 400 ms. Mouse only
  (`@media (hover: hover)`). The stacks' CSS lives in `css/photos.css` (shared with the spike, which shows every stack in
  every state: rest · lifted · falling on a loop · dealt out). `.ps.pp-up` = held up by script.
- **Prints keep the photo's shape** (user: "portrait will not be cropped"): `printSize()` in photos.js sizes each print
  from `w/h` in photos.json at the same paper area (placeholders without w/h keep the old 64 × 58); the dealt-out grid uses
  the biggest print as its cell; the lightbox sizes the whole photo to the screen (`layout()` / `G`), never `object-fit: cover`.
- **Pile placement** (user: stacks were "way too far apart" from their places): `tools/photos.mjs` `placePiles()` picks
  dx/dy near the diamond (~60 map px) avoiding diamonds, other piles and lettering (label boxes from `tiles/map.json`,
  sizes measured at 3×). Re-run `npm run photos` after the labels move. **Kunduz** is a main place (it had no name at all:
  the towns layer skipped "Kondoz" as major but PLACES lacked it); lettered centred below (`LABEL_LEFT`); at 1× MAZAR-I
  SHARIF's name runs over Kunduz, so KUNDUZ shows from the zoom-in on.
- **Stop marker**: each stack's exact place has a **plain turquoise diamond** (`diamond()` in photos.js: rhombus, `--tile`
  fill, thin pencil outline, small offset shadow; radius 5–7.2 by photo count; `.ps-stop`). History: cairns ("3D objects
  clashing") → girih star ("way too complex") → **simple geometry**. Keep it plain. Hover (or an open pile) enlarges it
  1.7×; clicking it opens the stop like the pile. **No tooltip/tag, no milestone numbers, no "Day N"** — the user removed
  them ("we are not counting the days"; "no 'milestone' details tooltips"). The lightbox caption line is place (— title).
- **No "I was here!" note on the map** (removed 2026-12-04: "no added value"). Switched off, NOT deleted (user's call):
  `SHOW_CHECKIN = false` in site.js; true loads `js/map/checkin-pin.js` (dynamic import) as before.
- **One marker per place**: `build-tiles.mjs` reads `data/photos.json` and passes `stops` to `drawMap` (and the Wakhan);
  places/towns/passes within 0.12° of a stop draw no cross/ring/pass mark — the diamond is the marker (rebuild after adding
  stops). Skipped marks are still generated (same random draws, same label blocks) so labels don't shift. Place and town
  crosses are deliberately small and light. The "JALALABD" misspelling flaw was removed as clutter; `LABEL_LEFT` names (Bamiyan) are
  centred below the place (y+26), clear of Kabul's name and Band-e Amir's diamond. No focus outline on markers.
- **Adding a place the user pastes** (`Name / Persian / postcode / Afghanistan`, nothing else = "add it"): the postcode
  hints the province (34xx Badakhshan, 13xx Wardak). Coordinates fast: search the name, then GeoNames via Who's On First —
  `curl -sL https://data.whosonfirst.org/<id path>/<id>.geojson` gives `gn:latitude/longitude`, `gn:geonameid` and spelling
  variants (Kret = Kharat/Khret). In the Wakhan → `PLACES` in `wakhan.js` (`village: true`, comment with the real coords and
  source); elsewhere → `EXTRA` in `tools/places.mjs`. Variants → `ALIAS` in places.mjs (`findPlace` is what uploads use;
  it doesn't take "Name, Province"). Then `map-build/scripts/wakhan-labels.mjs` (before/after; `--fit Name` for a nudge
  spot), rebuild, and check `.lbl.is-hidden` at 3× (visual-check). Villages are lettered in `PLACES` order — an earlier
  one wins a contested spot, so a newcomer goes last and gets nudged rather than evicting an existing name.
- **Zoom affordances**: at the whole map the cursor is a drawn pencil magnifier (`--cur-in`, SVG data URI with a paper
  halo) and **a click leans in** at that point. Around it a small wobbly pencil **lens ring** (~62 px, opacity .42)
  eases after the pointer (lerp .22 — the motion is the cue); on a first visit only, "click to look closer" is lettered
  beside it for 4.5 s (localStorage `fieldnotes-lens-tip`). Mouse only; hidden over stacks/UI, when zoomed, in the opening.
  **Zoom area**: lens, magnifier cursor and click-to-lean-in only work within `AREA_MARGIN` (120 map px) of the country
  outline (`area` in map.json = the intro border guide; `inArea()` in site.js); outside it the cursor is `default`
  (`#map.out-of-area`). The user drew this as a loop around the country, Wakhan included.
  A big dashed preview frame of the 3× view was tried and rejected (reads as a software selection box, covers a third of
  the sheet). Zoomed: `grab` cursor, a lettered "double-tap for the whole map →" pointing at the lens seal; **double tap / double click** (map `dblclick`) steps back
  — ignored within 700 ms of a click-to-lean-in, so a double click at the overview doesn't zoom in and straight out; Esc steps back (after closing an open
  pile/print). `doubleClickZoom` is off (keep it out of the opening's re-enable list). Coordinate readout only with `?debug`.
- **Soft focus when zoomed in** (`js/map/soft-focus.js`, 2026-12-05; user: "like looking through a camera viewfinder"): at 3× the
  view's edges/corners go soft; the middle stays crisp. User's tuning: oval (`round` 2), light blur (2.5 px) but strong
  paper wash (.65) + full desaturation — the edges fade to bare paper more than they blur. 4 fixed `backdrop-filter: blur()` layers (z 770: above the
  paper AND the prints — the user chose above the paper — under `.ui` 800), blur doubling to `blur` px, each masked by a
  superellipse falloff drawn on a small canvas (data-URL mask). Lens shade / paper wash / desaturation ride the same ramp.
  Focus animates the registered `--sf-k` per layer (no wrapper: a parent with opacity/filter cuts off the backdrop);
  `visibility:hidden` at rest so the whole map pays nothing. Off while a pile is open (`html.zoomed:not(:has(.ps.open))`).
  Not a WebGL shader: the map is DOM, not a texture. `?focus` panel: sliders, presets, hold B = before, outlines, Copy settings
  → `FOCUS_DEFAULTS`. Cost measured with GPU: 61 vs 60 fps panning at DPR 1, 55 vs 60 at DPR 2 (fewer `layers` if needed).
- **Stack to stack at 3×** (2026-12-05, `research/photo-wayfinding.md`): the **trip** is the frame's top tablet (frame controls):
  blank at the whole map, at 3× it changes face to ‹ ◆ Place ▾ › (it was a dark frosted pill, `trip-strip.js`, picked on
  `spike/trip-bar.html` — its rules still hold). ▾ unrolls an engraved slip listing every stop in photos.json order with "×n"
  (not "n photos": "taking up space"). **Title case, not all caps**; current stop = soft background (never an underline: "not
  polished"). A rejected first try lettered the stops across the sheet. Click / ‹ › / ←→ (pile open, no print held up) →
  `layers[i].deal()`; Esc closes the list first (`.fc-slip-w.list.open`), then gathers the pile, then steps back.
  Opening a pile at 3× **glides** (`glide()` in photos.js: same zoom, ease-in-out, 0.5–1.3 s by distance, clamped to
  maxBounds, drag/zoom cancels; never `flyTo` — it dips the zoom) its spread to the middle, 18 px low. photos.js fires
  `map 'photostop'` {layer|null} on open/gather. `.ps-pile` z 3 > `.ps-stop` z 2: a spread never sits under its own diamond.
  New UI goes on a spike page with options + knobs first (`spike/trip-bar.html`, `spike/gallery-peek.html`).
- **Lightbox = a row of prints** (user's pick on `spike/gallery-peek.html`, 2026-12-05: "film" + scallop): the held print in the
  middle (≤ 68% of the screen / 770 px, whole photo, portrait stays portrait), the stack's neighbours at .68× peeking 210 px in
  from the edges (≥ 24 px on phones) with a loose tilt ≤ 8.5°, dimmed .12 + blur 1.1 px; click a peek / swipe / ← → slides it in
  (.52 s), **no wrap-around** — nothing past the first/last photo. Diamond dots under it. Frame: **scalloped** white print
  (`scallop()` clip-path on `.pp-sheet`, drop-shadow on the `.pp-print` wrapper so the shadow follows the cut), 29 px border,
  59 px caption strip, no tape. Backdrop: blur 4.5 px + saturate(0) + tint .21 (fixed blur, layer fades in). Knobs = `G` in photos.js.
- **Click over hover** for revealing content (user rolled back a hover-to-arrange experiment).
- **Map-unit DOM objects** (things that live on the paper and scale with zoom, like the stacks): a small
  `L.Layer` that sets `L.DomUtil.setTransform(el, latLngToLayerPoint(ll), 2 ** zoom)` on `zoom/viewreset`
  and `_latLngToNewLayerPoint(ll, e.zoom, e.center)` on `zoomanim`, with `transform-origin: 0 0` and the
  `leaflet-zoom-animated` class. Sizes inside are map px.
- **`[hidden]` + `display:grid` bug**: any overlay styled `display:…` needs an explicit
  `.x[hidden] { display: none }`, or the invisible layer covers the page and eats every click.
- **Big images**: show the small version at once, swap to the large one on `onload` — never an empty frame.
  An `<img>` that was `visibility: hidden` (or whose `src` just changed) is not decoded yet: shown, it paints its bare
  background for 1–2 frames. That was the "flicker, as if the photo re-loaded" when a print landed in the gallery
  (2026-12-17): the flying copy was removed the same frame the hidden gallery print was shown. Rules now: the lightbox
  swaps in the sharp photo only after `decode()` (capped), over the thumbnail as the img's backdrop; the print in flight
  (`closeUp` in stacks.js) is the gallery's print to the pixel (its tilt, shadow, caption, and the sharp photo laid in
  once decoded), lands, waits for the gallery's photo to decode, shows it underneath, and only then fades away (120 ms).
  Check a hand-over with a screencast and frame-to-frame differences, never a still.
- **Today note** (`almanac.js`): rows = Kabul time, date, temperature °C, humidity (Solar Hijri was swapped for
  temperature). Dotted leaders are long strings clipped by flex (`'.'.repeat(90)`) — short ones leave a gap.
  Shown at `scale(.98)` (was 1.4; the user asked for 30% smaller) from the bottom-right; the hint sits left of centre (`calc(50% - 70px)`) to clear it.
- **Retina tiles**: at devicePixelRatio ≥ 1.5 each tier asks for one baked zoom sharper (`zoomOffset: 1`,
  `tileSize: 128`, native range −1). Don't use Leaflet's `detectRetina` — it clamps minZoom to 0 and the
  whole-map view (negative zoom) disappears.
- **Blank tiles are never requested**: ~3 in 4 tile slots are empty and never written (all of t3 — its layers are text).
  `tiles/map.json` `"tiles"` lists the ones that exist (bitset, from `tools/slice-tiles.py`); `SketchTiles.getTileUrl` in
  site.js returns `EMPTY` for the rest. Before (2026-12-04) every view fired dozens of 404s — 160 of 270 tile requests on a
  1× load + one zoom, ~620 on retina — and Cloudflare Pages without a 404.html would answer each with index.html.
- Photos load eagerly (no `loading="lazy"`): lazy images inside CSS-scaled Leaflet layers never "enter" the viewport.

## Load performance (measured 2026-10-06: slow 4G map-start 13.6 s → 3.8 s; 2.4 MB → ~1 MB; reworked 2026-12-05 for home + 60 photos)
- The preloader waits only for map.json, fonts, intro.json, **the outline plate** and the first t0 tiles. The other
  plates start downloading *after* the outline lands and stream in during the opening (opening.js skips a plate until
  its image is complete). If the outline isn't in within `OPENING_BUDGET` (6 s) — or Data Saver is on — no opening: map.
- **Base tiles wait for the outline plate** (2026-12-05, `holdT0` / `releaseT0()` in site.js): home leans in, so t0 asks
  for 25 sharper tiles (~250 KB) and they took the outline's bandwidth. They load during the drawing (hidden by
  `op-drawing`); the canvas→tiles swap at its end waits for them (8 s cap). Released on outline load/error or 6 s.
- Photo prints load **thumbnails** (`thumbOf`: `thumb` in photos.json = the 480 px WebP for real photos; picsum resized
  to 160×120 by URL) only after the preloader, in two waves: `loadThumbs(true)` = the top print of each pile (`.pp-top`),
  then `loadThumbs()` = the ones underneath once the drawing's other plates are in (6 s cap) — all 60 at once (~1.2 MB)
  slowed the last plates. Piles on screen at 3× (or opened) `sharpen()` to the full print (swap on load).
- **Reduced motion downloads no story**: the overture's modules, Tegaki, the hand fonts and the outline plate are preloaded
  with `media="(prefers-reduced-motion: no-preference)"`, and site.js `await import('./overture.js')` only when it plays
  (slow 4G, reduced motion: 6.70 → 3.98 s, 2.8 → 2.0 MB). A new overture-only module → modulepreload with that `media`.
- WebP: `alpha_quality=70, method=6` for tiles and plates (alpha was half of every file; visually identical).
- flat.html head: Leaflet **self-hosted** in `vendor/leaflet-1.9.4/` (SRI kept), `modulepreload` for site.js + its
  imports, `preload` for map.json / photos.json / outline plate. New module imported by site.js → add a modulepreload.
- Fonts: no Inter (system-ui for UI); Amatic SC requested with `&text=` (only the title glyphs).
  Using Amatic for new text with other letters → extend that `text=` list or the glyphs fall back.
- `_headers` (Cloudflare Pages): tiles 1 day + SWR, vendor immutable, js revalidate, checkin no-store.
- Measure with `visual-check/scripts/perf.mjs`.
  (The local python server doesn't compress — Leaflet shows 147 KB there, ~42 KB on Cloudflare.)

## Opening scene (preloader → drawing → names → notes → photos)
- **On the 3D site since 2026-12-12 the journal is the folded letter** (above): the overture there is the ink drop and
  the title only (`journal: false`; with `?entry` `title: 'sky'|'card'` not even the ink drop — the title is written
  in the 3D sky); what follows about the journal on the page holds for `?journal` and the flat map. **Skip** below is
  the flat map's only — the 3D site has none.
- **Overture first** (`js/overture.js`, on main since 2026-12-04): ink drop → handwritten title + journal entry written stroke
  by stroke (user rejected mask/wipe reveals — "not robotic masking"). The journal is Tegaki; the **title** (2026-12-05)
  is `js/scribble.js`: Tegaki's own stroke data from the font bundle, written by one simulated hand (minimum-jerk
  movements split at corners, pen travel between strokes, wobble, per-letter jitter, overshoot) — Tegaki squeezed into
  2.4 s with the 'expo' easing drew each stroke in ~1 frame and read as "letters popping". Tuned on
  `spike/title-scribble.html` (`OVERTURE_DEFAULTS.titleHand`, `titleWrite` 3.2 s). The **title leaves by being
  unwritten** (`titleLeave: 'unwrite'`, the pen runs back, `titleLeaveIn` 0.6 s); `'erase'` = the old eraser rub-out.
  Never a fade (user: "rubbing and erased effect instead of fades"); the page is rubbed out too (~0.7 s, `eraseSeconds`; "very very
  fast"); only then `release()` scales `#map` from `flyFrom` to 1 (the drone fly-in) and site.js runs the opening below.
  Tune with `?tune`; still frames with `?ot=<s>`; `window.__overture` for tests; `?nooverture` = map only.
  Perf: an SVG filter over the text dropped playback to 6 fps — the ink bleed is Tegaki's `glowPlugin` instead.
- **Skip** (flat.html only; `#ovSkip`, `mountSkip()` in site.js, styles in css/overture.css) is the *only* way past the story — stray
  clicks/keys/scroll still do nothing (user's call). Bottom-right, brush-drawn: a superellipse loop that overshoots its
  start + a faint second trace, "Skip" in Architects Daughter, a pencil arrow; hover = pencil hatching in the loop + the
  arrow nudges. Shown once the ink drop has opened (`dropDur + 0.4 s`; ink on the black drop would vanish), gone at the
  hand-off. Click → `ov.skipOut()`: the writing (`.ov-cam`) fades 0.6 s, the clock jumps to the hand-off, and the map
  arrives **exactly as after the last line** — user asked to reuse the drone fly-in + drawing, not write a new fade-in.
- **One paper texture, from the first frame** (2026-12-05): `js/map/paper.js` is mounted at the top of site.js
  (`mountPaper({ tune })`, fixed to the screen) and lies over the preloader and the whole overture — ink drop, title,
  journal — at z 1001 (flat.html: `body:has(> #overture:not([hidden]))`), then drops back to z 750 under the buttons.
  `paper.attach(map, …)` sticks it to the map *without moving it* (keeps the screen offset), so nothing shifts at the
  hand-off; the fly-in is a CSS transform on `#map`, which the sheet ignores. The overture waits for `paper.ready`
  before it plays. The overture has no grain of its own any more (`.ov::after` / `--tex-paper` / the `grain` knob are
  gone); the writing studio mounts the same sheet.
- Preloader `#preload`: hand-lettered title + a pencil line = load progress (`track()` in js/site.js). Min 0.9 s; never
  use `img.decode()` (hangs in background tabs); if the tab is hidden, wait for `visibilitychange` before playing.
- Order (s): border traced from the west 0–1.55 → rivers 1.15 → ridges/hills/deserts hatched 1.6 → names written
  letter-by-letter (neighbours 1.85, regions 2.3, cities 2.85–3, rest 3.45) → marks 2.9 → the frame's seals 4.3 (the top tablet 1.3) →
  **photos last**: a pause, then one stack every 0.26 s from 5.4 s in **trip order (photos.json order)**, leader + diamond first, pile drops.
- Plates = t0 split by layer (`PLATES` in build-tiles.mjs, same order) so they stack to exactly the t0 drawing. When
  the drawing ends, swap canvas→tiles in the **same frame** (a crossfade doubles every line). Tiles are hidden by
  `html.op-drawing` only (not `.opening`, which lasts until the photos land — that hid the map after the drawing), and
  `.tier-t0` has no opacity transition. `?t=` frames never reach the swap: also check real playback with `live.mjs`
  (no `still`, wait ~6.5 s: expect canvas gone, t0 opacity 1).
- CSS animations are gated by `html.op-play` (added when the drawing starts); `html.opening` only hides. Setting
  delays on already-running animations counts from element creation (the preloader), which ran the schedule early.
- Without the overture (`?nooverture`, `?f=` deep links, `still=1`, reduced motion) any pointer/wheel/key finishes the drawing;
  after the overture nothing does (only a resize). `?t=` holds a frame.
- New map layer → add it to a plate in `PLATES` too, or it won't appear until the swap.

## Security rules (the repo is public: github.com/choongching/afghan-field-notes)
- **Data is never markup**: anything from `photos.json`, `map.json`, check-ins or lookups goes in via `textContent`, or
  through `esc()` / `num()` / `safeUrl()` (photos.js) when building HTML strings. Image URLs: https or relative only.
- **No inline scripts**: both pages have a CSP meta tag (`script-src 'self'`). Page logic lives in `js/site.js` and
  `checkin/checkin.js`. A new external host (e.g. the R2 photo domain) must be added to the CSP `img-src`/`connect-src`,
  or it is silently blocked — check the page still loads fonts/photos/weather after any CSP change.
- Vendor code is self-hosted with SRI; never add a script from a CDN. **One exception** (2026-12-05, the music): YouTube's
  IFrame API — `script-src https://www.youtube.com` (it loads `iframe_api` + `www-widgetapi.js`, both from there) and
  `frame-src https://www.youtube-nocookie.com` (the player). It can't be self-hosted (YouTube's terms). Nothing else.
- Never commit `~/.field-notes`, `local-r2/`, `data/raw/`, `tiles/raw/`; scan staged files for keys before pushing.

## Typical change → steps
1. Edit the layer in `sketch-map.js` (or `wakhan.js` / `relief.js`), keep it seeded and in a tier.
2. `node --input-type=module --check` **every** file you touched (a stray `,,` once blanked the whole page — the
   browser only says "Unexpected token" with no file name).
3. Rebuild with the `map-build` skill (tiles + labels) if anything under `js/map/` that's baked changed.
4. Look at it with the `visual-check` skill at the zoom where it appears (`?f=3&at=x,y`); for load-related changes
   also run `perf.mjs`; before calling a change done, `e2e.mjs map` + `overture` (strict — any 404 fails).
5. `npm test`, then commit; merging/pushing → the `merge-and-push` skill (push only when the user says so for this
   change). End messages with the `Co-Authored-By: Claude …` line. Keep README.md in step when a feature or the setup changes.

## Style bench
`spike/map-lab.html` renders `drawMap` live (no tiles) with layer toggles, ink colours, "traveller
flaws" on/off and a seed re-roll — quickest way to judge stroke-level changes at 1×.

More detail (layer list, tiers, label classes): see `references/layers.md`. Every file's role, tuning flag and spike
page (the full map that used to sit in CLAUDE.md): `references/files.md`.
