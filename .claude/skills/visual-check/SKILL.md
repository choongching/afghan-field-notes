---
name: visual-check
description: Look at what the photo wall or the sketch map actually renders — take a headless-Chrome screenshot (optionally zoomed/cropped) and read it, instead of guessing from code — and run the end-to-end + performance checks. Use this after any visual change in this repo, when the user sends a screenshot of a problem ("this looks messy", "remove these", "why is X missing"), to compare zoom tiers of the map, when asked to "e2e test", "test everything", "make sure all is there", check "performance issues" or compare before/after, or whenever the Claude-in-Chrome extension fails ("not in Claude's tab group", "couldn't determine which page").
---

# Visual check

Two ways to look, each with a known weakness:

| Page | Use |
|---|---|
| anything timed or zoomed (`?f=3`, the opening `?t=`), or when you need page state/errors | `scripts/live.mjs` — headless over DevTools: waits, evaluates JS, screenshots what is **actually painted**. Preferred for the map. |
| interaction feel (wheel, pinch, drag) | the live browser (claude-in-chrome) |
| quick still of `spike/*` pages | `scripts/shot.sh` (plain headless screenshot) |

`shot.sh` (plain `chrome --screenshot`) can capture before async work finishes — a map with only
labels / no drawing from it is that artefact, not a bug. Confirm with `live.mjs` before debugging.
Note: a claude-in-chrome tab you create is usually a *background* tab (`document.hidden`): rAF and
image decode stall there, so timed things (opening, Leaflet fades) won't run in it.

The Chrome extension sometimes loses its tab group ("not in Claude's tab group"): call
`tabs_context_mcp` with `createIfEmpty: true` and use the tab id it returns; if it keeps
failing, fall back to headless for whatever headless can show.

```bash
L=.claude/skills/visual-check/scripts/live.mjs
SHOT=/tmp/a.png node $L "flat.html?still=1" 8000                     # whole map
SHOT=/tmp/b.png DPR=2 node $L "flat.html?f=3&at=1120,570&still=1" 8000 # 3× retina
SHOT=/tmp/c.png node $L "flat.html?t=2.6&still=1" 8000                # opening held at 2.6 s
SHOT=/tmp/d.png SIZE=1920x1080 node $L "flat.html?still=1" 8000       # another viewport
node $L "flat.html" 3000 "document.documentElement.className"         # just evaluate (prints errors too)
S=.claude/skills/visual-check/scripts/shot.sh
$S "flat.html" /tmp/map.png                              # whole map (1×)
$S "flat.html?f=3&at=1500,300" /tmp/wakhan.png           # 3× at map px (1500,300)
$S "spike/map-lab.html" /tmp/lab.png 1500x860 2 1000,700,400,900      # 2× detail crop W,H,X,Y
$S "spike/wall.html?intro=0" /tmp/wall.png                           # archived photo wall
```
Write screenshots to the session scratchpad rather than the repo.
Wait **≥ 8 s**: the page has a preloader (fonts, tiles, weather). For a screenshot that must be complete (README,
before/after), make the expression wait for every tile, and retry if the image is blank (min luminance ≥ 200):
`(async () => { const t = [...document.querySelectorAll('.leaflet-tile')]; await Promise.all(t.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); await new Promise(r => setTimeout(r, 1500)); return 1; })()`
At DPR 2 a capture is sometimes blank or missing one tile even though the page is fine — re-shoot before debugging. A capture with only country names, or no
Kabul time beside the sun seal, means it was taken too early — re-run with a longer wait before debugging. Crop with PIL to
inspect details (e.g. the sun seal + Kabul time ≈ `(1220,0,1440,90)`, the lens seal ≈ `(1360,680,1440,773)` at 1440×773;
the today slip opens with `document.querySelector('.fc-sealbox .fc-seal').click()`).

