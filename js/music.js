// Background music: one looping track, a ♪ switch, a soft fade-in as the map starts drawing itself.
// The user's picks on spike/music.html (2026-12-05): the rubab track (YouTube gsXmKcNalW4) from the start, the player
// hidden, loaded during the overture, fading in when the map's own opening starts. research/background-music.md has
// the rules: a hidden YouTube player goes against YouTube's developer policies (§III.I.9, minimum size) — the user's
// call; `ytHidden: false` shows it (356×200 note), `source: 'file'` plays a self-hosted file instead (no YouTube at all).
//
// Browsers allow sound only after the visitor has clicked / tapped / pressed a key on the page (sticky activation:
// Skip, or any click during the overture, counts). So at the cue: clicked already → the music fades in by itself;
// not yet → the ♪ switch invites ("Play music?") and one click fades it in. Switched off by the visitor = remembered:
// next visit it stays quiet until ♪ is pressed again.
//
// site.js: mountMusic(root) → { prepare(), cue(), toggle(), on }. prepare() loads the player silently (during the
// overture); cue() starts the music if it may, else root gets .invite (the ♪ seal then asks "play music?"); toggle() =
// the ♪ seal in the frame (js/map/frame-controls.js), which reads root's .on / .invite. Stalls and player errors recover (reload where it was,
// fade back in), at most 4 tries a minute.

export const MUSIC_DEFAULTS = {
  source: 'youtube', video: 'gsXmKcNalW4', file: '', start: 0, end: 0, // end > start: loop that stretch only
  fadeIn: 4, fadeOut: 1.5, vol: 35, ytHidden: true,
};
const OFF_KEY = 'fieldnotes-music-off'; // the visitor switched it off

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (p) => p * p; // closer to how loudness is heard than a straight line
const activated = () => (navigator.userActivation ? navigator.userActivation.hasBeenActive : true); // unknown → try

