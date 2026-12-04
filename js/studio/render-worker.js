// Map Studio render worker: draws the whole map (all tiers) off the main thread, so the sliders never freeze.
import { drawMap, composeSVG } from '../map/sketch-map.js';
import { terrainFrom } from '../map/terrain.js';

const ready = Promise.all([
  fetch('../../data/afghanistan.json').then((r) => r.json()),
  fetch('../../data/afg-elevation.json').then((r) => r.json()).then(terrainFrom),
  fetch('../../data/photos.json').then((r) => r.json()),
]);

self.onmessage = async ({ data: { id, style, seed } }) => {
  // `style` arrives complete (the live site's data/map-style.json with the studio's changes on top)
  try {
    const [data, terrain, photos] = await ready;
    const stops = photos.stacks.filter((s) => s.precision !== 'hidden').map((s) => [s.lon, s.lat]);
    const t = performance.now();
    const parts = drawMap(data, { seed, terrain, parts: true, flaws: true, stops, style, layers: { terrain: true, towns: true, wakhan: true, waters: true } });
    const sh = style.shading || {};
    const svg = composeSVG(parts, { grain: sh.grain ?? 1, tone: sh.tones ?? 0.42 });
    self.postMessage({ id, svg, ms: Math.round(performance.now() - t) });
  } catch (e) {
    self.postMessage({ id, error: String(e && e.stack || e) });
  }
};
