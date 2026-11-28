# node-mp3-player

A small MP3 player that runs in the browser. A Node server with no dependencies serves it, and every folder under `static/mp3/` shows up as an album.

## Background

I wrote this as a school project in 2015. The git history was recreated and pushed to GitHub in 2017, which is why the earliest commits are dated 2017.

In 2026 I came back to it to practise agentic coding with [Claude Code](https://claude.com/claude-code). I make changes by prompting Claude, then review and commit them. The project is a learning exercise, not production software, and it is meant to stay small.

### What changed in 2026

- Added `package.json` with `pnpm start` and `pnpm test` scripts.
- Hardened the server:
  - fixed path traversal (`GET /../server.js` used to leak files)
  - malformed URLs and missing files no longer crash the process
  - POST bodies are capped at 1 KB
  - the server binds to `127.0.0.1` by default
- Rewrote the frontend in vanilla JS and dropped jQuery.
- Added a Content-Security-Policy, JSON content types and HTTP byte ranges, so seeking works.
- Replaced the placeholder MP3s with public-domain recordings.
- Added tests with the built-in `node:test` runner.

## Running

Requires Node 18 or newer. There is nothing to install.

```sh
pnpm start        # or: node server.js
```

Then open http://127.0.0.1:3000.

| Env var | Default     |
| ------- | ----------- |
| `PORT`  | `3000`      |
| `HOST`  | `127.0.0.1` |

## Adding music

Put a folder of `.mp3` files in `static/mp3/`. The folder name becomes the album name and each file name becomes a track title.

```
static/mp3/
└── My Album/
    ├── 01 - First.mp3
    └── 02 - Second.mp3
```

## How it works

- **`server.js`** is a plain `http` server.
  - `GET` serves files from `static/`, limited to html, js, css, png and mp3, with range support for audio.
  - `POST /scan` returns the album list plus the first album's tracks.
  - `POST /update` with body `album=<name>` returns that album's tracks.
- **`static/main.js`** fetches the lists and plays tracks through an `<audio>` element. It has play/pause, previous/next and a seek bar.

## Tests

```sh
pnpm test
```

The tests in `test/server.test.js` cover routing, path traversal, malformed input, body limits and byte ranges.

## Sample music

Tracks in `static/mp3/` are public domain / CC0 recordings from Wikimedia Commons (Musopen collection):

| Album | Track | License | Source |
| --- | --- | --- | --- |
| Goldberg Variations | J. S. Bach, BWV 988 – Variation 4 (Shelley Katz) | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Bach,_J_S_-_Goldberg_Variations,_BWV988_-_05._Variation_4_(Shelley_Katz).flac) |
| Goldberg Variations | J. S. Bach, BWV 988 – Variation 5 (Shelley Katz) | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Bach,_J_S_-_Goldberg_Variations,_BWV988_-_06._Variation_5_(Shelley_Katz).flac) |
| Goldberg Variations | J. S. Bach, BWV 988 – Variation 6, Canon on the second (Shelley Katz) | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Bach,_J_S_-_Goldberg_Variations,_BWV988_-_07._Variation_6._Canon_on_the_second_(Shelley_Katz).flac) |
| Chopin Waltzes | F. Chopin – Waltz in A minor, B 150 | Public domain | [Commons](https://commons.wikimedia.org/wiki/File:Chopin_-_Waltz_in_A_minor,_B_150.ogg) |
| Chopin Waltzes | F. Chopin – Waltz Op. 34 No. 3 | CC0 | [Commons](https://commons.wikimedia.org/wiki/File:Chopin_-_Waltz_op._34_no_3.ogg) |
| Orchestral Suite No 2 | J. S. Bach – Suite No. 2 in B minor, Badinerie (European Archive) | CC0 | [Commons](https://commons.wikimedia.org/wiki/File:Bach,_Johann_Sebastian_-_Suite_No.2_in_B_Minor_-_X._Badinerie.ogg) |

## License

MIT. See [LICENSE](LICENSE).
