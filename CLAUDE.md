# Field Notes — Afghanistan photo diary

**The site is one page: `index.html` — the 3D paper map of Afghanistan** (since 2026-12-11; the hand-drawn flat sketch
map it grew from is `flat.html`, which the 3D page hands over to without WebGL 2). A printed frame, photo stacks pinned to
places, a handwritten overture before it, background music. Serve with `python3 -m http.server 5173` from the repo root; `npm run dev` (:5174) adds the upload
and check-in APIs.

## Picked on a spike, not yet in the site
The user's picks that are still only on a spike page. **Read this list out in every merge, push or deploy report**, and
take an item off only once it plays on the front page by default (the user, 2026-12-12, after the Preface sat unshipped
while the live site still opened with the ink drop). Never defer wiring in a pick on your own: ask, and write the
reason here.
- (none — the Preface went in as the default on 2026-12-12)

## Where things live
| Area | Start here |
|---|---|
| Page logic (front page, 3D) | `index.html` → `js/boot-3d.js` (the phone gate, `js/narrow-screen.js`) → `js/site-3d.js`: the same overture, frame, seals, music and lightbox around `js/map3d/paper-map.js` (the Paper Terrain–style slab, tuned on `spike/paper-afghanistan.html`, which imports the same engine); photo stacks = `js/map3d/stacks.js` ("B · Pop-up" + map pins, picked on `spike/photo-stacks-3d.html`) |
| Flat map (fallback) | `flat.html` (markup + CSS) + `js/site.js` (everything is mounted from here); spikes that embed the live map load `../flat.html` |
| Map drawing | `js/map/sketch-map.js` + `pencil.js`, `geo.js`, `terrain.js`, `relief.js`, `wakhan.js`, `tiers.js` |
| On the map | `js/map/`: `opening.js`, `photos.js`, `frame-controls.js`, `home-view.js`, `deco-frame.js`, `almanac.js`, `soft-focus.js`, `paper.js` |
| Overture | `js/overture.js` (+ `scribble.js`, `journal-camera.js`, `ink-drop.js`, `overture-peek.js`, `overture-tune.js`), `css/overture.css` |
| Music | `js/music.js`, `css/music.css` |
| Photos | `upload/` page, `tools/photos.mjs` (`npm run photos`), `tools/places.mjs` (gazetteer), `data/photos.json` |
| Analytics | `js/analytics.js` (PostHog US, live host only; `?analytics` locally): page views + `track()` events, vendored in `vendor/posthog-js-*` |
| Check-ins (off) | `checkin/`, `js/checkin/core.js`, `js/map/checkin-pin.js`, `tools/dev-server.mjs` |
| Data & build | `tools/*.py`, `tools/build-tiles.mjs`, `data/`, `tiles/` (generated) |
| Design spikes | `spike/*.html`: one page per feature with every option + knobs (preface, frame, frame-controls, map-view, trip-bar, gallery-peek, pile-tidy, music, journal-camera, title-scribble, fonts, writing, map-lab, map-studio, paper-afghanistan, photo-stacks-3d, stack-idle, map-surround, seal-faces, month-note, paper-fold, cloud-descent, opening-sky, letter-entry, letter-reread, narrow-screen, og-image, favicon) |
| Archived | `spike/wall.html` (the old photo wall; `js/engine.js`, `intro.js`, `focus.js`, `css/materials.css` reusable), `story/` |
| Plans & research | `docs/*-plan.md` (hosting: Cloudflare Pages + R2), `research/*.md` |

