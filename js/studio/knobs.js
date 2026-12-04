// Map Studio: the controls, grouped the way an illustrator thinks about the sheet (not the way the code is laid out).
// Each knob edits one value of STYLE_DEFAULTS (js/map/sketch-map.js); `layers` = what lights up when you hover a section.

export const SECTIONS = [
  { id: 'border', title: 'Border', layers: ['border', 'erased'], hint: 'The outline — should be the strongest line on the sheet.', knobs: [
    { k: 'border.w', label: 'Line weight', min: 0.5, max: 1.6, step: 0.05, fmt: 'x' },
    { k: 'border.wobble', label: 'Hand wobble', min: 0, max: 2, step: 0.05, fmt: 'x', tip: 'Lower = steadier, more confident line' },
    { k: 'border.o', label: 'Darkness', min: 0.3, max: 1, step: 0.05, fmt: '%' },
    { k: 'border.ghost', label: 'Rubbed-out first tries', min: 0, max: 0.4, step: 0.01, fmt: '%', tip: 'The faint erased lines beside the border' },
  ] },
  { id: 'surround', title: 'Shading outside', layers: ['surround'], hint: 'Graphite rubbed along the outside of the border.', knobs: [
    { k: 'surround.width', label: 'Width', min: 0, max: 140, step: 2, fmt: 'px' },
    { k: 'surround.o', label: 'Strength', min: 0, max: 1.5, step: 0.05, fmt: 'x' },
  ] },
  { id: 'mountains', title: 'Mountain chains', layers: ['mountains'], hint: 'Hindu Kush, Koh-i-Baba, Band-i-Turkestan — the spine of the map.', knobs: [
    { k: 'ridges.height', label: 'Peak height', min: 0.6, max: 1.8, step: 0.05, fmt: 'x' },
    { k: 'ridges.spacing', label: 'Peak spacing', min: 0.5, max: 2, step: 0.05, fmt: 'x', tip: 'Higher = fewer, more separate peaks' },
    { k: 'ridges.skip', label: 'Gaps in the chain', min: 0, max: 0.6, step: 0.01, fmt: '%' },
    { k: 'ridges.o', label: 'Darkness', min: 0.3, max: 1, step: 0.05, fmt: '%' },
  ] },
  { id: 'highlands', title: 'Scattered peaks', layers: ['highlands'], hint: 'Small peaks from real summits that fill the highlands.', knobs: [
    { k: 'highlands.keep', label: 'How many', min: 0, max: 1, step: 0.05, fmt: '%' },
    { k: 'highlands.nearRidge', label: 'Gather near chains', min: 0, max: 2.5, step: 0.05, fmt: '°', tip: '0 = everywhere · smaller = only close to the main chains' },
    { k: 'highlands.size', label: 'Size', min: 0.5, max: 1.6, step: 0.05, fmt: 'x' },
    { k: 'highlands.o', label: 'Darkness', min: 0.15, max: 0.9, step: 0.01, fmt: '%' },
  ] },
  { id: 'foothills', title: 'Foothills & hills', layers: ['foothills', 'hills'], hint: 'The long curved strokes under the chains, and the hill clusters.', knobs: [
    { k: 'ridges.foothills', label: 'Rows under chains', min: 0, max: 1.5, step: 0.5, fmt: 'x' },
    { k: 'ridges.footKeep', label: 'Foothill strokes', min: 0, max: 1.4, step: 0.05, fmt: 'x' },
    { k: 'ridges.footO', label: 'Foothill darkness', min: 0.2, max: 1, step: 0.05, fmt: '%' },
    { k: 'hills.keep', label: 'Hill clusters', min: 0, max: 1, step: 0.05, fmt: '%' },
    { k: 'hills.o', label: 'Hill darkness', min: 0.2, max: 1, step: 0.05, fmt: '%' },
  ] },
  { id: 'relief', title: 'Slope strokes (zoomed)', layers: ['terrain'], zoom: true, hint: 'The short downhill dashes that appear when you lean in.', knobs: [
    { k: 'relief.spacing', label: 'Spacing', min: 3, max: 14, step: 0.5, fmt: 'px', tip: 'Higher = fewer strokes' },
    { k: 'relief.minSlope', label: 'Only on steep ground', min: 0.05, max: 0.35, step: 0.01, fmt: '' },
    { k: 'relief.len', label: 'Stroke length', min: 0.5, max: 2, step: 0.05, fmt: 'x' },
    { k: 'relief.o', label: 'Darkness', min: 0.2, max: 1.4, step: 0.05, fmt: 'x' },
  ] },
  { id: 'rivers', title: 'Rivers', layers: ['rivers'], hint: 'Meandering, tapering lines; the Amu Darya / Panj are the border.', knobs: [
    { k: 'rivers.w', label: 'Line weight', min: 0.5, max: 1.8, step: 0.05, fmt: 'x' },
    { k: 'rivers.o', label: 'Darkness', min: 0.3, max: 1, step: 0.05, fmt: '%' },
  ] },
  { id: 'green', title: 'Green valleys', layers: ['oases', 'waters'], hint: 'Crayon ribbons at the overview, field plots when zoomed.', knobs: [
    { k: 'oasis.ribbonW', label: 'Ribbon width', min: 0.4, max: 1.8, step: 0.05, fmt: 'x' },
    { k: 'oasis.ribbonO', label: 'Ribbon colour', min: 0, max: 2, step: 0.05, fmt: 'x' },
    { k: 'oasis.fields', label: 'Field plots (zoomed)', min: 0, max: 1, step: 0.05, fmt: '%' },
    { k: 'oasis.plotLen', label: 'Plot size (zoomed)', min: 1, max: 5, step: 1, fmt: 'x', tip: 'Bigger plots = fewer little squares' },
  ] },
  { id: 'desert', title: 'Desert', layers: ['deserts'], hint: 'Registan dunes, stipple, the Hamun lakes.', knobs: [
    { k: 'desert.stipple', label: 'Sand dots', min: 0, max: 1.5, step: 0.05, fmt: 'x' },
    { k: 'desert.dunes', label: 'Dunes', min: 0, max: 30, step: 1, fmt: '' },
    { k: 'desert.o', label: 'Darkness', min: 0.2, max: 1, step: 0.05, fmt: '%' },
  ] },
  { id: 'landmarks', title: 'Landmark drawings', layers: ['landmarks'], hint: 'Bamiyan cliff, Kabul, Jam, Herat citadel, Blue Mosque.', knobs: [
    { k: 'landmarks.o', label: 'Darkness', min: 0.3, max: 1, step: 0.05, fmt: '%' },
  ] },
  { id: 'shading', title: 'Pencil & tone', layers: [], hint: 'The whole sheet: rubbed shading and paper grain.', knobs: [
    { k: 'shading.tones', label: 'Rubbed shading', min: 0, max: 0.8, step: 0.02, fmt: '%' },
    { k: 'shading.grain', label: 'Paper grain', min: 0.5, max: 2, step: 0.05, fmt: 'x', tip: 'How much the paper breaks up each stroke' },
  ] },
];

