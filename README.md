# Field Notes from Afghanistan

A travel diary as a **hand-drawn, zoomable map**: Afghanistan sketched in pencil like a traveller's notebook,
with the trip's photos pinned to the places they were taken and a live "I was here!" note that follows the journey.

![The whole map: a pencil sketch of Afghanistan with photo stops, a title block and the "Afghanistan, today" legend](docs/images/overview.jpg)

The sketch is **generated from real geography**, not drawn by hand: borders, rivers and elevation data are pushed
through a set of pencil-stroke primitives (pressure, wobble, re-traced lines, hatching, smudges), so it looks hand-made
but every place sits where it really is.

![Zoomed in around Kabul and Bamiyan: towns, passes, river names, oasis fields and a milestone tag](docs/images/zoomed.jpg)

**Two pages.** The front page (`index.html`) raises the country as a 3D paper relief (three.js, `js/map3d/`) with the photo
stacks standing on the land. The flat sketch map described below lives at `flat.html`; the 3D page hands over to it on a
machine without WebGL 2. Both share the opening journal entry, the frame, the music and the photo close-up.

## What's on the page

- **An opening that draws itself.** The border is traced in, then the rivers and mountains, then the names, letter by
  letter. The photo stacks drop in last.
- **Two-state zoom: the whole map ↔ 3×.** Leaning in reveals more: relief hatching, towns and passes, oasis fields
  along the rivers, and the Wakhan Corridor in detail.
  - **To zoom in:** click (the cursor is a pencil magnifier), scroll or pinch.
  - **To zoom out:** double-tap, Esc, or the buttons.
- **Photo stops.** A turquoise diamond marks each place. The prints lie on top of the paper and keep each photo's own shape.
  - **Click a stop:** the stack of deckle-edged prints spreads out. Click a print to hold it up close, and use ← / → to flip through.
- **"Afghanistan, today."** A hand-lettered legend showing Kabul time, the date, temperature and humidity (from Open-Meteo).
- **Hand-drawn landmarks.** The Bamiyan cliff and its empty niches, the Minaret of Jam, the Herat citadel, Kabul's
  walled hills, the Blue Mosque, Band-e Amir, and a Marco Polo sheep skull in the Pamirs.

## Run it locally

Requires Node 18 or newer. Rebuilding the map also needs Python 3 with Pillow.

```bash
npm install
npm run dev          # http://localhost:5174/  (map)  ·  /checkin/  (check-in page)  ·  /upload/  (add photos)
npm test             # coordinate round-trip + check-in guardrail tests
```

`npm run dev` serves the site, a **local stand-in for the check-in receiver** and the **photo upload page**. It is reachable from this computer only.
On `/upload/` you choose photos, pick a place the map knows and write captions. Originals stay private in `~/.field-notes/originals/`;
the page then makes metadata-free WebP prints (`local-r2/public/p/`), updates `data/photos.json` and redraws the map tiles in the background.

The map tiles in `tiles/` are pre-built. After changing anything under `js/map/`, rebuild them:

```bash
npm run build:tiles  # draw every zoom tier → slice into WebP tiles (~40 s)
npm run build:data   # optional: re-derive borders/rivers + elevation from the sources (downloads ~100 MB)
```

## Put it online

The site is live at https://afghan-field-notes.pages.dev (Cloudflare Pages, direct upload).

```bash
npm run build        # dist/ = only what goes online: the page, code, fonts, tiles and the picked photo prints
npm run deploy       # build + upload to Cloudflare Pages (needs `npx wrangler login` once)
```

The photo prints are not in git (`local-r2/` stays local), so the site is deployed from this computer rather than
from GitHub. `robots.txt` keeps crawlers to the map; `llms.txt` describes the diary in words for language models.

## How it works

The map is drawn once at build time and baked into image tiles. The browser adds everything live on top.

