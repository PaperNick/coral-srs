# Simple SRS

[![CI](https://github.com/PaperNick/simple-srs/actions/workflows/ci.yml/badge.svg)](https://github.com/PaperNick/simple-srs/actions)

- **Practice** - Endless, no-SRS stages
- **SRS** - Lessons + stage-based reviews for vocabulary

## Demo

[Demo video](https://github.com/user-attachments/assets/36e1238b-8d8c-4f3d-b593-ccb8410c9a77)

Monorepo with three projects:

- [`backend`](backend)  Express + better-sqlite3 API and SRS scheduler (port `3000`)
- [`frontend`](frontend)  React + Vite SPA (dev on `5173`; built and served by the backend on `3000`)
- [`e2e`](e2e)  Playwright end-to-end suite (boots backend + frontend on `3100` / `5174`)

## Prerequisites

- **Node.js** (pinned to 24 via `.nvmrc`; Node 20+ recommended)
- **npm**

```bash
# Use the pinned Node version
nvm use
```

## Install

```bash
cd backend  && npm ci
cd frontend && npm ci
cd e2e && npm ci
```

## Run (development)

Start both servers together with `start.sh` (stops both cleanly on Ctrl+C):

```bash
./start.sh
```

Ports default to backend `3000` / frontend `5173`; override with the `BACKEND_PORT` / `FRONTEND_PORT` env vars.

Or run them in two terminals:

```bash
cd backend  && npm run dev    # API on :3000 (auto-reloads)
cd frontend && npm start      # UI on :5173 (proxies /api to :3000)
```

Open http://localhost:5173.

## Run (production)

Build the frontend, then run the backend - it serves the built UI:

```bash
cd frontend && npm run build
cd backend  && npm start
```

Open http://localhost:3000

## Notes

- Keyboard shortcuts are configurable via Vite env vars (see [`frontend/README.md`](frontend/README.md) and `frontend/.env.example`).
- Formatting uses Prettier: `npm run format` in each project.
- Backend logic is covered by tests: `cd backend && npm test`.

## E2E tests

A Playwright suite (`e2e/`) exercises the frontend against a fresh, self-contained fixture.

```bash
cd e2e
npm ci
# Run only once
npm run install-browsers
npm test
```
