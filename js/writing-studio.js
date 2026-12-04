// spike/writing.html — the writing studio: the real overture (same markup, styles and code) with every control
// docked beside it: fonts, sizes, letter spacing, kerning, writing speed, pauses, the pen. Settings are shared
// with /?tune and spike/fonts.html (localStorage), so what you set here plays on the real page.

import { createOverture } from './overture.js';
import { mountTune, KEY } from './overture-tune.js';
import { textures } from './textures.js';

document.documentElement.style.setProperty('--tex-paper', textures.paper());
// the overture's markup, from the real page
const page = new DOMParser().parseFromString(await fetch(new URL('../index.html', import.meta.url)).then((r) => r.text()), 'text/html');
const root = document.importNode(page.getElementById('overture'), true);
root.hidden = false;
document.body.prepend(root);

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
const ov = await createOverture({ root, stage: null, settings: saved }); // no map here: it holds on the last line
window.__overture = ov; // for testing
ov.play();
await mountTune(ov, { docked: true, studio: true });
