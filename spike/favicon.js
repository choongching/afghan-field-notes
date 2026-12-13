// spike/favicon.html — the knobs, the previews and this page's own tab icon, all from gemSVG (spike/favicon-gem.js).
import { gemSVG, svgDataURL, GEM_DEFAULTS, CUTS, STONES, GROUNDS } from './favicon-gem.js';

const $ = (id) => document.getElementById(id);
const o = { ...GEM_DEFAULTS };
const SLIDERS = [ // [key, label, min, max, step]
  ['size', 'Gem size %', 40, 100, 1],
  ['radius', 'Corner round', 0, 100, 1],
  ['contrast', 'Facet light', 0, 1.6, 0.05],
  ['light', 'Light from °', 0, 359, 1],
  ['lineW', 'Line width', 0.5, 6, 0.1],
  ['outline', 'Outline ×', 1, 2.5, 0.05],
];

const chip = (label, dot, on, k) => { const b = document.createElement('button'); if (dot) { const d = document.createElement('b'); d.style.background = dot; b.append(d); } b.append(label); b.onclick = on; b.dataset.k = k; return b; };
for (const [k, [name]] of Object.entries(CUTS)) $('cuts').append(chip(name, null, () => set({ cut: k }), k));
for (const [k, [name, col]] of Object.entries(STONES)) $('stones').append(chip(name, col, () => set({ stone: k, color: '' }), k));
for (const [k, [name, col]] of Object.entries(GROUNDS)) $('grounds').append(chip(name, col, () => set({ ground: k, groundColor: '' }), k));
for (const [k, label, min, max, step] of SLIDERS) {
  const row = document.createElement('div'); row.className = 'knob';
  row.innerHTML = `<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" data-k="${k}"><output></output>`;
  row.querySelector('input').oninput = (e) => set({ [k]: +e.target.value });
  $('knobs').append(row);
}
$('color').oninput = (e) => set({ color: e.target.value });
$('colorOff').onclick = () => set({ color: '' });
$('groundColor').oninput = (e) => set({ groundColor: e.target.value });
$('groundOff').onclick = () => set({ groundColor: '' });
for (const k of ['shape', 'style', 'lines']) $(k).onchange = (e) => set({ [k]: e.target.value });
for (const k of ['sparkle', 'flecks']) $(k).onchange = (e) => set({ [k]: e.target.checked });
$('reset').onclick = () => set({ ...GEM_DEFAULTS });
$('copy').onclick = () => navigator.clipboard?.writeText($('out').textContent).then(() => { $('copy').textContent = 'Copied'; setTimeout(() => ($('copy').textContent = 'Copy settings'), 1200); });

// a grid of variations: each a button that picks it
function grid(el, entries, patch, label) {
  el.replaceChildren(...entries.map(([k, v]) => {
    const b = document.createElement('button');
    const img = document.createElement('img'); img.alt = ''; img.src = svgDataURL(gemSVG({ ...o, ...patch(k) }));
    const t = document.createElement('span'); t.textContent = label(v)[0];
    if (label(v)[1]) { const s = document.createElement('small'); s.textContent = label(v)[1]; t.append(s); }
    b.append(img, t); b.onclick = () => set(patch(k)); b.classList.toggle('on', Object.entries(patch(k)).every(([pk, pv]) => o[pk] === pv));
    return b;
  }));
}

// a pixel preview: the SVG rasterised at n × n, as a browser would for the tab
const pix = (canvas, url) => { const img = new Image(); img.onload = () => { const c = canvas.getContext('2d'); c.clearRect(0, 0, canvas.width, canvas.height); c.drawImage(img, 0, 0, canvas.width, canvas.height); }; img.src = url; };

let raf = 0;
function set(patch) {
  Object.assign(o, patch);
  cancelAnimationFrame(raf); raf = requestAnimationFrame(render);
}
function render() {
  const url = svgDataURL(gemSVG(o));
  document.querySelectorAll('img.ico').forEach((i) => (i.src = url));
  $('liveIcon').href = url;
  pix($('c16'), url); pix($('c32'), url);
  document.querySelectorAll('#cuts button').forEach((b) => b.classList.toggle('on', b.dataset.k === o.cut));
  document.querySelectorAll('#stones button').forEach((b) => b.classList.toggle('on', !o.color && b.dataset.k === o.stone));
  document.querySelectorAll('#grounds button').forEach((b) => b.classList.toggle('on', !o.groundColor && b.dataset.k === o.ground));
  document.querySelectorAll('#knobs input').forEach((i) => { i.value = o[i.dataset.k]; i.nextElementSibling.textContent = o[i.dataset.k]; });
  $('color').value = o.color || STONES[o.stone][1];
  $('groundColor').value = o.groundColor || GROUNDS[o.ground][1];
  for (const k of ['shape', 'style', 'lines']) $(k).value = o[k];
  for (const k of ['sparkle', 'flecks']) $(k).checked = o[k];
  grid($('cutGrid'), Object.entries(CUTS), (k) => ({ cut: k }), (v) => [v[0]]);
  grid($('stoneGrid'), Object.entries(STONES), (k) => ({ stone: k, color: '' }), (v) => [v[0], v[2]]);
  grid($('groundGrid'), Object.entries(GROUNDS), (k) => ({ ground: k, groundColor: '' }), (v) => [v[0]]);
  $('out').textContent = JSON.stringify(o, null, 2);
}
render();
