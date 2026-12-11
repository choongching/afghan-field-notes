# Photo stacks on the 3D map (2026-12-11, branch `explore/3d-photo-stacks`)

Question: on the 3D map the camera looks *across* the land (home ≈ 32° up, a stack visit 46°), not down on it.
How should a stack sit on its place, and how should approaching, hovering, arriving, opening and leaving feel from
that vantage point? Spike: `spike/photo-stacks-3d.html` (+ `.js`), on the site's own engine.

## What is wrong now (3d.html, feature/3d-site)
- **Prints lie flat, face up.** From 32° a print shows ~sin 32° ≈ half its height: a sliver. From the whole view the
  piles read as white chips, and the photo is hard to see.
- **Hover moves only the top print**, by 0.08 units with a 3° tip: almost invisible, and the photo still faces the sky.
- **Nothing ties a pile to its place.** The flat map's diamond and pencil leader were not carried over. With the
  photos.json `dx/dy` offset (made for the flat sheet) Bamiyan's pile sits a long way north of "Bamiyan".
- **Arriving changes nothing about the prints.** The camera flies to the pile and a smoked-glass caption appears, but
  the prints still lie flat at 46°. A second click jumps straight to the 2D lightbox, so the 3D place is skipped.

## References and what they teach
- **Paper Terrain** (the base of our 3D map): captions on thin stems, smoked glass, always facing the camera. A stem
  tells you exactly where the thing belongs and keeps it readable at any tilt.
