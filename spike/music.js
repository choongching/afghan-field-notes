// The site's version is js/music.js (+ css/music.css, wired in js/site.js) — this page stays the tuning bench.
// Background music spike: one looping track, a ♪ on/off switch, a soft fade-in when the map has finished drawing.
// The real site runs in the frame (overture → opening); this page watches its <html> classes to know the phase:
//   overture → drawing (html.op-play) → drawn (op-drawing gone: the lines are done) → settled (window.__map: all in).
// Default trigger: the map's own opening (the drawing) starts. Browsers only allow sound after the visitor has clicked/tapped/pressed a key on the page (sticky user activation,
// a click inside the frame counts too). So at the trigger: clicked already → the music fades in by itself;
// not yet → the ♪ switch invites ("music?") and one click fades it in.
// Sources: YouTube (must stay VISIBLE while it plays, ≥ 200 px tall, nothing on top — research/background-music.md)
// or a self-hosted file (<audio>, may play with just the switch showing). Settings persist; "Copy settings" = JSON.

const KEY = 'fieldnotes-music';
const BASE = { style: 'note', source: 'youtube', video: 'gsXmKcNalW4', file: '', trigger: 'drawing', load: 'early',
  fadeIn: 4, fadeOut: 1.5, vol: 35, start: 0, end: 0, pw: 356, ytHidden: true };
const STYLES = { note: 'Paper note', print: 'Photo print', pill: 'Ink pill' };
const TRIGGERS = { drawing: 'Map starts', drawn: 'Lines done', settled: 'All settled', press: 'Only on ♪' };
const VIEWPORTS = { desktop: '100%', tablet: '820px', phone: '390px' };
const RANK = { loading: 0, overture: 1, drawing: 2, drawn: 3, settled: 4 };

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
let o = { ...BASE, ...(saved.o || {}) };
if (!saved.o?.v2) { o.trigger = 'drawing'; o.v2 = true; } // the music now starts with the map's own opening (user, 2026-12-05)
if (!saved.o?.v4) { Object.assign(o, { video: 'gsXmKcNalW4', start: 0, end: 0, v3: true, v4: true }); } // the rubab track, from the start (user, 2026-12-05)
let vpMode = saved.vp in VIEWPORTS ? saved.vp : 'desktop';
let opening = saved.opening === 'map' ? 'map' : 'full';
let pretendNoClick = false; // test the "visitor hasn't clicked yet" path after you've used the panel
const save = () => localStorage.setItem(KEY, JSON.stringify({ o, vp: vpMode, opening }));

const $ = (id) => document.getElementById(id);
const vp = $('vp'), frame = $('site'), music = $('music'), toggle = $('mtoggle');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const activated = () => !pretendNoClick && (navigator.userActivation ? navigator.userActivation.hasBeenActive : true);

// ---------------- the frame: which phase is the site in? ----------------
let phase = 'loading', fired = false, poll = 0;
function readPhase() {
  const w = frame.contentWindow, d = frame.contentDocument;
  if (!d || !d.documentElement) return 'loading';
  if (w.__map) return 'settled';
  const c = d.documentElement.classList;
  if (c.contains('op-play')) return c.contains('op-drawing') ? 'drawing' : 'drawn';
  return 'overture';
}
function loadFrame() {
  stopNow();
  phase = 'loading'; fired = false;
  music.classList.remove('shown', 'invite');
  frame.src = `../index.html${opening === 'map' ? '?nooverture' : ''}`;
}
frame.addEventListener('load', () => {
  clearInterval(poll);
  poll = setInterval(() => {
    const p = readPhase();
    if (p !== phase) { phase = p; onPhase(); }
    status();
  }, 150);
});
function onPhase() {
  const r = RANK[phase];
  if (r >= RANK.overture && o.load === 'early') src().prepare(); // loads during the overture: ready when the map starts
  if (fired) return;
  const due = o.trigger === 'press' ? RANK.drawn : RANK[o.trigger];
  if (r < due) return;
  fired = true;
  music.classList.add('shown'); // the switch settles onto the finished sheet
  if (o.trigger === 'press') return;
  if (activated()) turnOn(); else music.classList.add('invite');
}

