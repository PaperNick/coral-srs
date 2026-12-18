# Coral SRS - Backend

Express + SQLite API for Coral SRS. It serves the REST API, persists decks and reviews in SQLite, runs answer grading and FSRS-7 scheduling through the shared domain/service modules, and can serve the built frontend.

## Stack

- **Express 5** - HTTP server and built-frontend static serving
- **better-sqlite3** - local SQLite database
- **Node.js** - use a version with prebuilt better-sqlite3 binaries

## Setup and run

```bash
npm ci
npm run dev    # tsx watch on http://localhost:3000
```

Production serves `../frontend/dist`; build the frontend for server mode first:

```bash
cd ../frontend && npm ci && npm run build:server
cd ../backend && npm start
```

- Port defaults to `3000`; override with `BACKEND_PORT`.
- Database defaults to `data/coral_srs.sqlite`; override with `CORAL_SRS_DB`.
- This backend is used in **server mode**; the web build runs without it.

```bash
BACKEND_PORT=8080 CORAL_SRS_DB=/tmp/srs.sqlite npm start
```

## Datasets

Decks are declared in `data/datasets.json`; each entry names one JSON card file and becomes a deck in the UI.

```json
{
  "id": "coral-hangul",
  "schemaVersion": 1,
  "name": "Hangul Alphabet",
  "language": "ko",
  "file": "korean/hangul.json",
  "mode": "practice",
  "unit": "characters",
  "version": 4,
  "description": "Learn to read the Korean Hangul alphabet.",
  "display": { "glyph": "한" },
  "answer": { "default": "check", "allowed": ["check", "type"] },
  "ask": ["reading"]
}
```

- `id` (lowercase letters, digits and hyphens, unique across links/storage/API), `name`, `file` and `mode` are required.
- `schemaVersion` is the deck-file format version (`1`); `version` is the content version, bumped when cards change.
- `language` is a BCP-47 tag (invalid or missing files under "Other"); `unit` is the plural count label (default `"cards"`).
- `description` and `display.glyph` are optional; `answer` sets the default/allowed modes (`type` or `check`); `ask` lists `meaning`, `reading` or both.
- `srs` (smart-review decks): optional `lessonSize`, `desiredRetention` (0.7-0.97), `reefAfter` (duration; default `60d`), `labels`, and 34-weight `parameters` overriding `shared/fsrs7/defaultParameters.ts`. Unknown `srs` keys are kept for newer deck files. See [SRS algorithms](../docs/srs-algorithms.md).
- `mode: "practice"` is round-based or endless with no SRS; `mode: "srs"` adds lessons and FSRS-7 reviews.

Card files share one item schema:

```json
{ "key": "optional-stable-id", "type": "vocabulary", "characters": "가", "meanings": ["to go"], "readings": ["ga"], "level": 1, "audio": "/static/audio/korean/..." }
```

`key` is the stable card name used to preserve progress on updates (cards without one match by `characters`); `type` defaults to `vocabulary`; `audio` points under `data/static/`. On first start the database is created and built-in decks are imported, tagging items with their deck id. Adding a JSON file and registry entry makes a new built-in deck; server mode also supports adding, updating and removing linked decks through the UI.

The Korean decks are committed under `data/korean/` with no Korean build scripts; Japanese kana/WaniKani scripts live in `backend/scripts/japanese/`. Sources and audio attribution are in the [root README](../README.md#decks).

## How the SRS works

Every smart-review deck is scheduled by FSRS-7 in `shared/fsrs7/`, a pure module with no clock or storage access.

- Each asked meaning or reading is a separate **memory** stored in `facets` (SQLite/IndexedDB) with its own stability, difficulty, last review and due time. A word has one memory for each thing its deck asks; cards with nothing to type have one self-checked memory.
- A review asks due memories; when both memories of a word are due, the weaker is asked and the other waits.
- **Check yourself** rates a memory 1-4 (Not yet, Hard, Got it, Easy); **Type it** grades to Got it or Not yet. The scheduler computes the next interval from memory state, elapsed time, rating and desired retention.
- A word becomes a **reef word** when every memory is scheduled at least `reefAfter` ahead, recomputed after every review. Reef words leave the queue; bringing one back marks all its memories due now while keeping memory state.
- Default FSRS-7 weights are in `shared/fsrs7/defaultParameters.ts`; decks can override them with `srs.parameters`. Reviews store `fsrs_version`, elapsed days, interval, retrievability and stability/difficulty before/after.
- Schema changes apply in place during development with no migrations, and startup never drops data. If a local DB has an older layout, delete it and restart.

## Grading

A typed answer passes at **80% Levenshtein similarity** to an accepted answer; exact and case-insensitive matches always pass. Meaning answers compare against each `meanings[]` entry, ignoring punctuation/case and common stopwords (`a`, `the`, `in`, `to`, etc.) while rejecting bare stopwords. Check yourself ratings drive scheduling directly.

## Testing

Tests live in [`tests/`](tests) and use Node's built-in runner via `tsx`. They cover grading, FSRS-7 scheduling, review/reef flows and storage.

```bash
npm test
```
