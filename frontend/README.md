# Coral SRS - Frontend

React + Vite single-page app for Coral SRS: practice rounds/endless sessions, lessons, FSRS-7 reviews, deck management and settings.

## Stack

- **React 18** - UI with styled-components
- **Vite 6** - dev server and production bundling

## Setup and run

```bash
npm ci
```

Two modes are selected at build time:

- **Web mode** (default) - frontend only, with bundled decks/audio and IndexedDB.
- **Server mode** - frontend against the Express API on `http://localhost:3000`.

```bash
npm run dev:web      # web mode
npm run dev:server   # server mode
APP_MODE=server npm run dev
```

Set `APP_MODE=server` in `frontend/.env` or `.env.local` to make server mode the default. Vite serves http://localhost:5173 in both modes. `FRONTEND_PORT` changes the dev port; `BACKEND_PORT` sets the proxy target.

## Storage modes

The UI depends on one `Store` contract; Vite bundles only the selected adapter:

- `src/store/http.ts` (server mode) calls the Express REST API.
- `src/store/local.ts` (web mode) drives `SrsService` with `IndexedDbStorage` and bundled datasets from `src/datasets/bundled-source.ts`.

See [storage abstraction](../docs/storage-abstraction.md) for the architecture.

## Build

```bash
npm run build          # static web build in dist/
npm run build:server   # API-backed build for the backend
npm run preview        # preview web build on :4173
npm run preview:server
```

## Features

- **Practice** - rounds or endless sessions over a deck's meaning/reading cards. Answer by typing or Check yourself (Show answer, then Not yet / Got it); misses return after a few cards. Tally, round progress bar, timer and summary.
- **Lessons and reviews** - lessons teach new words; FSRS-7 reviews schedule each meaning and reading as its own memory. Check yourself (default) shows four ratings with next intervals and Undo; Type it grades typed answers automatically. Cards with nothing to type grade directly. Reef words leave the queue and can be brought back from the reef list.
- **Decks and settings** - Decks page groups decks by language, hides/shows them without losing progress, adds decks from a link, checks for updates and removes added decks. Global Settings cover theme, Calm motion, audio autoplay, Mark Correct, session length and the optional session timer; per-deck settings cover answer mode, practice focus, session length override and memory retention (Relaxed/Balanced/Thorough).
- **Sessions** - a card limit or all due/endless, optional countdown timer that pauses with the tab, time's-up summaries with another-session actions, and keyboard shortcuts throughout.

## Tests

Vitest covers the pure functions and storage/service logic:

```bash
npm test
npm run test:watch
```

## Keyboard shortcuts

Shortcuts live in `src/shortcuts.ts` and single-key shortcuts can be rebound with `VITE_` env vars (see `.env.example` for the full list). Keys match `event.key` case-insensitively.

| Action                 | Default | Env override                |
| ---------------------- | ------- | --------------------------- |
| Play audio             | `p`     | `VITE_KEY_PLAY_AUDIO`       |
| Expand details         | `e`     | `VITE_KEY_EXPAND_DETAILS`   |
| Not yet (practice)     | `1`     | `VITE_KEY_PRACTICE_NOT_YET` |
| Got it (practice)      | `2`     | `VITE_KEY_PRACTICE_GOT_IT`  |
| Not yet (review)       | `1`     | `VITE_KEY_REVIEW_NOT_YET`   |
| Hard (review)          | `2`     | `VITE_KEY_REVIEW_HARD`      |
| Got it (review)        | `3`     | `VITE_KEY_REVIEW_GOT_IT`    |
| Easy (review)          | `4`     | `VITE_KEY_REVIEW_EASY`      |
| Undo                   | `z`     | `VITE_KEY_UNDO`             |
| Submit / Reveal / Next | `Enter` | not configurable            |

Space also reveals Check yourself cards. Single-character shortcuts are ignored while typing in a text field.
