# 3D map references: relief maps, museum models, paper terrain, pencil rendering, old Afghan maps

Question (milestone M1 of `docs/3d-map-plan.md`): what do hand-shaded relief maps, museum terrain models, paper and
pop-up topography, pencil-style terrain rendering, panoramas and old maps of Afghanistan suggest for the 3D sketch
map? Which object should it be (D1), and should only Afghanistan rise (D2)?

This builds on [3d-map.md](3d-map.md) (plan oblique relief, Praun's real-time hatching, the risk of smearing when a
drawing is draped over terrain) and [3d-landmarks.md](3d-landmarks.md) (pop-up cards, soft shadows). Neither is
repeated here.

Legend (same as the other notes): **[src]** quoted or read from the linked source. **[derived]** my own reasoning or
arithmetic. **[tune]** a suggestion to judge by eye. **Unverified** means I could not confirm it. "(search summary)"
means the fact came from a search-result summary because the page itself refused automated reading. Checked
2026-12-10.

**Limitation:** I could read catalogue records and papers, but I could not look at the images. Notes on *how* an
old map draws its mountains come from the catalogue's own wording ("relief shown by hachures") or from scholars.
Open the links before you pick a direction.

---

## My recommendation (for the owner)

- **Make the object a journal page (b) with a paper-stack edge borrowed from (a).** The references split cleanly.
  Museum plaster (c) is white, smooth and lit like a sculpture, which is the "clinical" look you have ruled out.
  Paper stacks (a) and pop-ups have edges and steps that read as handmade at a glance. A pencil-drawn page that
  lifts into relief joins the two: the drawing stays the art, and a thin stack of pages at the edge says "object".
  Keep the folded map (d) only as a faint crease texture: real creases would read as fake ridges and valleys. (§7)
- **Lift only Afghanistan, with a soft edge of 30–80 km, not a cliff (D2).** The border runs along 5,000–7,000 m
  crests in the Wakhan and the Hindu Kush. A hard edge would stand up as a wall hundreds of pixels high. Pop-ups and
  the 1981 "profile map" in the Library of Congress do exactly this: the subject rises off a flat printed sheet. Keep
  neighbours as flat, lightly pencilled paper. (§3, §7)
- **10–20× vertical exaggeration is normal at this scale; it is not a cheat.** ETH Zurich's terrain-model site says
  "normal values are within 2:1 to 10:1", and gives **12.5:1 to 25:1 for a 1:5,000,000 relief of Europe**. Shown on
  a laptop, our whole country is at roughly 1:4–5 million. So the plan's 14× sits at the low end of what model-makers
  use. ETH also says flat land needs *more* exaggeration than mountains, so keep the soft height cap: plains gain,
  peaks don't spike. (§2)
- **Shade with hachure-like pencil strokes, not grey.** The Swiss and British maps of Afghanistan used hachures:
  strokes running downhill, thicker where it is steeper. Imhof relaxes the rules for small-scale maps "to allow a
  freer graphic portrayal", which is exactly a sketch. Leave lit slopes and plains as bare paper, and drop cast
  shadows on the terrain: Swiss relief shading omits them because they mislead. (§1, §4)
- **Test the light direction rather than assume north-west.** NW (or NNW, which a 2017 study found reads better)
  is the convention for maps seen from straight above. With the camera tilted and looking north, a NW sun puts the
  slopes that face you in shadow. Put azimuth on a knob. Paper Terrain lights from the left at about 28° up. (§1, §3)
- **Steal one thing from the old Afghan maps.** The 1879 Royal Geographical Society sheet "The Hindu Kush and passes
  between the Kabul and Oxus" (hachures and spot heights) is the right style target for the close-up. The medieval
  Balkhi-school maps draw mountains as "a collection of peaks or perhaps piles of rocks" on a ruled base. That is a
  good model for landmark pop-up cards. (§6)

---

## 1. Hand-shaded relief: the Swiss school, Imhof, Patterson, hachures