// Starting points. "Live site" = exactly what visitors see today.
export const PRESETS = {
  'Live site': {},
  'Tidy (recommended)': {
    border: { wobble: 0.7, ghost: 0.07 }, surround: { width: 52, o: 0.75 },
    ridges: { height: 1.15, spacing: 0.9, footKeep: 0.55, footO: 0.7 },
    highlands: { keep: 0.5, nearRidge: 1.2, size: 0.9, o: 0.5 }, hills: { keep: 0.6 },
    relief: { spacing: 7.5, minSlope: 0.16, o: 0.8 },
    oasis: { fields: 0.7, plotLen: 3 }, desert: { stipple: 0.35, dunes: 11 },
  },
  'Airy': {
    border: { wobble: 0.6, ghost: 0 }, surround: { width: 36, o: 0.55 },
    ridges: { spacing: 1.15, footKeep: 0.35, footO: 0.6 },
    highlands: { keep: 0.3, nearRidge: 0.9, o: 0.45 }, hills: { keep: 0.4, o: 0.7 },
    relief: { spacing: 10, minSlope: 0.2, o: 0.65 },
    oasis: { fields: 0.5, plotLen: 4 }, desert: { stipple: 0.2, dunes: 8 }, shading: { tones: 0.3 },
  },
  'Bold spine': {
    border: { wobble: 0.75, ghost: 0.06 }, surround: { width: 56, o: 0.8 },
    ridges: { height: 1.4, spacing: 0.8, skip: 0.08, footKeep: 0.6, footO: 0.75 },
    highlands: { keep: 0.55, nearRidge: 0.9, size: 0.95 }, hills: { keep: 0.5 },
    relief: { spacing: 7, minSlope: 0.15 }, oasis: { plotLen: 3 }, desert: { stipple: 0.4, dunes: 12 },
  },
};