**Full file map** (every file's role, tuning flags like `?tune` / `?focus` / `?view=`, every spike):
`.claude/skills/sketch-map/references/files.md`.

## Decisions already made (don't re-litigate)
- The map **is** the site; the photo wall is archived (2026-09-30).
- **Overture first** — since 2026-12-12 **the Preface** (below): the title written by the hand in the sky and left
  hanging, the camera down through the clouds to the folded letter, then down into the map's clouds onto the land
  (`?nopreface` = the old overture: the ink drop, the title on its paper page unwritten on exit, then the letter;
  `?journal` = the journal written on the page as before). **No Skip** on the 3D site (the user, 2026-12-12: "remove the 'Skip' action"): the
  story plays and the letter waits for "continue" (flat.html keeps its own Skip). Then the map draws
  itself: outline, rivers, relief → names → notes → photo piles last in trip order (on the 3D map: a trail out of Kabul to the Wakhan, `trail*` in `STACK_DEFAULTS`). Reduced motion, Data Saver, `?f=`,
  `?still`, `?nooverture` get the old preloader instead.
- **The title and the letter in one sky** (2026-12-12, `spike/letter-entry.html`; overtaken by the Preface, which answers it): the title's
  paper page with the sky flying in as a feathered picture looked like "a window entering another new world"; the user
  wants the title "part of the paper folding scene … same universe and same sky", **no ink drop** ("remove this ink drop
  effect entirely, just make the sky scene appear then the big title comes in"), the letter entering by a **camera
  dolly** after their storyboard (it hangs still below the frame; the camera cranes down and pushes in), clouds close
  behind the paper the whole time, and a more obvious "continue" (pencil hatching). Quick and continuous: the camera
  already moving as "AFGHANISTAN" is unwritten, the letter opening as it settles, and after "continue" a quick refold, then
  the camera pans and dollies straight down — the paper stays where it hangs, only the camera moves ("no pause"); the land
  starts rising ≈ 1 s before the camera lands, the frame and seals with it ("all at the same time in parallel": it was on
  landing, and the flat plane sat there too long).
- **The Preface: the title in the sky** (**the site's opening** since 2026-12-12, `js/map3d/preface.js` wired in
  `js/site-3d.js`; tuned on `spike/preface.html`; after the user's reference recording): "Field Notes from" in title case over "AFGHANISTAN", written by
  the hand in the air between soft layers of cloud and **left hanging, not unwritten**; the camera dollies and pans away
  downwards through the clouds (a bank nearer than the words rising over them, a whiteout) to the folded letter in clear
  air below. Way above the ground: **no map, no foreshadowing** until the letter scene has moved away. **Picked: B · crane
  straight down**, tuned (the user's pasted settings = `PREFACE_DEFAULTS`, 2026-12-12; at first A · tilt and sink), the letter closer; on it the letter unfolds, waits for "continue", folds, the camera sinks into the cloud
  (the map's part left out). In the site: on its own canvas over the page; the map is built while the open letter is
  read; deep in the Preface's sea of cloud the map's flight takes over (`letter-flight.js` `start({ inCloud })`, no letter)
  and the Preface's picture melts away over it (`PREFACE_IN_CLOUD`, `PREFACE_HANDOVER` in `js/site-3d.js`). **No page
  grain on the Preface's way** (`html.no-grain`; the user, 2026-12-13: it flashed over the clouds at the hand-over). The land
  rises **as the clouds part**, 1.8 s before the camera lands, over 2 s (the user, 2026-12-13: no "blank state" of flat
  land before the contours rise; `PREFACE_RISE_AT` / `_DUR`, `?rise=at,dur` to tune). **Never frozen** (the user, 2026-12-13: the clouds
  behind the open letter looked "frozen … unnatural"): the clouds drift and slowly change shape on their own clock, also
  while the letter waits (`boil`), and the paper turns a touch toward the cursor, the camera leaning round it — "very
  subtle, very soft and not obvious" (`follow`, `followCam`, `followEase` in `PREFACE_DEFAULTS`; knobs on the spike).
- **The journal as a folded letter in the air** (the user, 2026-12-12, after driftime.com's LetterFold; on the spike
  `spike/paper-fold.html`; **in the site** since 2026-12-12 — `js/map3d/letter-flight.js`, after the title): a
  letter folded in three flies in through open sky (no map in view), unfolds by itself, the journal already written inside,
  on a wider-than-A4 sheet (860 px: shorter paragraphs). It **waits for the visitor**: "continue" is written onto the paper
  by the same hand in its bottom-right corner (P.T.O.); hover = a pencil loop round it; click = it folds back up and is
  left in the sky. The camera turns down to the map **only once the letter is fully folded**, and the map's own opening
  (rise, contours, rivers, names) **starts only when the camera has landed**. No haze ("too much"). Settings =
  `FOLD_DEFAULTS` in `spike/paper-fold.js` (their pasted settings; the site's copy in `js/map3d/letter-flight.js`) +
  `SHEET_DEFAULTS` in `js/map3d/fold-sheet.js`.
  Tried and dropped: the map rising behind the folding letter on a shorter flight; a first stop ("Open the letter");
  a "continue" button floating beside the letter.
- **Clouds under the letter** (the user's pick on `spike/cloud-descent.html`, 2026-12-12, after mont-fort.com; in the
  site with the folded letter): a sea of cloud beneath the letter; once it has folded, the camera sinks
  through it and the clouds part round the landing point. **E · Volume** (ray-marched at half resolution, lit by the
  sun): big billowy torn-edged clouds in four decks low over the table (5.9 … 10.4), the lens a touch tighter in them.
  `CLOUD_DEFAULTS` in `js/map3d/clouds.js` (their pasted settings). Study: `research/clouds.md`.
- **The letter again** (the user's pick on `spike/letter-reread.html`, 2026-12-12): the blank — ◇ — in the frame's top
  tablet is now a **toranj** (the Herati book-cover medallion, on its side), at home only (zoomed in the tablet is the
  trip). A click lowers the folded letter out from under the tablet "on a thread" (a small swing), it opens, the map dims
  behind it; "close" in its corner (was "fold it away", the user, 2026-12-13), a click off it, the toranj or Esc = it folds back up into the tablet. The
  camera never moves. No word on hover. `REREAD_DEFAULTS` in `js/map3d/letter-reread.js` (their pasted settings); 3D page only.
- **No phones** (the user, 2026-12-13: "we dont allow this site to be viewed on Mobile viewport, tablet is fine"): a
  window narrower than 700 px, or a touch screen shorter than 600 px (a phone on its side), gets only a sheet of the
  site's paper in its frame: "Field Notes from AFGHANISTAN", the toranj, "This site is best seen on a bigger screen. /
  Please open it on a wide screen device." (their words; on a computer: "Please make this window a little wider."),
  "Photographs by Choong Ching, Teo". Nothing of the site loads behind it. Picked on `spike/narrow-screen.html`
  (A · Title page); `js/narrow-screen.js` `gate()` is the entry of both pages (`js/boot-3d.js`, `js/boot-flat.js`);
  `?anysize` lifts it for tests. Say "this site", never "journal", in words to visitors.
- **The flat map's zoom is two-state**: home ↔ close-up, one gesture = one jump. Home leans in on the north where the photos are
  (1.86× at map px 1066, 461; close-up 2.55×; `VIEW_DEFAULTS`).
- **The 3D map (`index.html`) zooms its own way** (the user, 2026-12-11): smooth wheel/pinch between home (camera 9.8) and
  closest 4.3, never out past home; double click on the land = closer there, off the land = home; Esc and the lens seal =
  back to home (also from a view dragged or turned away); a click on a stack holds it (glide in, lifted), a second click =
  the gallery; the middle of the view stays over the land. It keeps the overture's fly-in (feathered
  edges) with the paper grain lifted off the 3D table. No WebGL 2 → the flat map (`FLAT_PAGE` in `js/site-3d.js`).
- **The table round the 3D map** (the user's pick on `spike/map-surround.html`, 2026-12-11): coastal hatching round the
  border, a soft shadow, the neighbours ghosted with their names, a faint graticule (no numbers), the table darker and
  warmer further out, paper tooth; no water-lining. `SURROUND_DEFAULTS` in `js/map3d/surround.js` (their pasted settings).
- **The sun seal's face** (the user's pick on `spike/seal-faces.html`, 2026-12-11): the sun and moon as engraved spheres
  in the frame's green ink, chosen by the real sun over Afghanistan; hover = the light follows the cursor, click = an ink
  ripple. `SEAL_FACE_DEFAULTS` in `js/map3d/seal-face.js` (their pasted settings); 3D page only.
- **New UI is designed on a spike page first** (all options + knobs + "Copy settings" over the live map); only the
  user's pick goes into the site — never one guess wired straight in.
- **The frame**: a thin engraved border round the whole screen, after the 1939 afghani note. It must read as old Afghan
  graphic art (banknotes, stamps, Herat illumination; research first) — never script, numerals, emblems or a banknote
  look-alike.
- **The frame controls** ("Corner seals"): ♪ bottom left, lens (zoom) bottom right, sun (Kabul time → today) top right;
  the top tablet turns into the trip ‹ ◆ Place ▾ › at 3×. At rest → hover a pencilled name → click acts.
- **The trip** goes stack to stack: title case, current stop = background change (never underline), counts as "×n";
  opening a stack glides it to the middle; held up close = a row of scalloped prints, no wrap-around.
- **Photos**: the user picks which photo goes where; town/valley level; **one stop per place**; prints keep their real
  shape (portraits never cropped) and sit above the paper; **no day numbers, milestone numbers or hover tags** ("we are
  not counting the days"). Piles are tidy (≤ 3 edges show, the rest tucked under the top) and **lift off the sheet on
  hover, falling back under gravity** (`PILE_DEFAULTS` / `LIFT_DEFAULTS` in photos.js, tuned on `spike/pile-tidy.html`).
  Images stay local in `local-r2/` until R2 hosting.
- **Music**: one looping YouTube track; on the 3D site it fades in **once the letter's "continue" is written** (it tries;
  it plays if the visitor has clicked or the browser allows it), else on the click on "continue" (the user, 2026-12-13;
  browsers refuse sound before a first click: there is no way round it; `music.early()`); the flat map: as the map draws, else the ♪ seal asks "play music?"; off is remembered. The player is hidden — the user's call, against YouTube's rule
  (`research/background-music.md` §2).
- **Check-ins** work (private page → public town-snapped `latest.json`, no database, no AI) but are switched off on the
  map: `SHOW_CHECKIN = false` in `js/site.js`. Pins come later; the map is pin-ready (`geo.toMap/fromMap`, tested).

## Skills
**`taste` first** for any design, motion, copy or UI work, and before choosing between options or reporting a result:
the user's style and how they want the work done (spike first, part by part, look before reporting). `sketch-map` before changing anything on the page (map, overture, photos, frame, controls, music), `map-build` to
rebuild tiles/data, `visual-check` to look at a result and run the e2e/performance checks (headless Chrome; the Chrome
extension is flaky), `merge-and-push` to commit, merge and push this public repo safely — or to check everything is saved.
Run `npm test` after touching `js/map/geo.js` or the map's projection.

## Security & publishing
Public repo: https://github.com/choongching/afghan-field-notes. Pages have a Content-Security-Policy (no inline
scripts — page logic lives in `js/site.js` / `checkin/checkin.js`), Leaflet loads with SRI, and data from
`photos.json` / `map.json` / check-ins is escaped or set via textContent. New external hosts (e.g. the R2 photo
domain) must be added to the CSP meta tags. Never commit `~/.field-notes`, `local-r2/`, `data/raw/`, `tiles/raw/`.
