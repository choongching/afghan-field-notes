---
name: taste
description: The user's taste in style and execution for this project (Afghanistan photographs on a paper map) — what looks right to them, how things should move, read and behave, and how they want the work done (spike first, part by part, verify before reporting). Read it before designing, restyling, animating or writing copy for anything on the site, before choosing between options or sizes or timings, when the user says something "looks off", "feels rushed", "too much", or asks why a result isn't what they expected — and when deciding how much to ask versus just do.
---

# The user's taste — style and execution

Everything here was said or chosen by the user (dates are when). It is the yardstick for any piece of work in this repo:
the specific map rules live in `sketch-map`, this is the *why* behind them and how to work. When a new call contradicts
something here, the new call wins — update this file in the same change.

## The north star
**A believable traveller's record of real photographs.** The photos are the content; the map, frame, writing and motion
are the table they're laid out on. Anything that reads as *designed*, *software*, *busy* or *counting* breaks it.
- Share copy is a photojournalist's credit line: since 2026-12-13 (their mock) "Afghanistan field notes - Choong Ching,
  Teo" · "Photographs from Afghanistan" (was "Afghanistan — Choong Ching, Teo" · "Photographs, Kabul to the Wakhan
  Corridor."). Never describe the map or say "travel diary" (2026-12-06: "so out of touch", "think like photojournalist").
  The link-preview picture (`img/og.jpg`) is **C · the paper map**: the 3D map at home in its frame with the title block
  and the stacks (their pasted pick on `spike/og-image.html`, 2026-12-13, after a mock of the land alone; over the
  title in the sky and the title page).
- The name is always **Choong Ching, Teo**, with the comma.
- Words to the visitor (notices, prompts) are plain and human, as a person would say them: "this site", never "this
  journal"; nothing stiff or "too robotic" (2026-12-13, the phone screen: their own line was "Please open it on a wide
  screen device"). Their phrasing first; offer variations only beside it.
- "We are not counting the days": no Day N, milestone numbers, hover tags, counters beyond a quiet "×n".

## Style — how it looks
1. **Hand-made, never clinical.** Rough, imperfect, physically plausible: pencil pressure, wobble, deckled or scalloped
   prints, paper tooth. Perfect strokes, clean UI fonts, airbrushed blur and "perfect paper" were all rejected.
   On the 3D map the same holds: "3D … and still looks hand-drawn" (2026-12-04).
2. **Less is more, but no dead zones.** Clutter gets cut hard (chai doodle, "must see!!", inset boxes, the "I was here!"
   note: "no added value"). Yet an area that looks empty gets *light, sparse* real detail. Detail arrives by zooming in,
   never piled up at the overview.
3. **Simple geometry for markers; ornament only from real sources.** A plain turquoise diamond / map pin (3D cairns
   "clashing", a girih star "way too complex"). But the flat diamond on the 3D map was "lazy and half baked": simple ≠
   unfinished — make the simple thing *properly* (thickness, light, shadow, sits on the land).
4. **One accent colour per meaning.** Ink #37332e on paper #ebe7dd; green only for fertile valleys; turquoise only for
   photo stops; red rare. Warmth is a *hint* ("too yellow").
