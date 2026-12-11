# The sun seal's face: dither and engraving

Research behind `spike/seal-faces.html` (2026-12-11). The user asked for the seal's faces (midday, dusk, tonight's moon)
to be "much more interesting to click", through dither and engraved effects and their symbolism, and sent two
references: a soft grainy colour wash with one crisp sun dot, and a field of wavy horizontal lines broken into dashes.

## The idea
An engraver's stipple and line work *is* dithering, done by hand: tone made from marks of one ink. So the faces use real
dither maths (ordered thresholds, jittered dots, line width = tone) but keep the look of an engraved plate, which is the
frame's own language (the 1939 note, stamps). Each face is a scene that returns a tone and a line field; an effect inks it.

## Techniques and sources
- Ordered (Bayer) dithering as a real-time post-process: Maxime Heckel, *The Art of Dithering and Retro Shading for the
  Web* — https://blog.maximeheckel.com/posts/the-art-of-dithering-and-retro-shading-web ; Codrops, *Building a Real-Time
  Dithering Shader* — https://tympanus.net/codrops/2025/06/04/building-a-real-time-dithering-shader/ ;
  https://github.com/niccolofanton/dithering-shader
- Blue-noise dithering mapped to the camera sphere (Return of the Obra Dinn style): https://github.com/mblode/dither-3d
- Engraved / hatched shading in shaders: Codrops, procedural ink texture (two hatch families multiplied, cross-hatch only
  in the darks, grain as the tone lightens) — https://tympanus.net/codrops/2026/12/03/procedural-organic-texture/ ;
  spite/sketch (cross-hatching and engraving in three.js, after Microsoft Research's *Real-Time Hatching*) —
  https://github.com/spite/sketch
- three.js `HalftonePass` (dot / ellipse / line / square / diamond shapes) exists but works on the whole screen; the faces
  need per-face fields, so the spike writes its own.
- No Vercel-specific dither shader was found; the "dithered" look people attribute to that circle is the work above.

## Findings from the spike
- Engraving lines must follow a *field*, switched (never blended) between regions: blending two line fields makes moiré.
- Line density has to fall with the seal's size (`density × (w/210)^0.7`), or at 50 px the lines merge into grey.
- Dashes only show a picture when light tones stay clean paper (a steep tone → threshold curve) and light shapes have an
  outline; otherwise the random breaks drown the picture.
- Shading mountains only left-to-right gives vertical bands; they need 2D facets (spurs running down the slope).
- Bayer dither is the most "screen" of the effects and fights the "hand-made, never clinical" rule; grain sits close to the
  airbrush look once rejected for shading (here it is texture, not shading). Both are kept as options because the user's
  references asked for them.
