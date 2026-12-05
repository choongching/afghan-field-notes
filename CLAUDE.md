# Field Notes — Afghanistan photo diary

**The site is one page: `index.html` — the hand-drawn sketch map of Afghanistan.**
Visitors land on it: real geography drawn as a traveller's pencil sketch, photo stacks pinned
to places, a live "Afghanistan, today" note (Kabul time, date, temperature, humidity), and a
two-state zoom (whole map ↔ 3×) that reveals detail tiers.

The earlier realistic **photo wall** (paper, tape, light engine, intro) is archived at
`spike/wall.html` — not linked from anywhere; its code in `js/engine.js`, `js/intro.js`, `js/focus.js`,
`css/materials.css` may be reused. `spike/map-explore.html` just redirects to the root.

Serve with `python3 -m http.server 5173` from the repo root (already the convention).

## Where things live
| Area | Files |
|---|---|
| Wall realism (archived) | `js/engine.js` (light/shadows, tape, notes), `js/textures.js`, `css/materials.css`, `spike/lab.html` (tuning bench) |
| Wall motion (archived) | `js/intro.js` (opening scene), `js/focus.js` (click-to-close-up), `css/intro.css` |
| Map drawing | `js/map/sketch-map.js` (layers), `pencil.js` (stroke primitives), `geo.js` (coordinates), `terrain.js` (DEM), `relief.js`, `wakhan.js`, `tiers.js` |
| Map page (the site) | `index.html` (markup + CSS) + `js/site.js` (all page logic: Leaflet, preloader, opening, zoom), `js/map/opening.js` (drawn-in opening), `js/map/photos.js` (stacks; opening one at 3× glides it to the middle — `glide()`), `js/map/trip-strip.js` (zoomed in: the **trip bar** — a compact frosted-ink pill at the top, ‹ ◆ Place ▾ ›, drop-down of every stop with ×n; picked on `spike/trip-bar.html`; title case, current = soft background, never underline / all caps; click / ←→ = glide to the stack and open it; `research/photo-wayfinding.md`); **design spikes** (pick an option there before it goes into the site): `spike/trip-bar.html` (6 solid-bar options for stop-to-stop navigation over the live map, Compare all, knobs, Copy settings) and `spike/gallery-peek.html` (lightbox with the neighbouring prints peeking in at the edges + scalloped frame — the picked "film"/scallop settings are now the site's lightbox, `G` in photos.js), `js/map/almanac.js` (today note), `js/map/deco-frame.js` (the **frame**: a printed border round the whole screen after the 1939 afghani note — `FRAME_DEFAULTS` = the user's pick on `spike/frame.html` (+ `frame.js`, `frame-presets.js`: six Afghan recipes from `research/afghan-frame-art.md`, each with its own knobs); z 790 over prints + soft focus, under the buttons, own paper copy; site UI sits inside it; `?noframe` = none), `js/map/soft-focus.js` (zoomed in only: the view's edges go soft like a camera viewfinder — stacked `backdrop-filter` blur layers over the paper and prints, under the buttons; `?focus` = tuning panel → `FOCUS_DEFAULTS`), `js/map/paper.js` (the paper layer over everything — from the first frame, over the preloader and the whole overture too, then stuck to the map; `?paper` = tuning panel), `data/photos.json`; `spike/map-lab.html` = style bench; `spike/map-studio.html` + `js/studio/` = Map Studio (style knobs → `STYLE_DEFAULTS` in sketch-map.js) |
| Opening overture | `js/overture.js` (the handwritten journal entry before the map: [ink drop: `js/ink-drop.js`, WebGL blot opening onto the paper] … snow leopard easter egg (`js/overture-peek.js`, `img/snow-leopard.webp`: peeks up from behind "snow leopards", rubbed out) … → title (written by one scribbling hand, `js/scribble.js`; tuned on `spike/title-scribble.html`; leaves by being unwritten) → entry, filmed by the **journal camera** (`js/journal-camera.js`: 1.3× close-up, moves down paragraph by paragraph, opens wide and pulls back before the eraser; `CAMERA_DEFAULTS` = the user's pick on `spike/journal-camera.html`; `camera: false` in `OVERTURE_DEFAULTS` = the old drift/lean-in) → eraser rubs the page out (fast) → map fly-in on a clean sheet; one clock, `OVERTURE_DEFAULTS`), `js/overture-tune.js` (`?tune` panel: fonts, sizes, pen, timing, camera, fly-in; `?ot=12` holds a frame), `spike/fonts.html` (every handwriting font side by side; "Use for journal/title" feeds `?tune`), `spike/journal-camera.html` (+ `.js`; a camera on the journal entry only: close-up that pans along each line with the pen and glides down line by line / part by part — aim read from Tegaki's strokes, Gaussian-smoothed, pure function of the clock; shots Line by line / Close follow / Part by part / Slow drift / Macro / No camera, knobs, overview with the camera frame, Copy settings; drives the same `js/journal-camera.js` the site runs, "Your pick" = the site's), `spike/writing.html` (writing studio: the overture + every control docked — speed, letter spacing, kerning via HarfBuzz in `vendor/harfbuzzjs-1.6.2`, pen; settings shared via localStorage), styles in `css/overture.css`, Tegaki in `vendor/tegaki-1.1.0/` (stroke-by-stroke handwriting), font bundles `fonts/hand/` (`tools/hand-fonts.mjs`) |
| Background music | `js/music.js` (`MUSIC_DEFAULTS`: one looping YouTube track — the rubab, gsXmKcNalW4 — hidden player, vol 35, 4 s fade-in; stall/error recovery), `css/music.css` (♪ paper-note switch, bottom left), wired in `js/site.js` (loads 8 s into the overture, `cue()` when the map starts drawing; `?nomusic` = none); CSP allows `script-src https://www.youtube.com` + `frame-src https://www.youtube-nocookie.com`; designed on `spike/music.html` (+ `.js`), rules in `research/background-music.md` |
| Check-ins ("last seen here") | `checkin/index.html` (private form), `js/checkin/core.js` (rules + guardrails), `tools/dev-server.mjs` (`npm run dev`, :5174, local stand-in for the Worker), `js/map/checkin-pin.js` (live pin), `tests/checkin.test.mjs` |
| Data & build | `tools/*.py`, `tools/build-tiles.mjs`, `data/`, `tiles/` (generated) |
| Real photos | **Upload page** `upload/` (`npm run dev` → :5174/upload/; API in `tools/dev-server.mjs` `/api/photos/*`): originals → `~/.field-notes/originals/<hash>`, stop appended to the picks, importer run, tiles rebuilt in the background. Place names = `tools/places.mjs` (shared gazetteer). **One stop per place**: the upload adds to any approx stop already at that spot (other spelling, e.g. Bamyan province = Bamiyan town, or other title), and the importer merges same-spot approx stops too. Prints and lightbox keep each photo's real shape (portrait = standing print, never cropped). `npm run photos` = `tools/photos.mjs`: picks in `~/.field-notes/photo-picks.json` (outside the repo) → metadata-stripped WebP 480/1600/2560 in `local-r2/public/p/` + `data/photos.json`. Stops default to town/valley level (`approx`); rebuild tiles after stops change. **Pile placement** is automatic (`placePiles()` in photos.mjs): ~60 map px from its diamond, on the side that covers no diamond/pile and the least lettering (city names weigh most, the stop's own name never); a stop's own `dx/dy` in the picks overrides. Place list: `tools/places.mjs` (map names + 34 provinces at their capitals + `EXTRA` user-added places: Bazgir, Baharak, Kishim, Uch Drag, Khar Zar; Wakhan villages live in `PLACES` in `js/map/wakhan.js` (`village: true` = lettered last, small, only where it fits — Chihil Kand doesn't); forgiving input: "Wardak province") |
| Plans & research | `docs/pin-drop-plan.md`, `docs/zoom-plan.md`, `docs/hosting-plan.md` (going public: Cloudflare Pages + R2 proposal), `research/*.md` |

