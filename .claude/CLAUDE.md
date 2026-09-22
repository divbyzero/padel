# Padel — Game Planner

A single-page tool for running a padel session: pick a time budget and player
count, get a recommended format, then track round-robin rotations, scores,
and a per-round timer as the session plays out.

## Architecture

Everything lives in `index.html` — HTML, CSS, and JS in one file, no build
step, no dependencies. This is deliberate, not a placeholder: the app needs
to open directly via `file://` in a browser. A future goal is publishing it
to GitHub Pages, which this single-file shape is also compatible with.
Keep it a single file unless the user asks to change that.

All JS runs inside one IIFE in the `<script>` tag, organized into labeled
sections (search for `// ---------- Name ----------`):

- **Persistence** — save/load to localStorage and IndexedDB
- **Utilities** — formatting, escaping helpers
- **Recommendation** — suggests time vs. points format based on player count/time
- **Scheduling (rotation)** — pairs players into each round
- **Navigation** — screen transitions (`app.screen`)
- **Wizard setters** — setup flow (time → players → format → names)
- **Live (current open round) scoring** — score stepper for the in-progress round
- **Editing an already-finished round** — fix scores after the fact
- **Timer** — per-round countdown, timestamp-based (survives locked/throttled tabs)
- **End game** — finalize a session
- **Derived stats** — standings, always recomputed from round scores, never stored
- **Render: home / setup steps / play** — innerHTML-based view functions
- **Master render** — top-level render dispatcher
- **Public API** — functions exposed for inline `onclick` handlers
- **Boot** — startup/init

## Rotation logic

`generateNextRound()` picks the next 4 players and pairs them by minimizing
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
