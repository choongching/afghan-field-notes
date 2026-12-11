// End-to-end checks for the flat map (flat.html; the 3D front page has walk-3d.mjs), driven over the DevTools protocol with REAL mouse/key input (Input.dispatch*),
// so :hover, Leaflet clicks and double clicks behave as for a person. Prints PASS/FAIL per check + info lines
// (frame pacing, tile requests, long tasks); exits 1 if anything failed.
//
//   node e2e.mjs map        the map without the intro (?nooverture): opening → finished map → zoom area → zoom → photos
//   node e2e.mjs overture   the intro: ink drop → Skip appears → title unwritten → journal → hover + click Skip →
//                           the usual hand-off (fly-in + drawing) → finished map → zoom area → zoom → photos
//   node e2e.mjs full       the whole story without Skip (~85 s): reaches the hand-off on its own → finished map
//
// env: BASE=http://127.0.0.1:5178/ (default http://localhost:5173/flat.html) · DPR=2 (retina path: other tile zooms)
//      SHOTS=<dir> (save screenshots there) · Q='&x=1' (extra query)
// Serve with scripts/serve.py, not `python3 -m http.server`: its accept queue of 5 resets connections on the
// burst of tile requests at the 3× zoom (ERR_CONNECTION_RESET — a test-server artefact, not a site bug).
// Strict: any failed request fails the run, except the optional check-in feed (latest.json 404 = no check-in yet).
// Run one at a time: parallel headless Chromes starve each other and the frame pacing numbers mean nothing.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const which = process.argv[2] || 'map';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9900 + Math.floor(Math.random() * 90);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1440,860', `--force-device-scale-factor=${process.env.DPR || 1}`, `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/e2e-${port}`, 'about:blank'], { stdio: 'ignore' });
let tabs; for (let i = 0; i < 40 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
const OPTIONAL = /\/checkin\/latest\.json/; // the check-in feed is 404 until the first check-in
let id = 0, tileReqs = 0; const pend = new Map(), errors = [], failed = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) return pend.get(d.id)?.(d);
  const p = d.params;
  if (d.method === 'Runtime.exceptionThrown') errors.push(`exception: ${p.exceptionDetails.exception?.description || p.exceptionDetails.text}`);
  if (d.method === 'Runtime.consoleAPICalled' && /error/.test(p.type)) errors.push(`console.${p.type}: ${p.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (d.method === 'Log.entryAdded' && p.entry.level === 'error' && !OPTIONAL.test(`${p.entry.text} ${p.entry.url}`)) errors.push(`log: ${p.entry.text} ${p.entry.url || ''}`);
  if (d.method === 'Network.requestWillBeSent' && /\/tiles\/t\d\//.test(p.request.url)) tileReqs++;
  if (d.method === 'Network.loadingFailed' && !p.canceled) failed.push(`${p.errorText} ${p.requestId}`);
  if (d.method === 'Network.responseReceived' && p.response.status >= 400 && !OPTIONAL.test(p.response.url)) failed.push(`${p.response.status} ${p.response.url}`);
};
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
const mouse = async (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
const move = (x, y) => mouse('mouseMoved', x, y, { button: 'none' });
const click = async (x, y) => { await move(x, y); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); };
const key = async (k, code = 27) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code }); };
const shot = async (name) => { if (process.env.SHOTS) fs.writeFileSync(`${process.env.SHOTS}/e2e-${which}-${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
const results = []; const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info !== '' ? `  — ${typeof info === 'string' ? info : JSON.stringify(info)}` : ''}`); };
const waitFor = async (expr, ms, step = 200) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr).catch(() => false)) return Date.now() - t; await sleep(step); } return -1; };
// frame pacing over a window: rAF intervals → fps, 95th percentile and worst frame (ms). Headless without a GPU:
// compare runs against each other (before/after), not against 60 fps. DPR 2 runs at ~11 fps here — that's the box.
const fps = (ms) => ev(`new Promise((res) => { const d = []; let last = performance.now(); const end = last + ${ms};
  const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else { d.sort((a, b) => a - b); res({ fps: Math.round(1000 / (d.reduce((a, b) => a + b, 0) / d.length)), p95: Math.round(d[Math.floor(d.length * .95)]), worst: Math.round(d.at(-1)), frames: d.length }); } };
  requestAnimationFrame(f); })`);

await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Log.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lt = 0; window.__ltN = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lt += e.duration - 50; window.__ltN++; } }).observe({ type: 'longtask', buffered: true });
  window.__csp = []; addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));` });

