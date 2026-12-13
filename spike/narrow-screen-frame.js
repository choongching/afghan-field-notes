// spike/narrow-screen-frame.html: the narrow-screen state on its own, forced on, settings from ?s=<json>
import { mountNarrow } from '../js/narrow-screen.js';
let s = {}; try { s = JSON.parse(new URLSearchParams(location.search).get('s') || '{}'); } catch {}
window.__narrow = await mountNarrow(document, s);
