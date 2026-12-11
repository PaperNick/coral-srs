# Coral SRS

[![CI](https://github.com/PaperNick/coral-srs/actions/workflows/ci.yml/badge.svg)](https://github.com/PaperNick/coral-srs/actions)

- **Practice** - rounds or endless practice, no SRS stages
- **SRS** - Lessons + stage-based reviews

## Demo

[Demo video](https://github.com/user-attachments/assets/eb05010b-b956-4834-b288-8e3da47779c8)

Monorepo with three projects:

- [`backend`](backend) Express + better-sqlite3 API and SRS scheduler (port `3000`)
- [`frontend`](frontend) React + Vite SPA (dev on `5173`; built and served by the backend on `3000`)
- [`e2e`](e2e) Playwright end-to-end suite (boots backend + frontend on `3100` / `5174`)

## Support

Coral SRS is free and open source. If it helps you learn, you can support me:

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

Coral SRS can run in two modes:

- **Server mode** - backend and frontend together with SQLite and the REST API.

### Web mode

To start the app in `web` mode:

```bash
npm start
```

```bash
APP_MODE=web npm start
```

```bash
npm start -- --mode web
```

### Server mode

Server mode starts the backend and frontend together with SQLite and the REST API.

```bash
APP_MODE=server npm start
```

```bash
npm start -- --mode server
```

Ports default to backend: `3000`, frontend: `5173`. Override with the `BACKEND_PORT`, `FRONTEND_PORT` env vars:

```bash
BACKEND_PORT=3100 FRONTEND_PORT=5174 APP_MODE=server npm start
```

Open http://localhost:5173

## Run (production)

### Web mode (default build)

```bash
npm --prefix frontend run build
```

Host `frontend/dist/` on any static file server. It needs no backend.

### Server mode

Build the frontend for the API-backed app, then run the backend (which serves `frontend/dist/`):

```bash
npm --prefix frontend run build:server
npm --prefix backend start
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

## License

Coral SRS is licensed under the [GNU General Public License v3.0](LICENSE).