const base = process.env.BASE || 'http://localhost:5173/flat.html';
const url = `${base}${base.includes('?') ? '&' : '?'}e2e=${Date.now()}${which === 'map' ? '&nooverture' : ''}${process.env.Q || ''}`;
const t0 = Date.now();
await send('Page.navigate', { url });

// the finished sheet: every piece is there and the opening let go of everything
async function checkFinishedMap(label) {
  const st = await ev(`(() => ({ cls: document.documentElement.className, labels: document.querySelectorAll('.lbl').length,
    piles: document.querySelectorAll('.ps').length, diamonds: document.querySelectorAll('.ps-stop').length,
    t0: getComputedStyle(document.querySelector('.tier-t0') || document.body).opacity,
    tiles: (() => { const real = [...document.querySelectorAll('.tier-t0 img.leaflet-tile')].filter((i) => !i.src.startsWith('data:'));
      return { real: real.length, loaded: real.filter((i) => i.complete && i.naturalWidth > 1).length }; })(),
    canvas: !!document.querySelector('.opening-canvas'), ovHidden: document.getElementById('overture')?.hidden ?? null,
    title: document.querySelector('.tb-title')?.textContent, tbDate: !!document.querySelector('.tb-date'), titleOp: getComputedStyle(document.getElementById('titleBlock')).opacity,
    almanac: document.querySelector('.fc-alm')?.textContent.replace(/\\s+/g, ' ').slice(0, 60), seals: [...document.querySelectorAll('.fc-seal')].map((e) => +getComputedStyle(e.parentElement.closest('.fc > *') || e).opacity),
    sealLine: document.querySelector('.fc-seal-line')?.textContent,
    zoom: __map.getZoom(), min: __map.getMinZoom(), mapT: getComputedStyle(document.getElementById('map')).transform }))()`);
  const pj = await ev(`fetch('./data/photos.json').then(r => r.json()).then(j => j.stacks.filter(s => s.precision !== 'hidden').length)`);
  check(`${label}: opening finished (no opening/op-drawing class, canvas gone)`, !/opening|op-drawing/.test(st.cls) && !st.canvas, st.cls);
  // every real (listed) t0 tile in view has loaded; blank slots are the EMPTY image and cost no request
  check(`${label}: base tiles shown`, +st.t0 === 1 && st.tiles.real > 0 && st.tiles.loaded === st.tiles.real, `opacity ${st.t0}, ${st.tiles.loaded}/${st.tiles.real} tiles loaded`);
  check(`${label}: map not left transformed (fly-in finished)`, st.mapT === 'none', st.mapT);
  check(`${label}: lettering present`, st.labels > 40, `${st.labels} labels`);
  check(`${label}: every photo stack + diamond present`, st.piles === pj && st.diamonds === pj, `${st.piles} piles / ${st.diamonds} diamonds / ${pj} in photos.json`);
  check(`${label}: title block shown, no green date line`, st.title === 'AFGHANISTAN' && !st.tbDate && +st.titleOp > 0.9, `opacity ${st.titleOp}`);
  // the frame controls (js/map/frame-controls.js): three seals settled in, Kabul time beside the sun, the today note in its slip
  check(`${label}: frame controls shown (seals, Kabul time, today note)`, st.seals.length >= 2 && st.seals.every((o) => o > 0.9) && /\d:\d\d/.test(st.sealLine) && /KABUL TIME/i.test(st.almanac), { seals: st.seals, line: st.sealLine, almanac: st.almanac });
  check(`${label}: at the whole-map view`, Math.abs(st.zoom - st.min) < 0.02, `zoom ${st.zoom.toFixed(3)}`);
  if (st.ovHidden !== null) check(`${label}: overture gone`, st.ovHidden === true);
}