export function mountMusic(root, settings = {}) {
  const o = { ...MUSIC_DEFAULTS, ...settings };
  const toggle = root.querySelector('.mtoggle'), label = root.querySelector('.lbl'), pwrap = root.querySelector('.pwrap');
  const link = root.querySelector('.mlink');
  if (link) link.href = `https://www.youtube.com/watch?v=${encodeURIComponent(o.video)}${o.start ? `&t=${o.start}s` : ''}`;
  root.classList.toggle('ghost', o.source === 'youtube' && o.ytHidden);

  let fade = 0; // current fade token: a newer fade (or a stop) cancels the running one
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

  let isOn = false, stopping = false;

  const yt = {
    player: null, ready: null, vol: 0, timer: 0, lastT: 0, lastMove: 0, live: false, recovering: false, tries: [],
    api() {
      if (window.YT?.Player) return Promise.resolve();
      return (this._api ??= new Promise((ok, no) => {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { prev?.(); ok(); };
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.onerror = () => { this._api = null; no(new Error('YouTube API did not load')); };
        document.head.append(s);
      }));
    },
    prepare() {
      return (this.ready ??= this.api().then(() => new Promise((ok) => {
        pwrap.innerHTML = '<div></div>';
        this.player = new YT.Player(pwrap.firstElementChild, {
          host: 'https://www.youtube-nocookie.com', videoId: o.video, width: '100%', height: '100%',
          playerVars: { start: o.start, playsinline: 1, rel: 0, controls: 1 },
          events: {
            onReady: () => { this.player.setVolume(0); ok(); },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.ENDED) { this.lastT = o.start; this.player.seekTo(o.start, true); this.player.playVideo(); } // loop
              // paused from YouTube's own controls (visible player) → the switch follows
              if (e.data === YT.PlayerState.PAUSED && isOn && !stopping && !this.recovering) { isOn = false; paint(); }
            },
            onError: (e) => {
              console.warn('[music] YouTube error', e.data);
              // 2 / 100 / 101 / 150 = bad id, gone, embedding refused: no point retrying. Anything else (5 = hiccup) → recover
              if (isOn && ![2, 100, 101, 150].includes(e.data)) this.recover(`error ${e.data}`);
            },
          },
        });
      })).catch((err) => { this.ready = null; throw err; }));
    },
    async play() {
      try { await this.prepare(); } catch (err) { console.warn('[music]', err.message); return false; }
      clearInterval(this.timer);
      this.timer = setInterval(() => this.watch(), 250);
      const t = this.player.getCurrentTime();
      if (t < o.start || (o.end > o.start && t >= o.end)) this.player.seekTo(o.start, true);
      this.player.setVolume(0); this.player.playVideo();
      // a cold load buffers for a while first: wait for PLAYING (up to 12 s); give up early only if after 3 s it never
      // even started buffering — that is the browser refusing sound (no click yet)
      const S = YT.PlayerState, t0 = performance.now();
      for (let st; (st = this.player.getPlayerState()) !== S.PLAYING; ) {
        const dt = performance.now() - t0;
        if (dt > 12000 || (dt > 3000 && st !== S.BUFFERING)) { this.pause(); return false; }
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
      if (this.tries.length >= 4) { console.warn('[music] giving up after 4 tries:', why); this.pause(); isOn = false; paint(); root.classList.add('invite'); return; }
      this.tries.push(now); this.recovering = true;
      const at = Math.max(o.start, this.lastT || 0);
      console.warn(`[music] ${why} at ${at.toFixed(1)} s → reloading`);
      ++fade; this.setVol(0);
      const playing = async (ms) => {
        const t0 = performance.now();
        while (performance.now() - t0 < ms) { if (this.player?.getPlayerState?.() === YT.PlayerState.PLAYING) return true; await sleep(100); }
        return false;
      };
      let ok = false;
      try {
        this.player.loadVideoById({ videoId: o.video, startSeconds: at });
        ok = await playing(5000); // usually back within a second
        if (!ok) { // the player itself is broken: a new one
          this.player.destroy(); this.player = null; this.ready = null;
          await this.prepare(); this.player.seekTo(at, true); this.player.setVolume(0); this.player.playVideo();
          ok = await playing(10000);
        }
      } catch (err) { console.warn('[music] recover failed', err); }
      this.recovering = false; this.lastMove = performance.now();
      if (!isOn) { this.pause(); return; } // switched off meanwhile
      if (ok) ramp(0, o.vol, Math.min(2, o.fadeIn), (v) => this.setVol(v));
      else this.recover('still stuck');
    },
    setVol(v) { this.vol = v; this.player?.setVolume?.(Math.round(v)); },
    pause() { clearInterval(this.timer); this.live = false; this.player?.pauseVideo?.(); },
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
    visible: false, // a self-hosted file may play with only the switch showing
  };
  const src = o.source === 'file' ? file : yt;

  function paint() {
    root.classList.toggle('on', isOn);
    root.classList.toggle('open', isOn && src.visible);
    toggle?.setAttribute('aria-pressed', String(isOn));
    if (label) label.textContent = isOn ? 'Music on' : 'Music';
  }
  async function turnOn() {
    root.classList.remove('invite');
    isOn = true; paint(); // a visible player opens before a note is heard
    if (src.visible) await sleep(350);
    const ok = await src.play();
    if (!isOn) return; // switched off while it was loading
    if (!ok) { isOn = false; paint(); root.classList.add('invite'); return; }
    await ramp(src.vol || 0, o.vol, o.fadeIn, (v) => src.setVol(v));
  }
  async function turnOff() {
    stopping = true; isOn = false;
    root.classList.remove('on'); toggle?.setAttribute('aria-pressed', 'false'); if (label) label.textContent = 'Music';
    const done = await ramp(src.vol, 0, o.fadeOut, (v) => src.setVol(v));
    if (done) { src.pause(); paint(); } // a visible player tucks away only once it is silent and paused
    stopping = false;
  }
  // the switch: the ♪ seal in the frame (js/map/frame-controls.js) calls api.toggle(); an own .mtoggle (spike) clicks it
  function flip() {
    const wasOn = isOn;
    try { wasOn ? localStorage.setItem(OFF_KEY, '1') : localStorage.removeItem(OFF_KEY); } catch {}
    wasOn ? turnOff() : turnOn();
  }
  toggle?.addEventListener('click', flip);

  let cued = false;
  const api = {
    prepare: () => src.prepare().catch(() => {}), // quietly: the player waits, muted, until the cue
    // the map starts drawing: the switch settles onto the sheet; the music fades in if the visitor has clicked
    cue() {
      if (cued) return; cued = true;
      root.hidden = false;
      requestAnimationFrame(() => root.classList.add('shown'));
      let off = false; try { off = localStorage.getItem(OFF_KEY) === '1'; } catch {}
      if (off) return; // they switched it off last time: quiet, the switch is there
      if (activated()) turnOn(); else root.classList.add('invite');
    },
    toggle: flip,
    get on() { return isOn; },
  };
  window.__music = { api, yt, file, o, get on() { return isOn; } }; // for testing
  return api;
}