## Decisions already made (don't re-litigate)
- The map **is** the site; the photo wall is archived (2026-09-30).
- Page opens with the **overture** (handwritten title + journal entry, real pen strokes, not masks — the journal via Tegaki, the title via one scribbling hand over the same font strokes (`js/scribble.js`, 2026-12-05: Tegaki's title read as letters popping); the title is unwritten (the pen runs back), never faded; stray clicks/keys don't skip — only the sketched **Skip** button, which jumps to the hand-off), then the map flies in from afar and its opening plays unchanged. Fallbacks (reduced motion, Data Saver, `?f=`, `?still`, `?nooverture`) keep the old preloader.
- Then the **whole-map view**: the map is drawn in (outline, rivers, relief), names written, notes, then photo stacks last in trip order. Without the overture any input skips it; after the overture nothing does.
- Zoom is **two-state**: whole map ↔ 3×, one gesture = one jump.
- Pins will come later; the map is already pin-ready (`geo.toMap/fromMap`, tested).
- Check-ins: you submit on a private page → the receiver stores the history privately and writes a public `latest.json` No database, no AI in the loop. Public = town-snapped latest by default. **The map no longer shows it** (the "I was here!" note was removed 2026-12-04: no added value); Switched off, not deleted: `SHOW_CHECKIN = false` in `js/site.js` (the page, receiver and `checkin-pin.js` all still work; flip it to bring the note back).
- Photo stops show **no day numbers, no milestone numbers, no hover tag** (user: "we are not counting the days"). Prints sit above the paper texture and keep their shape (portraits never cropped).
- **New UI is designed on a spike page first** (all options + knobs + "Copy settings" over the live map), then the user's
  pick goes into the site — not one guess wired straight in (2026-12-05: a lettered trip strip was rejected that way).
- At 3× visitors go **stack to stack** with the **trip bar** (compact frosted-ink pill, title case — not all caps —, current
  stop = background change, never underline, counts as "×n") and opening a stack **glides** it to the middle; the zoom
  stays two-state. Held up close = a **row of scalloped prints**, neighbours peeking in, no wrap-around.
- **One photo stop per place** (upload + importer merge same-spot stops: "Bamyan" province = "Bamiyan" town).
- **The frame** (2026-12-05): a thin engraved border wraps the whole screen and masks the map (option A "Bank note, 1939",
  tuned: 13 px band, green wash, rosette blocks, stepped notches, small blank tablet). It must read as **old Afghan graphic
  art** (banknotes, stamps, Herat illumination — research first); never script, numerals, emblems or a banknote look-alike.
  Hidden through the handwritten scene; closes in as the map starts drawing. Paper lies over it; soft focus sits inside it.
- **Background music** (2026-12-05): one looping YouTube track; fades in as the map starts drawing if the visitor has clicked (Skip counts), else the ♪ switch asks "Play music?"; switched off = remembered (`fieldnotes-music-off`). The player is hidden — the user's call, against YouTube's visible-player rule (research/background-music.md §2); `ytHidden: false` shows it.
- Photos: real ones go in via `npm run photos` (the user picks which photo goes where; town/valley-level places by default; images local-only in `local-r2/` until R2 hosting). Placeholders (picsum) remain until the first real import.

## Skills
Use `sketch-map` before changing anything on the map, `map-build` to rebuild tiles/data,
`visual-check` to look at a result and run the end-to-end/performance checks (`scripts/e2e.mjs`, `perf.mjs`; the Chrome
extension is flaky, headless Chrome is reliable), `merge-and-push` to commit, combine branches and push this public repo safely.
Run `npm test` after touching `js/map/geo.js` or the map's projection.

## Security & publishing
Public repo: https://github.com/choongching/afghan-field-notes. Pages have a Content-Security-Policy (no inline
scripts — page logic lives in `js/site.js` / `checkin/checkin.js`), Leaflet loads with SRI, and data from
`photos.json` / `map.json` / check-ins is escaped or set via textContent. New external hosts (e.g. the R2 photo
domain) must be added to the CSP meta tags. Never commit `~/.field-notes`, `local-r2/`, `data/raw/`, `tiles/raw/`.