## End-to-end test (`scripts/e2e.mjs`)
Real mouse/key input over DevTools; PASS/FAIL per check, exit 1 on any failure. **Strict**: every failed request fails
the run (only the check-in feed `latest.json` may 404) — blank map tiles are never requested any more.
It drives the **flat map** (`flat.html`, the default BASE); the 3D front page (`index.html`) has `walk-3d.mjs` / `perf-3d.mjs` below.
```bash
E=.claude/skills/visual-check/scripts
python3 $E/serve.py "$PWD" 5178 &                          # NOT python -m http.server (see below)
BASE=http://127.0.0.1:5178/flat.html node $E/e2e.mjs map            # 28 checks: opening, finished sheet + frame controls, zoom area, zoom, photos, trip tablet, lightbox row
BASE=http://127.0.0.1:5178/flat.html node $E/e2e.mjs overture       # 28: intro, Skip appears, title rubbed out, Skip → hand-off, + map
BASE=http://127.0.0.1:5178/flat.html node $E/e2e.mjs full           # 15: whole story untouched (~85 s): hand-off on its own
DPR=2 BASE=… node $E/e2e.mjs map                           # retina tile path; SHOTS=<scratchpad> saves screenshots
```
- **Use `serve.py`** (deep accept queue, `Cache-Control: no-cache`). `python3 -m http.server` queues 5 connections and
  resets the rest when the 3× zoom asks for many tiles at once → `ERR_CONNECTION_RESET` failures that are the server, not
  the site; and it sends no cache headers, so **the user's own Chrome keeps old ES modules** and mixes them with new ones
  after a JS change (2026-12-12: no letter at all on `spike/letter-entry.html`, a stale `fold-sheet.js`). Headless runs use
  a fresh profile and never see that. Before handing the user a URL after JS edits: serve :5173 from `serve.py` (it
  revalidates every file since 2026-12-13), or `npm run dev` (:5174, no-cache too), or tell them to hard-reload (Cmd+Shift+R).
- Run one at a time; read `info:` lines as relative numbers. Headless has no GPU: the map drawing runs ~43 fps at DPR 1
  and ~11 fps at DPR 2 on any version — compare before/after, don't chase 60.
- **GPU effects (blur, `backdrop-filter`, the soft focus) need `GPU=1`** on `live.mjs`: without a GPU, panning at 3× reads
  ~5 fps with *and* without the effect — meaningless. With `GPU=1` (2026-12-05, soft focus): 61 vs 60 fps at DPR 1,
  55 vs 60 at DPR 2. Measure on/off in one page: animate `.leaflet-map-pane` `translate` for 3 s in rAF, count frames,
  then add `html.sf-bypass` (effect off) and repeat. `perf.mjs` is about loading, not frame rate.
- Testing several branches: serve each worktree on its own port (`git worktree add --detach <scratchpad>/before HEAD`
  gives a pristine "before"). A fresh worktree has no `local-r2/`, so no check-in note — expect that difference.
- **Before/after pixel check** (for "it must look the same" changes): `live.mjs` with `?nooverture&still=1` (+ `&f=3&at=x,y`)
  on both servers, then PIL `ImageChops.difference` and look at the crops; the "I was here!" note (and the label it
  covers) is the only expected difference between a worktree and the main folder.

## Background music (`scripts/music-check.mjs`)
```bash
M=.claude/skills/visual-check/scripts/music-check.mjs
node $M "http://localhost:5173/flat.html" 1 20                          # real click on Skip → music fades in by itself
CLICKMUSIC=1 node $M "http://localhost:5173/flat.html?nooverture" 0 12  # nobody clicked → "play music?" → real click on the ♪ seal (.fc-music)
```
Expect `yt: 1` (playing), `at` moving, `vol` rising to 35. Gotchas:
- **YouTube error 150 in headless** = the headless user agent and/or a `127.0.0.1` origin, not the video: the script
  sends a normal Chrome UA; use `localhost`. e2e.mjs (default UA, 127.0.0.1) therefore logs `[music] YouTube error 150`
  — expected, not a failure; e2e never hears the music, so check it with music-check.mjs.
- Sound needs **real input** (`Input.dispatchMouseEvent`); a JS `.click()` is not user activation.
- e2e/perf now also load YouTube's API + player 8 s into the overture (external hosts). If a run is flaky on those
  requests, add `?nomusic` to compare. Measured 2026-12-05: journal frame pacing identical with and without the music.

## Gotchas met on 2026-12-05
- **`still=1` = reduced motion** (`reduced` in site.js): glides, the lightbox slide and the zoom are instant. To see or time
  motion, load `?nooverture` (the opening plays, wait ~11 s) or `?nooverture&f=3` (deep link: no opening) — without `still`.
