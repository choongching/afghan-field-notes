// The overture's controls (internal; not linked from anywhere). Two homes:
//   /?tune               a floating panel over the real page (the map fly-in included)
//   spike/writing.html   the writing studio: the same overture with this panel docked beside it
// Every change rebuilds the live overture at the same moment; settings stay in this browser (localStorage,
// shared by both pages and the font sheet spike/fonts.html). "Copy settings" puts the changed values on the
// clipboard, to be made the defaults (OVERTURE_DEFAULTS in js/overture.js).

import { OVERTURE_DEFAULTS, HAND_FONTS, EASINGS } from './overture.js';

export const KEY = 'fieldnotes-overture';
const easingOptions = Object.entries(EASINGS).map(([value, e]) => ({ value, label: e.label }));
// [key, label, min, max, step, unit, pace?] · [key, label, 'font'|'color'|'check'] · [key, label, 'select', options]
const GROUPS = [
  ['Ink drop (opening)', [
    ['inkDrop', 'Open with an ink drop', 'check'], ['dropSeconds', 'Spreads in', 1, 8, 0.1, 's'], ['dropStart', 'Starts at size', 0.01, 0.4, 0.01, '×'],
    ['dropSoft', 'Wet, blurry edge', 0, 4, 0.05], ['dropWash', 'Pale wash at the edge', 0, 1, 0.02], ['dropTide', 'Dark tide line', 0, 1.5, 0.05], ['dropBloom', 'Blooms in the ink', 0, 2, 0.05],
    ['dropRough', 'Lumpy shape', 0, 3, 0.05], ['dropBoil', 'Edge moves', 0, 3, 0.05], ['dropOverlap', 'Title starts before it ends', 0, 4, 0.1, 's'],
    ['dropColor', 'Ink colour', 'color'],
  ]],
  ['Fonts', [
    ['titleFont', 'Title', 'font'], ['bodyFont', 'Journal', 'font'],
  ]],
  ['“FIELD NOTES FROM”', [
    ['kickerSize', 'Size', 14, 80, 1, 'px'], ['kickerSpacing', 'Letter spacing', -0.1, 0.5, 0.005, 'em'],
  ]],
  ['“AFGHANISTAN”', [
    ['titleSize', 'Size', 40, 200, 1, 'px'], ['titleSpacing', 'Letter spacing', -0.1, 0.4, 0.005, 'em'],
  ]],
  ['Journal', [
    ['bodySize', 'Size', 14, 60, 1, 'px'], ['bodySpacing', 'Letter spacing', -0.08, 0.3, 0.005, 'em'],
    ['lineHeight', 'Line height', 0.9, 2.2, 0.02], ['paraSpacing', 'Space between paragraphs', 0, 2, 0.05, 'em'], ['column', 'Column width', 360, 1100, 10, 'px'],
  ]],
  ['Kerning', [
    ['kerning', 'Use the fonts’ own kerning pairs', 'check'],
  ]],
  ['Writing speed (whole journal)', [
    ['titleWrite', 'Title written in', 1, 12, 0.1, 's', 'title'], ['bodySeconds', 'Journal written in (at 1×)', 8, 150, 1, 's', 'body'],
    ['glyphGap', 'Pause between letters', 0, 0.4, 0.01, 's'], ['wordGap', 'Pause between words', 0, 0.8, 0.01, 's'],
    ['overlap', 'Letters overlap (fluent hand)', 0, 0.7, 0.05], ['easing', 'Each stroke moves', 'select', easingOptions],
  ]],
  ['Inside each paragraph', [
    ['sentencePause', 'Pen rests after a full stop', 0, 2, 0.05, 's'], ['commaPause', 'Pen rests after a comma', 0, 1, 0.02, 's'],
  ]],
  ['Title pauses', [
    ['titleHold', 'Title holds', 0, 8, 0.1, 's'], ['titleLeave', 'Title leaves', 'select', [{ value: 'unwrite', label: 'Unwritten (the pen goes back)' }, { value: 'erase', label: 'Rubbed out' }]], ['titleLeaveIn', 'Title leaves in', 0.1, 2, 0.05, 's'], ['afterTitle', 'Gap before the journal (below 0: overlaps)', -0.6, 3, 0.05, 's'],
  ]],
  ['Pen', [
    ['pressure', 'Pressure', 0, 1, 0.05], ['taper', 'Taper at stroke ends', 0, 0.5, 0.01], ['variation', 'Letter-to-letter variation', 0, 3, 0.1],
    ['slant', 'Slant wander', 0, 15, 0.5, '°'], ['boil', 'Wobble', 0, 3, 0.1], ['bleed', 'Ink bleed (journal)', 0, 2, 0.05], ['ink', 'Ink colour', 'color'],
  ]],
  ['Snow leopard (easter egg)', [
    ['peek', 'Peeks up behind “snow leopards”', 'check'], ['peekSize', 'Size (× the word)', 0.6, 2.5, 0.05, '×'],
    ['peekHold', 'Stays for', 0.1, 2, 0.05, 's'], ['peekInk', 'Ink strength', 0.2, 1, 0.05],
  ]],
  ['The eraser', [
    ['eraseSeconds', 'Rubs the page out in', 0.15, 3, 0.05, 's'], ['afterErase', 'Pause before the map', 0, 3, 0.05, 's'],
  ]],
  ['Camera & paper', [
    ['camera', 'Journal camera (tuned on spike/journal-camera.html)', 'check'], ['drift', 'Camera drift (title; the page too when the journal camera is off)', 0, 3, 0.1], ['push', 'Lean-in (journal camera off)', 1, 1.2, 0.005, '×'], ['vignette', 'Vignette', 0, 0.6, 0.01],
  ]],
  ['The map arriving', [
    ['flyFrom', 'Starts at size', 0.1, 1, 0.01, '×'], ['flyTilt', 'Tilt', 0, 50, 1, '°'], ['flySeconds', 'Fly-in time', 0.6, 8, 0.1, 's']
  ], 'site'],
];