**What it is.** Mountains drawn by hand so that they look three-dimensional on a flat sheet, either in continuous
grey ("shaded relief") or in lines ("hachures"). Eduard Imhof's *Cartographic Relief Presentation* (German 1965,
English 1982, reissued by Esri Press 2007) is the standard text. **[src]**
([Esri blog](https://www.esri.com/arcgis-blog/products/product/mapping/cartographic-relief-presentation-is-now-available-from-esri-press))

**Links to look at**
- Shaded Relief Archive (Patterson & Jenny): scans of hand-drawn reliefs, free to use. **[src]** (search summary)
  https://shadedreliefarchive.colororacle.org/
- Dufour map of Switzerland (1845–1865, copper engraving), viewable on map.geo.admin.ch from
  https://www.swisstopo.admin.ch/en/dufour-map **[src]**. The Siegfried map is its successor:
  https://www.swisstopo.admin.ch/en/siegfried-map (not opened).
- Tom Patterson's site: https://www.shadedrelief.com/tutorials.html (refused automated reading; Swiss-style relief
  and rock-texture tutorials per search summary).

**How they keep relief readable** **[src]** unless marked
- **One light, from the north-west, bent locally.** In swisstopo's practice "a virtual illumination from the
  northwest (top left) is applied. The direction of the illumination is adjusted locally to best accentuate the
  various mountain forms. If possible, only a single direction of illumination is used per mountain or mountain
  range." (Jenny, Gilgen, Geisthövel, Marston & Hurni 2014, *Design Principles for Swiss-style Rock Drawing*,
  [PDF](https://mail.colororacle.org/berniejenny/pdf/2014_Jenny_etal_DesignPrinciplesForSwiss-styleRockDrawing.pdf)).
  Jenny's 2001 shading software replaces "the main northwest light source … locally … by a light source from west"
  ([Cartographica 38, PDF](https://carto.geogr.msu.ru/cmc/publications/papers/cartographica/carto_38-1_8_reliefshading.pdf)).
- **NNW may beat NW.** Biland & Çöltekin (2017, *CaGIS* 44(4)) found light from 337.5° gave the best landform
  reading of 16 directions, and a 2018 replication agreed; light from 225° (SW) gives the strongest "inverted
  relief" illusion. (search summary) ([UZH news](https://geo.uzh.ch/en/events/news-archive/2016-09-27-biland-coltekin-national-geographic.html),
  [replication, ISPRS 2018](https://isprs-archives.copernicus.org/articles/XLII-4/101/2018/))
- **Aerial perspective.** Haze "place[s] a grey-blue veil over the landscape, increasing in density with the
  distance from the observer. On maps … contrast gradually sharpens towards the highest peaks and softens towards
  the lowlands." (Jenny 2001, above)
- **Plains brighter than "correct".** "A tint is applied to flat areas … which is brighter than the mathematically
  correct value." (Jenny 2001)
- **No cast shadows or highlights.** "Cast shadows, reflected light, and glittering highlights are omitted in order
  to simplify the reading of the map … they may lead to wrong interpretations." (Jenny 2001)
- **Hachures (Lehmann 1799).** Lehmann "used lines oriented in the aspect direction with the thickness of the line
  proportional to the slope". Imhof's five rules for large-scale hachures:
  1. strokes follow the steepest gradient;
  2. they are arranged in horizontal rows;
  3. stroke length matches the spacing of assumed contours;
  4. strokes are thicker on steeper slopes;
  5. density stays constant.

  For oblique light ("shadow hachures", as on the Dufour map), strokes on lit slopes are thinned, which breaks rule
  5 but "gives a strong impression of the third dimension". Imhof warns that thin lit-side strokes "can be
  misinterpreted as flatter topography". Below 1:500,000 the rules are relaxed "to allow what Imhof calls a freer
  graphic portrayal". (Kennelly & Kimerling 2000, *Desktop Hachure Maps from DEMs*, Cartographic Perspectives 37,
  [article](https://cartographicperspectives.org/index.php/journal/article/view/cp37-kennelly-kimerling))
- **Why hachures existed at all.** Copper engraving "could not reproduce continuous shades of gray, but worked well
  for black lines on white paper to approximate grayscales". (Kennelly 2002, *Hillshading with Oriented
  Halftones*, [article](https://cartographicperspectives.org/index.php/journal/article/view/cp43-kennelly)) The same
  constraint applies to pencil, so hachures are the natural pencil language for relief. **[derived]**
- The Dufour map's terrain is "oblique hachures assuming northwest illumination", the «Swiss style».
  ([UZH blog](https://blog.geo.uzh.ch/dufour-map/))

**What it suggests for us** **[derived]**
- **Surface:** hatch density, not grey, carries the light. Let lit slopes and plains stay bare paper, as the
  "brighter flat areas" rule says. Strokes follow the slope (Lehmann), loosely, as Imhof allows at small scale.
- **Light:** one main light with a *local* tweak allowed (e.g. bend it per range so the Hindu Kush's two flanks
  separate). The NW convention assumes a top-down view; see §7 for the tilted camera.
- **Aerial perspective in pencil:** crisper, darker strokes on the high crests; lighter pressure and fewer strokes
  in the Sistan and Registan lowlands. Not a blue haze.
- **Avoid:** cast shadows of one ridge on the next valley, specular highlights, and smooth hillshade ramps (all
  named by the Swiss as misleading, and all read as "3D software").

## 2. Museum terrain models and raised-relief maps

**What they are.** Scale models of landscape, cut from stacked layers, filled, modelled in plaster and often painted.
ETH Zurich's Institute of Cartography runs a reference site: https://terrainmodels.ethz.ch/ **[src]**

**Links to look at**
- Pfyffer's *Relief der Urschweiz* (1762–1786), Gletschergarten Luzern, "considered to be the oldest mountain relief
  in the world": https://gletschergarten.ch/en/adventure/pfyffer-relief **[src]**
- Joachim Eugen Müller, section of his Alpine model (1817–18), Humboldt Forum Berlin: plaster, wood and mirror,
  painted, "with small mirrors inserted as lakes"; 18 × 99.5 × 123.5 cm.
  https://sammlungenonline.humboldtforum.org/en/object-catalogue/166997-section-of-an-alpine-model-from-the-cabinet-of-curiosities-in-the-berlin-palace **[src]**
- Imhof's Grosse Windgälle (1938, 1:2,000, 163 × 307 cm, Naturmuseum Winterthur), shown on
  https://terrainmodels.ethz.ch/techniques/plaster-models/ **[src]**. Casts of it and of his Bietschhorn are said to
  be in the Swiss Alpine Museum, Bern (search summary of [HLS](https://hls-dhs-dss.ch/de/articles/043198/); Unverified).

**Facts** **[src]**
- **Exaggeration** ([ETH, Exaggeration](https://terrainmodels.ethz.ch/characteristics/exaggeration/)):
  - "Without exaggeration, Mont Blanc (4807 m) corresponds to an elevation of only 5 mm in a relief with a scale of
    1:1,000,000."
  - "The smaller the scale, the more extensive the exaggeration."
  - "A flat countryside must be more exaggerated than mountainous regions."
  - "Normal values are within 2:1 to 10:1 depending on scale and landform." A 1:5,000,000 relief of Europe uses
    12.5:1 to 25:1, and relief globes go up to about 100:1.
  - The amount is partly a matter of taste.
- **Pfyffer:** "approx. 1:12,500 (horizontal direction) and 1:10,000 (vertical)", 3.9 × 6.6 m, built of "timber,
  bricks, charcoal and cardboard". Used as the base for Dunker's 1777 **bird's-eye view** map and Clausner's 1786
  map. ([kartengeschichte.ch](https://kartengeschichte.ch/ch/summaries/e18b.html)) That is only **1.25×**
  exaggeration at a large scale. **[derived]**
- **Swiss makers** ([ETH, Swiss reliefs](https://terrainmodels.ethz.ch/history/swiss-reliefs/)):
  - Müller's Bernese Oberland relief: 1:108,000, 1789.
  - Xaver Imfeld (1853–1909), whom Imhof called "the world's best modeller ever": Matterhorn 1:5,000, Jungfrau
    group 1:2,500.
- **Plaster technique:** "The thickness of each plywood plate has to correspond to the contour interval … Then the
  steps between the different layers are filled." Every smooth museum relief starts as a stepped stack. (ETH,
  Plaster models)
- **Plastic relief maps:** vacuum-formed sheets are "not good at representing sharp-edged land forms like high
  mountain ranges". ([Wikipedia, Raised-relief map](https://en.wikipedia.org/wiki/Raised-relief_map), citing ETH)
- **Library of Congress oddities** ([LOC blog, 2025](https://blogs.loc.gov/maps/2025/04/a-unique-perspective-unusual-topographic-maps-in-the-collections/)):
  - Bailey & Clark's 1998 laser-cut paper USA ([lccn 2002621056](https://lccn.loc.gov/2002621056)): "The contour
    lines result from the laser creating scorched brown edge wherever it cuts the white paper!"
  - A 1981 Woodstock NH "Profile map" ([lccn 2008624038](https://lccn.loc.gov/2008624038)): "3D profiles of the
    elevations that spring up on top of a topographic map".

**Our scale** **[derived]**
- 1 map px ≈ 1.03 km (`research/3d-map.md` §0), so the ~1,300 km country spans roughly 25–35 cm of laptop screen.
  That is about 1:4–5 million, the same scale band as ETH's Europe relief (12.5–25×).
- At 14×, the DEM's highest point (7,745 m) stands ~105 map px, about 5% of the 2,000 px sheet width. Kabul
  (1,800 m) stands ~25 px and Sistan (500 m) ~7 px.

**What it suggests** **[derived]**
- **Exaggeration:** 10–20× is defensible. ETH's "flat land needs more" supports a height curve that lifts the low
  end, for example a gamma below 1 or the tanh cap.
- **Edges:** a museum model is a *block*. Its vertical sides show the cut, so the edge is part of the object.
- **Light:** museum models are lit like sculpture.
- **Avoid:** the white-plaster look on its own. Paper Terrain went exactly there ("Stripped color down to pure white
  museum-plaster relief", §3). With smooth light it is the airbrushed look you rejected. Keep plaster's *lessons*
  (exaggeration, steps under the skin), not its surface.

## 3. Paper craft, paper sculpture and pop-up topography

**What it is.** Terrain built from stacked paper (each sheet a contour), carved paper, or pop-up engineering where
shapes stand up from a flat page.

**Links to look at**
- **Paper Terrain** (Alexander Chen, MIT): https://github.com/alexanderchen/paper-terrain. The parts that matter
  are in `docs/home.js` and `docs/index.html`; I read the source **[src]**:
  - **Stack edge:** a "paper-stack skirt" from the terrain edge down to the table, textured with an 18-sheet
    stripe (alternating light and dark bands with a thin line per sheet).
  - **Edge height:** `EDGE_H = 0.26` on a `SLAB_SIZE = 10.8` tile, i.e. **≈2.4% of the tile width**. **[derived]**
  - **Exaggeration:** "physical vertical exaggeration (5.0x) with smooth asymptotic cap", with the height capped
    by tanh at 13.5% of the tile size.
  - **Light:** one warm directional sun at (−27, 15.2, 10.4), so from the left and about **28° above the horizon**
    **[derived]**, plus hemisphere and ambient fill. Shadow maps are on and the floor is a matte grey table.
  - **The look's history:** its process log has "Stripped color down to pure white museum-plaster relief" and
    "Dialed in the matte Dove Grey studio and paper-stack edge"
    ([PROCESS_LOG](https://github.com/alexanderchen/paper-terrain/blob/main/PROCESS_LOG.md)).
- **Olga Skorokhod**, carved white paper with stepped layers. The article cites "the slight angle of the cut on the
  edge of the paper" as adding to the 3D illusion, "creating light and shadow with the simple means of a white
  paper". (https://www.designandpaper.com/?p=18911) **[src]**
- **Christopher Warren** (Beatnik Prints): "hundreds of laser-cut or CNC machined shapes (cut from wood or matboard)"
  stacked from USGS maps. (search summary of [InsideHook](https://www.insidehook.com/culture/christopher-warren-sculptures-prints-usgs-maps))
- **Bailey & Clark 1998** laser-cut paper USA, with scorched contour edges (§2).
- **Pop-ups:**
  - The 1981 Woodstock profile map is "a flat-folding, flat-printed, 3D Terrain Model, consisting of parallel profile
    sections" (§2, LOC blog). **[src]**
  - Bruce Foster's *America's National Parks* pop-up has "mountains in gray tones" rising from "a ground of yellows
    and greens". (https://www.homofaber.com/en/objects/a1VTG000003YhAV2A0) **[src]**
  - Smithsonian Libraries' *Paper Engineering: Fold, Pull, Pop & Turn* (500 years of movable books):
    [brochure](https://library.si.edu/sites/default/files/pdf/general_pages/FPPT_brochure.pdf) (not opened).
- **Paper's own behaviour:** paper "curves away from contour lines because of its material stiffness" (James Saxon,
  laser-cut Denali; search summary, [Medium](https://medium.com/@james.saxon/paper-mountains-6361d6c40e13)).
  Unverified beyond the summary.

**What it suggests** **[derived]**
- **Edges are the signature.** A thin stack of slightly uneven sheets reads as paper instantly, even if the top is
  smooth.
  - Paper Terrain's 2.4% edge would be ~48 map px on our sheet: too heavy for a journal. Try 8–30 px **[tune]**.
  - Our sheets should be off-white (#ebe7dd) with a faint pencil line per sheet, not a grey stripe.
- **Steps vs smooth:** stacked contours give natural "drawn" lines for free (Bailey & Clark's scorched edges are
  literally contour lines). A **terraced** option (heights quantised into 8–20 steps, each step edge a pencil line)
  is worth a knob. It makes Afghanistan look built from the journal's own pages.
- **Pop-up logic for D2:** pop-ups only lift the subject; the base page stays flat and printed. That is option
  "only Afghanistan rises".
- **Light:** paper models are lit low and from one side so the cut edges cast thin shadows. A soft shadow of the
  *whole sheet* on the table is a strong "object" cue. Shadows of ridges across valleys are not (§1).
- **Avoid:**
  - a grey studio floor (Paper Terrain's "Dove Grey"), which clashes with our paper and the frame;
  - glossy edges;
  - perfectly identical layer heights, which read as CNC.

## 4. Pencil and hatching rendering of terrain in real time

**What it is.** Computer methods that draw terrain with strokes instead of grey shading.

**Papers and pages** **[src]** unless marked
- **Buchin, Sousa, Döllner, Samavati & Walther (2004)**, *Illustrating terrains using direction of slope and
  lighting* (4th ICA Mountain Cartography Workshop): "slope lines of the terrain are hierarchically traced and
  stored. At run-time slope lines are rendered by stylized procedural and texture-based strokes … The stroke density
  of the final image is determined according to the light intensities … at interactive rates while maintaining
  frame-to-frame coherence." ([record](https://giv.cpsc.ucalgary.ca/publication/c8/)) This is the closest published
  match to our brief.
- **Kennelly & Kimerling 2000** (desktop hachures from a DEM, small-scale and obliquely lit; §1) and **Kennelly
  2002** (oriented halftones: "Twelve orientations … represent 30° intervals of aspect"; "pattern and gray tone
  representations of the surface simultaneously").
- **Magyari-Sáska 2017**, *Automatic Generation of Hachure Lines*, Geographia Technica 12(1): recreates hachures in
  GIS "following hachure construction rules"
  ([page](https://www.technicalgeography.org/index.php/latest-issue-1-2017/193-08_magyari)). That it smooths the DEM
  first to avoid jumbled lines is from a search summary only.
- **Geisthövel & Hurni 2018**, *Automated Swiss-style relief shading and rock hachuring* (Cartographic Journal 55):
  rock hachures via line integral convolution along slope lines (search summary; related ETH thesis
  https://research-collection.ethz.ch/handle/20.500.11850/201368).
- **ICC 2015**, *Automatic rock depiction via relief shading*: evenly spaced hachures perpendicular to the gradient,
  then "perturbing the vertices for an irregular look" (search summary only; page failed to load:
  https://icaci.org/files/documents/ICC_proceedings/ICC2015/papers/26/444.html). Unverified.
- **Praun, Hoppe, Webb & Finkelstein 2001**, *Real-Time Hatching* (tonal art maps): already covered in
  [3d-map.md](3d-map.md) §1c.
- **Bénard, Bousseau & Thollot**, *State-of-the-Art Report on Temporal Coherence for Stylized Animations*
  (Computer Graphics Forum 30(8), [record](https://diglib.eg.org/handle/10.1111/v30i8pp2367-2386)). The goals
  "are inherently conflicting and any attempt … is a trade-off". Citing work defines the **shower-door effect**:
  strokes fixed in screen space while the object moves, "akin to looking through a textured glass door". (search
  summary)

**What it suggests** **[derived]**
- **Object space, not screen space.** Our camera moves (rise, flights, zoom). Screen-space hatching would give the
  shower-door effect, with strokes swimming over the mountains.
  - Hatching computed in **map px** (the sheet's own coordinates, as the plan says) sticks to the ground.
  - Draw the strokes in map-px space at 2–3 fixed scales and crossfade them with zoom (Praun's mipmapped tones). Then
    stroke width stays roughly constant on screen without sliding.
- **Two stroke families, like Buchin:**
  1. **slope strokes** (hachures) whose direction comes from the DEM and whose density comes from the light;
  2. the existing **ridge, river and outline strokes** baked into the plates.
  Don't add a third set of computer outlines.
- **Against the clinical look:**
  - **Wobble:** jitter each stroke's start, length and angle a little, and let pressure taper at the ends.
  - **Steps, not ramps:** use 3–5 tone steps, not a continuous ramp (already the house rule in 3d-map.md).
  - **Seeded:** use the same seeded randomness as `pencil.js`, so strokes don't flicker between frames.
  - **Bare paper:** keep the paper tooth showing *through* the strokes, and leave lit slopes empty.
- **Smoothing:** smooth the DEM before deriving stroke directions (Magyari-Sáska; Jenny & Patterson's anti-spike
  advice in 3d-map.md), otherwise strokes jumble on small bumps.
- **Avoid:** toon steps with hard outlines, Sobel edge passes, uniform-width perfectly parallel lines, and hatching
  that stays still on screen while the map moves.

## 5. Panoramas and bird's-eye maps (oblique views)

**What they are.** Painted or drawn views of a region from high above at an angle.

**Links to look at**
- **Heinrich Berann.** Tom Patterson, *A View From On High: Heinrich Berann's Panoramas and Landscape Visualization
  Techniques for the U.S. National Park Service* (Cartographic Perspectives 36, 2000):
  [article](https://cartographicperspectives.org/index.php/journal/article/view/cp36-patterson). It covers "his
  unorthodox habit of rotating mountains and widening valleys". **[src]**
  Patterson's Berann pages are at https://www.shadedrelief.com/berann/index.html (refused automated reading).
- **Progressive bending.** "Progressively varying the viewing angle from steep in the foreground to flat in the
  background"; "a uniform flat viewing angle flattens the entire terrain and as a result compresses the
  foreground"; named after Berann's practice.
  ([Jenny, terrain bender](https://www.terraincartography.colororacle.org/terrainbender/progressivebending.html);
  paper: H. Jenny, B. Jenny & Hurni 2010, *Cartographic Journal* 47(3),
  [PDF](https://mail.colororacle.org/berniejenny/pdf/2010_Jenny_etal_ProgressiveProjection.pdf)) **[src]**
- **Brown & Samavati 2017**, *Real-time panorama maps* (NPAR): Berann's style in real time, covering "terrain
  deformation, distorted projection, terrain coloring, tree brush strokes, water rendering, and atmospheric
  scattering". ([record](https://giv.cpsc.ucalgary.ca/publication/c62/)) **[src]** Also Bratkova, Shirley &
  Thompson 2009, *Artistic Rendering of Mountainous Terrain*, ACM TOG
  ([tech report](https://www-old.cs.utah.edu/docs/techreports/2007/pdf/UUCS-07-001.pdf), not opened).
- **Erwin Raisz's landform maps.** His 1931 *Geographical Review* method treats the map as "a systematic application
  of a set of symbols instead of a bird's-eye view", with symbols "derived from oblique views instead of vertical
  views". He says contours and hachures fail "when it has to be generalized for a small-scale map of a large area".
  ([Making Maps, quoting Raisz](https://makingmaps.net/2008/04/03/map-symbols-landforms-terrain/))
  Images: [Commons category](https://commons.wikimedia.org/wiki/Category:Erwin_Raisz); *Landforms of the United
  States* 1957 ([Yale record](https://geoblacklight.library.yale.edu/catalog/bibid-9425831)).
- **Afghanistan as a bird's-eye view.** *Letts's bird's eye view of the approaches to India* (W.H. Payne, early
  1900s) shows "mountain ranges", the Khyber Pass, Kabul, Herat and Jalalabad
  ([LOC item 2006636637](https://www.loc.gov/item/2006636637/), via the
  [LOC Great Game post](https://blogs.loc.gov/maps/2019/07/the-great-game-and-the-boundaries-of-afghanistan/)).
  It is also on Commons as "Letts's bird's eye view of the approaches to India LOC 2006636637.jpg". **[src]**

**What it suggests** **[derived]**
- **Exaggeration can be selective.** Berann rotated and widened forms for clarity. For us that licenses the soft cap
  and a "plains lift", and possibly a gentle extra lift for the ranges the trip crosses (Salang, Bamiyan). Make
  that a knob, never a default.
- **Progressive bending** keeps the near (southern) plains readable and makes the Hindu Kush and Wakhan form a
  skyline. It is a good option for the home pose at ~45° tilt. Try it as a knob.
- **Labels:** the panorama sources I could read say nothing on labels (Unverified). Raisz's maps keep lettering
  upright and flat on top of oblique symbols, which matches the plan's DOM labels. **[derived]** from his method;
  not checked on the images.
- **Avoid:**
  - Berann's full painterly colour and blue-haze atmosphere;
  - Raisz's dense symbol carpet, which he himself calls idiosyncratic ("virtually defies automation", the Making
    Maps author's words).

## 6. Old Persian, Central Asian and British/Russian survey maps of Afghanistan

All items below are public domain or openly viewable. Relief notes are the catalogue's words. **[src]**

**Islamic geographers (10th–11th c.)**
- **Balkhi school** (al-Istakhri, Ibn Hawqal), 21 maps per manuscript, including Sijistan and Khurasan. G.R.
  Tibbetts: drafting is ruled, "the only exceptions are mountains, which are drawn as a collection of peaks or
  perhaps piles of rocks, though even here the base, which probably represents the position of the range on the
  map, is a straight line or a regular curve." (*History of Cartography* vol. 2.1, ch. 5,
  [PDF](https://www.press.uchicago.edu/books/hoc/HOC_V2_B1/HOC_VOLUME2_Book1_chapter5.pdf))
  - Images: [Commons, Al Istakhri map](https://commons.wikimedia.org/wiki/File:Al_Istakhri_map.jpg).
  - The Khalili Collection's 1306–07 Istakhri, MSS 972:
    https://khalilicollections.org/collections/islamic-art/khalili-collection-islamic-art-kitab-al-masalik-wal-mamalik-of-al-istakhri-mss972/
  - Leiden MS Or. 3101 (dated 1193) is reproduced in the same chapter.
- **Mahmud al-Kashgari's round world map** (*Dīwān Lughāt al-Turk*, 1072), public domain on
  [Commons](https://commons.wikimedia.org/wiki/File:Kashgari_map.jpg). Mountains are drawn as **red** bands
  (colour key per [Big Think / Strange Maps](https://bigthink.com/?p=26694); secondary).

**Mughal and Persianate**
- **Route map Delhi–Kandahar** (18th c. scroll, British Library IO Islamic 4725 / 4380). "The road continues
  westwards with the mountains on the north…" (search summary of the
  [BL Asian & African blog](https://britishlibrary.typepad.co.uk/asian-and-african/2013/03/18th-century-route-map-from-delhi-to-kandahar.html),
  which now redirects; catalogue: [Fihrist](https://www.fihrist.org.uk/catalog/work_9151)). Unverified beyond that.
- **Baburnama folio**, Mughal c. 1590, V&A IM.263-1913: "Behind them are mountains and a minar. Snow is seen on
  the landscape." (https://collections.vam.ac.uk/item/O126525/) This is a painting, not a map, but it shows how the
  Mughal court drew Babur's Kabul country.

**British and European survey era**
- **Plan of the route of the Cabul Embassy, 1808–09**: the Elphinstone mission, manuscript, "Scale 1" – 24 miles".
  ([Commons](https://commons.wikimedia.org/wiki/File:Plan_map_of_the_route_of_the_Kabul_Embassy,_1808%E2%80%9309_(F12-25).jpg))
  Relief style not stated.
- **J. & C. Walker, *Bokhara, Kabool, Beloochistan, etc.*** (Charles Knight, 18??): "Relief shown by hachures."
  (Commons file "Bokhara, Kabool, Beloochistan, etc. LOC 2004629035.jpg"; LOC 2004629035)
- **Carl Zimmermann 1842**, *Übersichts-Blatt von Afghanistan*, LOC / World Digital Library 217:
  [Commons](https://commons.wikimedia.org/wiki/File:Overview_of_Afghanistan_and_the_Countries_on_the_Northwest_Border_of_India_WDL217.png).
- **US Army Chief of Engineers 1878**, *Seat of the war in Asia, map of Afghanistan* (LOC 2003627034).
- **RGS 1879**, *The Hindu Kush and passes between the Kabul and Oxus*, 1:1,520,640: "Relief shown in hachures and
  spot heights." ([Commons](https://commons.wikimedia.org/wiki/File:The_Hindu_Kush_and_Passes_Between_the_Kabul_and_Oxus_WDL475.png),
  [LOC 2006627701](https://www.loc.gov/item/2006627701/))
- **W.J. Turner 1880**, *Map of the Pishin Valley and the upper basin of the Lora*, from officers' surveys in
  southern Afghanistan: "Relief shown by shading." (LOC 2004629228)
- **H. Sharbau / RGS 1881**, *Map of Kafiristan* (today's Nuristan): "Relief shown in hachures and spot heights."
  ([Commons](https://commons.wikimedia.org/wiki/File:Map_of_Kafiristan_LOC_2006627702.jpg))
- **Survey of India 1880**, *Seat of war in Northern Afghanistan*, 1:253,440, "taken principally from surveys and
  reconnaissances by Officers of the Survey of India, 1878, 1879, 1880"
  ([Archives Hub](https://archiveshub.ac.uk/search/archives/57fc041f-5940-3ae9-b211-0b53811f6fd4); relief not stated).
- **Élisée Reclus**, *Col de Bamian* (from *L'Homme et la Terre*):
  [Commons](https://commons.wikimedia.org/wiki/File:D423-_Col_de_Bamian._-L2-Ch_1.png).
- **More:** [Commons: Old maps of Afghanistan](https://commons.wikimedia.org/wiki/Category:Old_maps_of_Afghanistan),
  72 files, sorted by decade.

**What it suggests** **[derived]**
- **Hachures are the native relief language of Afghanistan's own map history** (1840s–1880s British, German and US
  sheets). Pencil hachures on our 3D sheet are a continuation of that history, not a borrowed Swiss style.
- **Hachures plus spot heights** (RGS 1879/1881) fit the close-up tier: a few pencilled heights next to the
  hachured crest. This needs a check against the "no numbers" rule: that rule is about days and
  milestones, not heights. Ask first.
- **Balkhi "piles of peaks on a ruled base"** is a ready-made, non-European model for drawn landmark cards and for the
  existing peak glyphs (D5): if peaks stay drawn, draw them as small piled peaks standing on a straight pencil base.
- **The "caterpillar" look** (a range as one fuzzy hachured band) is typical of small-scale 19th-c. sheets like
  Walker's. This is Unverified on these specific images; look before relying on it.
- **Avoid:** copying a real sheet's lettering, cartouches or borders. That runs into the frame rule (no banknote or
  emblem look-alikes) and into impersonating a real map.

---

## 7. Synthesis: the four objects, D2, and knobs for `spike/3d-sheet.html`

### (a) Paper relief model with a paper-stack edge
- **Supported by:** Paper Terrain; Skorokhod's angled cuts; Bailey & Clark's contour edges; the ETH layer method
  (every plaster model starts as a stack).
- **Warns:** an edge that is too thick reads as a product display. Grey studio floors and white plaster tops are
  clinical. Stepped layers fight the pencil if the steps are too even.
- **Keep:** the stack edge and the optional terracing, as ingredients of (b).

### (b) A page of the traveller's journal, the country rising out of it
- **Supported by:** pop-ups (Woodstock profile map, Bruce Foster), where the subject rises from a printed flat page.
  The drawing stays the art, which the Swiss "freer graphic portrayal" at small scale and the hachured Afghan
  survey maps both endorse.
- **Warns:** a page has no thickness, so without an edge cue it may read as a smeared drape (3d-map.md §1c).
  Add a thin page-stack edge, a gutter/fold on one side or a deckled edge, and a soft shadow on the table.
- **Recommended.**

### (c) Plaster / carved museum relief
- **Supported by:** the clearest form-reading, and 250 years of Swiss practice (Pfyffer → Imhof).
- **Warns:** white, smooth, sculpture-lit. Paper Terrain's "pure white museum-plaster relief" is the opposite of a
  sketchbook. Smooth lighting is the airbrush look.
- **Use:** only as a comparison option on the spike page, and as the exaggeration benchmark.

### (d) Folded travel map with creases
- **Supported by:** a real traveller's object. Old folding maps were dissected "into panels and lay[ed] down on
  cotton or linen cloth", and plain paper ones "split along the folds"
  ([foldingmaps.co.uk](https://www.foldingmaps.co.uk/map-repairs)). **[src]**
- **Warns:** creases are straight ridges and valleys. On a relief they compete with real landforms and break the
  terrain mesh along fold lines. **[derived]**
- **Use:** a faint crease/wear texture on the flat neighbours or the margin, not a folded mesh.

### D2: whole sheet vs only Afghanistan
- **Whole rectangle** is the museum-block logic (Pfyffer, Imhof, Paper Terrain): everything inside the cut rises,
  and the sheet edge shows a section. **For us** **[derived]**:
  - the Pamirs and Pakistan's side of the Hindu Kush would rise as high as the Wakhan and steal the eye;
  - our neighbours are drawn sparsely, so their relief would be un-pencilled mass.
- **Only Afghanistan** is the pop-up logic, where the subject rises off a flat printed page. **For us** **[derived]**:
  - a hard step at the border is false, because the border follows crests (Wakhan, Durand Line in the east) and
    would stand as a wall up to ~100 px at 14×;
  - so use a **soft falloff**: heights blend to zero over 30–80 km outside the line **[tune]**, and the neighbours
    stay flat paper with the existing light pencil.
- **Pick:** only Afghanistan, soft edge, with the whole-rectangle block kept as a comparison option.

### Knobs for the Part 1 spike (with "Copy settings")
| Group | Knob | Range / options | Start **[tune]** | Grounded in |
|---|---|---|---|---|
| Object | object | journal page · paper stack · plaster block · folded map | journal page | §2, §3, §7 |
| Object | edge style | none · page stack · cut section (strata lines) · deckle | page stack | §3 |
| Object | stack thickness / sheets | 0–50 map px / 3–30 | 16 px / 10 | Paper Terrain 2.4% ≈ 48 px |
| Object | terracing | off · 8–20 steps, pencil line per step | off | ETH layer method, Bailey & Clark |
| Object | crease strength | 0–1 (texture only) | 0.15 on margins | §7 (d) |
| Lift (D2) | what rises | whole sheet · Afghanistan only | Afghanistan | §7 D2 |
| Lift (D2) | border falloff | 0–80 km | 40 km | §7 D2 |
| Lift (D2) | neighbour relief | 0–100% | 0% | §7 D2 |
| Height | vertical exaggeration | 5–25× | 14× | ETH 12.5–25× at 1:5M |
| Height | soft cap (tanh) | 4–10% of sheet width | 6% | Paper Terrain 13.5%, plan |
| Height | plains lift (gamma) | 0.6–1.0 | 0.8 | ETH "flat land more" |
| Height | DEM smoothing | 0–3 px | 1 px | Magyari-Sáska, Jenny & Patterson |
| View | tilt | 25–60° | 40° | plan oblique 30–50° (3d-map.md) |
| View | progressive bending | off · on (strength) | off, then try | Berann / Jenny 2010 |
| Light | azimuth | 225–360° (map north = 0) | 315° and 337.5°, compare | Swiss NW; Biland NNW |
| Light | altitude | 15–60° | 35° | Paper Terrain ≈ 28° |
| Light | local light bend per range | on/off | off | Jenny 2014, 2001 |
| Pencil | hatch mode | slope hachures · fixed-angle hatch · contour-parallel | slope hachures | Lehmann, Buchin |
| Pencil | tone steps | 3–5 | 4 | 3d-map.md, Praun |
| Pencil | lit-slope cut-off | 0–1 (bare paper above) | 0.6 | Imhof shadow hachures |
| Pencil | stroke jitter / taper | 0–1 | 0.4 / 0.5 | ICC 2015 (Unverified) |
| Pencil | stroke scale sets | 1–3, crossfade with zoom | 2 | Praun mip tones |
| Atmosphere | aerial perspective | by height · by distance · off | by height, light | Jenny 2001 |
| Atmosphere | plains paper tone | 0–1 | 0.9 (near bare) | Jenny 2001 |
| Shadow | sheet shadow on table | off · soft · crisp | soft | §3 |
| Shadow | terrain self-shadow | off · faint | off | Jenny 2001 "omitted" |

**Judge by eye in this order:** object + edge → D2 falloff → exaggeration → light azimuth (watch the slopes that
face the camera) → pencil knobs. Only then go to zoom.

---

## Sources
All links are given inline next to each claim. The main primary sources are:
- ETH Zurich Terrain Models (https://terrainmodels.ethz.ch/), kartengeschichte.ch (Pfyffer), Humboldt Forum (Müller),
  and the LOC Geography & Map blog (2019, 2025).
- Jenny 2001 (Cartographica 38), Jenny et al. 2014 (rock drawing), Kennelly & Kimerling 2000, Kennelly 2002, and
  H. Jenny, B. Jenny & Hurni 2010 (progressive projection).
- Patterson 2000 (Berann), Buchin et al. 2004, Brown & Samavati 2017, Bénard et al. (temporal coherence STAR).
- Paper Terrain source code (`docs/home.js`, `docs/index.html`, `PROCESS_LOG.md`) at
  https://github.com/alexanderchen/paper-terrain
- Tibbetts in *History of Cartography* 2.1 ch. 5, and Wikimedia Commons / LOC catalogue records for the Afghan maps.
