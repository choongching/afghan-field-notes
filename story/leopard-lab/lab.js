/* Leopard lab — an internal editor for the snow leopards from the cover kit.
 * Pick a pose and a style, then change any engine setting. The engine (engine.js) and the
 * shapes (shapes.json) are the kit's own, unchanged; this file is only the controls.
 * Every number can also be typed, past the slider's range. Settings are kept between visits
 * (localStorage), can be copied/pasted as JSON, and the result exports as SVG or PNG.
 */
(async () => {
  const $ = (id) => document.getElementById(id);
  const [kit, shapesRaw] = await Promise.all([fetch('presets.json').then((r) => r.json()), fetch('shapes.json').then((r) => r.json())]);
  // Clean vector settings (vector.js). Off for every kit style; on for the new "Clean vector" styles.
  const VEC_BASE = { vector: false, vThr: 0.5, vGrow: 0, vLocal: 0, vLocalR: 6, vSplit: 0, vRingMin: 4, vRing: 0, vBlur: 1, vMin: 8, vSmooth: 2, vInset: 2, vOutline: 0.3, vInner: 0 };
  const NONE = { method: 'none', dotMode: 'off', dots: 0, outline: 0, wear: 0 };
  const NEW_PRESETS = {
    'Clean vector': { ...NONE, vector: true, vThr: 0.55, vLocal: 0.5, vLocalR: 8, vSplit: 2 },
    'Clean vector, fine spots': { ...NONE, vector: true, vThr: 0.62, vLocal: 0.85, vLocalR: 5, vSplit: 2, vBlur: 0, vMin: 6, vSmooth: 3, vOutline: 0.22 },
    'Clean vector, rosettes': { ...NONE, vector: true, vThr: 0.55, vLocal: 0.6, vLocalR: 9, vSplit: 2, vRing: 2.5, vRingMin: 6, vMin: 6, vOutline: 0.3 },
    'Clean vector, bold': { ...NONE, vector: true, vThr: 0.5, vLocal: 0.5, vLocalR: 10, vSplit: 3, vBlur: 2, vMin: 20, vSmooth: 3, vInset: 3, vOutline: 0.6 },
    'Clean vector + fur lines': { method: 'flow', lineStyle: 'solid', spacing: 0.45, wMin: 0, wMax: 0.12, followFur: 0.8, followBody: 0.5, toneSpacing: 0.3, taper: 1.2, wobble: 0.05, breaks: 0.3, cross: 0, contrast: 1.1, gamma: 1.6, lift: 0.45, floor: 0.25, dotMode: 'off', dots: 0, outline: 0, wear: 0, vector: true, vThr: 0.6, vLocal: 0.7, vLocalR: 6, vSplit: 2, vMin: 6, vOutline: 0.28, vInner: 0.12 },
    'Clean vector + engraving': { method: 'parallel', lineStyle: 'solid', angle: -35, spacing: 0.34, wMin: 0, wMax: 0.14, taper: 0.8, wobble: 0.02, breaks: 0.05, cross: 0, contrast: 1.2, gamma: 1.5, lift: 0.4, floor: 0.2, dotMode: 'off', dots: 0, outline: 0, wear: 0, vector: true, vThr: 0.6, vLocal: 0.7, vLocalR: 6, vSplit: 2, vMin: 6, vOutline: 0.25 },
  };

  const PRESETS = { ...kit.presets, ...NEW_PRESETS }, BASE = { ...kit.base, ...VEC_BASE }, INKS = kit.inks;
  const PAPERS = [{ name: 'White (cover)', hex: '#FFFFFF' }, { name: 'Cream (kit)', hex: '#EEE8D7' }, { name: 'Site paper', hex: '#EFE7D4' }];
  const POSES = Object.keys(shapesRaw);

  // ---------- controls (labels, ranges and groups follow the kit's cover editor) ----------
  const SEL = {
    method: [['flow', 'Follow body'], ['parallel', 'Parallel'], ['none', 'None']],
    lineStyle: [['solid', 'Solid'], ['hedcut', 'Dashes'], ['intaglio', 'Banknote']],
    dotMode: [['scatter', 'Scatter'], ['screen', 'Halftone'], ['lozenge', 'In the diamonds'], ['off', 'None']],
  };
  const GROUPS = [
    ['Pose & size', [
      ['height', 'Height (mm)', 10, 200, 0.5, 'How tall the leopard is on paper. Bigger = finer lines relative to the animal.'],
      ['seed', 'Shuffle', 1, 999, 1],
      ['flip', 'Face right', 'toggle'],
    ]],
    ['Clean vector', [
      ['vector', 'Clean vector on', 'toggle'],
      ['vThr', 'Spot threshold', 0.05, 0.95, 0.01, 'Lower = bigger, more joined spots. Higher = only the darkest spots.'],
      ['vGrow', 'Grow spots', -5, 5, 0.1],
      ['vLocal', 'Separate spots', 0, 1, 0.01, 'Splits big dark patches into separate spots by comparing each area with its surroundings.'],
      ['vLocalR', 'Spot size (px)', 2, 30, 1],
      ['vSplit', 'Round & split spots (px)', 0, 8, 1, 'Pinches spots apart at thin necks and rounds them off. 0 = off.'],
      ['vRing', 'Rosette ring width (px)', 0, 12, 0.5, 'Hollows big spots into rings of this width. 0 = solid spots.'],
      ['vRingMin', 'Smallest hole (px²)', 0, 200, 1],
      ['vBlur', 'Softness (px)', 0, 6, 1],
      ['vMin', 'Drop specks smaller than (px²)', 0, 200, 1],
      ['vSmooth', 'Edge smoothing', 0, 5, 1],
      ['vInset', 'Keep spots off edge (px)', 0, 10, 1],
      ['vOutline', 'Outline (mm)', 0, 1.5, 0.01],
      ['vInner', 'Body contour line (mm)', 0, 0.6, 0.01, 'A thin line along the shoulder and haunch, from the kit\'s body-form map.'],
    ]],
    ['Lines', [
      ['method', 'Method', 'select'], ['lineStyle', 'Style', 'select'],
      ['spacing', 'Spacing (mm)', 0.25, 1.6, 0.01], ['wMin', 'Thinnest (mm)', 0, 0.3, 0.005], ['wMax', 'Thickest (mm)', 0.05, 1.2, 0.01],
      ['followFur', 'Follow fur', 0, 1, 0.01], ['followBody', 'Follow body', 0, 1, 0.01], ['fieldSmooth', 'Smoothness (mm)', 0.3, 4, 0.05],
      ['toneSpacing', 'Shadow density', 0, 1.2, 0.01], ['angle', 'Angle (°)', -90, 90, 1], ['flow', 'Bend', 0, 6, 0.05],
      ['taper', 'Taper (mm)', 0, 3, 0.05], ['wobble', 'Wobble', 0, 1, 0.01], ['waveAmp', 'Wave', 0, 0.6, 0.01],
      ['waveLen', 'Wave length (mm)', 0.5, 8, 0.1], ['breaks', 'Breaks', 0, 0.8, 0.01],
      ['cross', 'Cross-hatch', 0, 0.8, 0.01], ['crossAngle', 'Cross angle (°)', 20, 120, 1],
    ]],
    ['Dots', [
      ['dotMode', 'Type', 'select'],
      ['dots', 'Amount', 0, 1, 0.01], ['dotSize', 'Size (mm)', 0.05, 0.6, 0.005], ['dotGap', 'Spacing (mm)', 0.15, 1.5, 0.01],
      ['dotThr', 'Starts at', 0, 0.9, 0.01], ['screenAngle', 'Angle (°)', 0, 90, 1], ['fuzz', 'Edge fuzz', 0, 1, 0.01],
    ]],
    ['Outline', [['outline', 'Width (mm)', 0, 0.6, 0.005], ['outlineGaps', 'Gaps', 0, 1, 0.01]]],
    ['Texture', [['spread', 'Ink spread', -0.4, 1, 0.01], ['rough', 'Roughness', 0, 1, 0.01], ['wear', 'Wear', 0, 1, 0.01]]],
    ['Tone', [['contrast', 'Contrast', 0.4, 2.5, 0.01], ['gamma', 'Darkness', 0.4, 2.5, 0.01], ['lift', 'Midpoint', 0, 1, 0.01], ['floor', 'Light areas', 0, 0.4, 0.01]]],
    ['Colour', [['ink', 'Ink', 'colour'], ['paper', 'Paper', 'colour'], ['darken', 'Darken ink', 0, 0.5, 0.01]]],
  ];
  const EXTRA = { pose: 'walk', preset: 'Engraved toile', height: 60, seed: 7, flip: false, ink: '#3C76A4', paper: '#FFFFFF', darken: 0 };
  const baseline = (preset) => ({ ...BASE, ...PRESETS[preset] });

  // ---------- state, saved between visits ----------
  const KEY = 'leopard-lab-v1';
  let S = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && PRESETS[s.preset] && shapesRaw[s.pose]) return { ...EXTRA, ...baseline(s.preset), ...s }; } catch {} return { ...EXTRA, ...baseline(EXTRA.preset) }; })();
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));
  const past = [], future = [];
  let lastSnap = JSON.stringify(S), snapTimer = 0;
  function commit() { // history in steps, not per slider pixel
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => { const now = JSON.stringify(S); if (now !== lastSnap) { past.push(lastSnap); future.length = 0; lastSnap = now; updHistory(); } }, 350);
  }
  function restore(json) { S = JSON.parse(json); lastSnap = json; syncAll(); schedule(); save(); updHistory(); }
  const updHistory = () => { $('undo').disabled = !past.length; $('redo').disabled = !future.length; };

  // ---------- shapes → worker ----------
  const worker = new Worker('worker.js');
  async function decode(name) {
    const v = shapesRaw[name], img = new Image();
    img.src = v.png; await img.decode();
    const c = document.createElement('canvas'); c.width = v.w; c.height = v.h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, v.w, v.h).data, n = v.w * v.h;
    const dark = new Float32Array(n), form = new Float32Array(n), mask = new Uint8Array(n);
    for (let i = 0; i < n; i++) { dark[i] = d[i * 4] / 255; form[i] = d[i * 4 + 1] / 255; mask[i] = d[i * 4 + 2] > 127 ? 1 : 0; }
    worker.postMessage({ type: 'shape', shape: { name, w: v.w, h: v.h, dark, form, mask, contours: v.contours } }, [dark.buffer, form.buffer, mask.buffer]);
  }
  await Promise.all(POSES.map(decode));

  // ---------- rendering: only the latest request matters ----------
  let busy = false, queued = false, reqId = 0, last = null;
  const engineParams = () => { const p = {}; for (const k of Object.keys(BASE)) p[k] = S[k]; return p; };
  function schedule() { if (busy) { queued = true; return; } send(); }
  function send() {
    busy = true; queued = false; document.body.classList.add('busy');
    const src = shapesRaw[S.pose];
    worker.postMessage({ type: 'render', id: ++reqId, pose: S.pose, params: engineParams(), k: S.height / src.h, seed: S.seed });
  }
  worker.onmessage = (e) => {
    busy = false; document.body.classList.remove('busy');
    if (e.data.error) { $('status').textContent = 'Error: ' + e.data.error; }
    else { last = e.data; paint(); }
    if (queued) send();
  };

  const PAD = 4; // mm around the leopard
  function darkenHex(hex, t) { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - t))); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); }
  function svgString() {
    const src = shapesRaw[S.pose], k = S.height / src.h, w = src.w * k, W = w + PAD * 2, H = S.height + PAD * 2;
    const ink = darkenHex(S.ink, S.darken), v = last.vector;
    const line = (d, w) => d ? `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w.toFixed(3)}" stroke-linejoin="round" stroke-linecap="round"/>` : '';
    const vec = v ? `<path fill="${ink}" fill-rule="evenodd" d="${v.fill}"/>${line(v.inner, v.innerW)}${line(v.stroke, v.strokeW)}` : '';
    const tf = `translate(${PAD} ${PAD})` + (S.flip ? ` translate(${w.toFixed(3)} 0) scale(-1 1)` : '') + ` scale(${k.toFixed(6)})`;
    return { W, H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(2)}mm" height="${H.toFixed(2)}mm" viewBox="0 0 ${W.toFixed(2)} ${H.toFixed(2)}"><rect width="100%" height="100%" fill="${S.paper}"/><g id="${S.pose}" transform="${tf}"><path fill="${ink}" d="${last.ink}"/>${last.paper ? `<path fill="${S.paper}" d="${last.paper}"/>` : ''}${vec}</g></svg>` };
  }
  let zoom = 'fit';
  function paint() {
    if (!last) return;
    const { W, H, svg } = svgString(), art = $('art');
    art.innerHTML = svg;
    const el = art.firstChild;
    art.classList.toggle('fit', zoom === 'fit');
    if (zoom === 'fit') { el.setAttribute('width', W * 6); el.setAttribute('height', H * 6); }
    else { el.setAttribute('width', (W * 3.7795 * zoom).toFixed(0)); el.setAttribute('height', (H * 3.7795 * zoom).toFixed(0)); }
    $('status').textContent = `${S.pose} · ${S.preset}${isModified() ? ' (edited)' : ''} · ${W.toFixed(1)} × ${H.toFixed(1)} mm · drawn in ${last.ms.toFixed(0)} ms · ${(svg.length / 1024).toFixed(0)} KB`;
  }
  document.querySelectorAll('.zoom button').forEach((b) => b.onclick = () => {
    zoom = b.dataset.z === 'fit' ? 'fit' : +b.dataset.z;
    document.querySelectorAll('.zoom button').forEach((x) => x.classList.toggle('on', x === b)); paint();
  });

  // ---------- building the panel ----------
  const rows = {};
  const isModified = () => { const b = baseline(S.preset); return Object.keys(b).some((k) => S[k] !== b[k]); };
  const defaultOf = (k) => (k in BASE ? baseline(S.preset)[k] : EXTRA[k]);
  function set(k, v) { S[k] = v; markRow(k); commit(); save(); if (k === 'ink' || k === 'paper' || k === 'darken' || k === 'flip') paint(); else schedule(); }
  function markRow(k) { const r = rows[k]; if (r) r.el.classList.toggle('changed', S[k] !== defaultOf(k)); }

  // top bar selects
  $('pose').innerHTML = POSES.map((p) => `<option value="${p}">${p}</option>`).join('');
  $('preset').innerHTML = Object.keys(PRESETS).map((p) => `<option value="${p}">${p}</option>`).join('');
  $('pose').onchange = (e) => { S.pose = e.target.value; commit(); save(); schedule(); };
  $('preset').onchange = (e) => { S.preset = e.target.value; Object.assign(S, baseline(S.preset)); commit(); save(); syncAll(); schedule(); };

  const panel = $('panel');
  GROUPS.forEach(([title, items], gi) => {
    const det = document.createElement('details'); det.open = gi < 3 || title === 'Colour';
    det.innerHTML = `<summary>${title}</summary><div class="group"></div>`;
    const box = det.querySelector('.group');
    for (const [k, label, a, b, step, hint] of items) {
      const row = document.createElement('div'); row.className = 'row';
      const reset = `<button type="button" class="rs" title="Back to the style's value">↺</button>`;
      if (a === 'select') {
        row.classList.add('sel');
        row.innerHTML = `<label for="c_${k}">${label}</label><select id="c_${k}">${SEL[k].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>${reset}`;
        const inp = row.querySelector('select'); inp.onchange = () => set(k, inp.value);
        rows[k] = { el: row, sync: () => { inp.value = S[k]; } };
      } else if (a === 'toggle') {
        row.classList.add('sel');
        row.innerHTML = `<label for="c_${k}">${label}</label><input type="checkbox" id="c_${k}">${reset}`;
        const inp = row.querySelector('input'); inp.onchange = () => set(k, inp.checked);
        rows[k] = { el: row, sync: () => { inp.checked = !!S[k]; } };
      } else if (a === 'colour') {
        row.classList.add('sel');
        const list = k === 'ink' ? INKS : PAPERS;
        row.innerHTML = `<label>${label}</label><span></span>${reset}<div class="sw" style="grid-column:1/-1">${list.map((c) => `<button type="button" title="${c.name} ${c.hex}" data-hex="${c.hex}" style="background:${c.hex}"></button>`).join('')}<input type="color"><input type="text" spellcheck="false" aria-label="${label} hex"></div>`;
        const pick = row.querySelector('input[type=color]'), hex = row.querySelector('input[type=text]');
        row.querySelectorAll('.sw button').forEach((b) => b.onclick = () => { set(k, b.dataset.hex); rows[k].sync(); });
        pick.oninput = () => { set(k, pick.value.toUpperCase()); rows[k].sync(); };
        hex.onchange = () => { const v = hex.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) { set(k, ('#' + v.replace('#', '')).toUpperCase()); } rows[k].sync(); };
        rows[k] = { el: row, sync: () => { pick.value = S[k].toLowerCase(); hex.value = S[k]; row.querySelectorAll('.sw button').forEach((b) => b.classList.toggle('on', b.dataset.hex.toUpperCase() === S[k].toUpperCase())); } };
      } else {
        // slider + typed number: typing past the range widens the slider
        row.innerHTML = `<label for="n_${k}">${label}</label><input type="number" id="n_${k}" step="${step}">${reset}<input type="range" min="${a}" max="${b}" step="${step}" aria-label="${label}">`;
        const num = row.querySelector('input[type=number]'), rng = row.querySelector('input[type=range]');
        const dp = String(step).includes('.') ? String(step).split('.')[1].length : 0;
        const widen = (v) => { if (v < +rng.min) rng.min = v; if (v > +rng.max) rng.max = v; };
        rng.oninput = () => { num.value = (+rng.value).toFixed(dp); set(k, +rng.value); };
        num.onchange = () => { const v = parseFloat(num.value); if (!isFinite(v)) return rows[k].sync(); widen(v); rng.value = v; set(k, v); };
        rows[k] = { el: row, sync: () => { widen(S[k]); rng.value = S[k]; num.value = (+S[k]).toFixed(dp); } };
        if (hint) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = hint; row.appendChild(h); h.style.gridColumn = '1/-1'; }
      }
      row.querySelector('.rs').onclick = () => { S[k] = defaultOf(k); rows[k].sync(); set(k, S[k]); };
      box.appendChild(row);
    }
    panel.appendChild(det);
  });
  // shuffle button next to the seed
  { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'New shuffle'; b.style.gridColumn = '1/-1';
    b.onclick = () => { set('seed', 1 + Math.floor(Math.random() * 999)); rows.seed.sync(); };
    rows.seed.el.appendChild(b); }

  function syncAll() {
    $('pose').value = S.pose; $('preset').value = S.preset;
    for (const k in rows) { rows[k].sync(); markRow(k); }
  }

  // ---------- top bar actions ----------
  $('undo').onclick = () => { if (!past.length) return; future.push(JSON.stringify(S)); restore(past.pop()); };
  $('redo').onclick = () => { if (!future.length) return; past.push(JSON.stringify(S)); restore(future.pop()); };
  $('resetAll').onclick = () => { Object.assign(S, baseline(S.preset)); commit(); save(); syncAll(); schedule(); };
  addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== 'range') return;
    e.preventDefault(); (e.shiftKey ? $('redo') : $('undo')).click();
  });
  const toast = (msg) => { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); } t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1600); };
  $('copy').onclick = async () => {
    const json = JSON.stringify(S, null, 2);
    try { await navigator.clipboard.writeText(json); } catch { const c = $('clip'); c.value = json; c.select(); document.execCommand('copy'); }
    toast('Settings copied');
  };
  $('paste').onclick = async () => {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch { text = window.prompt('Paste settings JSON') || ''; }
    try {
      const v = JSON.parse(text);
      for (const k of Object.keys(v)) if (k in S || k in BASE || k in EXTRA) S[k] = v[k];
      if (!PRESETS[S.preset]) S.preset = EXTRA.preset;
      if (!shapesRaw[S.pose]) S.pose = EXTRA.pose;
      commit(); save(); syncAll(); schedule(); toast('Settings pasted');
    } catch { toast('That is not settings JSON'); }
  };
  const fileName = (ext) => `leopard-${S.pose}-${S.preset.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}-s${S.seed}.${ext}`;
  const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('svg').onclick = () => { if (last) download(new Blob([svgString().svg], { type: 'image/svg+xml' }), fileName('svg')); };
  $('png').onclick = async () => {
    if (!last) return;
    const { W, H, svg } = svgString(), dpmm = 300 / 25.4;       // 300 dpi
    const img = new Image(); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); await img.decode();
    const c = document.createElement('canvas'); c.width = Math.round(W * dpmm); c.height = Math.round(H * dpmm);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    c.toBlob((b) => download(b, fileName('png')), 'image/png');
  };

  syncAll(); updHistory(); schedule();
})();