5. **Afghan graphic art, researched, not invented.** The frame follows the 1939 afghani note, stamps, Herat illumination —
   research first; never script, numerals, emblems or a banknote look-alike. Asked for "a nice classic Afghanistan /
   Central Asian looking symbol" (the tablet's blank, 2026-12-12), of six researched marks (toranj, muhr, shamsa, buta,
   carpet gul, tulip) they picked the **toranj** — the Herati book-cover medallion, engraved in the frame's ink.
   The favicon (2026-12-13, `spike/favicon.html`): asked for "Afghan gem stone symbols" from a sheet of six gem cuts,
   "really nice … bg color filled solid", they picked the site's own **diamond as a cut gem in Panjshir emerald**,
   lit facets, on a sand circle (#ece3d0), over lapis, ruby, spinel and the other cuts. `tools/favicon.mjs` writes it.
6. **Lettered, not boxed.** Notes look like a map legend (caps label, dotted leader, handwritten value), no cards or
   shadows. Controls are pieces of the frame (engraved seals, tablets), never floating web buttons. Title case, not
   caps; the current item = a soft background, never an underline ("not polished"); "×n", not "n photos" ("taking up
   space").
7. **Photos are prints, untouched.** Real shape, never cropped ("portrait will not be cropped"), above the paper grain,
   never textured by it, sharp whenever they're looked at ("no matter which part" of the screen).
8. **Legibility beats precision.** Place names can move a few km to fit ("it does not have to be precise"; "forget it if
   it's not possible"). A stack must sit near its place ("way too far apart"), its name readable, a pin never "way too
   tiny" up close. The user's place pick beats photo GPS.
9. **Readable hand fonts only.** Reenie Beanie was "very difficult to read"; a title must never wrap ("the 'N' is widow").

## Motion — how it moves
1. **Physical, not digital.** Writing is written by a hand ("not robotic masking"; "word by word appearing" was wrong);
   things leave by being rubbed out or unwritten ("rubbing and erased effect instead of fades"), quickly ("very very
   fast"). Lifts rise eased and **fall under gravity with a small paper bounce**.
2. **Sequential and unhurried where it matters, quick where it doesn't.** The opening draws in order (outline → rivers →
   relief → names → notes), photos **last**, after a pause, one stack at a time (on the 3D map a trail out of Kabul to
   the Wakhan). Opening a stack goes step by step: lift and hold first, the gallery on a second click — straight to the
   gallery was "too hasty and rushed".
3. **Things stay put; only the visitor moves them.** Nothing turns, shifts, resizes or merges with the camera ("shifting
   themselves … it's just weird"). Motion *in place* is welcome when it's an invitation: the idle shuffle — "random soft
   and quick bounce" when nobody is touching the map — paused the moment the visitor acts.
4. **Nothing in the way of the photos.** Depth of field wide ("can we not make it too narrow"); focus = darken the rest,
   not blur the subject. Holding a whole stack up big over the land was "too cluttered": the map must stay readable.
5. **Playful touches, sparingly.** The snow leopard peeking from behind "snow leopards" — one surprise, quickly gone.
6. **Cinematic, but the visitor sets the pace** (2026-12-12, the folded letter): one continuous shot (a letter flying
   through open sky, unfolding, folding, the camera turning down onto the land), each thing revealed only when the last
   is done — no map until the letter is fully folded, no contours or names until the camera has landed. Haze over it
   was "too much". The story waits for a click to go on ("users must self click"), but what plays by itself should
   (the letter opens on its own: a first "open" click was cut). Between the parts, no pauses and no gaps (2026-12-12:
   "in-between these two parts must be smooth"; "do not need to 'pause' a bit"): the next move starts as the last one ends,
   and in a camera move the things stay put — "the paper will not move itself out of the camera view, it is the camera".
   **Clouds on the way down** (2026-12-12, after mont-fort.com): a sea of cloud under the letter, and once it has folded
   the camera sinks "down past those layers and layers of soft clouds", which part onto the map — "subtle, yet
   beautifully rendered … soft and delicate". Of six ways (watercolour sheets, cut paper, mont-fort's cards, puffs, a
   ray-marched volume, a pencil-hatched volume) they picked the **volume, soft and real**: big billowy clouds with every
   hand-made mark (inked rims, grain, hatching) turned off. On a sky, "hand-made" doesn't mean drawn on: soft light
   and real shape won.
   **One world, not two** (2026-12-12): the title on its warm paper page, then a grey 3D sky flying in as a feathered
   picture, "are not gel together" — "a window entering another new world … different feel and texture and different
   color mode". They want the title "part of the paper folding scene … same universe and same sky": the sky appears
   first, then the title is written in it; no ink drop ("remove this ink drop effect entirely"). The rough paper grain
   belongs **on paper only** (the title's page, the letter's sheet), never laid over the sky. Watch every seam between
   scenes for a change of colour, texture or medium.
   **The Preface** (2026-12-12, after their reference recording, `spike/preface.html`): the title is "left hanging" in the
   sky, **not unwritten**; the camera dollies and pans away downwards from it, clouds rising over the words, to the letter.
   "Field Notes from" in title case, not capitals; our own typography (the hand, Kalam, the ink). It is "way above the
   ground": no map, no hint of it, until the letter scene has moved away. They asked for the camera's move to be creative,
   "not too stale and too static". Of five moves they first picked A · tilt and sink (the reference), then, tuning it,
   settled on **B · crane straight down** — level, dropping like a lift through the bank — and made everything quicker
   (title → letter 4.6 → 3.1 s, refold 1.2 → 0.8 s, the letter opening sooner), the letter more sunlit and more turned.
   It became the site's opening the same day.
   **Faster than the first cut.** Opening motion first built at a "cinematic" pace came back "faster by 3 times" (the
   dolly 4.2 → 1.4 s; the refold 2.2 → 1.2 s; the title unwritten 0.6 → 0.3 s), and things overlap instead of queueing:
   the camera already moving as the title is unwritten, the letter opening as the camera settles, the land rising
   before the camera lands ("all at the same time in parallel"). Short moves; long holds only where they read
   (the open letter: "I need to stare at it for a long time"). **No dead air between scenes**: the next scene starts
   while the last one is still leaving. 2026-12-13: the land rose only after the camera had landed, and they called the
   ≈ 2 s of flat land "a blank state interval": it now rises as the clouds part. The music the same way: it comes in
   with the letter's "continue", not later with the map.
7. **Alive, never frozen** (2026-12-13, the open letter over the clouds: "everything is too still and static … the
   clouds … frozen"): a scene that waits still breathes — clouds drift and reshape, the paper answers the cursor "very
   subtle, very soft and not obvious". Still = nothing jittering (the shimmering "continue"), not nothing moving.
8. **Glitches get noticed.** A one-frame flash, a crossfade that doubles lines, a layer on top of the wrong thing ("the
   pin layer is on top of the photo stacks") — check transitions frame by frame. 2026-12-13: the page's paper grain "appeared for a short
   while and then disappear" over the clouds at the Preface's hand-over. A layer that is meant to go should never be
   shown in the first place.

## Interaction
- **Click to reveal, not hover** (a hover-to-arrange experiment was rolled back). Hover may *hint* (a lift, a darker name).
- **One clear way back**: Esc / the lens seal / a double click off the land = home. Zoom never goes past home ("no
  zooming out to the whole country"). No Skip on the 3D site (2026-12-12: "remove the 'Skip' action"); stray clicks never move the story either — only
  the letter's "continue".
- **A "go on" belongs to the thing itself**: the letter's "continue" is written on the paper by the journal's hand, in
  the corner like a P.T.O., not a button floating beside it ("on the paper itself … almost like part of the journal
  writing"). Hover draws a pencil loop round it. It must still be *obvious* (2026-12-12: "more obvious" → pencil
  hatching in the loop, options on `spike/letter-entry.html`). On the Preface they then chose the plain loop on hover
  (`askMark: 'loop'`, a touch bigger, 0.92) over the loop + hatching shown from the start: obvious enough by its place.
- Laptop/desktop first; phones aren't judged yet ("forget about phone view").
- **Keep features simple when they say simple** ("we just want a simple video upload and player"; "this is not a full
  CRUD web app"; hosting: "keep it as it is now"). Don't re-propose what they declined.

## Execution — how they want the work done
1. **New UI → a spike page first.** All options side by side over the live site, knobs, "Copy settings"; only the pick goes
   into the site. Said again 2026-12-12, mid-task: "always build a separated page for such exploration" (the clouds went
   on `spike/cloud-descent.html`, on top of the fold flight, never into `paper-fold.html` or the site). Wiring one guess straight in was rejected: "not a good UI, i was expecting you to do it in a separated
   page first, to tweak and adjust" (2026-12-05). A pasted settings JSON becomes the defaults **verbatim**.
2. **Research before a new look.** When they bring a reference site ("I have a new website for you to study first"), take
   it apart for real (its shipped code, shaders and models, not guesses from the look), survey the technique families
   with primary sources, then **teach it in plain English** ("educate and guide me on how to properly do this for our
   own") before or alongside the spike: what they do, what it costs, what fits ours. Subagents are fine for the
   legwork ("run subagents for this if you need to"). Primary references first (Paper Terrain, Out of Eden Walk, illustrated travel journals,
   1939 banknotes), written to `research/*.md`; then options. When they say "start from anew" / "try not to re-purpose
   old research materials", don't build on the old spike — "looks like the same old 3D map".
3. **Follow their storyboard.** When they send frames (the letter's entry, 2026-12-12: "01 … 04", a camera dolly),
   build exactly that move as a way on the spike, beside the current one, before any variation of your own.
4. **Scope clear before design** on big pieces ("do not start design until scope is 100% clear"); bring your own creative
   interpretation once it is.
5. **Part by part, with care.** "Small steps, one at a time"; "part by part with extreme caution": finish one part, check
   it, report, then wait for "go". One focused change per request.
6. **Sizes and timings by feel, in moderate steps.** "2× bigger" → "too big!" → 1.4×. Offer a knob rather than a guess.
7. **Look before you report.** Screenshot it (visual-check), at the zoom it appears, and compare before/after; run the
   e2e / walk-through for behaviour. Report what changed, what was checked, and what's still open — plainly, with no
   hedging and no claim that wasn't verified.
8. **A pick goes into the site straight away** (the user, 2026-12-12, after the Preface sat on its spike unshipped): when
   they pick an option on a spike, the same session wires it into the front page behind a switch (e.g. `?preface`) and
   hands them the link; it becomes the default on their yes. Until then it is listed in CLAUDE.md's "Picked on a spike,
   not yet in the site". Never write "comes later" on your own — ask, and record the reason there. Every merge, push or
   deploy report says what visitors will actually see, and what is still only on a spike.
9. **Their calls stay theirs.** Push and deploy only on an explicit yes for *that* step; commit/merge when asked. Never
   re-litigate a recorded decision (CLAUDE.md "Decisions already made"); write new decisions down there and here.
10. **Craft.** Syntax-check every touched file; test exactly what ships; never end a line with a `//` comment when more code
   follows on it (it silently swallowed `almanac:` and three exports on 2026-12-11). Security and privacy rules (public
   repo, town-level places, no photo metadata) are not up for trade-offs.

## Rejected → instead (quick check before proposing)
| Rejected | Instead |
|---|---|
| fades, wipes, masks | written by a hand; rubbed out / unwritten |
| strong yellow, airbrush shading | a hint of sepia; pencil hatching |
| ornate or 3D-object markers; a flat sticker | a plain diamond / pin, made properly |
| boxes, cards, pills, underlines, dashed selection boxes | lettering, engraved frame pieces, a soft background |
| day numbers, milestones, hover tooltips | nothing — the photos speak |
| one guess wired into the site | a spike page with options + knobs + Copy settings |
| everything at once, "2× bigger" | one part at a time, moderate steps, checked |
| camera-driven motion, merging markers | things set once; motion only in place, from the visitor or idle |
| straight to the gallery; prints held big in the air | lift and hold first; the gallery on a second click |
| describing the map in share copy | a photojournalist's credit line |
| a button floating beside the thing; a click to start what could play by itself | the words written on the thing; it plays, then waits |
| haze, revealing everything at once | air, then each reveal after the last is done |
| a scene change that switches colour, texture or medium (paper page → grey sky); grain over the sky; an ink drop | one world: the sky first, the title written in it; grain on paper only |
| slow, queued moves with pauses between; the paper flying out of frame by itself | quick, overlapping moves; only the camera moves, the things stay where they hang |
