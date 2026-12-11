// Idle motion spike: the 3D front page in a frame, and the idle knobs of js/map3d/stacks.js set live on it
// (window.__stacks.K inside the frame: the module reads K every frame). Every option lives in the module itself
// (IDLE_STYLES, the idle* knobs of STACK_DEFAULTS = the user's pick, 'shuffle'); this page only chooses and tunes.
// ?opt=hop|pin|flutter|shuffle|trail · ?bare
import { IDLE_STYLES, STACK_DEFAULTS } from '../js/map3d/stacks.js';

const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
if (q.has('bare')) document.documentElement.classList.add('bare');
const KEY = 'fieldnotes-stack-idle-1';
const IDLE_KEYS = Object.keys(STACK_DEFAULTS).filter((k) => k.startsWith('idle'));
const START = { ...Object.fromEntries(IDLE_KEYS.map((k) => [k, STACK_DEFAULTS[k]])) }; // the site's defaults = the user's pick
let S = { ...START };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
if (IDLE_STYLES[q.get('opt')]) S.idle = q.get('opt');

const LABELS = { off: 'Off', hop: 'Hop', pin: 'Pin only', flutter: 'Flutter', shuffle: 'Shuffle', trail: 'Trail' };
const WHEN = [['page idle', 'When the page is idle'], ['untouched', 'Any stack not touched']];
// [key, label, min, max, step, unit, styles it matters for (none = all)]
const KNOBS = [
  ['idleAfter', 'Idle after', 0.5, 15, 0.5, ' s', null, 'page idle'],
  ['idleEvery', 'Every ~', 0.6, 12, 0.1, ' s'],
  ['idleTime', 'One hop takes', 250, 1400, 10, ' ms'],
  ['idleHeight', 'Hop height', 0.01, 0.14, 0.005, '', ['hop', 'pin', 'shuffle', 'trail']],
  ['idleBounces', 'Bounces', 1, 3, 1, '', ['hop', 'pin', 'shuffle', 'trail']],
  ['idleSquash', 'Squash & stretch', 0, 0.3, 0.01, '', ['hop', 'shuffle', 'trail']],
  ['idlePin', 'Pin hops along', 0, 1, 1, '', ['hop', 'shuffle', 'trail']],
  ['idleTilt', 'Flutter lift', 2, 25, 0.5, '°', ['flutter']],
  ['idleTrail', 'Stacks in a wave', 2, 8, 1, '', ['trail']],
  ['idleTrailGap', 'Between them', 40, 400, 10, ' ms', ['trail']],
];

let stacks = null;
const apply = () => {
  localStorage.setItem(KEY, JSON.stringify(S));
  if (stacks) Object.assign(stacks.K, S);
  $('out').textContent = JSON.stringify(S);
  for (const b of $('style').children) b.classList.toggle('on', b.dataset.k === S.idle);
  for (const b of $('when').children) b.classList.toggle('on', b.dataset.k === S.idleWhen);
  $('desc').textContent = IDLE_STYLES[S.idle] || '';
  for (const f of inputs) f();
};

for (const k of Object.keys(IDLE_STYLES)) {
  const b = document.createElement('button'); b.textContent = LABELS[k] || k; b.dataset.k = k;
  b.onclick = () => { S.idle = k; apply(); if (k !== 'off') stacks?.idleNow(); }; $('style').append(b);
}
for (const [k, label] of WHEN) {
  const b = document.createElement('button'); b.textContent = label; b.dataset.k = k;
  b.onclick = () => { S.idleWhen = k; apply(); }; $('when').append(b);
}
const inputs = [];
for (const [k, label, min, max, step, unit = '', only, when] of KNOBS) {
  const row = document.createElement('div'); row.className = 'knob';
  const lb = document.createElement('label'); lb.textContent = label;
  const i = Object.assign(document.createElement('input'), { type: 'range', min, max, step }), o = document.createElement('output');
  row.append(lb, i, o); $('knobs').append(row);
  i.oninput = () => { S[k] = +i.value; apply(); };
  inputs.push(() => {
    i.value = S[k]; o.textContent = `${+(+S[k]).toFixed(3)}${unit}`;
    row.classList.toggle('off', S.idle === 'off' || (!!only && !only.includes(S.idle)) || (!!when && S.idleWhen !== when));
  });
}
$('min').onclick = () => $('panel').classList.toggle('min');
$('now').onclick = () => { if (S.idle === 'off') { S.idle = 'hop'; apply(); } stacks?.idleNow(); };
$('reset').onclick = () => { S = { ...START }; apply(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(JSON.stringify(S)); $('ok').textContent = ' copied'; } catch { $('ok').textContent = ' select it below'; }
  setTimeout(() => { $('ok').textContent = ''; }, 1500);
};
apply();

// wait for the site in the frame to mount its stacks, then hand it the knobs
const fr = $('site');
(async () => {
  for (let i = 0; i < 240 && !stacks; i++) { await new Promise((r) => setTimeout(r, 250)); stacks = fr.contentWindow?.__stacks || null; }
  if (!stacks) { $('status').textContent = 'the map did not load (no WebGL 2?)'; return; }
  apply();
  $('status').textContent = `${stacks.STACKS.length} stacks · leave the mouse still`;
  window.__stacks = stacks; window.__paper = fr.contentWindow.__paper; // for testing
})();