- **Relive / COROS 3D flyovers**: photos pop up at the spot they were taken as the route passes, then go. Proximity
  and arrival are the trigger, not hover. ([Esri on Relive](https://www.esri.com/about/newsroom/arcwatch/relive-outdoor-adventures-with-a-new-app-and-esri-maps),
  [COROS 3D flyover](https://coros.com/stories/coros-metrics/c/3D-flyover-videos))
- **Polarsteps**: photos belong to "steps" on the route; a trip becomes a reel. One stop = one bundle of photos, as here.
  ([Polarsteps](https://www.polarsteps.com/))
- **CesiumJS billboards**: the standard 3D-globe marker is a camera-facing billboard, clamped to the ground or held
  above it, with an eye offset so it isn't buried in the terrain. Known pain point: billboards clipped by terrain and
  drawn in a strange order when depth testing is off. → our prints stay real 3D objects (depth-tested, with shadows) and
  only *turn* to the camera. ([Cesium Billboard docs](https://cesium.com/learn/cesiumjs/ref-doc/BillboardCollection.html),
  [terrain clipping thread](https://community.cesium.com/t/billboard-clipping-when-3d-terrain-enabled/9041))
- **Pop-up books** (paper engineering): parallel and V-folds raise a layered scene off the page as it opens; artists set
  fold angles and layer depth so the subject rises toward the reader. This is the physical twin of "lie flat from far,
  stand up as you come close". ([Ga Tech paper engineering](https://paper.gatech.edu/index.php/kinetic-joy/physics-paper-engineering),
  [V-style pop-ups, Li et al.](https://cg.cs.tsinghua.edu.cn/people/~xianying/Papers/V-Popup/index.html))
- **Board-game standees**: cardboard figures on a little base: upright, readable from a low angle, physically plausible
  on a tabletop model. Our map is a paper model on a studio table, so this fits.

## Principles drawn from these
1. **A print faces the eye, not the sky.** Its tilt follows the camera's elevation (tilt from upright = elevation ×
   "face"), so it reads at every angle without becoming a flat sprite.
2. **The place is marked on the land** (turquoise diamond, as on the flat map), and the stack is tied to it: it stands
   on it, beside it with a pencil line, or on a stem above it.
3. **Proximity reveals.** From the whole map the stacks are quiet (small, low or flat). As the camera comes near they
   stand up. Hover is a preview of that, not a separate trick.
4. **Arriving is a place, not a modal.** Clicking brings the camera down near eye level at the place. The prints are
   held up *in the landscape*, facing you, and the other stacks step back. Only a print click goes to the 2D close-up.
5. **The user's rules carry over**: prints keep their shape (portraits stay portrait), no counts or hover tags on the
   land, click over hover for revealing content, rise eased and fall back under gravity with a small paper bounce.

## The four options in the spike
| | At rest, far | Near | Hover | Note |
|---|---|---|---|---|
| **A · Picked up** | a tidy pile lying on the land (as now) | the top print tilts up toward you | the top print is picked up and turned to you; the next one peeks out | closest to the flat map |
| **B · Pop-up** | flat, hinged at the near edge | rises to meet your eye; the layers behind peek over | stands fully and the layers part | the paper-model metaphor |
| **C · Standees** | lying down | stand up on the land, leaning back a little | fan out like a hand of cards | very readable, more "objects" |
| **D · Pin & card** | diamond + stem + a small card stack facing you, steady size on screen | same | the stem rises and the cards fan | Paper Terrain's stem, most "map UI" |

Every option shares the same states, timing and knobs:
- **Arrive** (click): the camera comes down to ~22° (it rises over any ridge between it and the prints). It sits at a
  distance that frames the whole spread, while the other stacks shrink and lie low.
- **Open**: the prints are dealt one by one into a **row · arc · hand · wall**, or **dealt flat** on the land (the flat
  map's way, for comparison), each turned to the camera.
- **Print**: hover brings a print forward; click opens the site's lightbox (the scalloped row) at that photo.
- **Leave**: Esc, double click, a click on empty land or a drag gathers the prints back and returns to home.
  ← → walk the trip, gathering one stop and dealing the next.
- **Replay arrival**: the stacks come on in trip order, each option its own way (dropped, popping up, standing, stems growing).

## Open questions for the user
- Which rest form (A–D)? Which open form (row, arc, hand, wall)?
- Should a stack stand **on** its place (the place name then gives way to it) or **beside** it with a pencil line?
- Keep the 2D lightbox for the close-up, or hold the print up big inside the 3D scene?
- Trip walk: glide straight to the next stop at eye level, or rise up and fly over the land?

## Round 2 (same day): the whole stack in the air is too cluttered
The user, on the open state ("whole stack in the air"): too cluttered. Four big prints fill the screen and run off its
edge, the map is gone, and a big stack (Kabul ×12) only gets worse. Suggestion: go straight into the close-up.
Two problems, two sets of answers in the spike:

**On click** (knob *On click*, default *Straight to the close-up*)
- **Straight to the close-up**: the top print lifts off the pile and flies (a curved path, rising, untilting, growing)
  into the lightbox's held print. The camera glides to the place behind the blur, so you are there when you put it down.
  Closing flies the print you were looking at back to the land, where it becomes the top of the pile: the pile
  remembers where you stopped. (Shared-element / FLIP transition: one object carried from the map into the close-up.)
- **One print at a time**: the camera arrives, and only the top print is held up over the place, the rest stay in
  the pile. ← → put it back under the pile and lift the next; past the last print the next stop opens.
  The camera holds still (it frames the tallest print of the stack).
- **Small fan**: up to five prints in a small fan just above the pile; the map stays in view.
- **Whole stack in the air**: round 1, kept for comparison.

**At rest**
- **Fewer prints showing** in a pile (*Prints showing in a pile*, default 3): Kabul ×12 is no taller than Bamiyan ×8.
- **Merging** (*Merge stacks closer than*, default 60 px): stacks that crowd each other on screen become one pile, the
  bigger stack leading. The others tuck in behind it, each keeping its diamond and a pencil line from its place, so
  you still see where they belong. They come apart as the camera leans in. A click on a merged pile leans in first
  (the usual marker-clustering behaviour on web maps). At the home view the Wakhan's six piles become two, and
  Salang Pass joins Wardak.

## More that could improve it (not built)
- Hovering a stack could darken its place's floating name and fade the others: a link between land and photos
  without a tag.
- In the close-up, going past the last photo could continue to the next stop's photos (the trip without leaving it),
  with the camera moving behind the blur.
- Phones: tap = close-up straight away (no hover there), merging on by default.

## Round 3: focus on hover, and a wider sharp zone
- The user: the tilt-shift's sharp zone was too narrow. A stack was sharp only when the camera happened to be looking
  at it, so they had to move the map to bring photos into focus. The zone was fixed at 8.5% of the focus distance,
  blurring fully by 48%, around the look point. Now it is three knobs (engine `P.dofNear / dofFar / dofBlur`; the
  site keeps 0.085 / 0.48 / 7.5 until a pick). The spike defaults to 0.22 / 0.8 / 5.5 px, so most of the home view is sharp.
- **Focus follows the hovered stack**: after hovering 120 ms, the focus pulls (450 ms) to the stack's depth, so the
  hovered photos are sharp wherever they are on screen. A held-up stack keeps the focus. The engine's `setFocus(fn)`.
- **The darkening** ("focus"): the stack's own place name darkens; the other names fade to 35%; the other stacks
  darken by 45%; the land dims a little with a small lamp over the stack (the engine's `room(v, at)`, its room dimming).
  Each is a knob. The name is matched by the same word as the stack's place, otherwise the nearest town name.

## Round 4: the stack sits far from its place
The user (screenshot near Kabul): the turquoise diamonds are on their spots, but the stacks are far from them. Why?
- **The flat map's offsets.** Options A–C used photos.json `dx/dy`, made for the flat sheet, where a pile sat
  beside its name so it never covered it. Those are 60–100 map px, which on the slab is ~0.9–1.2 world units, or
  about 2½ print widths (Kabul 1.03, Wardak 1.23, Bamiyan 0.87). From 30° the offset also runs *into* the
  picture (north = up the screen), so Bamiyan's pile looked as if it belonged to Mazar-i Sharif.
- In 3D the offset isn't needed: names float and already keep off the piles.

The spike's new knob **Place → Where the stack stands** (default *on the place*, for every option):
- **On the place**: the pile's foot is the place. It stands just behind its diamond, so the diamond shows at its
  feet, and its name becomes its caption, centred under it. If that spot is taken, the name sits beside the
  diamond as usual (engine hook `setNameAt(fn)`).
- **Beside it**: a short gap to one side *on screen* (camera-relative, so it is never behind or in front of the
  diamond), with a short pencil line. The name takes the other side: `[pile] ◆ Kabul`. Knobs: side, gap.
- **Flat map offset**: as before, for comparison.
The names now keep off the prints' own outline on screen (their projected corners), not a square around them.

Trade-off seen: a pile standing on its place covers a little of the land *behind* it (north). Khar Zar's pile
hides the spot for Bamiyan's name at the close view. Merging is measured between the feet (60 px), so it doesn't
catch that. A next step could be to merge when the prints' outlines overlap, or to lower the piles in front.

## Round 5: the place marker, made properly
The user: the blue diamond is "lazy and half baked". What was wrong with it:
- It was one flat plane in a single flat colour, with no edge and no thickness: a sticker, not a thing on the model.
- It lay flat, so from 30° it was squashed to half its height: a squat rhombus, not the flat map's lozenge.
- It sat level at one height, so on a slope half of it sank into the land (Mayda Shahr).
The user rejected 3D cairns and an ornate girih star before, so every option keeps the plain diamond and makes it
properly (`js/map3d/stop-marker.js`, panel group **The place marker**, with *Compare* = a different marker at each stop):
- **Glazed tile**: a turquoise tile set into the paper, with thickness, a crisp chamfer that catches the sun, and a
  glaze that pools darker at the edge. It tilts with the slope; a gilt rim is optional (Herat / Mazar tilework).
- **Painted on**: a watercolour wash with a darker pooled edge and a pencilled outline, draped over the land so
  it never floats or sinks. The flat map's diamond, on the 3D sheet.
- **Stone**: a turquoise octahedron standing on its point over the place. It is a diamond from every side, its facets
  lit by the sun, with a soft shadow on the land. Hover: a quarter turn.
- **Map pin**: a diamond-cut enamel head on a short brass needle stuck into the paper, leaning a little.
Shared: *drawn for the eye*, so lying markers are stretched toward the camera by 1/sin(elevation) (as pavement
artists do) and read as a lozenge on screen. Also: a steady size on screen, bigger for more photos, hand-placed
corners, the colour, the pencil outline, the shadow and hover growth. It darkens with the other stacks on focus.

## Round 6: stacks stay put
The user: the stacks "shifting themselves, moving around when I zoom in or pan" is weird. Five things followed
the camera:
- merging (piles slid together and apart as the zoom changed);
- each pile and marker turning to face the camera on pan;
- the "on the place" seat, worked out from the camera;
- the pose changing with distance (pop-ups rising as you came near, a tilt that matched the camera, size);
- the marker's size and its stretch.
New knob **Stillness → Stacks stay put**, on by default. Each stack is set once as seen from the home view and
nothing follows the camera after. Only hover and a click move it; a held-up stack still turns to you. Measured:
zero change in any pile's position, turn, tilt, size or marker across three zoom/pan states.
Trade-off: no merging, so the Wakhan's six piles crowd each other at the home view. If that bothers the user, the
fix should be a fixed layout (set once, e.g. the Wakhan as one row), never motion tied to the camera.

## Round 7: tidy where stops crowd (the Wakhan) · zoom limits
The user, on the Wakhan: the pins and overlapping stacks are too messy. There were three causes: full-size piles on
stops a few print widths apart, back prints fanned out to the sides and upward, and two objects per stop (a pin and a
pile). Every fix is a fixed layout (round 6: nothing follows the camera). New group **Tidy where stops crowd**:
- **Neat piles** (on): the prints under the top one are squared up behind it, each showing as a paper edge (step and a
  little turn). Hover still parts them.
- **Shrink piles where stops crowd** (1): a pile's size comes from the distance to the nearest other place, compared
  with the room it wants (1.25× its width), down to 45%. This is world distance, worked out once, so it doesn't change with zoom.
- **Group stops closer than** (off): fixed groups by distance on the land; the bigger stack leads, the others tuck in
  behind with their marker and a pencil line. Tried at 0.6 in the Wakhan: the lead piles get bigger and the members'
  pins sit away from their pile, which is messier than shrinking. Better kept small (≈ 0.25) for pairs like Ishkashim + Uch Drag.
- **Marker under a pile** (small): the pile already marks its place, so the marker under it shrinks to 55% (or none).
  Markers of grouped stops stay full size.
**Zoom limits**: the engine's wheel/pinch clamp is now `P.zoomNear / P.zoomFar` (camera distance; it was 3 … 42.5,
hard-coded). Home is 9.8, the whole sheet 24.4. Knobs in the spike's **Zoom limits** group.
**Zoom, the user's call:** they picked closest 4.3, farthest 9.8 (home itself), so the north and its photos stay in view and
the whole country is never shown (compared at 9.8 / 13 / 16 / 20 / 24.4). Double click and Esc step back only to
home, no longer on to the whole sheet. Both are engine defaults, so `3d.html` gets them too.
**Double click (the user's call):** a double click on the land zooms in on that spot. The look point moves to where
the pointer meets the ground and the camera comes one step closer (`P.dblZoom` 0.6, down to 4.3); at the closest it
only re-centres. It never zooms out. Esc steps back to home. A double click on a stack belongs to the stack (engine
`dblOk`). Engine: `zoomAt(x, y)`, `groundAt(x, y)`.

## Round 8: too tiny
The user, at the closest zoom in the Wakhan: "way too tiny". Each pin was shrunk twice: once for standing under a pile
(55%) and again with its pile's crowding shrink (down to 45%), so about 25% overall. Now a pin is only shrunk for
standing under a pile (80%). The piles shrink less: the room each wants is 1× its width (was 1.25×), and they get no
smaller than 70% (was 45%). The Wakhan's neighbours (Khandud, Qala-e Panja) now just touch, they don't overlap.
Settings saved with the old shrink defaults are moved to the new ones.

## The pick (2026-12-11): B · Pop-up, into the site
The user pasted their settings for **B · Pop-up**: prints hinged to the land, leaning back to meet the eye of the home view
(popFace .93, layer depth .085, hover parts them × 1.75), print size .37, deckle edge, neat piles (3 showing), a **map pin**
on each place, the place's name as the caption under the pile, stacks stay put, focus follows hover (sharp zone .22 / .8 /
5.5 px), and a click goes **straight to the close-up** (the print flies into the lightbox, the camera glides behind it).
Built as `js/map3d/stacks.js` (`STACK_DEFAULTS` = the paste; only the Pop-up path, no merging since `groupDist` is 0) and
mounted by `js/site-3d.js` with the engine's own flat piles off (`stacks: 0`). The marker module moved to
`js/map3d/stop-marker.js` (the spike imports it from there). The frame's trip walks these stacks: a stop = its close-up.
