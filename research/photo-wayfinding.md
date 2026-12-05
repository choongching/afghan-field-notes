# Photo wayfinding: moving between stacks at 3× (2026-12-05)

Question: how can visitors go from one photo stack to the next without stepping back to the whole map
(the zoom is two-state by design: whole map ↔ 3×), and how should the camera and the lightbox steer attention?

## What map-story tools do
- **Guided sequence (prev/next)**: Ulysses.js exposes `next()` / `previous()` / `goTo(n)` over steps, each a `flyTo`
  or `fitBounds`; Esri's guided Map Tour walks readers through stops in order.
  (npmjs.com/package/ulysses-js · esri.com/arcgis-blog — "map tour enhancements")
- **Explorer (jump anywhere)**: Esri's explorer tour suits "many locations, order not important".
- **Choreography matters**: Esri notes that maps which jump between locations disorient; animate the move and keep
  a shared reference (the sheet itself, here) between stops. (esri.com/arcgis-blog — "choreograph your maps")
- **Scroll-driven flyTo** (Mapbox/MapLibre "scroll fly to") — rejected here: the page is a single sheet, not a story column.

## Camera
- Leaflet's `panTo` animation is ease-out only (`easeLinearity`) and its duration doesn't scale with distance;
  `flyTo` dips the zoom mid-flight, which would cross the tier reveals and the `html.zoomed` state (a hidden zoom-out —
  the very thing to avoid). → own glide: same zoom, ease-in-out cubic, 0.5–1.3 s by distance, clamped to `maxBounds`
  first (no bounce-back at the edges), cancelled by a drag/zoom. `glide()` in `js/map/photos.js`.

## Lightbox backdrop
- `backdrop-filter: blur()` on a semi-transparent overlay is the standard way to push the page back (web.dev,
  MDN). Blur is expensive and animating its radius re-blurs every frame → a fixed `blur(5px) saturate(.7)` layer
  whose *opacity* fades in, with a lighter tint (.45 → .32) since the blur now does part of the separating.

## Chosen
1. **Trip strip** (`js/map/trip-strip.js`): zoomed in, the stops lettered across the top in trip order (no bar —
   "lettered, not boxed"), current stop = turquoise diamond + pencil underline, ← → beside it; a name click glides there
   and opens the pile; with a pile open, ←/→ keys walk the trip. No numbers (the user: "we are not counting the days").
   Fits itself to the screen by dropping the furthest stops, with a dotted lead-out on that side.
2. **Centre on open**: at 3× opening a stack glides its spread to the middle (18 px low, under the strip); from the
   overview the zoom-in aims there directly.
3. **Lightbox**: off-focus backdrop as above; frame fixed (its width double-counted the 18 px padding → 54 px border right).

## Not built (options for later)
- Edge hints: small lettered arrows at the screen edge pointing to off-screen stacks ("Bamyan ←") — the Halo/Wedge
  idea; more ink on the sheet, so held back.
- Continuing from the last print of one stack straight into the next stop inside the lightbox.
