// Visitor analytics: PostHog (US Cloud), on the live site only.
// What is sent: the page view (and when the page is left), plus a few moments of the visit: the letter's "continue",
// a stack held, its gallery opened, the letter read again. No session recording, no click autocapture, no cookies or
// local storage (persistence 'memory': a returning visitor counts as new, so no consent banner is needed), and nothing
// when the browser asks Do Not Track.
// startAnalytics(page) — called by the page's entry (js/boot-3d.js, js/boot-flat.js) once the phone gate let the site in;
// loads PostHog when the browser is idle, so it never competes with the opening.
// track(event, props) — safe to call from anywhere, any time: before PostHog is loaded it waits in a short queue; on a
// spike, on localhost or with ?noanalytics it does nothing. ?analytics turns it on locally (to test).
// The project token is PostHog's public "phc_" key, meant for browsers. The hosts are in the pages' CSP (connect-src).
const TOKEN = 'phc_syunq5pVX6shgFgsf4PUMosRxvKRHjvGcACD3t67ynES';
const API_HOST = 'https://us.i.posthog.com';
const LIVE_HOSTS = ['afghan-field-notes.pages.dev']; // add the custom domain here when there is one
const LIB = '../vendor/posthog-js-1.458.10/posthog.mjs';

const qs = new URLSearchParams(location.search);
const wanted = !qs.has('noanalytics') && (qs.has('analytics') || LIVE_HOSTS.includes(location.hostname));
let ph = null, started = false;
const queue = [];

export function track(event, props) {
  if (!wanted) return;
  if (ph) { try { ph.capture(event, props); } catch {} return; }
  if (queue.length < 30) queue.push([event, props]);
}

export function startAnalytics(page) {
  if (!wanted || started) return;
  started = true;
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 1500));
  idle(() => import(LIB).then(({ posthog }) => {
    posthog.init(TOKEN, {
      api_host: API_HOST,
      persistence: 'memory',
      person_profiles: 'identified_only',
      respect_dnt: true,
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: false,
      rageclick: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      advanced_disable_flags: true,
    });
    posthog.register({ page }); // '3d' or 'flat', on every event
    ph = posthog;
    for (const [e, p] of queue.splice(0)) track(e, p);
  }).catch((err) => console.warn('analytics:', err?.message || err)), { timeout: 4000 });
}
