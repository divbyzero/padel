# Padel — Game Planner

A single-page tool for running a padel session: pick a time budget and player
count, get a recommended format, then track round-robin rotations, scores,
and a per-round timer as the session plays out.

## Architecture

Static site, no build step, no dependencies. It must open directly via
`file://` in a browser and is deployed to GitHub Pages
(https://myaccount.github.io/padel/).

Because of `file://`, **do not use ES modules** (`type="module"`,
`import`/`export`): browsers block them on `file://`. JS is split into plain
classic scripts that share the global scope; `index.html` loads them in a
fixed order, and `js/app.js` must stay last (it boots the app).

- `index.html` — page shell + script/style includes
- `css/style.css` — all styles
- `js/state.js` — global state (`app`, `games`, `game`, `ui`, …), persistence
  (localStorage + IndexedDB), migration of old saved data (`applyLoadedData`)
- `js/utils.js` — formatting, escaping, small helpers
- `js/schedule.js` — format recommendation + rotation across courts
- `js/stats.js` — standings, always recomputed from round scores, never stored
- `js/timer.js` — per-round countdown, timestamp-based (survives locked/throttled tabs)
- `js/actions.js` — navigation, wizard setters, scoring, editing rounds, players, end game
- `js/render-setup.js` / `js/render-play.js` — innerHTML-based views
- `js/app.js` — master render, `window.App` (used by inline `onclick`), boot

All top-level names are globals, so keep them unique across files and avoid
names that clash with `window` built-ins (`open`, `name`, `status`, …).

## Rotation logic

A round holds one match per court (`round.matches[]`, `game.config.courts`);
all courts play simultaneously and the round is confirmed as a whole.
`generateNextRound()` picks the next 4×courts players and splits them into
matches (`bestPartition()`) by minimizing
repeated partnerships and repeated opponents (tracked via `computeCounts()`),
while prioritizing players who've played the fewest rounds or waited longest
on the bench. Two session formats exist: **time** (fixed-length rounds via
the timer) and **points** (first to a target score). Both feed the same
rotation logic — only how a round ends differs. Be careful not to break the
fairness balancing (games-played and bench-wait balancing) when touching
this function.

## Verifying changes

There's no test suite, linter, or build. Verify changes by opening
`index.html` directly in a browser (`file://` or a local static server) and
walking through the key path: setup wizard → start session → score a round →
confirm → check rotation/standings update correctly.
