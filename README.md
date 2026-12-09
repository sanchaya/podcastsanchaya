# ಪಾಡ್‌ಕಾಸ್ಟ್ ಸಂಚಯ · Podcast Sanchaya

[![Podcast Sanchaya](img/og.png)](https://podcast.sanchaya.net)

A simple, static directory of Kannada podcasts with a player in the browser. Live at https://podcast.sanchaya.net (GitHub Pages; no backend). Sister site of [ರೇಡಿಯೋ ಸಂಚಯ](https://radio.sanchaya.net) and [ಟಿವಿ ಸಂಚಯ](https://tv.sanchaya.net).

- **ಕನ್ನಡ** – Kannada podcasts · **ಹೊಸತು** – the newest Kannada episodes · **ಭಾರತ** – India's top podcasts on Apple Podcasts · **ಮೆಚ್ಚಿನವು** – favourites saved in your browser
- The player remembers where you stopped in each episode, skips back 15 s / forward 30 s, and plays at 0.8× to 2×. Installable as an app.

**Where the list comes from:** `scripts/build.mjs` runs nightly (`.github/workflows/build.yml`). It searches Apple Podcasts for Kannada shows, takes India's top-100 chart, adds the feeds in `feeds.json`, reads every RSS feed and writes `data/podcasts.json`, `data/latest.json` and `data/ep/<id>.json`. Feeds that fail to load, or have no `https://` audio, are left out, which is the nightly link check. If more than half the podcasts fail at once (an outage), the old data is kept.

A podcast counts as Kannada when its feed language is `kn`, or its title or author is in Kannada script or says "Kannada". Feed text is treated as untrusted: tags are stripped at build time and the page shows it as plain text only.

**Add a podcast:** the site links to an issue form. `.github/workflows/add-podcast.yml` checks the feed (HTTPS, readable RSS, at least one playable episode), adds it to `feeds.json`, rebuilds, replies and closes the issue. Remove a podcast by deleting it from `feeds.json`.

Run locally: `python3 -m http.server` and open http://localhost:8000. Build the data: `node scripts/build.mjs`. Test: `node test/podcasts.test.mjs`.

© [ಸಂಚಯ](https://sanchaya.org) ಮತ್ತು [ಸಂಚಿ ಫೌಂಡೇಶನ್](https://sanchifoundation.org)