// ---------------- sources ----------------
let fade = 0; // current fade token
const ease = (p) => p * p; // closer to how loudness is heard than a straight line
function ramp(from, to, secs, set) {
  const token = ++fade, t0 = performance.now();
  return new Promise((done) => {
    const step = () => {
      if (token !== fade) return done(false);
      const p = Math.min(1, (performance.now() - t0) / (secs * 1000));
      set(from + (to - from) * (to > from ? ease(p) : 1 - ease(1 - p)));
      if (p < 1) setTimeout(step, 40); else done(true); // timers, not rAF: keeps fading in a background tab
    };
    step();
  });
}

const yt = {
  player: null, ready: null, vol: 0, state: -1, timer: 0, lastT: 0, lastMove: 0, recovering: false, tries: [],
  api() {
    if (window.YT?.Player) return Promise.resolve();
    return (this._api ??= new Promise((ok) => {
      window.onYouTubeIframeAPIReady = ok;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.append(s);
    }));
  },
  prepare() {
    return (this.ready ??= this.api().then(() => new Promise((ok) => {
      this.player = new YT.Player('yt', {
        host: 'https://www.youtube-nocookie.com', videoId: o.video, width: '100%', height: '100%',
        playerVars: { start: o.start, playsinline: 1, rel: 0, controls: 1 },
        events: {
          onReady: () => { this.player.setVolume(0); ok(); },
          onStateChange: (e) => {
            this.state = e.data;
            if (e.data === YT.PlayerState.ENDED) { this.lastT = o.start; this.player.seekTo(o.start, true); this.player.playVideo(); } // loop
            // paused from YouTube's own controls → the switch follows
            if (e.data === YT.PlayerState.PAUSED && isOn && !stopping && !this.recovering) { isOn = false; paint(); }
            if (e.data === YT.PlayerState.PLAYING && !isOn) { isOn = true; paint(); }
          },
          onError: (e) => {
            console.warn('[music] YouTube error', e.data);
            // 2 / 100 / 101 / 150 = bad id, gone, embedding refused: no point retrying. Anything else (5 = player hiccup) → recover
            if (isOn && ![2, 100, 101, 150].includes(e.data)) this.recover(`error ${e.data}`);
          },
        },
      });
    })));
  },
  async play() {
    await this.prepare();
    clearInterval(this.timer);
    this.lastMove = performance.now();
    this.timer = setInterval(() => this.watch(), 250);
    const t = this.player.getCurrentTime();
    if (t < o.start || (o.end > o.start && t >= o.end)) this.player.seekTo(o.start, true);
    this.player.setVolume(0); this.player.playVideo();
    // a cold load buffers for a while first: wait for PLAYING (up to 12 s); give up early only if after 3 s it never
    // even started buffering — that is the browser refusing sound (no click yet)
    const S = YT.PlayerState, t0 = performance.now();
    for (let st; (st = this.player.getPlayerState()) !== S.PLAYING; ) {
      const t = performance.now() - t0;
      if (t > 12000 || (t > 3000 && st !== S.BUFFERING)) return false;
      await sleep(50);
    }
    this.lastT = this.player.getCurrentTime(); this.lastMove = performance.now(); this.live = true; // the watchdog starts now
    return true;
  },
  // every 250 ms while on: loop the start…end stretch, and notice a stall — time not moving for 6 s while it should be
  // playing (stuck buffering, or dropped back to "unstarted" after an error) → recover
  watch() {
    const p = this.player; if (!p?.getCurrentTime || !this.live || !isOn || this.recovering || stopping) return;
    const t = p.getCurrentTime(), now = performance.now();
    if (o.end > o.start && t >= o.end) { p.seekTo(o.start, true); this.lastT = o.start; this.lastMove = now; return; }
    if (t > this.lastT + 0.05) { this.lastT = t; this.lastMove = now; return; } // only forward counts: a dead player reads 0
    if (now - this.lastMove > 6000) this.recover('stalled');
  },
  // a break becomes a short pause: reload the video where it was, then fade back in. First try reloads the video in the
  // same player; if that doesn't play within 5 s, build a fresh player. At most 4 tries a minute, then give up quietly
  // (the switch goes off and asks again).
  async recover(why) {
    if (this.recovering) return;
    const now = performance.now();
    this.tries = this.tries.filter((t) => now - t < 60000);
    if (this.tries.length >= 4) { console.warn('[music] giving up after 4 tries:', why); isOn = false; paint(); music.classList.add('invite'); return; }
    this.tries.push(now); this.recovering = true;
    const at = Math.max(o.start, this.lastT || 0);
    console.warn(`[music] ${why} at ${at.toFixed(1)} s → reloading`);
    ++fade; this.setVol(0);
    const playing = async (ms) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (this.player?.getPlayerState?.() === YT.PlayerState.PLAYING) return true; await sleep(100); } return false; };
    let ok = false;
    try {
      this.player.loadVideoById({ videoId: o.video, startSeconds: at });
      ok = await playing(5000); // usually back within a second
      if (!ok) { // the player itself is broken: a new one
        this.player.destroy(); this.player = null; this.ready = null;
        music.querySelector('.pwrap').innerHTML = '<div id="yt"></div>';
        await this.prepare(); this.player.seekTo(at, true); this.player.setVolume(0); this.player.playVideo();
        ok = await playing(10000);
      }
    } catch (err) { console.warn('[music] recover failed', err); }
    this.recovering = false; this.lastMove = performance.now();
    if (!isOn) { this.pause(); return; } // switched off meanwhile
    if (ok) ramp(0, o.vol, Math.min(2, o.fadeIn), (v) => this.setVol(v));
    else this.recover('still stuck');
  },
  setVol(v) { this.vol = v; this.player?.setVolume(Math.round(v)); },
  pause() { clearInterval(this.timer); this.live = false; this.player?.pauseVideo(); },
  reset() { this.pause(); this.player?.destroy(); this.player = null; this.ready = null; this.vol = 0; music.querySelector('.pwrap').innerHTML = '<div id="yt"></div>'; },
  get visible() { return !o.ytHidden; },
};
const file = {
  el: null, vol: 0,
  prepare() {
    if (!this.el && o.file) { this.el = new Audio(o.file); this.el.loop = true; this.el.preload = 'auto'; this.el.volume = 0; }
    return Promise.resolve();
  },
  async play() {
    this.prepare(); if (!this.el) return false;
    this.el.volume = 0;
    try { await this.el.play(); return true; } catch { return false; }
  },
  setVol(v) { this.vol = v; if (this.el) this.el.volume = Math.max(0, Math.min(1, v / 100)); },
  pause() { this.el?.pause(); },
  reset() { this.pause(); this.el = null; },
  visible: false, // a self-hosted file may play with only the switch showing
};
const src = () => (o.source === 'file' ? file : yt);
window.__music = { yt, file, o }; // for testing

