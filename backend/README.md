# Simple SRS - Backend

Express + SQLite API that powers Simple SRS. It exposes the REST endpoints and runs the spaced-repetition (SRS) scheduling for vocabulary, plus the no-SRS character practice grader.

## Stack

- **Express 5** - HTTP server + static serving of the built frontend
- **better-sqlite3** - local SQLite database
- **Node.js** (sqlite driver requires a Node with prebuilt binaries)

## Setup

```bash
npm ci
```

## Run

### Production

The backend serves the React UI from `../frontend/dist`. Build it first:

```bash
cd ../frontend && npm ci && npm run build
cd ../backend
npm start
```

Then open http://localhost:3000

### Development

```bash
npm run dev
```

This auto-reloads (`tsx watch`). The API is served on http://localhost:3000

### Port & env

- Port defaults to `3000` - override with `BACKEND_PORT`.

```bash
BACKEND_PORT=8080 SIMPLE_SRS_DB=/tmp/srs.sqlite npm start
```

## Testing

They cover the Levenshtein similarity, answer grading (reading, meaning, and self-grading), and the SRS scheduling transitions.

```bash
npm test
```

## How the SRS works

Words progress through stages - `Apprentice I..IV - Guru I/II - Master - Enlightened - Burned`.

A correct answer advances one stage and schedules the next review; a wrong answer drops the word back to `Apprentice I`. Practice items are excluded from SRS stages.

## Grading

A typed answer is graded as **correct if it is at least 80% similar** (by Levenshtein edit distance) to an accepted answer - exact and case-insensitive matches always pass.

Meaning answers compare the typed answer against each stored `meanings[]` entry as a full-string match, dropping common stopwords (`a`/`the`/`in`/`to`/etc.) and ignoring punctuation/case - so `middle` matches *In the middle* - while rejecting bare stopwords.

Cards with no `readings` and no `meanings` are **self-graded**: the review answer endpoint takes a `recalled` flag (true = "Got it", false = "Missed it") instead of a typed input, and the user's accept/reject decision drives the SRS stage change.

## API

| Method | Route                  | Description                                        |
| ------ | ---------------------- | -------------------------------------------------- |
| POST   | `/api/practice/answer` | Grade a practice answer (no SRS state)             |
| POST   | `/api/lesson/complete`| Mark lesson words as learned                       |
| POST   | `/api/review/answer`  | Grade a review answer (feedback only)              |
| POST   | `/api/review/schedule`| Advance/reset an item's SRS stage after a review   |
