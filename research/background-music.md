# Background music: one looping YouTube track (2026-12-05)

Question: can the site play one specific YouTube video of old Afghan music (rubab, ghazal, Radio Kabul era) as a
looping background track with a play/pause control, legally, under the page's strict CSP? And what are the alternatives?

## 1. Embedding is allowed; copyright stays with the uploader
- The ToS allow it in so many words: "You may also show YouTube videos through the embeddable YouTube player."
  (youtube.com/static?template=terms, "Permissions and Restrictions", effective 2022-01-05)
- Uploaders give other users a licence "to access your Content through the Service", and that covers embeds ("only as
  enabled by a feature of the Service (such as video playback or embeds)"). (same, "Licence to other users")
- Who is responsible: "Content is the responsibility of the person or entity that provides it to the Service". YouTube
  scans uploads with automated systems. (same) Under Content ID, rights holders can block a matched video, put ads on it
  or track it, and they can do this per country. (support.google.com/youtube/answer/2797370)
- Uploaders can turn off "Allow embedding". Age-restricted videos won't play on most third-party sites.
  (support.google.com/youtube/answer/171780)
- **If the video is an unofficial upload of a copyrighted record**, the uploader can't pass on rights they don't hold.
  Embedding doesn't copy the file, so the practical risk is that it **stops working**: it gets taken down, blocked in
  some countries, or blocked from embedding. Prefer an upload by the artist, the label or an archive. Possible legal
  exposure for the embedding site: in the EU, a non-profit site linking to infringing material without knowing it is
  presumed not to infringe (CJEU C-160/15 *GS Media*, 2016). **Unverified**: curia.europa.eu and EUR-Lex refused the fetch.

## 2. The player must stay visible: no hidden, audio-only background player
The IFrame Player API is one of the YouTube API Services (developers.google.com/youtube/terms/developer-policies
§III.D.1), so the Developer Policies apply to an API-controlled embed. Rules that matter here:
- **Background player banned**: you must not "create, include, or promote features that play content, including audio
  or video components, … from a background player, meaning a player that is not displayed in the page, tab, or screen
  that the user is viewing". (developer-policies §III.I.9)
- **No audio-only**: you must not "separate, isolate, or modify the audio or video components of any YouTube
  audiovisual content" (§III.I.7) or "promote separately the audio or video components" (§III.I.8).
- **Minimum size**: "Embedded players must have a viewport that is at least 200px by 200px." "If the player displays
  controls, it must be large enough to fully display the controls". YouTube recommends at least 480×270 for 16:9.
  (developers.google.com/youtube/terms/required-minimum-functionality · iframe_api_reference · player_parameters)
- **No overlays**: "You must not display overlays, frames, or other visual elements in front of any part of a YouTube
  embedded player". (required-minimum-functionality) Here that means **above** the paper layer (`paper.js`, "over
  everything"), outside the soft-focus blur layers, and never under the lightbox. Pause the player whenever something
  covers it.
- **Player stays intact**: you must not "modify, build upon, or block any portion or functionality of a YouTube player"
  (§III.I.6) or hide its attribution and links (§III.F.2.c, §III.I.4). Only changes "explicitly described by the API
  documentation" are allowed. (required-minimum-functionality) So **custom play/pause buttons that call the API's
  `playVideo()`/`pauseVideo()` are fine**, but the player itself still has to be visible.
- **No gating**: viewers can't be asked to do anything "other than clicking the play button". (§III.F.3)
- **So: no tucking it away.** One compliant design: a small pinned "radio" note on the map holding a visible player, at
  least 200 px tall (≈356×200 for 16:9), above every other layer. Visitors press play in it, or on our ♪ button, which
  calls the API. Closing or covering the note pauses the music.
- Minor: an API client must check the "Made for Kids" status of each video it embeds (§III.E.4.j), and needs a
  published privacy policy (developers.google.com/youtube/terms/api-services-terms-of-service §7; developer-policies
  §III.A.2).

## 3. Looping one video
- `loop=1` alone doesn't loop a single video in an iframe embed: "To loop a single video, set the `loop` parameter
  value to `1` and set the `playlist` parameter value to the same video ID". (developers.google.com/youtube/player_parameters)
  With the API there is also `player.setLoop(true)`, which applies to playlists. (iframe_api_reference)
- No API term forbids looping. The policies don't mention it. (developer-policies)

## 4. Autoplay: not with sound, so add a play button
- Chrome: "Muted autoplay is always allowed." Autoplay with sound needs one of three things: the user has interacted
  with the domain, the site has a high Media Engagement score, or the site is installed as an app. An origin can pass its
  permission to a cross-origin iframe with `allow="autoplay"`. (developer.chrome.com/blog/autoplay)
- MDN: audio autoplays only if it is muted, the user has interacted with the site, the site is allowlisted, or the
  iframe has the `autoplay` permission policy. Sites should plan for failure and offer a manual control.
  (developer.mozilla.org — Media/Guides/Autoplay) MDN's `<audio>` reference adds that autoplay "should be avoided when
  possible" and should be opt-in. (developer.mozilla.org — Elements/audio)
- YouTube: with autoplay, "playback will occur without any user interaction" and data is collected "upon page load".
  (player_parameters; developer-policies §III.E.4) An auto-playing embed must not start "until the player is visible"
  (more than half on screen). (required-minimum-functionality) The API fires `onAutoplayBlocked` when the browser
  refuses. (iframe_api_reference)
- **In practice**: no music on load. Use a ♪ "play music" button, which also suits the overture. The overture blocks
  stray clicks, so the first real gesture may be the Skip button or a later click.

## 5. Privacy: youtube-nocookie.com
- Google describes privacy-enhanced mode like this: views of embedded videos don't affect the viewer's YouTube
  recommendations or browsing, ads are non-personalised, and those views aren't used to personalise ads elsewhere. It
  works by swapping the domain to `www.youtube-nocookie.com`, and only on websites. (support.google.com/youtube/answer/171780)
- Google **doesn't** say this mode sets no cookies or stores nothing on the device. Its docs only describe the effect
  on recommendations and ads. Whether the nocookie player still writes local storage is **unverified**.
- **Consent**: under EU rules, a third-party embed that stores or reads data on the device generally needs consent or
  must load only on a user action (ePrivacy Art. 5(3) — **unverified**, legal reading, not fetched). Simplest fix:
  **don't load the iframe until the visitor clicks ♪** (click-to-load), and mention YouTube in a short privacy note.
  The API Services Terms require that privacy policy anyway. (api-services-terms-of-service §7)
- The embed needs a Referer, or it shows "error 153". (support.google.com/youtube/answer/171780) The page's
  `referrer` = `strict-origin-when-cross-origin` sends the origin, which works.

## 6. CSP changes
- Today there is no `frame-src`, so `default-src 'self'` blocks any YouTube iframe. The fallback order is `frame-src`
  → `child-src` → `default-src`. (developer.mozilla.org — CSP/frame-src)
- **Plain iframe** (YouTube's own controls, no JS): add only `frame-src https://www.youtube-nocookie.com` (or
  `https://www.youtube.com`). Everything inside the player (video, thumbnails) loads under YouTube's own policy, not ours.
- **IFrame API** (our ♪ button calls `playVideo`/`pauseVideo`): also add `script-src https://www.youtube.com`. Checked
  2026-12-05: `https://www.youtube.com/iframe_api` (993 bytes) injects a second script,
  `https://www.youtube.com/s/player/<hash>/www-widgetapi.vflset/www-widgetapi.js`. Both come from www.youtube.com, and
  no other host is referenced. If you attach the API to an existing iframe, it uses that iframe's host (nocookie
  works) and sends `origin` automatically. It talks to the player by `postMessage`. No inline script is needed:
  `onYouTubeIframeAPIReady` can live in `js/site.js`.