```mermaid
flowchart TD
    subgraph SRC["Sources"]
        NE["Natural Earth<br/>borders · rivers · lakes"]
        DEM["AWS Terrain Tiles<br/>elevation"]
    end

    subgraph BUILD["Build time — npm run build:data / build:tiles"]
        DATA[("data/*.json")]
        GEO["geo.js<br/>projection + 'drawn from memory' warp"]
        PEN["pencil.js<br/>pressure brush · rough lines · peaks · hatching"]
        SKETCH["sketch-map.js<br/>every layer → SVG"]
        RENDER["build-tiles.mjs (resvg)<br/>+ slice-tiles.py"]
    end

    subgraph OUT["Generated assets — tiles/"]
        TILES["WebP tiles per zoom tier"]
        LABELS["map.json<br/>label text + positions"]
        PLATES["intro/*<br/>opening plates"]
    end

    subgraph WEB["In the browser — flat.html + js/site.js"]
        LEAF["Leaflet (CRS.Simple)<br/>two-state zoom · tier fades"]
        LIVE["live hand-lettered labels"]
        OPEN["opening: the map draws itself"]
        STOPS["photo stops<br/>data/photos.json"]
        TODAY["Afghanistan, today<br/>Open-Meteo"]
        CHECK["'I was here!' note"]
    end

    NE --> DATA
    DEM --> DATA
    DATA --> GEO --> SKETCH
    PEN --> SKETCH
    SKETCH --> RENDER
    RENDER --> TILES & LABELS & PLATES
    TILES --> LEAF
    LABELS --> LIVE
    PLATES --> OPEN
    GEO -. same coordinates .-> STOPS
    GEO -. same coordinates .-> CHECK
```

A check-in goes from a private page, through a small receiver, to a public summary that the map picks up:

```mermaid
flowchart LR
    PHONE["📱 checkin/<br/>place name · coordinates · Maps link"]
    RECV["Receiver<br/>tools/dev-server.mjs today,<br/>a Cloudflare Worker later"]
    RULES{"js/checkin/core.js<br/>validate · rate-limit · plausibility"}
    PRIV[("Private history<br/>~/.field-notes/checkins/")]
    PUB[("Public summary<br/>checkin/latest.json<br/>day · town-level · note")]
    MAP["The map<br/>polls every 30 s"]

    PHONE -->|"POST /api/checkin"| RECV --> RULES
    RULES -->|"exact, kept private"| PRIV
    RULES -->|"publicView()"| PUB
    PUB --> MAP
```

| Path | What it is |
|---|---|
| `index.html`, `js/site-3d.js`, `js/map3d/` | The front page: the 3D map (three.js) |
| `flat.html`, `js/site.js` | The flat sketch map: page markup and styles, and all its logic (the 3D page's fallback) |
| `js/map/` | Drawing (`sketch-map.js`, `pencil.js`, `wakhan.js`, `relief.js`), coordinates (`geo.js`), zoom tiers (`tiers.js`), opening (`opening.js`), photo stops (`photos.js`), check-in note (`checkin-pin.js`), today legend (`almanac.js`) |
| `data/photos.json` | The photo stops: place, coordinates, day, title, photos (placeholders for now) |
| `checkin/` | The private check-in page (place name, coordinates or a Google Maps link → pin → submit) |
| `upload/` | The private photo upload page (photos → place → captions → on the map), served by `npm run dev` |
| `js/checkin/core.js` | Check-in rules and guardrails, shared by every receiver |
| `tools/` | Data and tile builders, and the local dev server |
| `docs/` | Plans: hosting, zoom, pin-drop. `research/` has the geography notes |
| `spike/` | Experiments and the style bench (`spike/map-lab.html` renders the drawing live) |

## Check-ins and privacy

Check-ins are sent from a small private page and stored as plain JSON files, with no database. Only a **public
summary** ever leaves private storage (`publicView()` in `js/checkin/core.js`):
- **Whitelisted fields only:** the date (day only), the position, the place name and the note.
- **Town-level by default:** the position is snapped to the town unless you choose exact, province or hidden.
- **A kill switch** hides check-ins entirely.

Photos should have their EXIF/GPS data stripped before publishing. Each stop sets its own precision (`exact`, `approx` or `hidden`).

The deployment plan (Cloudflare Pages + R2 for photos, plus a tiny Worker behind Cloudflare Access for check-ins) is
in [`docs/hosting-plan.md`](docs/hosting-plan.md).

## Security

- **Content-Security-Policy** on both pages, and no inline scripts.
- **Leaflet is self-hosted** (`vendor/leaflet-1.9.4/`) and integrity-checked (SRI); no third-party script CDNs.
- **Data is never treated as markup:** everything from `photos.json`, the labels and check-ins is escaped or inserted as text.
- **Photo URLs are allow-listed** (https or relative only).
- **The local dev server:**
  - binds to 127.0.0.1 and checks the `Host` header (against DNS rebinding);
  - rejects cross-site requests;
  - blocks path traversal and dotfiles;
  - sends `nosniff` and frame-deny headers.

## Data and credits

Built on open geographic and elevation data (Natural Earth, open terrain tiles), with weather from Open-Meteo and
place search from OpenStreetMap contributors. Map viewer: Leaflet. Fonts from Google Fonts. Some details, like a few
tributaries, are hand-traced and approximate. Photos are placeholders until the real trip photos are added.
