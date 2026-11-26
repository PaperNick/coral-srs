# Simple SRS

[![CI](https://github.com/PaperNick/simple-srs/actions/workflows/ci.yml/badge.svg)](https://github.com/PaperNick/simple-srs/actions)

- **Practice** - Endless, no-SRS stages
- **SRS** - Lessons + stage-based reviews

## Demo

[Demo video](https://github.com/user-attachments/assets/eb05010b-b956-4834-b288-8e3da47779c8)

Monorepo with three projects:

- [`backend`](backend)  Express + better-sqlite3 API and SRS scheduler (port `3000`)
- [`frontend`](frontend)  React + Vite SPA (dev on `5173`; built and served by the backend on `3000`)
- [`e2e`](e2e)  Playwright end-to-end suite (boots backend + frontend on `3100` / `5174`)

## Support

Simple SRS is free and open source. If it helps you learn, you can support me:

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/papernick)

## Prerequisites

- Node.js
- npm

```bash
# Use the pinned Node version
nvm use
```

## Install

```bash
npm ci
npm --prefix backend  ci
npm --prefix frontend ci
npm --prefix e2e ci
```

## Run (development)

Start both servers together from the repo root:

```bash
npm start
```

Start just one of them:

```bash
npm run backend
npm run frontend
```

Ports default to backend: `3000`, frontend: `5173`. Override with the `BACKEND_PORT`, `FRONTEND_PORT` env vars:

```bash
BACKEND_PORT=3100 FRONTEND_PORT=5174 npm start
```

Open http://localhost:5173

## Run (production)

Build the frontend, then run the backend (which also serves the frontend app)

```bash
cd frontend && npm run build
cd backend  && npm start
```

Open http://localhost:3000

## Notes

- Keyboard shortcuts are configurable via Vite env vars (see [frontend README](frontend/README.md) and `frontend/.env.example`).
- Formatting uses Prettier: `npm run format` formats the whole monorepo. Use `format:backend`, `format:frontend`, `format:e2e`, `format:root` for just one scope.
- A Husky pre-commit hook runs `npm run format` on every commit.

## Tests

Run the whole suite (backend + frontend unit + e2e) with `npm test`.

### Backend

Unit tests for the Express API, grading, and SRS scheduling:

```bash
npm run test:backend
```

### Frontend

Vitest unit tests for the pure functions:

```bash
npm run test:frontend
```

### E2E

A Playwright suite (`e2e/`) exercises the frontend against a fresh, self-contained fixture.

```bash
npm --prefix e2e ci

# Run only once
npm --prefix e2e run install-browsers

npm run test:e2e
```