// ---------------- on / off ----------------
let isOn = false, stopping = false;
function paint() {
  music.classList.toggle('on', isOn);
  music.classList.toggle('open', isOn && src().visible);
  toggle.setAttribute('aria-pressed', String(isOn));
  toggle.querySelector('.lbl').textContent = isOn ? 'Music on' : 'Music';
}
async function turnOn() {
  music.classList.remove('invite');
  isOn = true; paint(); // the player is visible before a note is heard
  const s = src();
  if (s.visible) await sleep(350);
  const ok = await s.play();
  if (!ok) { isOn = false; paint(); music.classList.add('invite'); return; }
  await ramp(s.vol || 0, o.vol, o.fadeIn, (v) => s.setVol(v));
}
async function turnOff() {
  const s = src();
  stopping = true; isOn = false; toggle.querySelector('.lbl').textContent = 'Music';
  music.classList.remove('on'); toggle.setAttribute('aria-pressed', 'false');
  const done = await ramp(s.vol, 0, o.fadeOut, (v) => s.setVol(v));
  if (done) { s.pause(); paint(); } // only tuck the player away once it is silent and paused
  stopping = false;
}
function stopNow() { ++fade; isOn = false; yt.pause(); file.pause(); paint(); }
toggle.addEventListener('click', () => (isOn ? turnOff() : turnOn()));