- **Phone sizes get the "too narrow" sheet** (since 2026-12-13, `js/narrow-screen.js`): below 700 px wide nothing of the
  site loads. To test the site itself at a phone size add `?anysize`; to check the sheet, load the page at `SIZE=500x900`
  (headless has a mouse, so it shows the computer's line, "Please make this window a little wider"; a real phone shows
  "Please open it on a wide screen device"). The gate's resize behaviour is easiest to test in an iframe whose width
  you change (it follows the frame's own media queries).
- **Headless windows are ≥ 500 px wide**: `SIZE=390x844` gives `innerWidth` 500 (the PNG is 500 wide). Phone checks are
  "narrow", not exactly 390; the spike pages' "phone" preview (a 390 px frame) is the exact one.
- **Spike pages frame the live site** (`spike/trip-bar.html`, `spike/gallery-peek.html`): they need a server that allows
  same-origin frames. `tools/dev-server.mjs` (:5174) sends `X-Frame-Options: SAMEORIGIN` (was DENY → the frame stayed
  blank / `SecurityError` on `contentWindow.__map`); `serve.py` and `python -m http.server` send none. They drive the map
  through `window.__map` / `window.__stacks` / `window.__controlDeps` (site.js; the view toggle = `__controlDeps.view()`). A running dev server must be restarted to pick up a header change.
- A fresh worktree has no `local-r2/`, so real photos 404 there — e2e fails on those requests. When a merge/rebuild only
  re-orders commits, prove `git diff <tested> <new>` is empty instead of re-testing in the worktree.

## Load performance
`node .claude/skills/visual-check/scripts/perf.mjs "http://localhost:5173/?v=N" slow4g|fast` — cold-cache run with
network throttling: prints preloader/opening timings, LCP, long tasks, and KB/requests per category (`LIST=1` for the
request waterfall). Change `?v=` each run. Run one at a time (parallel Chromes starve each other).
The page opens with the intro: for the **map's** load add `?nooverture` (the intro's own engine + fonts load up front:
≈ +0.5 MB, map start 4.3 → 6.9 s on slow 4G, measured 2026-12-04). `SKIP=1` clicks Skip as soon as it shows:
`opening_starts − skip_clicked` ≈ 0.65 s means the map was ready (only the fade); more means visitors wait.
Compare against the previous version served from a worktree, same profile, one run after another.
`REDUCED=1` (perf.mjs and live.mjs) emulates prefers-reduced-motion: no overture, no drawing, the finished map at once.
Baseline 2026-12-05 (perf/load, slow 4G, local server = no compression): map-only `?nooverture` map starts 7.40 s
(8.54 s before: home's sharper t0 tiles took the outline plate's bandwidth — t0 now waits for the outline, the swap waits
for t0); overture visitors: story plays 5.91 s, map drawing 0.77 s after Skip; reduced motion: map shown 3.98 s, 2.0 MB
(6.70 s / 2.8 MB before: overture preloads + outline plate carry `media="(prefers-reduced-motion: no-preference)"`).
Photos: top print of each pile first, the rest after the plates (relief plate lands 1.46 s into the drawing, wanted 1.6).
Every module site.js imports needs a modulepreload in flat.html (site-3d.js: in index.html) — a missing one is found seconds late on slow 4G.

