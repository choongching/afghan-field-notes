// Frame options for spike/frame.html: the six recipes in research/afghan-frame-art.md, the user's pick and their mock-up.
// Each = a label, a one-line note, the options it changes from FRAME_DEFAULTS (js/map/deco-frame.js) and its own knobs.
// No script, numerals, emblems or legends in any of them (research: what to avoid).
//
// Knobs: [label, target, min, max, step] — a slider; [label, target, ['a', 'b', …]] — a choice; [label, target, 'colour'].
// target = an option key ('band') or a ring field by the ring's id ('hatch.gap').

const TILE = '#1aa0b4', GREEN = '#5f8c4e', INK = '#37332e', RED = '#b8432f';

export const PRESETS = {
  pick: {
    label: 'Your pick',
    note: 'A, tuned thin: green wash, small tablet (= FRAME_DEFAULTS, on the site)',
    o: {},
    knobs: [
      ['Band width', 'band', 8, 40, 1],
      ['Engraving spacing', 'hatch.gap', 1.2, 6, 0.1],
      ['Heavy line every', 'hatch.every', 0, 16, 1],
      ['Wash in the band', 'wash.op', 0, 0.4, 0.01],
      ['Wash colour', 'accent', 'colour'],
      ['Rosette block size', 'pieceSize', 0.8, 2.5, 0.05],
      ['Stepped notch size', 'cornerSize', 0, 2, 0.05],
      ['Notch steps', 'steps', 1, 4, 1],
      ['Title tablet width', 'tablet', 0, 20, 0.5],
      ['Tablet depth', 'tabletDepth', 0.3, 2.5, 0.05],
      ['Paper over frame', 'paper', 0, 1.5, 0.01],
    ],
  },
  thinkey: {
    label: 'Thin key band',
    note: 'your first pick: hatch band, square window, key blocks',
    o: {
      corner: 'square', piece: 'key', pieceSize: 0.95, band: 14, hand: 0.5, accent: '#b8432f', tablet: 0, midSize: 3, tabletDepth: 0.9, steps: 6,
      rings: [
        { t: 'rule', at: 0.04, w: 2 },
        { t: 'hatch', id: 'hatch', a: 0.12, b: 0.82, gap: 3.2, w: 0.9, dir: 'perp' },
        { t: 'rule', at: 0.88, w: 1.4 },
        { t: 'irule', off: -4, w: 0.8 },
      ],
    },
    knobs: [
      ['Band width', 'band', 6, 40, 1],
      ['Hatch spacing', 'hatch.gap', 1.5, 8, 0.1],
      ['Hatch line weight', 'hatch.w', 0.3, 2, 0.05],
      ['Key block size', 'pieceSize', 0.6, 2.5, 0.05],
      ['Hand (0 = engraved)', 'hand', 0, 2, 0.05],
    ],
  },
  bank1939: {
    label: 'A · Bank note, 1939',
    note: 'engraved band, rosette blocks, stepped notches, title tablet',
    o: {
      band: 30, corner: 'step', cornerSize: 0.6, steps: 2, piece: 'rosette', pieceSize: 1.4,
      mids: 'lozenge', midSides: 'lr', midSize: 3, tablet: 8, tabletDepth: 0.9, tabletSteps: 2, hand: 0.12,
      rings: [
        { t: 'rule', at: 0.03, w: 1.5 },
        { t: 'solid', id: 'wash', a: 0.15, b: 0.8, col: 'accent', op: 0.1 },
        { t: 'hatch', id: 'hatch', a: 0.18, b: 0.78, gap: 2.3, w: 0.6, every: 8, ew: 1.1 },
        { t: 'rule', at: 0.82, w: 1 },
        { t: 'rule', at: 0.95, w: 0.75 },
        { t: 'irule', off: 0, w: 0.9 },
      ],
    },
    knobs: [
      ['Band width', 'band', 12, 60, 1],
      ['Engraving spacing', 'hatch.gap', 1.2, 6, 0.1],
      ['Heavy line every', 'hatch.every', 0, 16, 1],
      ['Ink wash in the band', 'wash.op', 0, 0.4, 0.01],
      ['Wash colour', 'accent', 'colour'],
      ['Rosette block size', 'pieceSize', 0.8, 2.5, 0.05],
      ['Stepped notch size', 'cornerSize', 0, 2, 0.05],
      ['Notch steps', 'steps', 1, 4, 1],
      ['Title tablet width', 'tablet', 0, 20, 0.5],
      ['Tablet depth', 'tabletDepth', 0.4, 2.5, 0.05],
      ['Side cartouches', 'mids', ['lozenge', 'roundel', 'none']],
      ['Cartouche length', 'midSize', 1.5, 6, 0.1],
    ],
  },
  musalla1932: {
    label: 'B · Musalla stamp, 1932',
    note: 'tone band, lobed window, roundels, fans below',
    o: {
      band: 28, corner: 'lobed', cornerSize: 0.85, piece: 'roundel', pieceBottom: 'fan', pieceSize: 1.6, hand: 0.15,
      rings: [
        { t: 'rule', at: 0.03, w: 2 },
        { t: 'hatch', id: 'tone', dir: 'para', a: 0.14, b: 0.86, gap: 1.6, w: 0.5 },
        { t: 'rule', at: 0.93, w: 1 },
        { t: 'irule', off: 0, w: 1 },
        { t: 'irule', id: 'inner', off: 3.5, w: 0.5 },
      ],
    },
    knobs: [
      ['Band width', 'band', 12, 60, 1],
      ['Tone line spacing', 'tone.gap', 1, 4, 0.05],
      ['Tone line weight', 'tone.w', 0.2, 1.5, 0.05],
      ['Lobed corner size', 'cornerSize', 0.3, 2.5, 0.05],
      ['Roundel size', 'pieceSize', 1, 3, 0.05],
      ['Bottom corners', 'pieceBottom', ['fan', 'roundel', 'none']],
      ['Inner line distance', 'inner.off', 0, 10, 0.5],
      ['Band colour', 'ink', [INK, GREEN]],
    ],
  },
  herat: {
    label: 'C · Herat frontispiece',
    note: 'turquoise band, florets, jadval rules, sprigs',
    o: {
      band: 30, margin: 16, corner: 'square', piece: 'none', hand: 0.2,
      rings: [
        { t: 'sprigs', id: 'sprigs', at: 0, len: 0.5, rep: 1.2, w: 0.55, col: TILE, op: 0.85 },
        { t: 'rule', at: 0, w: 1 },
        { t: 'solid', id: 'tile', a: 0.02, b: 0.6, col: TILE, op: 0.22 },
        { t: 'florets', id: 'florets', a: 0.07, b: 0.55, rep: 1, col: 'ink', op: 0.8, between: true, size: 0.8 },
        { t: 'rule', at: 0.62, w: 0.8 },
        { t: 'solid', a: 0.66, b: 0.82, col: 'ink' },
        { t: 'beads', id: 'dots', a: 0.66, b: 0.82, rep: 0.3, size: 0.45, col: 'ground' },
        { t: 'rule', at: 0.88, w: 1 },
        { t: 'rule', id: 'jadval', at: 0.93, w: 0.75, col: 'accent' },
        { t: 'rule', at: 0.98, w: 0.5 },
      ],
    },
    knobs: [
      ['Band width', 'band', 12, 60, 1],
      ['Margin for sprigs', 'margin', 0, 40, 1],
      ['Sprig length', 'sprigs.len', 0, 1.2, 0.02],
      ['Sprig spacing', 'sprigs.rep', 0.5, 3, 0.05],
      ['Sprig colour', 'sprigs.col', [TILE, INK, GREEN]],
      ['Turquoise strength', 'tile.op', 0, 0.7, 0.01],
      ['Floret size', 'florets.size', 0.4, 1.2, 0.02],
      ['Floret spacing', 'florets.rep', 0.6, 2.5, 0.05],
      ['Dot spacing', 'dots.rep', 0.15, 0.8, 0.01],
      ['Jadval colour', 'jadval.col', [RED, TILE, GREEN, INK]],
    ],
  },
  lozenge: {
    label: 'D · Musalla lozenge net',
    note: 'tile lattice, marble strips, star blocks',
    o: {
      band: 30, corner: 'square', piece: 'star', pieceSize: 1.2, hand: 0.18,
      rings: [
        { t: 'rule', at: 0.03, w: 1.5 },
        { t: 'rule', at: 0.15, w: 0.8 },
        { t: 'lozenges', id: 'net', a: 0.2, b: 0.8, rep: 0.6, w: 0.8, col: TILE, op: 0.85 },
        { t: 'rule', at: 0.85, w: 0.8 },
        { t: 'rule', at: 0.97, w: 1.5 },
      ],
    },
    knobs: [
      ['Band width', 'band', 12, 60, 1],
      ['Lozenge length', 'net.rep', 0.3, 1.5, 0.02],
      ['Turquoise', 'net.op', 0, 1, 0.01],
      ['Tile colour', 'net.col', [TILE, '#1f4e8c', GREEN, RED]],
      ['Net line weight', 'net.w', 0.3, 2, 0.05],
      ['Star block size', 'pieceSize', 0.8, 2.5, 0.05],
      ['Hand (0 = crisp)', 'hand', 0, 1.5, 0.05],
    ],
  },
  ersari: {
    label: 'E · Ersari guard stripes',
    note: 'saw-teeth, stepped diamonds, dot guard',
    o: {
      band: 32, corner: 'step', cornerSize: 0.35, steps: 1, piece: 'none', hand: 0.5,
      rings: [
        { t: 'saw', id: 'saw', a: 0.02, b: 0.22, rep: 0.25, col: 'accent', alt: 'ink' },
        { t: 'rule', at: 0.25, w: 1 },
        { t: 'solid', id: 'wash', a: 0.27, b: 0.77, col: 'accent', op: 0.15 },
        { t: 'stairs', id: 'diamonds', a: 0.29, b: 0.75, rep: 1, w: 0.9, col: 'accent', alt: GREEN },
        { t: 'rule', at: 0.79, w: 1 },
        { t: 'beads', id: 'dots', a: 0.83, b: 0.97, rep: 0.25, size: 0.55 },
      ],
    },
    knobs: [
      ['Band width', 'band', 12, 60, 1],
      ['Tooth size', 'saw.rep', 0.12, 0.6, 0.01],
      ['Diamond length', 'diamonds.rep', 0.6, 2.5, 0.05],
      ['Madder wash', 'wash.op', 0, 0.5, 0.01],
      ['Madder colour', 'accent', 'colour'],
      ['Odd diamond colour', 'diamonds.alt', [GREEN, INK, TILE]],
      ['Dot spacing', 'dots.rep', 0.12, 0.6, 0.01],
      ['Hand (0 = crisp)', 'hand', 0, 1.5, 0.05],
    ],
  },
  rupee1919: {
    label: 'F · Amanullah rupee, 1919',
    note: 'hand-drawn trellis, strapwork knots',
    o: {
      band: 28, corner: 'square', piece: 'strap', pieceSize: 1.3, mids: 'strap', midSides: 'all', midSize: 2.6, hand: 0.6,
      rings: [
        { t: 'rule', at: 0.02, w: 1.5 },
        { t: 'rule', at: 0.11, w: 0.75 },
        { t: 'hatch', id: 'trellis', dir: 'cross', a: 0.17, b: 0.83, gap: 6, w: 0.6 },
        { t: 'rule', at: 0.89, w: 1 },
      ],
    },
    knobs: [
      ['Band width', 'band', 12, 60, 1],
      ['Trellis spacing', 'trellis.gap', 2.5, 14, 0.25],
      ['Trellis line weight', 'trellis.w', 0.2, 1.5, 0.05],
      ['Corner knot size', 'pieceSize', 0.6, 2.5, 0.05],
      ['Mid-side knots', 'mids', ['strap', 'roundel', 'none']],
      ['On sides', 'midSides', ['all', 'lr']],
      ['Mid knot length', 'midSize', 1.2, 5, 0.1],
      ['Line colour', 'ink', [INK, GREEN]],
      ['Hand (0 = crisp)', 'hand', 0, 1.5, 0.05],
    ],
  },
  mock: {
    label: 'Your mock-up',
    note: 'for reference: hatch band, notched corners, key pieces',
    o: {
      band: 34, corner: 'notch', cornerSize: 1.35, piece: 'key', pieceSize: 1.5, hand: 0.25,
      rings: [
        { t: 'rule', at: 0.04, w: 2 },
        { t: 'hatch', id: 'hatch', a: 0.12, b: 0.82, gap: 3.2, w: 0.9 },
        { t: 'rule', at: 0.88, w: 1.4 },
        { t: 'irule', off: -4, w: 0.8 },
      ],
    },
    knobs: [
      ['Band width', 'band', 8, 60, 1],
      ['Hatch spacing', 'hatch.gap', 1.5, 8, 0.1],
      ['Notch size', 'cornerSize', 0, 4, 0.05],
      ['Key block size', 'pieceSize', 0.6, 2.5, 0.05],
      ['Hand (0 = engraved)', 'hand', 0, 2, 0.05],
    ],
  },
};
