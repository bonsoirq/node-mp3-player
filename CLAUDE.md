# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Browser MP3 player served by a zero-dependency Node server. Written in 2015 as a school project (git history recreated in 2017, so commit dates mislead; say "2015" when describing origin). Revived in 2026 as an agentic-coding exercise. Meant to stay small: no runtime deps, no build step, no frameworks.

## Commands

Node 18+, nothing to install.

```sh
pnpm start                                        # node server.js → http://127.0.0.1:3000 (PORT, HOST env vars)
pnpm test                                         # node --test (built-in runner)
node --test --test-name-pattern="range" test/     # single test by name
pnpm test:e2e                                     # Playwright e2e (chromium + firefox)
pnpm exec playwright install chromium firefox     # one-time browser download for e2e
```

## Architecture

- `server.js`: router only. Decodes pathname (400 on malformed), `GET` → `serveStatic`, `POST` → `postRoutes` table (`/scan`, `/update`), else 405. Exports `createApp()`; listens only when run directly, so tests start it on port 0.
- `lib/config.js`: all constants: paths, 1 KB body limit, CSP, MIME allowlist. Only extensions in `MIME` are servable; add one there to serve a new file type.
- `lib/http.js`: `safePath(base, p)` is the path-traversal guard (returns null if path escapes base); `send()` sets `nosniff`; `readBody()` enforces the body limit (413).
- `lib/static.js`: static files with single byte-range support (206/416), needed for audio seeking. CSP header only on HTML.
- `lib/albums.js`: album = direct child dir of `static/mp3/`. `/scan` returns album list + first album's files; `/update` takes form body `album=<name>`. Responses are JSON.
- `static/main.js`: vanilla ES module, no jQuery. POSTs form-encoded bodies, plays via one `<audio>` element. Keeps `shown` (album being viewed) separate from `queue` (album being played).
- `static/seekbar.js`: progress bar fill (snaps on seek/track change) and click-to-seek with time tooltip. `initSeekbar()` called from `main.js`.
- `static/visualiser.js`: header canvas frequency bars via Web Audio `AnalyserNode`. Audio graph built lazily on first `play` (element source can be created once; context needs a user gesture). Skipped under `prefers-reduced-motion`.
- `static/style.css`: Material 3 green-seed palette as `--md-*` tokens on `:root`, overridden in `prefers-color-scheme: dark`. Control icons are inline SVG using `currentColor`.

CSP allows only `'self'` plus Google Fonts, so no inline scripts/styles or other CDNs.

## Tests

`test/server.test.js` runs real HTTP requests via raw `http.request` so un-normalized paths like `/../x` reach the server. Covers routing, traversal, malformed input, body limits, ranges. Tests rely on the sample albums in `static/mp3/`.

`e2e/player.spec.js`: Playwright UI tests (album nav, play/pause, prev/next, queue vs shown, seek, highlight, time readout, auto-advance, keyboard shortcuts, Media Session, no console errors). `playwright.config.js` starts `node server.js` on port 3100. WebKit skipped: Linux WebKit mp3 needs GStreamer codecs. Not run by `pnpm test`.

## Sample music

Tracks in `static/mp3/` are public domain/CC0 recordings from Wikimedia Commons; README table lists the source of each. Keep it updated when adding or replacing tracks.