// the zoom area (lens/magnifier/click only around the country), the two-state zoom, and a photo pile
async function checkInteraction() {
  const { cx, cy, w, h } = await ev(`(() => { const r = document.getElementById('map').getBoundingClientRect(); return { cx: Math.round(r.width / 2), cy: Math.round(r.height / 2), w: r.width, h: r.height }; })()`);
  const state = `({ out: document.getElementById('map').classList.contains('out-of-area'), lens: document.getElementById('lens').classList.contains('on'), cur: getComputedStyle(document.getElementById('map')).cursor.slice(0, 12) })`;
  // near the middle of home is inside Afghanistan — take a spot there with no photo pile on it (the lens hides over piles)
  const spots = [[-40, 10], [-200, 140], [150, 160], [-320, 40], [60, 260]].map(([dx, dy]) => [cx + dx, cy + dy]);
  const [ix, iy] = await ev(`(() => { for (const [x, y] of ${JSON.stringify(spots)}) { const el = document.elementFromPoint(x, y); if (el && !el.closest('.ps, .ps-pile, .ps-stop, .pp-lead')) return [x, y]; } return [${cx}, ${cy}]; })()`);
  await move(ix, iy); await sleep(400);
  const inside = await ev(state);
  check('zoom area: inside the country → lens on, magnifier cursor', !inside.out && inside.lens && inside.cur.startsWith('url('), inside);
  // empty paper: home leans in on the north-east (js/map/home-view.js), so try the corners for one off the country
  let outside = null, far = null;
  for (const [x, y] of [[60, h - 120], [w - 150, h - 150], [w - 150, 170], [60, 220]]) {
    await move(x, y); await sleep(400);
    outside = await ev(state); far = [x, y];
    if (outside.out) break;
  }
  check('zoom area: far margin → no lens, plain cursor', outside.out && !outside.lens && outside.cur === 'default', { ...outside, at: far });
  await click(...far); await sleep(900);
  const zOut = await ev('__map.getZoom() - __map.getMinZoom()');
  check('zoom area: click outside does not zoom', Math.abs(zOut) < 0.02);
  const cost = await ev(`(() => { const m = document.getElementById('map'); const t = performance.now(); for (let i = 0; i < 500; i++) m.dispatchEvent(new PointerEvent('pointermove', { clientX: 200 + (i % 50) * 20, clientY: 150 + (i % 25) * 20, pointerType: 'mouse', bubbles: true })); return +((performance.now() - t) / 500).toFixed(3); })()`);
  check('zoom area: hit test is cheap per pointer move', cost < 1, `${cost} ms/move`);
  await click(cx - 40, cy + 10); await sleep(1600);
  const zIn = await ev('[__map.getZoom() - __map.getMaxZoom(), document.documentElement.classList.contains("zoomed")]');
  check('zoom: click inside leans in to 3×', Math.abs(zIn[0]) < 0.02 && zIn[1]);
  await shot('zoomed');
  await move(cx + 30, cy + 30); await sleep(300);
  check('zoom: lens hidden when zoomed', !(await ev(`document.getElementById('lens').classList.contains('on')`)));
  await sleep(800); // past the 700 ms guard after a lean-in
  // double-click bare paper: the first spot near the middle with no print, pile or diamond under it (a new stop can land anywhere)
  const [dx, dy] = await ev(`(() => { for (const [x, y] of [[30, 30], [-60, 80], [80, -70], [-90, -60], [120, 100], [-140, 20], [0, 150], [160, -20]]) {
    const el = document.elementFromPoint(${cx} + x, ${cy} + y); if (el && !el.closest('.ps, .ui, .fc')) return [${cx} + x, ${cy} + y]; } return [${cx} + 30, ${cy} + 30]; })()`);
  await mouse('mousePressed', dx, dy); await mouse('mouseReleased', dx, dy);
  await mouse('mousePressed', dx, dy, { clickCount: 2 }); await mouse('mouseReleased', dx, dy, { clickCount: 2 });
  await sleep(1600);
  check('zoom: double click steps back to the whole map', Math.abs(await ev('__map.getZoom() - __map.getMinZoom()')) < 0.02);
  const pile = await ev(`(() => { const r = [...document.querySelectorAll('.ps')].find((p) => p.querySelectorAll('.pp').length > 1).querySelector('.ps-pile').getBoundingClientRect(); /* ≥ 2 prints: the lightbox steps → */ return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
  await click(pile[0], pile[1]); await sleep(2200);
  check('photos: clicking a pile opens it', (await ev(`document.querySelectorAll('.ps.open').length`)) === 1);
  await shot('pile-open');
  // the trip: the frame's top tablet reads ‹ ◆ Place ▾ › at 3× (js/map/frame-controls.js), naming the open stack
  const bar = await ev(`({ op: +getComputedStyle(document.querySelector('.fc-top .f-zoom')).opacity, name: document.querySelector('.fc-top .fc-name')?.textContent, open: document.querySelector('.ps.open .ps-count')?.textContent })`);
  check('trip tablet: shown at 3×, names the open stack', bar.op > 0.9 && bar.open?.startsWith(`${bar.name} ×`), bar);
  // held up close: a row of prints — the first photo has no peek on its left; → steps; Esc puts it down (the pile stays open)
  const pr = await ev(`(() => { const r = document.querySelector('.ps.open .pp[data-i="0"]').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
  await click(pr[0], pr[1]); await sleep(900);
  const lb = await ev(`({ open: !document.querySelector('.pp-lightbox').hidden, label: document.querySelector('.pp-lightbox').getAttribute('aria-label'), peeks: [...document.querySelectorAll('.pp-print.peek')].map((f) => +f.dataset.k) })`);
  check('lightbox: a print held up, nothing peeks left of the first', lb.open && / photo 1 of /.test(lb.label) && lb.peeks.every((k) => k > 0), lb);
  await shot('lightbox');
  await key('ArrowRight', 39); await sleep(800);
  check('lightbox: → slides the next print in', / photo 2 of /.test(await ev(`document.querySelector('.pp-lightbox').getAttribute('aria-label')`)));
  await key('Escape'); await sleep(600);
  check('lightbox: Esc puts it down, the pile stays open', await ev(`document.querySelector('.pp-lightbox').hidden && document.querySelectorAll('.ps.open').length === 1`));
  // the tablet's › glides to the next stop and deals its pile out, still at 3×
  const before = await ev(`document.querySelector('.ps.open .ps-count').textContent`);
  const nx = await ev(`(() => { const r = document.querySelector('.fc-top .fc-next').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
  await click(nx[0], nx[1]); await sleep(2200);
  const after = await ev(`({ open: document.querySelector('.ps.open .ps-count')?.textContent, name: document.querySelector('.fc-top .fc-name').textContent, z: __map.getZoom() - __map.getMaxZoom() })`);
  check('trip tablet: › opens the next stack without zooming out', after.open && after.open !== before && after.open.startsWith(`${after.name} ×`) && Math.abs(after.z) < 0.02, { before, ...after });
  await key('Escape'); await sleep(1200);
  check('photos: Esc gathers the pile', (await ev(`document.querySelectorAll('.ps.open').length`)) === 0);
}

async function finish() {
  const misc = await ev(`({ lt: Math.round(window.__lt), ltN: window.__ltN, csp: window.__csp, heap: Math.round(performance.memory?.usedJSHeapSize / 1e6) })`);
  check('no CSP violations', misc.csp.length === 0, misc.csp.join('; '));
  check('no page errors or exceptions', errors.length === 0, errors.slice(0, 5).join(' | '));
  check('no failed requests (blank tiles must not be requested at all)', failed.length === 0, failed.slice(0, 5).join(' | '));
  const blank = await ev(`[...document.querySelectorAll('.leaflet-tile-pane img.leaflet-tile')].filter((i) => i.src.startsWith('data:')).length`);
  console.log(`info: tile requests ${tileReqs}, blank tiles shown without a request (in the DOM now) ${blank}, devicePixelRatio ${await ev('devicePixelRatio')}`);
  console.log(`info: long tasks ${misc.ltN} (blocking ${misc.lt} ms total), JS heap ${misc.heap} MB, run ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const bad = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - bad}/${results.length} passed`);
  chrome.kill(); setTimeout(() => process.exit(bad ? 1 : 0), 500);
}

if (which === 'map') {
  const tPlay = await waitFor(`document.documentElement.classList.contains('op-play')`, 15000);
  check('map: opening starts', tPlay >= 0, `${((Date.now() - t0) / 1000).toFixed(1)} s after navigation`);
  console.log('info: drawing frame pacing', await fps(3000));
  const tDone = await waitFor(`!/opening/.test(document.documentElement.className)`, 20000);
  check('map: opening completes', tDone >= 0, `${((Date.now() - t0) / 1000).toFixed(1)} s after navigation`);
  await sleep(1500); await shot('finished');
  await checkFinishedMap('map');
  await checkInteraction();
  await finish();
} else if (which === 'overture') {
  const tOv = await waitFor(`window.__overture && __overture.playing`, 15000);
  check('overture: plays', tOv >= 0, `${((Date.now() - t0) / 1000).toFixed(1)} s after navigation`);
  const tBtn = await waitFor(`document.getElementById('ovSkip').classList.contains('on')`, 8000, 100);
  const ovT = await ev('__overture.t');
  check('skip: button appears after the ink drop', tBtn >= 0 && ovT >= (await ev('__overture.schedule.dropDur')), `at overture t=${ovT.toFixed(2)} s`);
  console.log('info: title writing frame pacing', await fps(2000));
  // the title leaves without a fade: unwritten (the pen runs back, the default) or rubbed out — opacity stays 1, no blur;
  // mid-exit some ink is gone and some is left
  const leave = await ev('__overture.settings.titleLeave');
  const ink = `(() => { const c = document.querySelector('.ov-title-ink'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 100) n++; return n; })()`;
  await waitFor(`__overture.t > __overture.schedule.titleDone + 0.3 && __overture.t < __overture.schedule.exitAt`, 8000, 30);
  const full = await ev(ink);
  await waitFor(`__overture.t > __overture.schedule.exitAt + 0.15`, 8000, 30);
  const rub = await ev(`(() => { const t = document.querySelector('.ov-title'); return { op: getComputedStyle(t).opacity, erasing: t.classList.contains('erasing'), filter: t.style.filter }; })()`);
  const midInk = leave === 'erase' ? null : await ev(ink);
  check(`title: leaves ${leave === 'erase' ? 'rubbed out by the eraser' : 'unwritten by the pen'}, not faded`,
    +rub.op === 1 && !rub.filter && (leave === 'erase' ? rub.erasing : midInk > 0 && midInk < full * 0.9), { ...rub, leave, full, mid: midInk });
  await shot('title-rubbing');
  await waitFor(`__overture.t > __overture.schedule.pageAt + 2`, 8000, 100);
  console.log('info: journal writing frame pacing', await fps(3000));
  await shot('journal');
  const b = await ev(`(() => { const r = document.getElementById('ovSkip').getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; })()`);
  await move(b[0], b[1]); await sleep(400);
  check('skip: hatching shows on hover', +(await ev(`getComputedStyle(document.querySelector('.ov-skip-frame .hatch')).opacity`)) > 0.9);
  await shot('skip-hover');
  const tClick = Date.now();
  await click(b[0], b[1]); await sleep(300);
  const mid = await ev(`({ cam: getComputedStyle(document.querySelector('.ov-cam')).opacity, btn: document.getElementById('ovSkip').classList.contains('on') })`);
  check('skip: writing fading out, button leaving', +mid.cam < 1 && !mid.btn, mid);
  const tHand = await waitFor(`__overture.released && document.documentElement.classList.contains('op-play')`, 10000, 50);
  check('skip: map fly-in + drawing starts (the usual hand-off)', tHand >= 0, `${((Date.now() - tClick) / 1000).toFixed(2)} s after click`);
  await sleep(1200); await shot('after-skip');
  console.log('info: fly-in + drawing frame pacing', await fps(2500));
  const tDone = await waitFor(`!/opening/.test(document.documentElement.className) && document.getElementById('overture').hidden`, 20000);
  check('skip: opening completes', tDone >= 0, `${((Date.now() - tClick) / 1000).toFixed(1)} s after click`);
  await sleep(1500); await shot('finished');
  await checkFinishedMap('after skip');
  await checkInteraction();
  await finish();
} else if (which === 'full') {
  await waitFor(`window.__overture && __overture.playing`, 15000);
  const hand = await ev('__overture.schedule.handoff');
  console.log(`info: story hand-off at t=${hand.toFixed(1)} s — waiting it out`);
  const tH = await waitFor(`__overture.released`, (hand + 20) * 1000, 500);
  check('full story: reaches the hand-off on its own', tH >= 0, `${((Date.now() - t0) / 1000).toFixed(1)} s after navigation`);
  check('full story: Skip button gone by then', await ev(`!document.getElementById('ovSkip').classList.contains('on')`));
  const tDone = await waitFor(`!/opening/.test(document.documentElement.className) && document.getElementById('overture').hidden`, 25000);
  check('full story: map opening completes', tDone >= 0);
  await sleep(1500); await shot('finished');
  await checkFinishedMap('full story');
  await finish();
} else {
  console.log('usage: node e2e.mjs map|overture|full'); chrome.kill(); process.exit(2);
}
