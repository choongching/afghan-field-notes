# Handwriting fonts — licences

The overture (js/overture.js) writes with these fonts through Tegaki. Each `<slug>.json` is a Tegaki bundle (the glyphs'
pen strokes, generated from the font) and `<slug>.ttf` is a subset of the font, made with Tegaki's generator
(see tools/hand-fonts.mjs). Only Kalam and Patrick Hand are used by the site; the rest are for the font sheet
(spike/fonts.html). The Google Fonts below are under the SIL Open Font License 1.1 —
the full licence is in `OFL.txt` beside them. The subsets here are Modified Versions under the OFL.

| Font | Copyright | Licence |
|---|---|---|
| Amatic SC | Copyright 2015 The Amatic SC Project Authors (https://github.com/googlefonts/AmaticSC) | SIL OFL 1.1 |
| Architects Daughter | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |
| Caveat | Copyright 2014 The Caveat Project Authors (https://github.com/googlefonts/caveat) | SIL OFL 1.1 |
| Cedarville Cursive | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |
| Covered By Your Grace | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |
| Dawning of a New Day | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |
| Gochi Hand | Copyright (c) 2011, Huerta Tipografica (www.huertatipografica.com.ar),  with Reserved Font Names "Gochi" and "Gochi Hand" | SIL OFL 1.1 |
| Handlee | Copyright (c) 2011, Admix Designs (http://www.admixdesigns.com/) with Reserved Font Name Handlee. | SIL OFL 1.1 |
| Indie Flower | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |
| Just Me Again Down Here | Copyright (c) 2011 by Kimberly Geswein. All rights reserved. | SIL OFL 1.1 |
| Kalam | Copyright (c) 2014 Indian Type Foundry (info@indiantypefoundry.com) | SIL OFL 1.1 |
| La Belle Aurore | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |
| Neucha | Copyright (c) 2005-2010 by Jovanny Lemonad. All rights reserved. | SIL OFL 1.1 |
| Nothing You Could Do | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com). This Font Software is licensed under the SIL Open Font License, Version 1.1.  This license available with a FAQ at:  http://scripts.sil.org/OFL | SIL OFL 1.1 |
| Patrick Hand | Copyright (c) 2012 Patrick Wagesreiter (mail@patrickwagesreiter.at) | SIL OFL 1.1 |
| Reenie Beanie | Copyright (c) 2010 Typeco. All rights reserved. | SIL OFL 1.1 |
| Shadows Into Light | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |
| Zeyada | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | SIL OFL 1.1 |

## EMS Allure

A stroke font: its bundle's glyph data is the font's pen strokes, and the bundled `.otf` is made from those strokes by Tegaki.

- **Designer**: Sheldon B. Michaels (single-line derivative of Allura by Rob Leuschke, TypeSETit); SVG font conversion by Windell H. Oskay (https://gitlab.com/oskay/svg-fonts)
- **Copyright**: Copyright 2010 The Allura Project Authors (https://github.com/googlefonts/allura); single-line version by Sheldon B. Michaels
- **License**: SIL Open Font License, Version 1.1

## Hershey Script 1-stroke

A stroke font, as EMS Allure above. It is not under the Open Font License; the Hershey Fonts may be used by anyone for any purpose, provided these acknowledgements are distributed with the font data:

- The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U. S. National Bureau of Standards.
- The format of the Font data in this distribution was originally created by James Hurt, Cognition, Inc., 900 Technology Park Drive, Billerica, MA 01821.
- This version was prepared in 2011 and converted to SVG fonts in 2019 by Windell H. Oskay (www.evilmadscientist.com), adapted from emergent.unpythonic.net/software/hershey by way of "Hershey Fonts in SVG" by Marty McGuire.

The font data may be converted into any other format *except* the format distributed by the U.S. NTIS, where each point is described in eight bytes as "xxx yyy:". The full notice ships with the `tegaki` npm package (`dist/fonts/hershey-script/LICENSE.txt`).
