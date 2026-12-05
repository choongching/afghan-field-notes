// The map's starting view ("home"): where the page settles after the opening, and where every step back returns.
// It used to be the whole sheet fitted to the screen; most photo stops sit in the north-east, so home leans in on them.
//
//   zoom  — home, as a multiple of the whole sheet fitted to the screen (1 = the whole map, as before)
//   x, y  — the map point (map px of the 2000 × 1300 drawing) in the middle of the screen at home
//   close — the close-up the lens / a click leans in to, as a multiple of the same fit (3 = as before)
//
// Tiers and lettering follow home → close-up exactly as they used to follow whole map → 3×, so home looks like the
// whole map (bigger), the close-up looks like the old 3×. Tuned on spike/map-view.html (`?view=zoom,x,y,close` there).

export const VIEW_DEFAULTS = { zoom: 1.36, x: 1066, y: 461, close: 2.55 }; // the user's pick on spike/map-view.html (2026-12-05)

const LIMITS = { zoom: [1, 2.5], x: [0, 2000], y: [0, 1300], close: [1.5, 5] };

export function clampView(v) {
  const o = { ...VIEW_DEFAULTS };
  for (const k of Object.keys(LIMITS)) {
    const n = Number(v?.[k]);
    if (Number.isFinite(n)) o[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], n));
  }
  o.close = Math.max(o.close, o.zoom * 1.25); // the close-up is always a real step closer
  return o;
}

// ?view=1.4,1240,520,3 (any part may be left empty: ?view=1.6 or ?view=,1300)
export function readView(qs) {
  const raw = qs.get('view');
  if (!raw) return clampView(VIEW_DEFAULTS);
  const [zoom, x, y, close] = raw.split(',').map((s) => (s.trim() === '' ? undefined : Number(s)));
  return clampView({ zoom, x, y, close });
}