const CSS = `
.ovt { position: fixed; right: 14px; top: 14px; z-index: 5000; width: 320px; max-height: calc(100vh - 28px); overflow: auto; background: rgb(255 255 255 / .95);
  border: 1px solid rgb(0 0 0 / .12); border-radius: 10px; box-shadow: 0 6px 24px rgb(0 0 0 / .14); font: 12px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif; color: #2b2d33; }
.ovt.docked { right: 0; top: 0; bottom: 0; max-height: none; width: var(--ovt-w, 340px); box-sizing: border-box; border-radius: 0; border-width: 0 0 0 1px; box-shadow: none; }
.ovt.min { width: auto; } .ovt.min .ovt-body { display: none; }
.ovt-head { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 6px; padding: 8px 12px; background: #fff; border-bottom: 1px solid rgb(0 0 0 / .08); font-weight: 600; }
.ovt-head span { flex: 1; }
.ovt button { font: inherit; padding: 4px 8px; border: 1px solid rgb(0 0 0 / .15); border-radius: 6px; background: #fff; cursor: pointer; }
.ovt button:hover { background: #f3f3f3; } .ovt-body { padding: 0 12px 14px; }
.ovt-play { position: sticky; top: 41px; z-index: 1; background: #fff; padding: 6px 0 8px; border-bottom: 1px solid rgb(0 0 0 / .06); }
.ovt h4 { margin: 14px 0 4px; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #7a7d85; }
.ovt label { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 2px 8px; margin: 6px 0; }
.ovt label input[type=range] { grid-column: 1 / -1; width: 100%; margin: 0; }
.ovt output { text-align: right; color: #7a7d85; font-variant-numeric: tabular-nums; }
.ovt output small { color: #0b6b78; margin-left: 6px; font-size: 11px; }
.ovt select { grid-column: 1 / -1; font: inherit; padding: 3px; }
.ovt input[type=color] { width: 54px; height: 22px; padding: 0; border: 0; background: none; }
.ovt label.ovt-check { display: flex; gap: 6px; }
.ovt-row { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0; align-items: center; }
.ovt-scrub { width: 100%; } .ovt-time { font-variant-numeric: tabular-nums; color: #555; margin-left: auto; }
.ovt a { color: #0b6b78; }
.ovt h4 .ovt-from { float: right; padding: 0 7px; font-size: 10px; line-height: 16px; margin-top: -2px; color: #0b6b78; }
`;