- **Raw postMessage without the script**: the message format isn't part of the documented API (**unverified**,
  undocumented). It conflicts with "no changes not described by the API documentation", so load the official script.

## 7. Downloading the audio and self-hosting it: not allowed
- ToS: you may not "access, reproduce, download, distribute, … " any Content except "(a) as expressly authorized by the
  Service" or "(b) with prior written permission from YouTube and, if applicable, the respective rights holders".
  (youtube.com/static?template=terms) API clients must not "download, import, backup, cache, or store copies of YouTube
  audiovisual content" (developer-policies §III.E.1). The ToS grant gives no right to use Content "independent of the
  Service". (terms)
- Even with YouTube's permission you would still need a licence from the owners of the recording and the song. A file
  ripped from YouTube is unlicensed copying twice over.

## 8. Legal alternatives for one track
**(a) Self-hosted public-domain recording, `<audio loop>`.** `loop` makes it "seek back to the start upon reaching
the end". (MDN — Elements/audio) `media-src` falls back to `default-src 'self'` (MDN — CSP/media-src), so **no CSP
change** is needed. It isn't a YouTube player, so the visible-player rules don't apply: one small ♪ button is enough.
How rights are labelled:
- Wikimedia Commons: "the Wikimedia Foundation does not provide any warranty regarding the copyright status". Reusers
  "should verify the copyright status". Attribution is advised even for PD files. (commons.wikimedia.org —
  Reusing_content_outside_Wikimedia)
