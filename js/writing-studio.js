// spike/writing.html — the writing studio: the real overture (same markup, styles and code) with every control
// docked beside it: fonts, sizes, letter spacing, kerning, writing speed, pauses, the pen. Settings are shared
// with /?tune and spike/fonts.html (localStorage), so what you set here plays on the real page.

import { createOverture } from './overture.js';
import { mountTune, KEY } from './overture-tune.js';
import { mountPaper } from './map/paper.js';

// the same sheet as the real page (js/map/paper.js), over the overture; no map here, so it stays fixed to the screen
const paper = mountPaper();
// the overture's markup, from the real page
const page = new DOMParser().parseFromString(await fetch(new URL('../index.html', import.meta.url)).then((r) => r.text()), 'text/html');
const root = document.importNode(page.getElementById('overture'), true);
root.hidden = false;
document.body.prepend(root);

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const [ov] = await Promise.all([createOverture({ root, stage: null, settings: saved }), paper.ready]); // no map here: it holds on the last line
window.__overture = ov; // for testing
ov.play();
await mountTune(ov, { docked: true, studio: true });