// ---------------- panel ----------------
const panel = $('panel');
function seg(key, opts, after) {
  const d = document.createElement('div'); d.className = 'seg';
  for (const [k, label] of Object.entries(opts)) {
    const v = k === 'true' ? true : k === 'false' ? false : k; // on/off segs hold booleans
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.classList.toggle('on', o[key] === v);
    b.onclick = () => { o[key] = v; save(); d.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); after?.(); apply(); };
    d.append(b);
  }
  return d;
}
function range(key, label, min, max, step, unit = '') {
  const r = document.createElement('div'); r.className = 'row';
  r.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}"><output></output>`;
  const [inp, out] = [r.querySelector('input'), r.querySelector('output')];
  const show = () => { out.textContent = unit === 'm:ss' ? mmss(o[key]) : `${o[key]}${unit}`; };
  inp.value = o[key]; show();
  inp.oninput = () => { o[key] = +inp.value; show(); save(); apply(); if (key === 'vol' && isOn) src().setVol(o.vol); };
  return r;
}
function text(key, label, ph, after) {
  const r = document.createElement('div'); r.className = 'row two';
  r.innerHTML = `<span>${label}</span><input type="text" placeholder="${ph}" spellcheck="false">`;
  const inp = r.querySelector('input'); inp.value = o[key];
  inp.onchange = () => { o[key] = inp.value.trim(); save(); after?.(); };
  return r;
}
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const h2 = (t) => Object.assign(document.createElement('h2'), { textContent: t });
const row = (label, el) => { const r = document.createElement('div'); r.className = 'row two'; r.append(Object.assign(document.createElement('span'), { textContent: label }), el); return r; };
const resetSource = () => { stopNow(); yt.reset(); file.reset(); };
const idFrom = (s) => (s.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/) || [, s])[1];

