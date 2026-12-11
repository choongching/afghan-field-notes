# The table round the map — how a cut-out country sits on empty ground

Question (the user, 2026-12-11): the 3D slab sits on a vast, empty, pale table. How could the surroundings help it sit
better — shadows, diffusion, engraved lines, something else? Explored on `spike/map-surround.html` (module
`js/map3d/surround.js`).

## What the old maps and models do with the space round a country
- **Water-lining** (17th–19th c. engraved maps and charts; Admiralty charts, the Cassini and Ordnance Survey sheets,
  Victorian atlases): concentric lines echoing a coast, close together at the shore and opening out, each fainter. It
  makes the land read as a raised island and the blank as a *surface*, not nothing. The user's own sketch on the
  screenshot is this, in three loose lines that round off as they go out.
- **Coastal hatching / vignette shading**: a band of short parallel engraved strokes along a coast, ragged at the outer
  edge (common on 18th-c. French and Dutch maps). Shading rather than outlines.
- **Ghosted neighbours**: atlas plates print the bordering countries in a lighter tint or plain outline, with spaced
  capitals, fading toward the plate edge: the subject stands out while the place still has a context.
- **Graticule**: survey sheets carry the lines of longitude and latitude past the land; without the degree numbers
  (the site's rule: no numerals) it is pure texture.
- **Museum relief models and paper-terrain renders** (Paper Terrain, Swiss plaster reliefs on a plinth): no drawing at
  all, just a soft contact shadow and a pool of light, the table darker away from the model.

## What the spike found (screenshots, 1440×810, home view)
- The **tilt-shift blur** (the user's pick: dofNear .085 / dofFar .48) softens everything far out on the table: fine
  lines or names more than ~1–2 slab-widths away go to mush. Whatever goes on the table must sit **close to the land**
  or be bold. Water-lining and diffusion survive best; the graticule and the far neighbours mostly blur away.
- **Water-lining** reads at once and fits the hand-drawn map; the "Rounder" knob (blurring the distance field) is what
  makes the outer lines lose the border's kinks, like the user's sketch.
- **Diffusion** is subtle at the site's high sun (alt 61): it mainly darkens the east/south-east of the slab.
- **Neighbours** need ink ≥ .45 to read at all; their northern borders (Tajik/Kyrgyz) are busy squiggles.