- Internet Archive: the licence on an item is set by **whoever uploaded it** (the `uploader` and `licenseurl` fields
  in archive.org/metadata). For example, *Ustad Shaida* (singer, 1916–1970) is marked CC0 by a fan account
  (archive.org/details/UstadShaida). The 1961 Ustad Mohammad Omar rubab cassette has no licence at all
  (archive.org/details/rubab-side-1-2). The 1969 *Anthology of the World's Music: Afghanistan* LP is a library lending
  copy, not a licence (archive.org/details/lp_an-anthology-of-the-worlds-music-afghanist_various_0). IA's own terms page
  wouldn't render for the fetch: **unverified**.
- Old ≠ free. Commons' Afghanistan tag: protection lasts 50 years after publication or the author's death. Afghan works
  still protected on 2016-07-29 may be under US copyright through the URAA. (commons.wikimedia.org/wiki/Template:PD-Afghanistan)
  In the US, Commons treats only recordings published before 1926 as expired. (Template:PD-traditional)
- Candidates found on Commons (licence as Commons states it; durations from its API):
  1. **Mirza Nazar Khan, "Baz karé man va mashough beh peygham oftad"**, c. 1928, from Gallica/BnF, *PD-traditional*,
     3:03 — commons.wikimedia.org/wiki/File:Baz_karé_man_va_mashough_beh_peygham_oftad_.ogg (a 1928 recording passes
     the 1926 US cut-off only from 2029: check before using in the US; the Gallica page refused the fetch: **unverified**).
  2. **Ustad Qasim, "Shabe Mahtab"**, c. 1957, *PD-old-auto (author d. 1957)*, 5:23 FLAC —
     commons.wikimedia.org/wiki/File:1-Shabe_Mahtab.flac (source: an IA item marked CC0 by a fan account. In life+70
     countries the composer's work is free only from 1 Jan 2028).
  3. **Ustad Gada Mohammad (Herat), "Rababa"**, date unknown, *PD-Afghanistan*, still flagged for review, 5:32 —
     commons.wikimedia.org/wiki/File:Ustad_Gada_Mohammad_-_Rababa.ogg (weakest: undated, private collection).

**(b) A licence from the artist or label.** Gets exactly the song you want, with written terms (website sync/streaming,
looping, non-commercial). Costs a request and maybe a fee. Rights holders for Radio Kabul-era recordings can be hard
to trace (**unverified**, no primary source). Two rights are involved: the recording and the composition or lyrics.

**(c) Bandcamp / SoundCloud embed.** Bandcamp describes its players as made "for you, your fans and the press to embed
across the web" (blog.bandcamp.com 2013-06-12), and its ToS licence is "personal, non-commercial use"
(bandcamp.com/terms_of_use). It needs `frame-src https://bandcamp.com`, and looping isn't documented (**unverified**).
SoundCloud's terms page didn't render for the fetch: embed terms **unverified**. Both only help if the track is
actually there, uploaded by its owner.

## Pros / cons
| | YouTube embed (nocookie + IFrame API) | Self-hosted PD/CC `<audio loop>` | Licensed track, self-hosted |
|---|---|---|---|
| Exactly the wanted song | yes | only if that recording is PD | yes |
| Hidden / background play | **no**: visible player, at least 200×200, nothing on top | yes, just a ♪ button | yes, within the licence terms |
| CSP change | `frame-src` + `script-src https://www.youtube.com` | none | none |
| Privacy / consent | third-party requests; click-to-load + privacy note | none (same origin) | none |
| Reliability | can vanish, or be blocked by country or from embedding | yours | yours |
| Copyright risk | low for the site; an unofficial upload can be taken down | low if the PD claim holds (check Commons tags) | none, as long as the licence covers it |
| Effort / cost | low; sizing and overlays are fiddly on this map | low (convert to MP3/Opus, ~3–5 MB) | email or fee, slow |

## Recommendation
For "one song, looping, play button, this CSP":
1. **If it has to be that exact YouTube video**, embed it the compliant way. Show a small pinned "radio" note on the
   sheet with a **visible** `youtube-nocookie.com` player of at least 200 px tall, above the paper and soft-focus layers.
   Create it only when the visitor presses ♪ (no request, no music before that). Set `loop=1&playlist=<id>` and
   control it with the official IFrame API from `js/site.js`. Pause it when the note is closed or covered, e.g. by the
   lightbox. Add `frame-src https://www.youtube-nocookie.com` and `script-src https://www.youtube.com` to the CSP,
   write one line in a privacy note, and keep a "Watch on YouTube" fallback for when it disappears.
   Never rip the audio.
2. **If the mood matters more than the exact track** (the simplest legal option): self-host a public-domain recording.
   The strongest candidate is the c. 1928 Gallica recording, or Ustad Qasim from 2028. Use `<audio loop>` with a single
   ♪ toggle, credited in the notes. No CSP change, no third party, no visible player needed.
3. **For a specific copyrighted record without YouTube's constraints**, write to the artist or label for a licence.