export async function mountTune(ov, { docked = false, studio = false } = {}) {
  const fonts = await fetch(new URL('index.json', HAND_FONTS)).then((r) => r.json());
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const el = document.createElement('div'); el.className = `ovt${docked ? ' docked' : ''}`;
  const fmt = (v, unit = '') => `${+(+v).toFixed(3)}${unit}`;
  const field = ([key, label, a, b, step, unit, pace]) => {
    if (a === 'font') return `<label>${label}<select data-k="${key}">${fonts.map((f) => `<option value="${f.slug}">${f.name}</option>`).join('')}</select></label>`;
    if (a === 'color') return `<label>${label}<input type="color" data-k="${key}"></label>`;
    if (a === 'check') return `<label class="ovt-check"><input type="checkbox" data-k="${key}"> ${label}</label>`;
    if (a === 'select') return `<label>${label}<select data-k="${key}">${b.map((o) => `<option value="${o.value}">${o.label}</option>`).join('')}</select></label>`;
    return `<label>${label}<output data-o="${key}"${pace ? ` data-pace="${pace}"` : ''}></output><input type="range" data-k="${key}" min="${a}" max="${b}" step="${step}" data-u="${unit || ''}"></label>`;
  };
  const here = studio ? '../' : './';
  // one section per journal paragraph: how fast it's written, how long the pen rests after it
  const esc = (x) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const paraGroups = ov.paragraphs.map((text, i, all) => {
    const n = i + 1, last = n === all.length;
    const words = text.split(/\s+/), start = words.slice(0, 5).join(' '), end = words.slice(-3).join(' ');
    return [`¶${n} · “${esc(start)}${words.length > 5 ? '…' : ''}”`, [
      [`speed${n}`, 'Writing speed', 0.3, 3, 0.05, '×', `p${n}`],
      [`after${n}`, last ? `Hold on “…${esc(end)}” (then the eraser)` : `Pause after “…${esc(end)}”`, 0, 8, 0.1, 's'],
    ], null, `p${n}`];
  });
  const groups = [];
  for (const g of GROUPS) { groups.push(g); if (g[0] === 'Inside each paragraph') groups.push(...paraGroups); }
  el.innerHTML = `<div class="ovt-head"><span>${studio ? 'Writing studio' : 'Overture'}</span><button data-a="copy" title="Copy the changed settings">Copy settings</button>${docked ? '' : '<button data-a="min" title="Fold">–</button>'}</div>
  <div class="ovt-body">
    <div class="ovt-play">
      <div class="ovt-row"><button data-a="play">Pause</button><button data-a="replay">Replay</button><span class="ovt-time"></span></div>
      <input class="ovt-scrub" type="range" min="0" step="0.01">
      <div class="ovt-row"><button data-j="drop">Ink drop</button><button data-j="title">Title</button><button data-j="page">Journal</button><button data-j="peek">Leopard</button><button data-j="end">Ending</button><button data-j="erase">Eraser</button>${studio ? '' : '<button data-j="map">Map →</button>'}</div>
      ${studio ? '' : '<label class="ovt-check"><input type="checkbox" data-a="stop"> Stop on the last line (don’t go to the map)</label>'}
    </div>
    ${groups.filter(([, , only]) => !(studio && only === 'site')).map(([h, fs, , jump]) => `<h4>${h}${jump ? ` <button class="ovt-from" data-j="${jump}" title="Play from here">▶</button>` : ''}</h4>${fs.map(field).join('')}`).join('')}
    <div class="ovt-row" style="margin-top:14px"><button data-a="reset">Reset to defaults</button>
      <a href="${here}${studio ? '?tune' : 'spike/writing.html'}">${studio ? 'Play the real overture →' : 'Writing studio →'}</a> · <a href="${here}spike/fonts.html">All fonts</a></div>
  </div>`;
  document.body.append(el);
  // the panel is a tool on top of the page: its clicks and keys must not reach the page
  for (const ev of ['pointerdown', 'keydown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());

  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
  const changed = (S) => Object.fromEntries(Object.entries(S).filter(([k, v]) => k in OVERTURE_DEFAULTS && OVERTURE_DEFAULTS[k] !== v));
  const showValue = (o, v) => {
    const i = el.querySelector(`[data-k="${o.dataset.o}"]`);
    o.textContent = fmt(v, i.dataset.u);
    const pace = o.dataset.pace && ov.pace?.[o.dataset.pace];
    if (pace) o.append(Object.assign(document.createElement('small'), { textContent: o.dataset.pace.startsWith('p') ? `takes ${pace.toFixed(1)} s` : `≈ ${pace.toFixed(1)} letters/s` }));
  };
  const sync = () => {
    const S = ov.settings;
    el.querySelectorAll('[data-k]').forEach((i) => { if (i.type === 'checkbox') i.checked = !!S[i.dataset.k]; else i.value = S[i.dataset.k]; });
    el.querySelectorAll('[data-o]').forEach((o) => showValue(o, S[o.dataset.o]));
  };
  sync();

  let pending = {}, timer = 0;
  const apply = () => {
    const next = pending; pending = {};
    const keep = ov.t;
    ov.set(next).then(() => { if (!ov.released) ov.seek(keep); sync(); });
    try { localStorage.setItem(KEY, JSON.stringify(changed({ ...OVERTURE_DEFAULTS, ...saved(), ...next }))); } catch {}
  };
  el.addEventListener('input', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const v = e.target.type === 'range' ? +e.target.value : e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    pending[k] = v;
    const o = el.querySelector(`[data-o="${k}"]`); if (o) showValue(o, v);
    clearTimeout(timer); timer = setTimeout(apply, e.target.type === 'range' ? 180 : 0);
  });

  const scrub = el.querySelector('.ovt-scrub'), time = el.querySelector('.ovt-time'), playBtn = el.querySelector('[data-a="play"]');
  let scrubbing = false;
  scrub.addEventListener('input', () => { scrubbing = true; ov.pause(); ov.seek(+scrub.value); });
  scrub.addEventListener('change', () => { scrubbing = false; });
  el.addEventListener('click', (e) => {
    const a = e.target.dataset.a, j = e.target.dataset.j, s = ov.schedule;
    if (a === 'min') el.classList.toggle('min');
    if (a === 'play') ov.playing ? ov.pause() : ov.play();
    if (a === 'replay') { if (ov.released) location.reload(); else { ov.seek(0); ov.play(); } }
    if (a === 'stop') ov.stopAtEnd = e.target.checked;
    if (a === 'copy') {
      const txt = JSON.stringify(changed(ov.settings), null, 1);
      navigator.clipboard?.writeText(txt).then(() => { e.target.textContent = 'Copied ✓'; setTimeout(() => { e.target.textContent = 'Copy settings'; }, 1500); });
    }
    if (a === 'reset') { try { localStorage.removeItem(KEY); } catch {} location.reload(); }
    if (j && !ov.released) {
      const pn = /^p(\d)$/.exec(j);
      const at = pn ? s.paraAt[pn[1] - 1] - 0.4 : { peek: (s.peekAt ?? s.pageAt) - 1.5, drop: 0, title: Math.max(0, s.titleAt - 0.3), page: s.pageAt - 0.3, end: s.endAt - 1.2, erase: s.eraseAt - 1, map: s.handoff - 0.01 }[j];
      ov.seek(at); ov.play();
    }
  });

  (function loop() {
    const s = ov.schedule;
    if (s) {
      scrub.max = s.handoff.toFixed(2);
      if (!scrubbing) scrub.value = Math.min(ov.t, s.handoff);
      time.textContent = `${ov.t.toFixed(1)} s / ${s.handoff.toFixed(1)} s${ov.released ? ' · map' : ''}`;
      playBtn.textContent = ov.playing ? 'Pause' : 'Play';
    }
    requestAnimationFrame(loop);
  })();
  return el;
}
