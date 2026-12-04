// The snow leopard easter egg (overture, first paragraph). The moment the pen finishes "snow leopards", the
// leopard (img/snow-leopard.webp, the user's drawing) rises from behind the line of text as if the words were its
// rock, lounges there for a heartbeat, and a quick eraser rubs it out — while the hand writes on. Blink and you
// miss it, which is the point ("I never did find my snow leopard").
//
// Where and when come from Tegaki itself: the word's strokes (engine.strokes → start/duration) say when the pen
// lifts off its last letter; their paths at the end of the paragraph say where it sits on the page.
// Pure function of the overture clock, like the rest — scrub back and it simply plays again.

const WORD = 'snow leopard';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOutBack = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

export function createPeek(pageEl, imgUrl) {
  const img = new Image();
  img.src = imgUrl;
  const canvas = Object.assign(document.createElement('canvas'), { className: 'ov-peek' });
  pageEl.prepend(canvas); // under the writing: the words stay on top of the leopard
  let word = null; // { engine el, from, to } — the paragraph engine and the word's grapheme range
  let geo = null, at = null;

  // which engine writes the word, and when it's done (in overture seconds)
  function find(engines) {
    word = null; geo = null; at = null;
    for (const e of engines) {
      const text = e.text || '';
      const i = text.toLowerCase().indexOf(WORD);
      if (i < 0) continue;
      const rest = text.slice(i + WORD.length).search(/[\s,.;]/); // on to the end of "leopards"
      const j = rest < 0 ? text.length : i + WORD.length + rest;
      word = { e, from: i, to: j };
      break;
    }
    return word;
  }
  function timing(timeOf) {
    if (!word) return null;
    const { e } = word;
    const mine = e.engine.strokes.filter((s) => s.entry.graphemeIndex >= word.from && s.entry.graphemeIndex < word.to);
    if (!mine.length) return null;
    const end = Math.max(...mine.map((s) => s.start + s.duration));
    return (at = timeOf(e, end - 1e-3)); // the overture moment the pen lifts off "leopards" (pauses included)
  }
  // the word's box on the page (css px in .ov-page), from where its ink is drawn
  function measure() {
    if (!word) return null;
    const { e } = word;
    const frame = e.engine.frameAt(e.engine.duration);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of frame.strokes) {
      if (s.entry.graphemeIndex < word.from || s.entry.graphemeIndex >= word.to) continue;
      for (let k = 0; k <= 8; k++) { const p = s.path.pointAt(k / 8); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    }
    if (!isFinite(x0)) return null;
    const box = e.el.getBoundingClientRect(), page = pageEl.getBoundingClientRect(), k = pageEl.offsetWidth / page.width || 1;
    const ox = (box.left - page.left) * k, oy = (box.top - page.top) * k;
    return (geo = { x0: ox + x0, x1: ox + x1, top: oy + y0, base: oy + y1 });
  }

  // eraser path across the canvas, same hand as the page eraser: quick overlapping zig-zags
  function rub(g, W, H, p) {
    const rows = 5, wide = H / rows * 1.5, pts = [];
    for (let r = 0; r <= rows; r++) { const y = (r / rows) * H; pts.push(r % 2 ? [W + 10, y] : [-10, y]); pts.push(r % 2 ? [-10, y + H / rows / 2] : [W + 10, y + H / rows / 2]); }
    const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const upto = p * len[len.length - 1];
    g.globalCompositeOperation = 'destination-out'; g.lineCap = g.lineJoin = 'round';
    for (const [w, off, a] of [[wide, 0, 0.8], [wide * 0.7, wide * 0.15, 1], [wide * 0.75, -wide * 0.12, 1]]) {
      g.lineWidth = w; g.globalAlpha = a; g.beginPath(); g.moveTo(pts[0][0], pts[0][1] + off);
      for (let i = 1; i < pts.length; i++) {
        if (len[i] <= upto) { g.lineTo(pts[i][0], pts[i][1] + off); continue; }
        const f = (upto - len[i - 1]) / (len[i] - len[i - 1]);
        g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f + off); break;
      }
      g.stroke();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  // t: overture seconds; S: settings
  function draw(t, S) {
    const rise = 0.36, hold = S.peekHold, wipe = 0.28;
    const u = at == null ? -1 : t - at;
    const on = S.peek && u >= 0 && u < rise + hold + wipe && img.complete && img.naturalWidth;
    canvas.style.display = on ? 'block' : 'none';
    if (!on) return;
    if (!geo && !measure()) { canvas.style.display = 'none'; return; }
    // the leopard lies on the word: as wide as the word × size, its belly just under the letters' tops
    const W = (geo.x1 - geo.x0) * S.peekSize, H = W * (img.naturalHeight / img.naturalWidth);
    const lineH = geo.base - geo.top;
    const left = (geo.x0 + geo.x1) / 2 - W / 2, bottom = geo.top + lineH * 0.06; // the clip line = the letters' tops: it lies on the word, never across it
    const dpr = Math.min(2, devicePixelRatio || 1) * 1.5;
    const cw = Math.ceil(W * dpr), ch = Math.ceil(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    Object.assign(canvas.style, { left: `${left}px`, top: `${bottom - H}px`, width: `${W}px`, height: `${H}px` });
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
    // up from behind the line (overshoots a touch, settles); a little dip as the eraser comes
    const k = easeOutBack(clamp(u / rise));
    const dip = clamp((u - rise - hold) / wipe) * 0.12;
    const y = (1 - k + dip) * H;
    g.globalAlpha = S.peekInk;
    g.drawImage(img, 0, y * dpr, cw, ch); // drawn below its box's bottom = hidden behind the line
    g.globalAlpha = 1;
    const e = clamp((u - rise - hold) / wipe);
    if (e > 0) rub(g, cw, ch, e);
  }
  return { find, timing, draw, reset() { geo = null; } };
}
