// spike/fonts.html — every handwriting font writing the same words, side by side, with the overture's own pen
// (pressure, taper, letter variation, ink bleed). "Use for journal / title" saves the choice where the overture's
// tuning panel keeps its settings (localStorage), so /?tune plays it straight away.

import { TegakiEngine } from '../vendor/tegaki-1.1.0/core/index.mjs';
import { loadHandFont, penPlugins, OVERTURE_DEFAULTS, HAND_FONTS } from './overture.js';
import { textures } from './textures.js';

document.documentElement.style.setProperty('--tex-paper', textures.paper());
const KEY = 'fieldnotes-overture';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const S = () => ({ ...OVERTURE_DEFAULTS, ...saved() });
const NOTE = { 'amatic-sc': 'on the map', 'architects-daughter': 'on the map', 'reenie-beanie': 'on the map', 'ems-allure': 'single-line pen', 'hershey-script': 'single-line pen' };

// the words come from the page itself (index.html), so this sheet never drifts from the real text
const page = new DOMParser().parseFromString(await fetch(new URL('../index.html', import.meta.url)).then((r) => r.text()), 'text/html');
const paras = [...page.querySelectorAll('.ov-page p')].map((p) => p.textContent.trim());
const SAMPLES = {
  opening: () => `${paras[0]}\n${paras[1]}`,
  ending: () => paras.slice(-2).join('\n'),
  title: () => `${page.querySelector('.ov-kicker').textContent.trim()}\n${page.querySelector('.ov-name').textContent.trim()}`,
  custom: () => document.getElementById('customText').value || 'Type something above…',
};

const $ = (id) => document.getElementById(id);
const fonts = await fetch(new URL('index.json', HAND_FONTS)).then((r) => r.json());
const cards = [];
let finished = false;

const timeOpt = () => (finished ? '100%' : { mode: 'uncontrolled', speed: +$('speed').value });
const textNow = () => SAMPLES[$('sample').value]();
const isTitle = () => $('sample').value === 'title';

function card(f) {
  const el = document.createElement('section');
  el.className = 'card';
  el.innerHTML = `<header><span class="name"></span><span class="tag" hidden></span><span class="sp"></span>
    <button type="button" data-a="replay">Replay</button><button type="button" data-a="body">Use for journal</button><button type="button" data-a="title">Use for title</button></header>
    <div class="ink"><span class="loading">loading…</span></div>`;
  el.querySelector('.name').textContent = f.name;
  if (NOTE[f.slug]) { const t = el.querySelector('.tag'); t.textContent = NOTE[f.slug]; t.hidden = false; }
  $('grid').append(el);
  const c = { f, el, ink: el.querySelector('.ink'), engine: null };
  el.addEventListener('click', (e) => {
    const a = e.target.dataset.a;
    if (a === 'replay') { finished = false; c.engine?.update({ time: timeOpt() }); c.engine?.restart(); }
    if (a === 'body' || a === 'title') {
      localStorage.setItem(KEY, JSON.stringify({ ...saved(), [a === 'body' ? 'bodyFont' : 'titleFont']: f.slug }));
      showChosen();
    }
  });
  cards.push(c);
  return c;
}

async function mount(c) {
  const bundle = await loadHandFont(c.f.slug);
  c.ink.textContent = '';
  const st = S();
  c.engine = new TegakiEngine(c.ink, {
    text: textNow(), font: bundle, time: timeOpt(), pressure: st.pressure, plugins: penPlugins(st), seed: 20,
    timing: { glyphGap: st.glyphGap, wordGap: st.wordGap, lineGap: 0.35 }, quality: { smoothing: true },
  });
}

function showChosen() {
  const st = S(), name = (slug) => fonts.find((f) => f.slug === slug)?.name || slug;
  const box = $('chosen');
  box.textContent = '';
  box.append('Journal: ', Object.assign(document.createElement('b'), { textContent: name(st.bodyFont) }), ' · Title: ', Object.assign(document.createElement('b'), { textContent: name(st.titleFont) }));
  box.append(Object.assign(document.createElement('a'), { href: '../?tune', textContent: 'Play the overture with these →' }));
  for (const c of cards) { c.el.classList.toggle('is-body', c.f.slug === st.bodyFont); c.el.classList.toggle('is-title', c.f.slug === st.titleFont); }
}

function setSize() {
  const v = +$('size').value;
  $('sizeOut').textContent = `${v}px`;
  document.documentElement.style.setProperty('--size', `${isTitle() ? v * 1.8 : v}px`);
  document.documentElement.style.setProperty('--lh', isTitle() ? 1.05 : 1.3);
}
function rewrite() { for (const c of cards) { c.engine?.update({ text: textNow(), time: timeOpt() }); if (!finished) c.engine?.restart(); } }

$('size').addEventListener('input', setSize);
$('speed').addEventListener('input', () => { $('speedOut').textContent = `${$('speed').value}×`; if (!finished) for (const c of cards) c.engine?.update({ time: timeOpt() }); });
$('sample').addEventListener('change', () => { $('customBox').classList.toggle('on', $('sample').value === 'custom'); setSize(); rewrite(); });
let typing = 0;
$('customText').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(rewrite, 400); });
$('again').addEventListener('click', () => { finished = false; rewrite(); });
$('finished').addEventListener('click', () => { finished = true; for (const c of cards) c.engine?.update({ time: '100%' }); });

setSize();
fonts.forEach(card);
showChosen();
// load a few at a time so the first cards start writing quickly
for (let i = 0; i < cards.length; i += 4) await Promise.all(cards.slice(i, i + 4).map(mount));