function buildPanel() {
  panel.innerHTML = `<h1>Background music</h1><p class="note">One looping track; ♪ switches it on and off. It fades in when the map
    starts drawing itself — if the visitor has clicked anything yet (browsers allow sound only then); otherwise ♪ asks.</p>`;
  panel.append(h2('Look'), seg('style', STYLES));
  panel.append(h2('Source'), seg('source', { youtube: 'YouTube video', file: 'Own audio file' }, resetSource),
    text('video', 'YouTube link / id', 'gsXmKcNalW4', () => { o.video = idFrom(o.video); resetSource(); apply(); }),
    row('YouTube player', seg('ytHidden', { true: 'Hidden', false: 'Visible' })),
    text('file', 'Audio file path', '../audio/track.mp3 (same site)', resetSource),
    range('start', 'Start at', 0, 2400, 1, 'm:ss'), range('end', 'Loop back at', 0, 2600, 1, 'm:ss'));
  const note = document.createElement('p'); note.className = 'note';
  note.textContent = '"Loop back at" repeats one stretch of the video; 0 = play to the end, then start again.';
  panel.append(note);
  panel.append(h2('When'), seg('trigger', TRIGGERS), seg('load', { early: 'Load during the overture', late: 'Load only when needed' }),
    range('fadeIn', 'Fade in', 0.5, 10, 0.5, ' s'), range('fadeOut', 'Fade out', 0.3, 5, 0.1, ' s'), range('vol', 'Volume', 5, 100, 1, '%'),
    range('pw', 'Player width', 356, 520, 2, 'px'));
  const minNote = document.createElement('p'); minNote.className = 'note';
  minNote.textContent = 'YouTube needs the player at least 200 px tall while it plays (16:9 → 356 px wide minimum).';
  panel.append(minNote);
  panel.append(h2('Preview'), seg('_vp', VIEWPORTS), row('Opening', seg('_op', { full: 'Overture + map', map: 'Map only' })));
  const chk = document.createElement('label'); chk.className = 'chk';
  chk.innerHTML = '<input type="checkbox"> <span>Pretend the visitor hasn\'t clicked yet (you have, by using this panel)</span>';
  chk.querySelector('input').onchange = (e) => { pretendNoClick = e.target.checked; };
  panel.append(chk);
  const btns = document.createElement('div'); btns.className = 'btns';
  btns.innerHTML = '<button class="primary" id="replay" type="button">Replay opening</button><button id="copy" type="button">Copy settings</button><button id="reset" type="button">Reset</button>';
  panel.append(btns);
  const st = document.createElement('div'); st.className = 'status'; st.id = 'status'; panel.append(st);
  const ta = document.createElement('textarea'); ta.id = 'out'; ta.readOnly = true; panel.append(ta);
  $('replay').onclick = loadFrame;
  $('copy').onclick = async () => { ta.value = JSON.stringify(o, null, 1); ta.select(); try { await navigator.clipboard.writeText(ta.value); } catch {} };
  $('reset').onclick = () => { o = { ...BASE }; save(); resetSource(); buildPanel(); apply(); };
  fixPreviewSegs(); // the last two segs are the preview, not settings
}
function fixPreviewSegs() {
  const segs = [...panel.querySelectorAll('.seg')];
  const vpSeg = segs.at(-2), opSeg = segs.at(-1);
  [...vpSeg.children].forEach((b, i) => { const k = Object.keys(VIEWPORTS)[i]; b.classList.toggle('on', k === vpMode);
    b.onclick = () => { vpMode = k; save(); [...vpSeg.children].forEach((x) => x.classList.toggle('on', x === b)); apply(); }; });
  [...opSeg.children].forEach((b, i) => { const k = ['full', 'map'][i]; b.classList.toggle('on', k === opening);
    b.onclick = () => { opening = k; save(); [...opSeg.children].forEach((x) => x.classList.toggle('on', x === b)); loadFrame(); }; });
}
function status() {
  const el = $('status'); if (!el) return;
  const s = src();
  const state = o.source === 'youtube' ? ({ '-1': 'unstarted', 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'cued' }[yt.state] ?? '—') : (file.el ? (file.el.paused ? 'paused' : 'playing') : '—');
  el.innerHTML = `map: <b>${phase}</b><br>visitor clicked: <b>${activated() ? 'yes' : 'no'}</b><br>player: <b>${state}</b> · volume <b>${Math.round(s.vol || 0)}%</b>${o.source === 'youtube' && yt.player?.getCurrentTime ? ` · at <b>${mmss(yt.player.getCurrentTime())}</b>` : ''}`;
}
function apply() {
  music.className = `music opt-${o.style}${music.classList.contains('shown') ? ' shown' : ''}${music.classList.contains('invite') ? ' invite' : ''}`;
  music.classList.toggle('ghost', o.source === 'youtube' && o.ytHidden);
  paint();
  document.documentElement.style.setProperty('--pw', `${o.pw}px`);
  vp.style.setProperty('--vpw', VIEWPORTS[vpMode]);
  $('ytlink').href = `https://www.youtube.com/watch?v=${encodeURIComponent(o.video)}${o.start ? `&t=${o.start}s` : ''}`;
  $('ytlink').hidden = o.source !== 'youtube';
}
$('hidePanel').onclick = () => { document.body.classList.toggle('nopanel'); $('hidePanel').textContent = document.body.classList.contains('nopanel') ? 'Show panel' : 'Hide panel'; };

buildPanel();
apply();
loadFrame();
