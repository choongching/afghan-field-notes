/* Folk-print study made with the claude-drawing skill (studies/folk_print.py, Linocut engine):
 * one block, plum ink on lilac, carved and hand-printed. The prints are pre-rendered in Python,
 * so here you pick a pull (seed) and a mat colour; re-run the script to change the drawing itself.
 */
(() => {
  const W = 800, H = 520, SEEDS = { 1: [7, 103], 2: [21, 102], 3: [42, 97] };
  const DEF = { pull: 1, mat: false, matColour: '#EFE7D4', matSize: 40 };
  const cache = {};
  function load(seed) {
    if (cache[seed] !== undefined) return;
    cache[seed] = null;
    fetch(`studies/folk-print-s${seed}.jpg`).then((r) => r.blob()).then((b) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }))
      .then((url) => { cache[seed] = url; const p = document.getElementById('studyPick'); if (p.value === 'linocut') p.dispatchEvent(new Event('change')); });
  }
  function build(S) {
    const [seed, spots] = SEEDS[Math.round(S.pull)] || SEEDS[1];
    load(seed);
    const src = cache[seed], m = S.mat ? S.matSize : 0, VW = W + 2 * m, VH = H + 2 * m;
    const img = src ? `<image href="${src}" x="${m}" y="${m}" width="${W}" height="${H}"/>` : `<text x="${VW / 2}" y="${VH / 2}" text-anchor="middle" font-size="16" fill="#888">Loading the print…</text>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${VW}" height="${VH}">` +
      (S.mat ? `<rect width="${VW}" height="${VH}" fill="${S.matColour}"/>` : '') + img + `</svg>`;
    return { svg, spots, W: VW, H: VH };
  }
  const GROUPS = [
    ['Print', [['pull', 'Pull (seed 7 · 21 · 42)', 1, 3, 1]]],
    ['Mat', [['mat', 'Paper mat round the print', 'toggle'], ['matSize', 'Mat width', 10, 120, 1], ['matColour', 'Mat colour', 'colour']]],
  ];
  const SW = { matColour: ['#EFE7D4', '#FFFFFF', '#CDC5E6', '#1B1A18'] };
  (window.STUDIES = window.STUDIES || []).push({ id: 'linocut', name: 'Resting, folk print (linocut, drawing skill)', W, H, DEF, GROUPS, SW, build, seedKey: 'pull' });
})();