## The 3D page (index.html, the front page; the flat map = flat.html)
Needs the real GPU (no WebGL 2 → it jumps to the flat map), so `perf.mjs` can't measure it: use `scripts/perf-3d.mjs`
(GPU on; load marks, failed requests, rAF gaps = hitches in the story, fps) and `scripts/walk-3d.mjs` (real input through
hover · click = held · click again = gallery · Esc · wheel · drag · Esc home · double click off the land = home · resize;
frames drawn per stage + screenshots, and it prints the held stack, the gallery state and the camera distance; repeat
with `?eager` and diff). `live.mjs` stills: `GPU=1`.
**The opening (the Preface, the default since 2026-12-12)**: `scripts/walk-preface.mjs <url> <outdir>` shoots every stage
from the empty sky to the finished map (title written · the crane down · the letter open · "continue" pressed · down into
the cloud · the hand-over every ~0.3 s · the map) with a state line per shot; lay them out as one contact sheet (PIL) and
read it. Check the hand-over seam by sampling pixels either side (`12-handover` vs `13-after-*`): the two whiteouts
matched within a few levels on 2026-12-12. It runs against the live URL too (after a deploy: proof the live site plays
it). `walk-3d.mjs CONTINUE=1` works on the Preface as well (it clicks the letter's `.fp-hit`); `?nopreface` = the old
overture path (the ink drop, the title page), still to be walked when touching `letter-flight.js`.
Two things to look for in those shots since 2026-12-13: **the land is already rising as the clouds part** (from
`PREFACE_RISE_AT` −1.8 s before landing, over `PREFACE_RISE_DUR` 2 s): no shot of flat, contour-less land in clear air
("a blank state interval"); retime with `?rise=at,dur` (e.g. `?rise=-2.5,2`) rather than editing code. And **no paper grain
over the clouds** at any point (`html.no-grain` in the state line's classes; `.paper-layer` stays `display: none`): it
flashed for a moment as the Preface melted away. Compare consecutive `13-after-*` shots for a texture appearing and leaving.
**The music on the 3D site** starts with the letter, not with the map: it tries once "continue" is written
(`music.early()`) and is started inside the click on "continue". `music-check.mjs` drives `flat.html` only. To check the
3D path, open `http://localhost:…/index.html` in real Chrome (not 127.0.0.1, see below), click "continue" and read
`__music.on` / `__music.yt.player.getPlayerState()` (1 = playing); headless shots run with `?nomusic`.

**Timed 3D spikes (the fold flight, the clouds): `scripts/multi-shot.mjs`.** It loads the page once with the real GPU,
then for each step evaluates a JS snippet (pick an option, set knobs, seek the clock), waits, and screenshots. That
takes seconds per frame, against a ~12 s page load for each `live.mjs` call. It also writes a labelled contact sheet:
```bash
node .claude/skills/visual-check/scripts/multi-shot.mjs "spike/cloud-descent.html?bare&t=0" <scratchpad>/shots plan.json
# plan.json: [{ "name": "e_11.6", "js": "__clouds.pick('volume'); __fold.playing = false; __fold.seek(11.6)" }, …]
# optional per step: "wait" (ms, default 700); env SIZE=1200x720, LOAD=10000 (ms before the first step), SHEET=0 (no sheet)
```
- **The site's opening waits for "continue"** on the folded letter: `walk-3d.mjs` takes `CONTINUE=1` (click it once
  written) or `SKIP=1` (no Skip button on the 3D site since 2026-12-12: it calls `__flight.skip()`); `perf-3d.mjs` takes `SKIP=1` (the same `__flight.skip()` fallback) or a `CAP`; a multi-shot plan clicks `.fp-hit` (the invisible
  button over the word) once `!document.querySelector('.fp-hit').hidden`. `window.__flight.t` is the flight's clock.
- **The opening spikes in progress** (`spike/opening-sky.html`, `spike/letter-entry.html`, 2026-12-12) only wrap the
  site in a frame: to check a way headless, load the site itself with the same param —
  `index.html?nomusic&entry={"way":"dolly","title":"sky"}` (URL-encode the JSON) or `?sky=<json>` — and drive it with
  `window.__flight` (`setEntry(patch)` live, `t`, `waiting`) / `window.__sky.set(patch)` / `window.__overture`. A
  `title: 'sky'` run shows nothing but the sky's flat colour until the 3D sky is built (≈ 4 s locally): wait for it
  before judging the title. Needs a real GPU (`walk-3d.mjs`, multi-shot) for the clouds; `GL=1` stills are software.
- **The letter again** (the toranj in the top tablet, 3D page): load `index.html?nooverture&nomusic`, wait for
  `window.__reread?.open` (it is a Promise until the opening is over and the letter built in idle time), then
  `__reread.open()` / `.close()`, `.isOpen`; `html.rr-reading` is on while it is out. Or click `.fc-reread` at home
  (zoomed in, the tablet is the trip and the mark is gone). Shoot ≈ 2 s after `open()` (slide 0.9 s + unfold 1.2 s).
- **A multi-shot screenshot taken while shaders compile can freeze the page's timers for seconds** (seen with Skip
  pressed at the title's gate): a step that "didn't happen" may be the harness. Re-check it in-page (one step that
  clicks, then records rAF gaps and state in a loop) before calling it a bug.
