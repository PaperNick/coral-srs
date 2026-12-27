# Coral SRS

[![CI](https://github.com/PaperNick/coral-srs/actions/workflows/ci.yml/badge.svg)](https://github.com/PaperNick/coral-srs/actions)

A dataset-driven spaced-repetition and practice app for learning vocabulary. Eight built-in decks cover Bulgarian, Korean, Japanese and Spanish; any deck JSON can also be added from a link.

## Features

- **Practice** - rounds or endless sessions of meaning and reading cards. Answer by typing or with Check yourself (Show answer, then Not yet / Got it); misses return later, with audio and a running tally.
- **Smart review** - lessons teach new words. FSRS-7 reviews give each meaning and reading its own memory, and any word you already know can go straight to the reef. Check yourself is the default, with Not yet and Got it, or all four grades of Not yet, Hard, Got it and Easy in Settings → Grading, plus next-interval previews. Typing answers is optional. Misses return later, Undo takes back the last grade, and sessions end with a summary a few seconds after the last rating unless you stay on the card.
- **Reef words** - a word becomes a reef word once every memory is scheduled far enough ahead (60 days by default). Reef words leave the review queue and can be brought back at any time.
- **Decks** - grouped by language, hide or show decks without losing progress, add custom decks from a JSON link, check for updates, and remove added decks.
- **Settings** - light/dark/system theme, Calm motion, audio autoplay, Mark Correct, session card limit and optional session timer. Per-deck settings cover answer mode, practice focus, session length and memory target (Relaxed, Balanced or Thorough).
- **Keyboard-first** - Enter/Space to reveal or continue, 1-2 (or 1-4) to rate, Z to undo, P for audio; shortcuts are configurable.

## Demo

[Demo video](https://github.com/user-attachments/assets/17976020-9dbf-479c-953e-96d0a27dbbe4)

## Support

Coral SRS is free and open source. If it helps you learn, you can support me:

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/papernick)

## Quick start

Requires Node.js and npm. Use the pinned Node version with `nvm use`.

```bash
npm ci
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix e2e ci
```

Coral SRS runs in two modes:

- **Web mode** (default) - frontend only, with bundled decks/audio and browser IndexedDB. No backend needed.
- **Server mode** - backend and frontend together, with SQLite and the REST API.

```bash
npm start                    # web mode
APP_MODE=server npm start    # server mode
npm start -- --mode server   # same, via CLI flag
```

Open http://localhost:5173. Ports default to backend `3000` and frontend `5173`; override with `BACKEND_PORT` and `FRONTEND_PORT`.

### Production

```bash
# Web: static build in frontend/dist, no backend
npm --prefix frontend run build

# Server: build the API-backed frontend, then serve it from Express on :3000
npm --prefix frontend run build:server
npm --prefix backend start
```

## Decks

| Deck               | Language  | Mode     | Unit       |
| ------------------ | --------- | -------- | ---------- |
| Bulgarian Alphabet | Bulgarian | Practice | characters |
| Bulgarian Words    | Bulgarian | SRS      | words      |
| Hangul Alphabet    | Korean    | Practice | characters |
| Korean Words       | Korean    | SRS      | words      |
| Hiragana           | Japanese  | Practice | characters |
| Katakana           | Japanese  | Practice | characters |
| Japanese Words     | Japanese  | SRS      | words      |
| Spanish Words      | Spanish   | SRS      | words      |

Optional WaniKani decks can be generated with `backend/scripts/japanese/build-wanikani.ts`.

Sources and audio:

- **Bulgarian** - Cyrillic alphabet and the 2,000 most common words (five levels of 400), from [wordfreq](https://github.com/rspeer/wordfreq), [FrequencyWords](https://github.com/hermitdave/FrequencyWords), [Rechko](https://github.com/bgospodinov/bulgarian_dictionary) and [English Wiktionary](https://en.wiktionary.org/) via [Kaikki.org](https://kaikki.org/dictionary/Bulgarian/); audio by ElevenLabs.
- **Korean** - Hangul alphabet and the 2,000 most common words from the [TOPIK 6000 frequency list](https://github.com/johnahnz0rs/frequency-lists); audio by ElevenLabs.
- **Japanese** - Hiragana, Katakana and the 2,000 most common words (five levels of 400), from the [BCCWJ frequency list](https://clrd.ninjal.ac.jp/bccwj/en/freq-list.html), [JMdict](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project) and [JPDB frequency data](https://github.com/Kuuuube/yomitan-dictionaries); audio by ElevenLabs.
- **Spanish** - the 2,000-word beginner deck (the full A1–A2 core plus 300 common B1 words), from [Spanish Forge Phrases Data](https://github.com/SpanishForge/phrases-data) (CC BY-SA 4.0), [FrequencyWords](https://github.com/hermitdave/FrequencyWords) and English Wiktionary via [Kaikki.org](https://kaikki.org/); audio by ElevenLabs.

### Deck files

Built-in decks are registered in `data/datasets.json` and seeded automatically on start. Each deck JSON is an array of cards:

```json
{
  "key": "optional-stable-id",
  "type": "vocabulary",
  "characters": "가",
  "meanings": ["to go"],
  "readings": ["ga"],
  "level": 1,
  "audio": "/static/audio/korean/..."
}
```

`key` keeps card progress through deck updates (without it, cards match by `characters`). Deck entries carry `id`, `name`, `language`, `mode` (`practice` or `srs`), `unit`, `version`, optional `answer` modes, `ask` focus, and an `srs` block for FSRS-7 settings (`lessonSize`, `desiredRetention`, `reefAfter`, `labels`, optional 34-weight `parameters`). See the [backend README](backend/README.md) for the full schema and [SRS algorithms](docs/srs-algorithms.md) for scheduling details.

### Decks from a link

On the Decks page, paste a link to a JSON card list or a deck entry whose `file` points to the cards. The browser fetches the link (the host must allow CORS), validates the deck, and saves it on the device under a unique id, adding a suffix if needed. The link is remembered so later checks can offer updates: new and changed cards are applied, progress on matching cards is kept, and removed cards are only deleted when chosen.

## Development

Monorepo layout:

- [`backend`](backend) - Express + better-sqlite3 API, SQLite storage and static serving (`3000`)
- [`frontend`](frontend) - React + Vite SPA (`5173` in dev)
- [`shared`](shared) - shared domain logic, grading, FSRS-7 scheduler, storage types and service layer
- [`e2e`](e2e) - Playwright end-to-end suite with its own fixture (`3100` / `5174`)

```bash
npm test             # backend + frontend unit + e2e
npm run typecheck    # all three TypeScript projects
npm run format       # Prettier across the monorepo
```

E2E needs Playwright's browser once: `npm --prefix e2e run install-browsers`. A Husky pre-commit hook runs `npm run format`. See the [frontend README](frontend/README.md) for shortcuts and frontend details, and the backend README for dataset sources and SRS internals.

## License

Coral SRS is licensed under the [GNU General Public License v3.0](LICENSE).
