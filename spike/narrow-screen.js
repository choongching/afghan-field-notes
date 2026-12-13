// Spike: the narrow-screen state (spike/narrow-screen.html). Previews = narrow-screen-frame.html at device sizes; the
// knobs go straight to each frame's window.__narrow.set().
import { NARROW_DEFAULTS, LOOKS, COPY, narrowQuery } from '../js/narrow-screen.js';

const $ = (id) => document.getElementById(id);
const DEVICES = [ // [label, w, h, which words]
  ['Phone', 390, 844, 'phone'],
  ['Phone on its side', 844, 390, 'phone'],
  ['A narrow window', 620, 780, 'computer'],
];
// for the table: [name, w, h, touch]
const SAMPLE = [
  ['iPhone SE', 375, 667, 1], ['iPhone 15', 393, 852, 1], ['iPhone 15 Pro Max', 430, 932, 1], ['iPhone 15, on its side', 852, 393, 1],
  ['Pro Max, on its side', 932, 430, 1], ['Galaxy Z Fold, open', 673, 841, 1], ['iPad mini, upright', 744, 1133, 1], ['iPad mini, on its side', 1133, 744, 1],
  ['iPad Air, upright', 820, 1180, 1], ['iPad Pro 13", upright', 1032, 1376, 1], ['Laptop window, half the screen', 720, 820, 0], ['Laptop, full screen', 1440, 860, 0],
  ['A short, wide laptop window', 1200, 520, 0],
];
const KNOBS = [
  ['copy', 'The words', Object.entries(COPY).map(([k, v]) => [k, `${v[0]} …`])],
  ['size', 'Lettering size', 0.7, 1.4, 0.01, '×'],
  ['tilt', 'Tilt', -4, 4, 0.1, '°'],
  ['frame', 'The engraved frame', 'check'],
  ['mark', 'The toranj', 'check'],
  ['credit', 'Credit at the foot', 'check'],
  ['enter', 'Coming in', [['settle', 'a soft rise into place'], ['none', 'there at once']]],
  ['minWidth', 'Turn away below (wide)', 500, 900, 10, ' px'],
  ['phoneHeight', 'Touch, shorter than', 400, 760, 10, ' px'],
];
const KEY = 'fieldnotes-narrow-1';
let S = { ...NARROW_DEFAULTS }; try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
const diff = () => Object.fromEntries(Object.entries(S).filter(([k, v]) => k !== 'as' && v !== NARROW_DEFAULTS[k]));
const save = () => localStorage.setItem(KEY, JSON.stringify(diff()));

// ---------- the previews ----------
const frames = [];
function layout() {
  const st = $('stage'), W = st.clientWidth - 48 - 28 * (DEVICES.length - 1), H = st.clientHeight - 80;
  const total = DEVICES.reduce((a, d) => a + d[1], 0), k = Math.min(W / total, H / Math.max(...DEVICES.map((d) => d[2])), 0.6);
  frames.forEach(({ f, box, d }) => { box.style.width = `${d[1] * k}px`; box.style.height = `${d[2] * k}px`; f.style.transform = `scale(${k})`; });
}
for (const d of DEVICES) {
  const wrap = document.createElement('div'); wrap.className = 'dev';
  const box = document.createElement('div'); box.className = 'box';
  const f = document.createElement('iframe'); f.width = d[1]; f.height = d[2]; f.title = d[0];
  f.src = `narrow-screen-frame.html?s=${encodeURIComponent(JSON.stringify({ ...diff(), as: d[3] }))}`;
  const cap = document.createElement('div'); cap.className = 'cap'; cap.innerHTML = `<b></b> · ${d[1]} × ${d[2]}`; cap.querySelector('b').textContent = d[0];
  box.append(f); wrap.append(box, cap); $('stage').append(wrap);
  frames.push({ f, box, d });
}
addEventListener('resize', layout); layout();
const live = (patch) => frames.forEach(({ f }) => { try { f.contentWindow.__narrow?.set(patch); } catch {} });

// ---------- the panel ----------
for (const [k, [label, desc]] of Object.entries(LOOKS)) {
  const b = document.createElement('button'); b.dataset.k = k; b.textContent = label;
  const s = document.createElement('small'); s.textContent = desc; b.append(s);
  b.onclick = () => { S.look = k; save(); sync(); live({ look: k }); };
  $('looks').append(b);
}
const rows = [];
for (const [k, label, a, b, step, unit = ''] of KNOBS) {
  const row = document.createElement('div'); row.className = 'knob';
  const lb = document.createElement('label'); lb.textContent = label; row.append(lb);
  let input, out = null;
  if (a === 'check') input = Object.assign(document.createElement('input'), { type: 'checkbox' });
  else if (Array.isArray(a)) { input = document.createElement('select'); for (const [v, l] of a) input.append(new Option(l, v)); }
  else { input = Object.assign(document.createElement('input'), { type: 'range', min: a, max: b, step }); out = document.createElement('output'); }
  row.append(input); if (out) row.append(out); $('knobs').append(row);
  input.oninput = () => {
    S[k] = input.type === 'range' ? +input.value : input.type === 'checkbox' ? input.checked : input.value;
    save(); sync(); live({ [k]: S[k] });
  };
  rows.push(() => {
    const v = S[k];
    if (input.type === 'range') { input.value = v; out.textContent = `${+(+v).toFixed(2)}${unit}`; }
    else if (input.type === 'checkbox') input.checked = !!v; else input.value = v;
  });
}
function who() {
  const narrow = (w, h, touch) => w < S.minWidth || (touch && h < S.phoneHeight);
  $('who').innerHTML = '';
  for (const [n, w, h, t] of SAMPLE) {
    const tr = document.createElement('tr'), no = narrow(w, h, t);
    tr.innerHTML = `<td></td><td class="n">${w}×${h}</td><td class="${no ? 'no' : 'ok'}">${no ? 'this sheet' : 'the site'}</td>`;
    tr.firstChild.textContent = n; $('who').append(tr);
  }
  $('here').textContent = `this window ${innerWidth}×${innerHeight}: ${matchMedia(narrowQuery(S)).matches ? 'this sheet' : 'the site'} · ${narrowQuery(S)}`;
}
addEventListener('resize', who);
function sync() {
  for (const b of $('looks').children) b.classList.toggle('on', b.dataset.k === S.look);
  for (const f of rows) f();
  who();
  $('out').textContent = JSON.stringify(diff());
}
$('copy').onclick = () => navigator.clipboard?.writeText(JSON.stringify(diff(), null, 1));
$('reset').onclick = () => { S = { ...NARROW_DEFAULTS }; save(); location.reload(); };
$('replay').onclick = () => frames.forEach(({ f }) => f.contentWindow.__narrow?.replay());
$('alone').onclick = () => open(`narrow-screen-frame.html?s=${encodeURIComponent(JSON.stringify(diff()))}`, '_blank');
sync();
window.__spike = { get S() { return S; }, frames };