- **The stock `python3 -m http.server` drops connections** under the map's tile bursts (ERR_CONNECTION_RESET /
  ERR_SOCKET_NOT_CONNECTED in e2e): run `scripts/serve.py . <port>` for e2e.
- **WebGL pages need `GPU=1`** on live.mjs: without it, "A WebGL context could not be created", and the 3D spikes stop.
- **Run GPU Chromes one at a time.** Six in parallel gave blank pages and half-drawn spike panels. That was starvation,
  not a page bug.
- The fold/cloud spikes hold a moment with `?t=<s>` (paused), and `window.__fold` has `seek`, `T` (`turn`, `arrive`,
  `mapAt` …) and `playing`. To read the camera along the flight, seek in a loop and read `__fold.pm.camera` after two
  rAFs. That is how the deck heights were placed: the camera crosses y 14 → 7.5 at t ≈ 11.2 → 12.7 s.
Baseline 2026-12-11 (local server, no compression, slow 4G): overture starts 4.8 s (was 19.3 s; the flat page 6.0 s), map-only
live 25.3 s (three.js is 2 MB raw: ~410 KB gzipped on Cloudflare), longest freeze while the map builds ≈ 85 ms (was 335);
at rest ~1 draw/s, GPU process 0 % (was 18 %). Since the idle shuffle (2026-12-11) an untouched page draws ~15–18/s on average (a hop every ~2.6 s);
to measure the engine's own rest, `window.__stacks.K.idle = 'off'` first. Idle CPU: sample `ps` for the `live-chrome` processes while a page waits.
A one-off rAF gap of 150–300 ms can appear when the machine is busy: re-run before chasing it.

## Check-ins
`npm run dev` serves the site + check-in API on :5174. For tests, run it with `FIELD_NOTES_HOME=<scratchpad dir> PORT=5199` so
the user's real `~/.field-notes` history is never touched, and delete `local-r2/` afterwards, or test pins show on the map.
There's no key: the API trusts same-origin requests from this computer (the server binds 127.0.0.1).

## Useful URL parameters
- Map viewer: `?f=<1..3>&at=<x>,<y>` — zoom factor and centre in map px (frame is 2000×1300;
  Kabul ≈ 1120,570, Bamiyan ≈ 985,540, Wakhan ≈ 1485,285, Herat ≈ 490,625, Kandahar ≈ 805,910;
  exact: `createGeo({seed:"marco",flaws:true}).toMap([lon,lat])` in js/map/geo.js).
- Opening scene: `?t=<seconds>` holds it at that moment (canvas drawing + lettering + stacks, all paused);
  compare `?t=4.55` (canvas complete) with the plain page to check the canvas→tiles swap is invisible.
- Photo wall: `?intro=1` force the opening scene, `?intro=0` skip it.
- To freeze an animation for a still, in the live browser run:
  `document.getAnimations().forEach(a => { a.pause(); a.currentTime = <ms>; })`.

## Reading the result
- Take the screenshot at the zoom where the change should appear (tiers reveal at ~1.5×, ~2×, ~2.5×).
- Crop at scale 2 to judge stroke quality; full view at scale 1 to judge balance and clutter.
  Never use scale < 1: headless drops the map layer and you'll see only labels.
- `shot.sh` appends `still=1` (animations off). Without it, headless leaves Leaflet tiles at opacity 0 —
  a blank or half-empty map in a screenshot is this, not a build problem.
- Which labels did the collision check hide? In the live browser:
  `[...document.querySelectorAll('.lbl.is-hidden')].map(e => e.textContent)`
- Labels start at opacity 0 and only fade *in* at their tier — a label "flashing" at 1× is a regression.
- For interaction (wheel/pinch/drag), use the live browser + `javascript_tool` to dispatch
  `WheelEvent`s and read `window.__map.getZoom()`; headless stills can't test feel.

- WebGL (the overture's ink drop) needs `GL=1 node scripts/live.mjs …` — the default `--disable-gpu` gives no WebGL, so the page shows its plain-fade fallback.
