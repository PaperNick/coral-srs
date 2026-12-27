import { test, expect } from '@playwright/test'
import type { Locator, Page, Response } from '@playwright/test'
import { resetDeck } from './support/db'

/**
 * The app mutates its SQLite DB as tests run, and the flows build on each other
 * (a lesson must run before a review has anything to review). Run serially.
 */
test.describe.configure({ mode: 'serial' })

/**
 * Practice is a round of cards by default (the session length in Settings), and a review takes 50.
 * Most tests are about one card after another, so they start with no session limit; the tests
 * about the session length itself start from the defaults instead.
 */
const NO_LIMIT = { sessionLength: { on: false, amount: 50 } }

// The app may default auto-play on. Keep the suite deterministic unless a test
// explicitly opts in via enableAutoplay() (whose init script runs after this one).
test.beforeEach(async ({ page }) => {
  await page.addInitScript((global: unknown) => {
    localStorage.setItem('coralsrs-autoplay-lesson', 'off')
    localStorage.setItem('coralsrs-autoplay-review', 'off')
    // Only the first load: a reload must keep what the test chose in between.
    if (!localStorage.getItem('coralsrs-prefs')) {
      localStorage.setItem('coralsrs-prefs', JSON.stringify({ global }))
    }
  }, NO_LIMIT)
})

/** Open a deck's settings, and one of its category cards when one is named. */
async function openDeckSettings(deck: Locator, category?: RegExp): Promise<void> {
  await deck.getByRole('button', { name: 'Deck settings' }).click()
  if (category) {
    await deck.page().getByRole('dialog').getByRole('button', { name: category }).click()
  }
}

/** Close Deck settings with its × button (a changed setting is already saved). */
const closeDeckSettings = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()

/** Start with the app's own defaults (a review of 50, a practice round), and keep what the test chooses across reloads. */
async function startFromDefaults(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('defaults')) {
      sessionStorage.setItem('defaults', 'yes')
      localStorage.setItem('coralsrs-prefs', '{}')
    }
  })
}

/** The Korean Words card; the dashboard also lists other smart-review decks. */
const wordsCard = (page: Page) => page.getByRole('article').filter({ hasText: 'Korean Words' })

/** Open Settings, and a category card in it when one is named. It always opens on the list. */
async function openSettings(page: Page, category?: RegExp): Promise<void> {
  await page.getByRole('button', { name: 'Open settings' }).click()
  if (category) {
    await page.getByRole('button', { name: category }).click()
  }
}

/** Fetch a JSON endpoint and assert the request succeeded. */
async function getJson<T>(page: Page, endpoint: string): Promise<T> {
  const response = await page.request.get(endpoint)
  expect(response.ok(), `GET ${endpoint} failed`).toBeTruthy()
  return (await response.json()) as T
}

/** Wait for the summary, then leave it by its back button. */
async function dismissSummary(page: Page): Promise<void> {
  const back = page.getByRole('button', { name: 'Back to the shore' })
  await expect(back).toBeVisible()
  await back.click()
}

interface DueWord {
  id: number
  characters: string
  meanings: string[]
  readings: string[]
  audio: string | null
}

/** What each rating would schedule, as the server sends it with every due memory. */
const NEXT = { 1: 600_000, 2: 86_400_000, 3: 259_200_000, 4: 864_000_000 }

/**
 * Review cards the way the server sends them: one per memory. A real review asks one memory per
 * word; tests that want both of a word's questions ask for them here.
 */
function reviewCards(words: DueWord[], kinds: string[] = ['meaning', 'reading']) {
  return words.flatMap(word => kinds.map(kind => ({ ...word, question_type: kind, next: NEXT })))
}

/** Answer every review-queue request with these cards instead of what is due. */
async function serveReview(page: Page, cards: unknown[]): Promise<void> {
  await page.route(/\/api\/decks\/[^/]+\/review-queue/, route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ due: cards }),
    })
  )
}

/** What a review card asks, and the answer that is right for it, read from what is on screen. */
async function currentReviewQuestion(page: Page, due: DueWord[]) {
  const characters = ((await page.getByTestId('study-word').textContent()) ?? '').trim()
  const word = due.find(item => item.characters === characters)
  if (!word) {
    throw new Error(`Could not find a review card for "${characters}"`)
  }
  const asksReading = (await page.getByRole('textbox', { name: 'Type the reading' }).count()) > 0
  return { word, asksReading, answer: asksReading ? word.readings[0] : word.meanings[0] }
}

/** Type an answer into the review card and check it. */
async function answerReviewCard(page: Page, answer: string): Promise<void> {
  await page.getByRole('textbox', { name: /^Type the/ }).fill(answer)
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('status')).toBeVisible()
}

/** The practice tally: right, not yet and the run, in its accessible name. */
const tally = (page: Page) =>
  page.getByRole('group', { name: /\d+ right, \d+ not yet, \d+ in a row/ })

/** The word on the card in front of you. */
const shownWord = async (page: Page): Promise<string> =>
  ((await page.getByTestId('study-word').textContent()) ?? '').trim()

/** Type into the practice field and check it. */
async function answerPractice(page: Page, text: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Type the reading' }).fill(text)
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('status')).toBeVisible()
}

/** End an endless practice session and dismiss the resulting overview. */
async function finishPractice(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Finish practice' }).click()
  await dismissSummary(page)
}

interface CompleteLessonOptions {
  dismiss?: boolean
}

/** Walk a lesson to completion: reveal each card, then continue until it finishes. */
async function completeLesson(
  page: Page,
  { dismiss = true }: CompleteLessonOptions = {}
): Promise<void> {
  const reveal = page.getByRole('button', { name: 'Show me' })
  await expect(reveal).toBeVisible()
  for (let iteration = 0; iteration < 40; iteration++) {
    if ((await page.getByRole('button', { name: 'Show me' }).count()) === 0) {
      break
    }
    await page.getByRole('button', { name: 'Show me' }).click()
    const next = page.getByRole('button', { name: /Continue|Finish lesson/ })
    await expect(next).toBeVisible()
    const label = (await next.textContent()) || ''
    await next.click()
    await page.waitForTimeout(150)
    if (/Finish lesson/.test(label)) {
      if (dismiss) {
        await dismissSummary(page)
      }
      break
    }
  }
}

const HANGUL_AUDIO = /\/static\/audio\/korean\/hangul\/.+\.mp3$/
const WORD_AUDIO = /\/static\/audio\/korean\/word\/.+\.mp3$/
const AUTOPLAY_REVIEW = 'coralsrs-autoplay-review'
const AUTOPLAY_LESSON = 'coralsrs-autoplay-lesson'

/** Set an autoplay preference in localStorage before the app boots (default is off). */
async function enableAutoplay(page: Page, storageKey: string): Promise<void> {
  await page.addInitScript((key: string) => {
    ;(globalThis as { localStorage: Storage }).localStorage.setItem(key, 'on')
  }, storageKey)
}

/** Wait for an audio request matching `regex` to fire and return the response. */
function waitForAudio(page: Page, regex: RegExp) {
  return page.waitForResponse(res => regex.test(res.url()))
}

/** Count audio requests matching `regex` as they fire. */
function trackAudio(page: Page, regex: RegExp) {
  let count = 0
  const listener = (res: Response) => {
    if (regex.test(res.url())) {
      count++
    }
  }
  page.on('response', listener)
  return {
    count: () => count,
    stop: () => page.off('response', listener),
  }
}

/** Map each hangul character to its accepted readings. */
async function getHangulReadingsByChar(page: Page): Promise<Record<string, string[]>> {
  const { items } = await getJson<{ items: Array<{ characters: string; readings: string[] }> }>(
    page,
    '/api/decks/hangul/items'
  )
  return Object.fromEntries(items.map(i => [i.characters, i.readings]))
}

test('dashboard lists each dataset as its own card', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()

  // Practice card - metadata comes from data/datasets.json, not the UI
  const hangul = page.getByRole('article').filter({ hasText: 'Hangul Alphabet' })
  await expect(hangul).toBeVisible()
  await expect(hangul.getByTestId('chip')).toHaveText('Practice')
  await expect(hangul.getByRole('button', { name: 'Practice' })).toBeVisible()

  // Words (SRS) card - seeded words exist
  const words = page.getByRole('article').filter({ hasText: 'Korean Words' })
  await expect(words.getByRole('heading', { name: 'Korean Words' })).toBeVisible()
  await expect(words.getByTestId('chip')).toHaveText('Smart review')
  await expect(words.getByRole('button', { name: /Learn \d+ new/ })).toBeVisible()

  // Deck counts from the API line up with the UI
  const alpha = await getJson<{ items: { length: number } }>(page, '/api/decks/hangul/items')
  expect(alpha.items.length).toBe(3)
  await expect(hangul.getByTestId('deck-meta')).toContainText('3 characters')

  const { datasets } = await getJson<{
    datasets: Array<{ id: string; total: number; mode: string }>
  }>(page, '/api/decks')
  expect(datasets.length).toBe(5)
  const wordDeck = datasets.find(d => d.id === 'words')
  expect(wordDeck!.total).toBeGreaterThan(0)
  await expect(words.getByTestId('deck-meta')).toContainText(
    `${wordDeck!.total.toLocaleString('en')} words`
  )
  expect(wordDeck!.mode).toBe('srs')
})

test('renders a card purely from datasets.json metadata', async ({ page }) => {
  await page.route('**/api/decks', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        datasets: [
          {
            id: 'xyz',
            name: 'Mystery Deck',
            language: 'ko',
            mode: 'practice',
            unit: 'characters',
            description: 'A made-up dataset.',
            total: 7,
          },
        ],
      }),
    })
  )

  await page.goto('/')
  const deck = page.getByRole('article').filter({ hasText: 'Mystery Deck' })
  await expect(deck).toBeVisible()
  await expect(deck.getByTestId('chip')).toHaveText('Practice')
  await expect(deck.getByTestId('deck-meta')).toContainText('7 characters')
  await expect(deck.getByRole('button', { name: 'Practice' })).toBeVisible()
  // A practice dataset shows only practice UI
  await expect(deck.getByRole('button', { name: /Learn \d+ new/ })).toHaveCount(0)
  await expect(deck.getByRole('button', { name: /Review \d+/ })).toHaveCount(0)
})

test("the Learn button follows the deck's own lesson size", async ({ page }) => {
  await page.goto('/')
  // Review Demo sets lessonSize 6 (the default is 5) and has six new words.
  const deck = page.getByRole('article').filter({ hasText: 'Review Demo' })
  await expect(deck.getByRole('button', { name: /Learn 6 new/ })).toBeVisible()

  const lesson = await getJson<{ items: unknown[] }>(page, '/api/decks/review-demo/lessons/next')
  expect(lesson.items).toHaveLength(6)
})

test('tells the person when the deck list skipped or adjusted an entry', async ({ page }) => {
  await page.route('**/api/decks', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        datasets: [],
        warnings: ["Skipped deck 'hangul': another deck already uses that id."],
      }),
    })
  )

  await page.goto('/')
  const toast = page.getByText("Skipped deck 'hangul': another deck already uses that id.")
  await expect(toast).toBeVisible()
  await toast.click()
  await expect(toast).toHaveCount(0)
})

test('shows the empty state when no datasets are configured', async ({ page }) => {
  await page.route('**/api/decks', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ datasets: [] }),
    })
  )

  await page.goto('/')
  const empty = page.getByTestId('empty-state')
  await expect(empty).toBeVisible()
  await expect(empty).toContainText('Your reef is quiet.')
  await expect(empty).toContainText('data/datasets.json')
})

test('theme toggle does not reset the current practice item', async ({ page }) => {
  await page.goto('/')
  await page
    .getByRole('button', { name: /Practice/ })
    .first()
    .click()
  const charBefore = await shownWord(page)

  await openSettings(page, /^Appearance/)
  await page.getByRole('button', { name: 'Light' }).click()

  const charAfter = await shownWord(page)
  expect(charAfter).toBe(charBefore)
})

test('theme: auto-detects OS preference and toggles', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  // No saved choice -> follows the OS (dark)
  await expect(page.locator('html')).toHaveClass(/dark/)

  // Toggle to light -> persisted, so it survives a reload even though the OS is dark
  await openSettings(page, /^Appearance/)
  await page.getByRole('button', { name: 'Light' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
})

test('alphabet practice: grading, tally, input clears, Enter advances, stop', async ({ page }) => {
  await page.goto('/')
  const readingsByChar = await getHangulReadingsByChar(page)

  await page
    .getByRole('button', { name: /Practice/ })
    .first()
    .click()

  await expect(tally(page)).toContainText('#0')

  const firstChar = await shownWord(page)
  expect(readingsByChar[firstChar]).toBeTruthy()

  // Audio is offered only once the card is answered
  await expect(page.getByRole('button', { name: /Listen/ })).toHaveCount(0)

  // Correct answer -> Sea strip + tally
  await answerPractice(page, readingsByChar[firstChar][0])
  await expect(page.getByRole('status')).toContainText('Another layer.')
  await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row')

  // After answering, Listen is on the card and the Reading panel has its speaker.
  await expect(page.getByRole('button', { name: /Listen/ })).toBeVisible()
  await page.keyboard.press('e')
  await expect(page.getByRole('button', { name: 'Play audio' })).toBeVisible()

  // Pressing "p" plays the character audio (first play -> real request).
  const pAudioPromise = waitForAudio(page, HANGUL_AUDIO)
  await page.keyboard.press('p')
  const pAudioRes = await pAudioPromise
  expect(pAudioRes.ok()).toBeTruthy()

  // Enter acts as "Next" and the field clears for the new card (regression)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Type the reading' })).toHaveValue('')
  expect((await shownWord(page)).length).toBeGreaterThan(0)

  // Not-yet answer -> Peach strip, miss tallied, run resets
  await answerPractice(page, 'zzzzzz')
  await expect(page.getByRole('status')).toContainText('Not yet. Let’s anchor it.')
  await expect(tally(page)).toHaveAccessibleName('1 right, 1 not yet, 0 in a row')

  // "Show me" reveals without scoring
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Show me' }).click()
  await expect(page.getByRole('status')).toContainText('not scored')
  await expect(tally(page)).toHaveAccessibleName('1 right, 1 not yet, 0 in a row')

  // Finish -> overview -> dashboard
  await finishPractice(page)
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()
})

test('practice round: a small deck is a round of all its cards, misses come back, the last card finishes it', async ({
  page,
}) => {
  // No override: practice follows the session length in Settings (50), so a 3-card deck is a round of 3.
  await startFromDefaults(page)
  await page.goto('/')
  const readingsByChar = await getHangulReadingsByChar(page)
  await page
    .getByRole('button', { name: /Practice/ })
    .first()
    .click()
  await expect(tally(page)).toContainText('0/3')

  // A miss is not anchored: the count stays, and the card comes back.
  await answerPractice(page, 'zzzzzz')
  await expect(page.getByRole('status')).toContainText('Not yet')
  await expect(tally(page)).toContainText('0/3')
  await page.keyboard.press('Enter')

  // Anchor card after card; the last one says Finish round.
  let finished = false
  for (let turn = 0; turn < 12 && !finished; turn++) {
    const word = await shownWord(page)
    await answerPractice(page, readingsByChar[word][0])
    const finish = page.getByRole('button', { name: 'Finish round' })
    if (await finish.isVisible()) {
      await expect(tally(page)).toContainText('3/3')
      await finish.click()
      finished = true
    } else {
      await page.keyboard.press('Enter')
    }
  }
  expect(finished).toBe(true)

  await expect(page.getByText('Round complete')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Three cards,\s*all anchored/ })).toBeVisible()
  // The miss along the way counts as not yet, so accuracy is below 100% though every card ended right.
  await expect(page.getByText('Not yet', { exact: true })).toBeVisible()

  // Another round starts over from 0.
  await page.getByRole('button', { name: 'Another round' }).click()
  await expect(tally(page)).toContainText('0/3')
})

test('practice round: Finish practice early shows the normal summary, not the round one', async ({
  page,
}) => {
  await startFromDefaults(page)
  await page.goto('/')
  const readingsByChar = await getHangulReadingsByChar(page)
  await page
    .getByRole('button', { name: /Practice/ })
    .first()
    .click()
  const word = await shownWord(page)
  await answerPractice(page, readingsByChar[word][0])
  await expect(tally(page)).toContainText('1/3')
  await page.getByRole('button', { name: 'Finish practice' }).click()
  await expect(page.getByRole('heading', { name: 'Nice reps.' })).toBeVisible()
  await expect(page.getByText('Practice complete')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Another round' })).toHaveCount(0)
})

test('deck settings: a practice deck follows the session length, or has its own round or endless', async ({
  page,
}) => {
  await startFromDefaults(page)
  await page.goto('/')
  const hangul = page.getByRole('article').filter({ hasText: 'Hangul Alphabet' })
  await expect(hangul.getByText(/^Round of|^Endless/)).toHaveCount(0)

  await openDeckSettings(hangul, /^Session length/)
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Same as Settings')).toBeVisible()
  await expect(dialog.getByRole('radio', { name: 'Round of 50' })).toBeChecked()

  // The number is the deck's own now, and the card says so.
  await dialog
    .getByRole('group', { name: 'Cards in a round' })
    .getByRole('button', { name: 'Less' })
    .click()
  await expect(dialog.getByRole('radio', { name: 'Round of 40' })).toBeChecked()
  await closeDeckSettings(page)
  await expect(hangul.getByText('Round of 40')).toBeVisible()

  // Endless is its own choice, and keeps the number for later.
  await openDeckSettings(hangul, /^Session length/)
  await dialog.getByRole('radio', { name: 'Endless' }).click()
  await expect(dialog.getByRole('radio', { name: 'Endless' })).toBeChecked()
  await expect(
    dialog.getByRole('group', { name: 'Cards in a round' }).getByRole('button', { name: 'More' })
  ).toBeDisabled()
  await closeDeckSettings(page)
  await expect(hangul.getByText('Endless', { exact: true })).toBeVisible()

  // Back to following Settings: no chip.
  await openDeckSettings(hangul, /^Session length/)
  await dialog.getByRole('button', { name: /^Use Settings default \(a round of 50\)/ }).click()
  await expect(dialog.getByText('Same as Settings')).toBeVisible()
  await closeDeckSettings(page)
  await expect(hangul.getByText(/^Round of|^Endless/)).toHaveCount(0)
})

/** Answer the card in front of you, whichever question it asks. Returns what it was: "日:meaning". */
async function answerAnyCard(
  page: Page,
  byChar: Record<string, { meanings: string[]; readings: string[] }>
): Promise<string> {
  const word = await shownWord(page)
  const asksMeaning = await page.getByText('What does it mean?').isVisible()
  const answer = byChar[word][asksMeaning ? 'meanings' : 'readings'][0]
  await page
    .getByRole('textbox', { name: asksMeaning ? 'Type the meaning' : 'Type the reading' })
    .fill(answer)
  await page.getByRole('button', { name: 'Check' }).click()
  await expect(page.getByRole('status')).toContainText('Another layer.')
  await page.getByRole('button', { name: /^Next/ }).click()
  // The next card replaces this one: wait for its field before reading the word again.
  await expect(page.getByRole('textbox')).toBeEnabled()
  return `${word}:${asksMeaning ? 'meaning' : 'reading'}`
}

test('practice: a deck with meanings and readings asks both cards, and Deck settings can focus one', async ({
  page,
}) => {
  await page.goto('/')
  const { items } = await getJson<{
    items: Array<{ characters: string; meanings: string[]; readings: string[] }>
  }>(page, '/api/decks/kanji-demo/items')
  const byChar = Object.fromEntries(items.map(item => [item.characters, item]))
  const kanji = page.getByRole('article').filter({ hasText: 'Kanji Demo' })
  const dialog = page.getByRole('dialog')

  // An alphabet only has readings, so there is nothing to choose between.
  await openDeckSettings(page.getByRole('article').filter({ hasText: 'Hangul Alphabet' }))
  await expect(dialog.getByRole('button', { name: /^How you answer/ })).toBeVisible()
  await expect(dialog.getByRole('button', { name: /^What to practice/ })).toHaveCount(0)
  await closeDeckSettings(page)

  await openDeckSettings(kanji)
  await expect(dialog.getByRole('button', { name: /^What to practice/ })).toContainText(
    'Meaning + reading'
  )
  await dialog.getByRole('button', { name: /^What to practice/ }).click()
  await expect(dialog.getByRole('radio', { name: 'Meaning + reading' })).toBeChecked()
  await closeDeckSettings(page)

  // Both: four characters give eight different cards, and a character is never shown twice in a row.
  await kanji.getByRole('button', { name: 'Practice', exact: true }).click()
  await expect(page.getByTestId('study-word')).toBeVisible()
  const shown: string[] = []
  for (let turn = 0; turn < 8; turn++) {
    shown.push(await answerAnyCard(page, byChar))
  }
  expect(new Set(shown).size).toBe(8)
  expect(shown.some((card, i) => i > 0 && card.split(':')[0] === shown[i - 1].split(':')[0])).toBe(
    false
  )
  await finishPractice(page)

  // Only the meaning: four cards, every one a meaning.
  await openDeckSettings(kanji, /^What to practice/)
  await dialog.getByRole('radio', { name: 'Meaning', exact: true }).click()
  await expect(dialog.getByRole('radio', { name: 'Meaning', exact: true })).toBeChecked()
  await closeDeckSettings(page)
  await kanji.getByRole('button', { name: 'Practice', exact: true }).click()
  await expect(page.getByTestId('study-word')).toBeVisible()
  const meanings: string[] = []
  for (let turn = 0; turn < 4; turn++) {
    meanings.push(await answerAnyCard(page, byChar))
  }
  expect(meanings.every(card => card.endsWith(':meaning'))).toBe(true)
  expect(new Set(meanings).size).toBe(4)
  await finishPractice(page)
})

test('practice: finishing shows a session summary with stats', async ({ page }) => {
  await page.goto('/')
  const readingsByChar = await getHangulReadingsByChar(page)

  await page
    .getByRole('button', { name: /Practice/ })
    .first()
    .click()

  const firstChar = await shownWord(page)
  await answerPractice(page, readingsByChar[firstChar][0])
  await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row')

  await page.getByRole('button', { name: 'Finish practice' }).click()

  await expect(page.getByRole('heading', { name: 'Nice reps.' })).toBeVisible()
  for (const label of ['Answered', 'Right', 'Not yet', 'Accuracy', 'Best run', 'Time']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible()
  }
  await dismissSummary(page)
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()
})

test('practice: Mark Correct overrides a not-yet answer when enabled', async ({ page }) => {
  await page.addInitScript((key: string) => {
    ;(globalThis as { localStorage: Storage }).localStorage.setItem(key, 'on')
  }, 'coralsrs-mark-correct')
  await page.goto('/')

  await page
    .getByRole('button', { name: /Practice/ })
    .first()
    .click()

  // Type a deliberately different answer so the card is graded not yet.
  await answerPractice(page, 'zzzzzz')
  await expect(page.getByRole('status')).toContainText('Not yet')

  // The override button appears; clicking it flips the result and the tally.
  await page.getByRole('button', { name: 'I was right' }).click()
  await expect(page.getByRole('status')).toContainText('Another layer.')
  await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row')
})

test('practice: a card with nothing to type is graded directly, and Undo takes it back', async ({
  page,
}) => {
  await page.goto('/')

  const card = page.getByRole('article').filter({ hasText: 'Hangul - Seen' })
  await card.getByRole('button', { name: 'Practice' }).click()

  // Nothing to type, so nothing to show: just Not yet / Got it. Undo is not offered before a grade.
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Show answer' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()

  // Got it counts at once and the next card follows.
  await page.getByRole('button', { name: /^Got it/ }).click()
  await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row')
  await expect(page.getByRole('button', { name: 'Undo Got it' })).toBeEnabled()

  // Not yet resets the run.
  await page.getByRole('button', { name: /^Not yet/ }).click()
  await expect(tally(page)).toHaveAccessibleName('1 right, 1 not yet, 0 in a row')

  // Undo takes back that last grade only.
  await page.getByRole('button', { name: 'Undo Not yet' }).click()
  await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()

  await finishPractice(page)
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()
})

test('practice: nothing-to-type cards are graded with 1 and 2, and Z undoes', async ({ page }) => {
  await page.goto('/')

  const card = page.getByRole('article').filter({ hasText: 'Hangul - Seen' })
  await card.getByRole('button', { name: 'Practice' }).click()
  await expect(page.getByRole('button', { name: /^Got it/ })).toBeEnabled()

  // The key may land before the card's handler is attached, so press until it takes (a press
  // after the card is graded does nothing to the same card).
  await expect(async () => {
    await page.keyboard.press('2')
    await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row', {
      timeout: 1000,
    })
  }).toPass()

  await expect(page.getByRole('button', { name: /^Not yet/ })).toBeEnabled()
  await expect(async () => {
    await page.keyboard.press('1')
    await expect(tally(page)).toHaveAccessibleName('1 right, 1 not yet, 0 in a row', {
      timeout: 1000,
    })
  }).toPass()

  await page.keyboard.press('z')
  await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row')

  await finishPractice(page)
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()
})

test('practice: a nothing-to-type card with audio offers Listen before you grade', async ({
  page,
}) => {
  await page.goto('/')

  const card = page.getByRole('article').filter({ hasText: 'Hangul - Seen' })
  await card.getByRole('button', { name: 'Practice' }).click()

  // The sound is all there is to check, so Listen is on the card from the start.
  const play = page.getByRole('button', { name: /Listen/ })
  await expect(play).toBeVisible()

  const audioPromise = waitForAudio(page, HANGUL_AUDIO)
  await play.click()
  const audioRes = await audioPromise
  expect(audioRes.ok()).toBeTruthy()

  // Nothing was graded, so Finish just leaves.
  await page.getByRole('button', { name: 'Finish practice' }).click()
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()
})

test('practice: auto-plays audio after answering when autoplay is enabled', async ({ page }) => {
  // Enable auto-play before the app boots, so it reads "on" from storage.
  await enableAutoplay(page, AUTOPLAY_REVIEW)
  await page.goto('/')

  const readingsByChar = await getHangulReadingsByChar(page)

  await page
    .getByRole('button', { name: /Practice/ })
    .first()
    .click()

  const firstChar = await shownWord(page)
  expect(readingsByChar[firstChar]).toBeTruthy()

  // Answer the card; with autoplay on the audio request fires without pressing "p".
  const audioPromise = waitForAudio(page, HANGUL_AUDIO)
  await answerPractice(page, readingsByChar[firstChar][0])

  const audioRes = await audioPromise
  expect(audioRes.ok()).toBeTruthy()

  await finishPractice(page)
})

test('word lesson: auto-plays word audio only on the Reading step, not Meaning', async ({
  page,
}) => {
  await enableAutoplay(page, AUTOPLAY_LESSON)
  await page.goto('/')

  const lesson = await getJson<{ items: Array<{ audio: string | null }> }>(
    page,
    '/api/decks/words/lessons/next'
  )
  expect(lesson.items.length).toBeGreaterThan(0)
  if (!lesson.items[0].audio) {
    return // nothing to verify if the first word has no audio
  }

  await wordsCard(page)
    .getByRole('button', { name: /Learn \d+ new/ })
    .click()

  // Track any word-audio requests fired during the lesson.
  const audio = trackAudio(page, WORD_AUDIO)

  // Step 1 is a Meaning prompt (the lesson teaches meaning, then reading).
  await expect(page.getByText('New word · what it means')).toBeVisible()
  await page.getByRole('button', { name: 'Show me' }).click()
  await page.waitForTimeout(400)
  expect(audio.count()).toBe(0) // no autoplay on a Meaning card

  // Continue to the Reading step: auto-play should now fire.
  await page.getByRole('button', { name: /Continue/ }).click()
  await expect(page.getByText('New word · how it sounds')).toBeVisible()
  await page.getByRole('button', { name: 'Show me' }).click()
  await expect.poll(() => audio.count()).toBeGreaterThan(0)

  audio.stop()
})

test('word lesson: pressing "p" plays the word audio after reveal', async ({ page }) => {
  await page.goto('/')
  const lesson = await getJson<{ items: Array<{ audio: string | null }> }>(
    page,
    '/api/decks/words/lessons/next'
  )
  expect(lesson.items.length).toBeGreaterThan(0)
  if (!lesson.items[0].audio) {
    return // nothing to verify if the word has no audio
  }

  await wordsCard(page)
    .getByRole('button', { name: /Learn \d+ new/ })
    .click()
  await page.getByRole('button', { name: 'Show me' }).click()
  const pAudioPromise = waitForAudio(page, WORD_AUDIO)
  await page.keyboard.press('p')
  const pAudioRes = await pAudioPromise
  expect(pAudioRes.ok()).toBeTruthy()
})

test('word lesson walks meaning + reading steps and completes', async ({ page }) => {
  await page.goto('/')
  const lesson = await getJson<{ items: Array<{ meanings: string[] }> }>(
    page,
    '/api/decks/words/lessons/next'
  )
  expect(lesson.items.length).toBeGreaterThan(0)
  const expectedSteps = lesson.items.reduce((n, it) => n + (it.meanings.length ? 1 : 0) + 1, 0)

  await wordsCard(page)
    .getByRole('button', { name: /Learn \d+ new/ })
    .click()
  await expect(page.getByRole('img', { name: 'Words in this lesson' })).toBeVisible()
  await expect(page.getByText('New word · what it means')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show me' })).toBeVisible()

  await completeLesson(page, { dismiss: false })

  // The lesson summary shows what was learned, with both follow-up actions.
  await expect(page.getByRole('heading', { name: /new words? on your reef/ })).toBeVisible()
  await expect(page.getByText('Words learned')).toBeVisible()
  await expect(page.getByRole('button', { name: /Learn \d+ more/ })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Review them now' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to the shore' }).click()

  // Back on the dashboard, SRS stats moved (some words are now learning)
  await expect(wordsCard(page).getByRole('button', { name: /Learn \d+ new/ })).toBeVisible()
  const { datasets } = await getJson<{
    datasets: Array<{ id: string; learning: number }>
  }>(page, '/api/decks')
  const words = datasets.find(d => d.id === 'words')
  expect(words!.learning).toBeGreaterThan(0)
  // the number of lesson steps we walked matches the words we learned
  expect(words!.learning).toBeGreaterThanOrEqual(expectedSteps / 2)
})

test('word review: auto-plays word audio only when prompted for Reading, not Meaning', async ({
  page,
}) => {
  await enableAutoplay(page, AUTOPLAY_REVIEW)
  await page.goto('/')

  // The preceding "lesson walks" test completed a lesson, so the words it learned
  // are now due. This test reuses those due items (it does NOT run its own lesson,
  // because the 10-word seed only supports two full lessons in this serial suite).
  await expect(wordsCard(page).getByRole('button', { name: /Review \d+/ })).toBeEnabled()

  // Fetch the due words so we can look up the correct answer for whatever card we are shown.
  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/words/review-queue')
  expect(due.length).toBeGreaterThan(0)
  expect(due.filter(d => d.audio).length).toBeGreaterThanOrEqual(1)

  // A real review asks one memory per word; serve both so a Reading and a Meaning card show up.
  await serveReview(page, reviewCards(due))
  await wordsCard(page)
    .getByRole('button', { name: /Review \d+/ })
    .click()

  // Track any word-audio requests fired during review.
  const audio = trackAudio(page, WORD_AUDIO)

  // Walk the (client-shuffled) queue: a Meaning prompt must NOT autoplay, a
  // Reading one must. Only cards that actually have audio can prove either.
  // Each due word becomes two cards (Reading + Meaning), so there are at most
  // `due.length * 2` cards to walk.
  const totalCards = due.length * 2
  let sawReadingAutoplay = false
  let sawMeaningQuiet = false
  for (let index = 0; index < totalCards; index++) {
    const { word, asksReading, answer } = await currentReviewQuestion(page, due)

    const before = audio.count()
    await answerReviewCard(page, answer)

    // Only cards with audio can produce an auditable request either way.
    if (word.audio) {
      if (asksReading) {
        // Auto-play fires on a Reading card: wait for the audio request.
        await expect.poll(() => audio.count() - before, { timeout: 5_000 }).toBeGreaterThan(0)
        sawReadingAutoplay = true
      } else {
        // A Meaning card never auto-plays: give any stray request time to show up.
        await page.waitForTimeout(200)
        expect(audio.count() - before).toBe(0)
        sawMeaningQuiet = true
      }
    }

    if (sawReadingAutoplay && sawMeaningQuiet) {
      break
    }

    // Advance to the next card.
    await page.keyboard.press('Enter')
  }

  audio.stop()
  expect(sawReadingAutoplay).toBe(true)
  expect(sawMeaningQuiet).toBe(true)
})

test('word review: grading by meaning/reading, Enter to continue', async ({ page }) => {
  await page.goto('/')

  // Need due items: run a lesson first, then "Review them now" goes straight into them.
  await wordsCard(page)
    .getByRole('button', { name: /Learn \d+ new/ })
    .click()
  await completeLesson(page, { dismiss: false })

  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/words/review-queue')
  expect(due.length).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Review them now' }).click()
  await expect(page).toHaveURL(/#\/review\/words$/)

  // Read what's actually shown (the queue is shuffled), then answer it.
  const { word, answer } = await currentReviewQuestion(page, due)
  await answerReviewCard(page, answer)
  await expect(page.getByRole('status')).toContainText('Another layer.')

  // Details start closed; "e" opens them, and shows the meaning and the reading.
  const details = page.getByRole('button', { name: /^Details/ })
  await expect(details).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('e')
  await expect(details).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText(word.readings[0], { exact: true }).first()).toBeVisible()

  // Pressing "p" plays the word audio (only words that have audio).
  if (word.audio) {
    const pAudioPromise = waitForAudio(page, WORD_AUDIO)
    await page.keyboard.press('p')
    const pAudioRes = await pAudioPromise
    expect(pAudioRes.ok()).toBeTruthy()
  } else {
    await expect(page.getByText('No audio')).toBeVisible()
  }

  // Enter (not the button) continues to the next card, with an empty field
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: /^Type the/ })).toHaveValue('')

  // Finish the review and leave the overview.
  await page.getByRole('button', { name: 'Finish review' }).click()
  await dismissSummary(page)
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()
})

test('word review: a miss shows the answer calmly, and "I was right" overrides it', async ({
  page,
}) => {
  await page.goto('/')
  await expect(wordsCard(page).getByRole('button', { name: /Review \d+/ })).toBeEnabled()
  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/words/review-queue')

  await wordsCard(page)
    .getByRole('button', { name: /Review \d+/ })
    .click()

  const { answer } = await currentReviewQuestion(page, due)
  await answerReviewCard(page, 'zzzzzz')
  const strip = page.getByRole('status')
  await expect(strip).toContainText('Not yet. Let’s anchor it.')
  await expect(strip).toContainText(answer)

  await strip.getByRole('button', { name: 'I was right' }).click()
  await expect(strip).toContainText('Another layer.')
  await expect(strip.getByRole('button', { name: 'I was right' })).toHaveCount(0)

  // The miss was marked right, so the memory is a recall and the word got stronger.
  await page.getByRole('button', { name: 'Finish review' }).click()
  await expect(page.getByRole('heading', { name: /Every word got stronger/ })).toBeVisible()
  await expect(page.getByRole('img', { name: '1 of 1 word got stronger' })).toBeVisible()
  await dismissSummary(page)
})

test('word review: "Show me" reveals the answer without typing', async ({ page }) => {
  await page.goto('/')
  await expect(wordsCard(page).getByRole('button', { name: /Review \d+/ })).toBeEnabled()
  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/words/review-queue')

  await wordsCard(page)
    .getByRole('button', { name: /Review \d+/ })
    .click()

  const { answer } = await currentReviewQuestion(page, due)
  await page.getByRole('button', { name: 'Show me' }).click()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText(answer)
  await expect(page.getByRole('button', { name: 'I was right' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Finish review' }).click()
  await expect(page.getByRole('heading', { name: /Anchored/ })).toBeVisible()
  await dismissSummary(page)
})

test('word review: an item with nothing to type is graded directly, by key or click', async ({
  page,
}) => {
  await page.goto('/')
  await expect(wordsCard(page).getByRole('button', { name: /Review \d+/ })).toBeEnabled()
  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/words/review-queue')

  // The same word with no meanings or readings: nothing to type, so it is a recall card.
  const bare = { ...due[0], meanings: [], readings: [] }
  await serveReview(page, reviewCards([bare], ['self-grade']))
  // The server has no such card, so answer the rating as it would for one.
  await page.route(new RegExp(`/api/items/${bare.id}/reviews$`), route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        srs_state: 'learning',
        reef: false,
        intervalMs: NEXT[3],
        dueAt: Date.now() + NEXT[3],
        grew: true,
        next: NEXT,
      }),
    })
  )
  await wordsCard(page)
    .getByRole('button', { name: /Review \d+/ })
    .click()

  await expect(page.getByTestId('study-word')).toHaveText(bare.characters)
  await expect(page.getByText('Do you know it?')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)

  // Got it (2) counts at once. The only card stays on screen so the rating can still be undone.
  await page.keyboard.press('2')
  await expect(page.getByRole('button', { name: /^Got it/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(page.getByRole('button', { name: 'Undo Got it' })).toBeEnabled()
  await expect(page.getByRole('heading', { name: /Every word got stronger/ })).toHaveCount(0)

  await page.keyboard.press('z')
  await expect(page.getByRole('button', { name: /^Got it/ })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()

  await page.keyboard.press('2')
  await page.getByRole('button', { name: 'Finish review' }).click()
  await expect(page.getByRole('heading', { name: /Every word got stronger/ })).toBeVisible()
  await expect(page.getByRole('img', { name: '1 of 1 word got stronger' })).toBeVisible()
  await dismissSummary(page)
})

test('word review: each memory of a word is scheduled on its own, and the word waits once both are right', async ({
  page,
}) => {
  await page.goto('/')

  await expect(wordsCard(page).getByRole('button', { name: /Review \d+/ })).toBeEnabled()

  const dueWords = async (): Promise<number> => {
    const { datasets } = await getJson<{ datasets: Array<{ id: string; due: number }> }>(
      page,
      '/api/decks'
    )
    return datasets.find(d => d.id === 'words')!.due
  }
  const dueBefore = await dueWords()

  // Pin the review to a single word and serve both of its memories (a real review asks one at a time).
  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/words/review-queue')
  const target = due[0]
  expect(target).toBeTruthy()
  await serveReview(page, reviewCards([target]))

  await wordsCard(page)
    .getByRole('button', { name: /Review \d+/ })
    .click()

  // The queue is this word's reading and meaning memories (shuffled). Answer both.
  const answered = new Set<string>()
  for (let index = 0; index < 2; index++) {
    const { asksReading, answer } = await currentReviewQuestion(page, [target])
    await answerReviewCard(page, answer)
    await expect(page.getByRole('status')).toContainText('Another layer.')
    answered.add(asksReading ? 'reading' : 'meaning')
    await page.keyboard.press('Enter')
  }
  expect(answered.has('reading')).toBe(true)
  expect(answered.has('meaning')).toBe(true)

  // Both memories are scheduled ahead, so the word is no longer due.
  await expect.poll(dueWords, { timeout: 5_000 }).toBe(dueBefore - 1)

  // Both right: the word got stronger, and the only action returns to the dashboard.
  await expect(page.getByRole('heading', { name: /Every word got stronger/ })).toBeVisible()
  await expect(page.getByRole('img', { name: '1 of 1 word got stronger' })).toBeVisible()
  await expect(page.getByText('Words reviewed')).toBeVisible()
  await dismissSummary(page)
  await expect(page.getByRole('button', { name: /go to the shore/i })).toBeVisible()
})

test('word review: when only some words got stronger, the summary says the reef grew', async ({
  page,
}) => {
  await page.goto('/')
  await expect(wordsCard(page).getByRole('button', { name: /Review \d+/ })).toBeEnabled()
  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/words/review-queue')
  expect(due.length).toBeGreaterThanOrEqual(2)
  const [good, missed] = due

  await serveReview(page, reviewCards([good, missed], ['meaning']))
  await wordsCard(page)
    .getByRole('button', { name: /Review \d+/ })
    .click()

  // Answer the first word right and miss the second.
  for (let card = 0; card < 2; card++) {
    const { word, answer } = await currentReviewQuestion(page, [good, missed])
    const isGood = word.characters === good.characters
    await answerReviewCard(page, isGood ? answer : 'zzzzzz')
    await page.keyboard.press('Enter')
  }

  // The missed memory comes back at the end; finish with it still waiting.
  await page.getByRole('button', { name: 'Finish review' }).click()
  await expect(page.getByRole('heading', { name: /Your reef grew/ })).toBeVisible()
  await expect(page.getByRole('img', { name: '1 of 2 words got stronger' })).toBeVisible()
  await dismissSummary(page)
})

test('deck progress opens a details modal; Escape closes it and focus returns', async ({
  page,
}) => {
  await page.goto('/')
  const opener = page.getByRole('button', { name: /Deck progress for Korean Words/ })
  await opener.click()

  const dialog = page.getByRole('dialog', { name: 'Korean Words' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('reef words')
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('screens live in the URL: Back returns to the dashboard and a refresh keeps the session', async ({
  page,
}) => {
  await page.goto('/')
  const hangul = page.getByRole('article').filter({ hasText: 'Hangul Alphabet' })
  await hangul.getByRole('button', { name: 'Practice' }).click()
  await expect(page).toHaveURL(/#\/practice\/hangul$/)
  await expect(page.getByTestId('study-word')).toBeVisible()

  await page.reload()
  await expect(page.getByTestId('study-word')).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Hangul Alphabet' })).toBeVisible()
  await expect(page).not.toHaveURL(/#\/practice/)
})

test('a link to a deck that does not exist says so and offers a way back', async ({ page }) => {
  await page.goto('/#/review/no-such-deck')
  await expect(page.getByRole('heading', { name: "That deck isn't in your reef." })).toBeVisible()
  await expect(page).toHaveTitle(/Deck not found/)

  await page.getByRole('button', { name: 'Back to your decks' }).click()
  await expect(page.getByRole('heading', { name: 'Hangul Alphabet' })).toBeVisible()
  await expect(page).toHaveURL(/#\/$/)
})

test('settings: Calm motion is saved and applied to the page', async ({ page }) => {
  await page.goto('/')
  await openSettings(page, /^Appearance/)
  const calm = page.getByRole('switch', { name: 'Calm motion' })
  await expect(calm).toHaveAttribute('aria-checked', 'false')
  await calm.click()
  await expect(calm).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
})

/** Open the app with a deck already set to Check yourself, as if chosen in Deck settings earlier. */
async function startChecking(page: Page, deckId: string, ratingButtons?: 2 | 4): Promise<void> {
  await page.addInitScript(
    ({ id, global }) => {
      ;(globalThis as { localStorage: Storage }).localStorage.setItem(
        'coralsrs-prefs',
        JSON.stringify({ global, decks: { [id]: { answer: 'check' } } })
      )
    },
    {
      id: deckId,
      global: ratingButtons === undefined ? NO_LIMIT : { ...NO_LIMIT, ratingButtons },
    }
  )
}

test('deck settings: pick Check yourself for one deck; its card says so and it is remembered', async ({
  page,
}) => {
  await page.goto('/')
  const words = wordsCard(page)
  await expect(words.getByTestId('chip')).toHaveCount(1) // just "Smart review"

  await openDeckSettings(words)
  // The dialog is named after the view it shows, so find it without a name.
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: /^How you answer/ })).toContainText('Type it')
  await expect(dialog.getByRole('button', { name: /^Memory/ })).toContainText('Balanced')

  await dialog.getByRole('button', { name: /^How you answer/ }).click()
  await expect(dialog.getByRole('button', { name: /Type it/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await dialog.getByRole('button', { name: /Check yourself/ }).click()
  await expect(dialog.getByRole('button', { name: /Check yourself/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  // Back to the list: the card says what you chose, and focus returns to it.
  await page.getByRole('button', { name: 'Back to deck settings' }).click()
  await expect(
    page.getByRole('dialog').getByRole('button', { name: /^How you answer/ })
  ).toContainText('Check yourself')
  await closeDeckSettings(page)
  await expect(dialog).toBeHidden()

  await expect(words).toContainText('Check yourself')
  // Other decks stay as they were.
  await expect(page.getByRole('article').filter({ hasText: 'Hangul Alphabet' })).not.toContainText(
    'Check yourself'
  )

  // It is a per-device preference: it survives a reload.
  await page.reload()
  await expect(wordsCard(page)).toContainText('Check yourself')

  await openDeckSettings(wordsCard(page), /^How you answer/)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Type it/ })
    .click()
  await closeDeckSettings(page)
  await expect(wordsCard(page)).not.toContainText('Check yourself')
})

test('check yourself review: show the answer, then rate; the rating is sent only once it is final', async ({
  page,
}) => {
  // The fixture deck with fresh words, so this needs no lesson through the UI and leaves nothing behind.
  resetDeck('review-demo')
  await startChecking(page, 'review-demo', 4)
  await page.goto('/')

  // Learn two of its words through the API, so they are due and a rating has something to schedule.
  const { items } = await getJson<{ items: DueWord[] }>(page, '/api/decks/review-demo/lessons/next')
  const learned = await page.request.post('/api/decks/review-demo/lessons', {
    data: { item_ids: items.slice(0, 2).map(item => item.id) },
  })
  expect(learned.ok()).toBeTruthy()

  const sent: Array<{ question_type: string; rating?: number }> = []
  page.on('request', request => {
    if (request.method() === 'POST' && /\/api\/items\/\d+\/reviews$/.test(request.url())) {
      sent.push(request.postDataJSON())
    }
  })

  await page.goto('/#/review/review-demo')
  await expect(page.getByTestId('study-word').first()).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)

  // Front: recall it. The only way on is Show answer.
  const show = page.getByRole('button', { name: 'Show answer' })
  await expect(show).toBeVisible()
  await expect(page.getByRole('button', { name: /^Got it/ })).toBeHidden()
  await page.keyboard.press('Enter')

  // Back: the answer, with four ratings that each say when the word comes back.
  await expect(page.getByRole('status')).toContainText('Here it is')
  await expect(page.getByText('Next review in')).toBeVisible()
  for (const name of ['Not yet', 'Hard', 'Got it', 'Easy']) {
    await expect(
      page.getByRole('button', { name: new RegExp(`^${name}, next review in `) })
    ).toBeVisible()
  }
  await page.getByRole('button', { name: /^Got it/ }).click()

  // The rating counted (next card, Undo offered), but nothing has been sent yet.
  await expect(page.getByRole('button', { name: 'Undo Got it' })).toBeEnabled()
  await page.waitForTimeout(300)
  expect(sent).toHaveLength(0)

  // Undo: the same card is back, already turned to its answer, and still nothing was sent.
  await page.keyboard.press('z')
  await expect(page.getByRole('status')).toContainText('Here it is')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
  await page.waitForTimeout(300)
  expect(sent).toHaveLength(0)

  // Rate it for real (4 is Easy), then rate the last card: now the first rating is final and goes out.
  await page.keyboard.press('4')
  await expect(page.getByRole('button', { name: 'Show answer' })).toBeVisible()
  await page.keyboard.press('Space')
  await expect(page.getByRole('status')).toContainText('Here it is')
  await page.keyboard.press('3')
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toMatchObject({ rating: 4 })
  await expect(page.getByRole('button', { name: /^Got it/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(page.getByRole('heading', { name: /Anchored|reef grew|got stronger/ })).toHaveCount(
    0
  )
  await expect(page.getByRole('button', { name: 'Undo Got it' })).toBeEnabled()

  // Undo takes the last held rating back without sending it, and the card can be rated again.
  await page.keyboard.press('z')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
  await expect(page.getByRole('status')).toContainText('Here it is')
  await expect(page.getByRole('button', { name: /^Got it/ })).toHaveAttribute(
    'aria-pressed',
    'false'
  )
  expect(sent).toHaveLength(1)
  await page.keyboard.press('3')

  // Enter on the last rated card works like Finish review: it sends the held rating and shows the summary.
  await page.keyboard.press('Enter')
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1]).toMatchObject({ rating: 3 })
  await expect(page.getByRole('heading', { name: /Anchored|reef grew|got stronger/ })).toBeVisible()

  resetDeck('review-demo')
})

test('check yourself review: the last rating finishes by itself unless the person stays', async ({
  page,
}) => {
  resetDeck('review-demo')
  await startChecking(page, 'review-demo', 4)
  await page.clock.install()
  await page.goto('/')
  const { items } = await getJson<{ items: DueWord[] }>(page, '/api/decks/review-demo/lessons/next')
  await serveReview(page, reviewCards(items.slice(0, 1), ['meaning']))
  await page.goto('/#/review/review-demo')

  const countdown = page.getByTestId('auto-finish')
  const summary = page.getByRole('heading', { name: /Anchored|reef grew|got stronger/ })
  const finishButton = page.getByRole('button', { name: 'Finish review' })
  const resting = await finishButton.boundingBox()
  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.keyboard.press('3')
  await expect(countdown).toBeVisible()
  await expect(page.getByText('Press Escape to stay.')).toBeAttached()
  // The seconds take no new room, so the button stays put.
  expect(await finishButton.boundingBox()).toMatchObject({
    x: resting?.x,
    width: resting?.width,
  })
  await page.keyboard.press('Escape')
  await expect(countdown).toHaveCount(0)
  await page.keyboard.press('z')
  await page.keyboard.press('3')
  await expect(countdown).toBeVisible()

  // Undo stops it, and rating again starts it over.
  await page.keyboard.press('z')
  await expect(countdown).toHaveCount(0)
  await page.clock.runFor(6000)
  await expect(summary).toHaveCount(0)
  await page.keyboard.press('3')
  await expect(countdown).toBeVisible()

  // Looking at the details keeps the card on screen.
  await page.keyboard.press('e')
  await expect(countdown).toHaveCount(0)
  await page.clock.runFor(6000)
  await expect(summary).toHaveCount(0)

  // Left alone, it finishes.
  await page.keyboard.press('z')
  await page.keyboard.press('3')
  await expect(countdown).toBeVisible()
  await page.clock.runFor(5000)
  await expect(summary).toBeVisible()
  resetDeck('review-demo')
})

test('check yourself review: two buttons by default, rating like a typed answer', async ({
  page,
}) => {
  resetDeck('review-demo')
  await startChecking(page, 'review-demo')
  await page.goto('/')
  const { items } = await getJson<{ items: DueWord[] }>(page, '/api/decks/review-demo/lessons/next')
  await serveReview(page, reviewCards(items.slice(0, 2), ['meaning']))
  const sent: unknown[] = []
  await page.route(/\/api\/items\/\d+\/reviews$/, route => {
    sent.push(route.request().postDataJSON())
    return route.continue()
  })
  await page.goto('/#/review/review-demo')

  await page.getByRole('button', { name: 'Show answer' }).click()
  await expect(page.getByRole('button', { name: /next review in/ })).toHaveCount(2)

  // Keys 3 and 4 do nothing here; 2 is Got it, sent as the same rating a right typed answer gets.
  await page.keyboard.press('3')
  await page.keyboard.press('4')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
  await page.keyboard.press('2')
  await expect(page.getByRole('button', { name: 'Undo Got it' })).toBeEnabled()

  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.keyboard.press('1')
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toMatchObject({ rating: 3 })
  resetDeck('review-demo')
})

test('lesson: "I know this" sends the word to the reef, and Undo takes it back', async ({
  page,
}) => {
  resetDeck('review-demo')
  await page.goto('/')
  const { items } = await getJson<{ items: DueWord[] }>(page, '/api/decks/review-demo/lessons/next')
  await page.goto('/#/lesson/review-demo')
  const onScreen = page.getByTestId('study-word')
  await expect(onScreen).toHaveText(items[0].characters)

  // Both steps of the word are passed over; Undo brings the word back.
  await page.getByRole('button', { name: /^I know this/ }).click()
  await expect(onScreen).toHaveText(items[1].characters)
  const notice = page.getByRole('status').filter({ hasText: 'is on your reef' })
  await expect(notice).toContainText(`${items[0].characters} is on your reef.`)
  await notice.getByRole('button', { name: 'Undo' }).click()
  await expect(onScreen).toHaveText(items[0].characters)
  await expect(notice).toHaveCount(0)
  await page.keyboard.press('k')
  await expect(onScreen).toHaveText(items[1].characters)

  // Leaving early keeps it: only that word is on the reef, and the rest are still new.
  await page.getByRole('button', { name: 'Back to the shore' }).click()
  await expect
    .poll(async () => {
      const { words } = await getJson<{ words: DueWord[] }>(page, '/api/decks/review-demo/reef')
      return words.map(word => word.characters)
    })
    .toEqual([items[0].characters])
  const { due } = await getJson<{ due: DueWord[] }>(page, '/api/decks/review-demo/review-queue')
  expect(due).toHaveLength(0)
  resetDeck('review-demo')
})

test('lesson: knowing every word offers the next lesson', async ({ page }) => {
  resetDeck('review-demo')
  await page.goto('/')
  const next = '/api/decks/review-demo/lessons/next'
  const { items } = await getJson<{ items: DueWord[] }>(page, next)
  // A two-word lesson, so the deck still has words left after it.
  await page.route(`**${next}`, route => route.fulfill({ json: { items: items.slice(0, 2) } }))
  await page.goto('/#/lesson/review-demo')
  for (const word of items.slice(0, 2)) {
    await expect(page.getByTestId('study-word')).toHaveText(word.characters)
    await page.keyboard.press('k')
  }

  await expect(page.getByRole('heading', { name: /You knew\s*them all/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Review them now' })).toHaveCount(0)
  await page.unroute(`**${next}`)
  await page.getByRole('button', { name: `Learn ${items.length - 2} more` }).click()
  await expect(page.getByTestId('study-word')).toHaveText(items[2].characters)
  resetDeck('review-demo')
})

test('check yourself practice: Show answer, grade, and Undo gives the tally back', async ({
  page,
}) => {
  await startChecking(page, 'hangul')
  await page.goto('/#/practice/hangul')
  await expect(page.getByTestId('study-word').first()).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)

  await page.getByRole('button', { name: 'Show answer' }).click()
  await expect(page.getByRole('status')).toContainText('Here it is')
  await page.getByRole('button', { name: /^Not yet/ }).click()
  await expect(tally(page)).toHaveAccessibleName('0 right, 1 not yet, 0 in a row')

  await page.getByRole('button', { name: 'Undo Not yet' }).click()
  await expect(tally(page)).toHaveAccessibleName('0 right, 0 not yet, 0 in a row')
  await expect(page.getByRole('status')).toContainText('Here it is')

  await page.getByRole('button', { name: /^Got it/ }).click()
  await expect(tally(page)).toHaveAccessibleName('1 right, 0 not yet, 1 in a row')

  await finishPractice(page)
})

test('typing a z in an answer field does not trigger Undo', async ({ page }) => {
  await page.goto('/#/practice/hangul')
  await expect(page.getByTestId('study-word').first()).toBeVisible()
  await page.getByRole('textbox', { name: 'Type the reading' }).fill('zzzzzz')
  await expect(page.getByRole('textbox', { name: 'Type the reading' })).toHaveValue('zzzzzz')
})

/** Open the app with the session timer set, as if chosen in Settings earlier. */
async function startTimed(
  page: Page,
  minutes: number,
  answers: Record<string, 'type' | 'check'> = {}
): Promise<void> {
  const decks = Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, { answer: a }]))
  await page.addInitScript(
    ({ minutes, decks, noLimit }) => {
      localStorage.setItem(
        'coralsrs-prefs',
        JSON.stringify({
          global: { sessionTimer: { on: true, amount: minutes, unit: 'minutes' }, ...noLimit },
          decks,
        })
      )
    },
    { minutes, decks, noLimit: NO_LIMIT }
  )
}

test('settings: a list of category cards with the current choice, and back returns to it', async ({
  page,
}) => {
  await startFromDefaults(page)
  await page.goto('/')
  await openSettings(page)
  const card = (name: RegExp) => page.getByRole('button', { name })
  await expect(card(/^Appearance/)).toContainText('System theme · Calm motion off')
  await expect(card(/^Sound/)).toContainText('Auto-play')
  await expect(card(/^Grading/)).toContainText('2 buttons · Mark Correct on')
  await expect(card(/^Session length/)).toContainText('50 cards per session')
  await expect(card(/^Session timer/)).toContainText('Off')

  // A card opens its category in the same modal; back lands on the card you came from.
  await card(/^Grading/).click()
  await expect(page.getByRole('heading', { name: 'Grading' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Back to Settings' })).toBeFocused()
  await page.getByRole('switch', { name: 'Mark Correct' }).click()
  await page.getByRole('button', { name: 'Back to Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(card(/^Grading/)).toBeFocused()
  await expect(card(/^Grading/)).toContainText('Mark Correct off')

  // Closing and opening again starts on the list.
  await card(/^Sound/).click()
  await page.keyboard.press('Escape')
  await openSettings(page)
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
})

test('settings: Check yourself reviews can show two or four rating buttons, and the choice is saved', async ({
  page,
}) => {
  await startFromDefaults(page)
  await page.goto('/')
  await openSettings(page, /^Grading/)

  const two = page.getByRole('button', { name: 'Two buttons' })
  const four = page.getByRole('button', { name: 'Four buttons' })
  await expect(two).toHaveAttribute('aria-pressed', 'true')
  await expect(four).toHaveAttribute('aria-pressed', 'false')

  await four.click()
  await expect(four).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Back to Settings' }).click()
  await expect(page.getByRole('button', { name: /^Grading/ })).toContainText(
    '4 buttons · Mark Correct on'
  )

  await page.reload()
  await openSettings(page, /^Grading/)
  await expect(page.getByRole('button', { name: 'Four buttons' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
})

test('settings: session length limits the Review button and what a review asks for', async ({
  page,
}) => {
  await startFromDefaults(page)
  // Make the Korean Words deck look like it has many words due.
  await page.route('**/api/decks', async route => {
    const response = await route.fetch()
    const body = await response.json()
    for (const deck of body.datasets) {
      if (deck.id === 'words') {
        deck.due = 120
      }
    }
    await route.fulfill({ response, json: body })
  })
  await page.goto('/')
  const review = wordsCard(page).getByRole('button', { name: /^Review/ })
  await expect(review).toContainText('Review 50')
  await expect(wordsCard(page)).toContainText('50 of 120 due. The rest are next.')

  // A review asks the server for that many.
  const requested = page.waitForRequest(/\/api\/decks\/[^/]+\/review-queue/)
  await review.click()
  expect((await requested).url()).toContain('limit=50')
  // Leave the review by Back, so the dashboard is fresh without a second navigation.
  await page.goBack()
  await expect(wordsCard(page)).toBeVisible()

  // The stepper moves in tens; the Review button follows.
  await openSettings(page, /^Session length/)
  const amount = page.getByRole('group', { name: 'Cards per session' })
  await expect(amount.getByRole('status')).toHaveText('50')
  for (let tap = 0; tap < 3; tap++) {
    await amount.getByRole('button', { name: 'Less' }).click()
  }
  await expect(amount.getByRole('status')).toHaveText('20')
  await page.getByRole('button', { name: 'Back to Settings' }).click()
  await expect(page.getByRole('button', { name: /^Session length/ })).toContainText(
    '20 cards per session'
  )
  await page.keyboard.press('Escape')
  await expect(wordsCard(page)).toContainText('20 of 120 due')

  // Off takes every due card: no limit in the request, no "of" line.
  await openSettings(page, /^Session length/)
  await page.getByRole('switch', { name: 'Limit each session' }).click()
  // The stepper stays, dimmed and disabled, still showing its number.
  const dimmed = page.getByRole('group', { name: 'Cards per session' })
  await expect(dimmed.getByRole('status')).toHaveText('20')
  await expect(dimmed.getByRole('button', { name: 'More' })).toBeDisabled()
  await page.getByRole('button', { name: 'Back to Settings' }).click()
  await expect(page.getByRole('button', { name: /^Session length/ })).toContainText('No limit')
  await page.keyboard.press('Escape')
  await expect(wordsCard(page).getByRole('button', { name: /^Review/ })).toContainText('Review 120')
  await expect(wordsCard(page)).not.toContainText('of 120 due')
  const all = page.waitForRequest(/\/api\/decks\/[^/]+\/review-queue/)
  await wordsCard(page)
    .getByRole('button', { name: /^Review/ })
    .click()
  expect((await all).url()).not.toContain('limit=')

  // It is a device preference: it survives a reload, and turning it on restores the last number.
  await page.goBack()
  await expect(wordsCard(page)).toBeVisible()
  await page.reload()
  await openSettings(page, /^Session length/)
  await page.getByRole('switch', { name: 'Limit each session' }).click()
  await expect(
    page.getByRole('group', { name: 'Cards per session' }).getByRole('status')
  ).toHaveText('20')
})

test('review: when more cards are due the summary says so, and Keep going starts the next', async ({
  page,
}) => {
  resetDeck('review-demo')
  await page.goto('/')
  const { items } = await getJson<{ items: DueWord[] }>(page, '/api/decks/review-demo/lessons/next')
  await serveReview(page, reviewCards(items.slice(0, 3), ['meaning']))
  await page.route('**/api/decks', async route => {
    const response = await route.fetch()
    const body = await response.json()
    for (const deck of body.datasets) {
      if (deck.id === 'review-demo') {
        deck.due = 7
      }
    }
    await route.fulfill({ response, json: body })
  })
  await page.goto('/#/review/review-demo')
  await page.getByRole('button', { name: 'Show me' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Finish review' }).click()

  await expect(page.getByText('1 reviewed. 7 more are due, ready when you are.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep going' }).click()
  await expect(page.getByRole('button', { name: 'Finish review' })).toBeVisible()
  resetDeck('review-demo')
})

test('deck settings: a deck follows the session length in Settings until it gets its own', async ({
  page,
}) => {
  await startFromDefaults(page)
  await page.route('**/api/decks', async route => {
    const response = await route.fetch()
    const body = await response.json()
    for (const deck of body.datasets) {
      if (deck.id === 'words') {
        deck.due = 120
      }
    }
    await route.fulfill({ response, json: body })
  })
  await page.goto('/')
  await expect(wordsCard(page)).toContainText('50 of 120 due')

  await openDeckSettings(wordsCard(page))
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: /^Session length/ })).toContainText(
    'Same as Settings'
  )
  await dialog.getByRole('button', { name: /^Session length/ }).click()
  await expect(dialog.getByText('Same as Settings')).toBeVisible()
  await expect(dialog.getByRole('radio', { name: 'Up to 50' })).toBeChecked()

  // Changing the number makes it the deck's own: the label follows the stepper, and a chip says Custom.
  const cards = dialog.getByRole('group', { name: 'Cards per review' })
  await cards.getByRole('button', { name: 'Less' }).click()
  await expect(cards.getByRole('status')).toHaveText('40')
  await expect(dialog.getByRole('radio', { name: 'Up to 40' })).toBeChecked()
  await expect(dialog.getByText('Custom', { exact: true })).toBeVisible()
  // Back on the list the card says Custom, and the dashboard follows.
  await page.getByRole('button', { name: 'Back to deck settings' }).click()
  await expect(dialog.getByRole('button', { name: /^Session length/ })).toContainText('Custom')
  await closeDeckSettings(page)
  await expect(wordsCard(page)).toContainText('40 of 120 due')

  // Settings changing does not move a deck that has its own.
  await openSettings(page, /^Session length/)
  await page
    .getByRole('group', { name: 'Cards per session' })
    .getByRole('button', { name: 'More' })
    .click()
  await page.keyboard.press('Escape')
  await expect(wordsCard(page)).toContainText('40 of 120 due')

  // All due is the deck's own choice too: the stepper stays, dimmed, with its number.
  await openDeckSettings(wordsCard(page), /^Session length/)
  await dialog.getByRole('radio', { name: 'All due' }).click()
  await expect(cards.getByRole('status')).toHaveText('40')
  await expect(cards.getByRole('button', { name: 'More' })).toBeDisabled()
  await closeDeckSettings(page)
  await expect(wordsCard(page).getByRole('button', { name: /^Review/ })).toContainText('Review 120')

  // Revert: back to following Settings (now 60).
  await openDeckSettings(wordsCard(page), /^Session length/)
  await dialog.getByRole('button', { name: /^Use Settings default \(60 cards\)/ }).click()
  await expect(dialog.getByText('Same as Settings')).toBeVisible()
  await expect(dialog.getByRole('radio', { name: 'Up to 60' })).toBeChecked()
  await closeDeckSettings(page)
  await expect(wordsCard(page)).toContainText('60 of 120 due')
})

test('settings: the session timer is chosen globally, saved, and the Review button says how long', async ({
  page,
}) => {
  // Make the Korean Words deck look like it has words due, so its Review button shows.
  await page.route('**/api/decks', async route => {
    const response = await route.fetch()
    const body = await response.json()
    for (const deck of body.datasets) {
      if (deck.id === 'words') {
        deck.due = 12
      }
    }
    await route.fulfill({ response, json: body })
  })
  await page.goto('/')
  await expect(wordsCard(page).getByRole('button', { name: /Review 12/ })).toContainText('~')

  await openSettings(page, /^Session timer/)
  const timer = page.getByRole('switch', { name: 'End after a set time' })
  await expect(timer).not.toBeChecked()
  await expect(page.getByRole('group', { name: 'Length' })).toBeHidden()
  await timer.click()
  await expect(timer).toBeChecked()

  // It starts at 5 minutes. Minutes move in fives, hours one at a time, and the unit
  // switch never changes the number.
  const length = page.getByRole('group', { name: 'Length' })
  const amount = length.getByRole('status')
  await expect(amount).toHaveText('5')
  await length.getByRole('button', { name: 'More' }).click()
  await length.getByRole('button', { name: 'More' }).click()
  await expect(amount).toHaveText('15')
  await page.getByRole('radio', { name: 'hours' }).click()
  await expect(amount).toHaveText('15')
  await length.getByRole('button', { name: 'More' }).click()
  await expect(amount).toHaveText('16')
  await page.getByRole('radio', { name: 'min' }).click()
  await expect(amount).toHaveText('16')
  await length.getByRole('button', { name: 'More' }).click() // on to the next five
  await expect(amount).toHaveText('20')
  await length.getByRole('button', { name: 'Less' }).click()
  await expect(amount).toHaveText('15')
  await page.keyboard.press('Escape')

  await expect(wordsCard(page).getByRole('button', { name: /Review 12/ })).toContainText(
    'up to 15 min'
  )

  // It is a device preference: it survives a reload.
  await page.reload()
  await expect(wordsCard(page).getByRole('button', { name: /Review 12/ })).toContainText(
    'up to 15 min'
  )

  // And back to off.
  await openSettings(page, /^Session timer/)
  await page.getByRole('switch', { name: 'End after a set time' }).click()
  await page.keyboard.press('Escape')
  await expect(wordsCard(page).getByRole('button', { name: /Review 12/ })).toContainText('~')

  // Turning it on again brings the last length back.
  await openSettings(page, /^Session timer/)
  await page.getByRole('switch', { name: 'End after a set time' }).click()
  await expect(page.getByRole('group', { name: 'Length' }).getByRole('status')).toHaveText('15')
})

test('timed review: the clock runs, pauses and hides the card, and time up ends it after this card', async ({
  page,
}) => {
  resetDeck('review-demo')
  await startTimed(page, 5)
  await page.clock.install()
  await page.goto('/')
  const { items } = await getJson<{ items: DueWord[] }>(page, '/api/decks/review-demo/lessons/next')
  await serveReview(page, reviewCards(items.slice(0, 3), ['meaning']))
  await page.goto('/#/review/review-demo')

  // The pill sits next to the count and counts down.
  const pill = page.getByRole('button', { name: /^Time left/ })
  await expect(pill).toBeVisible()
  await expect(pill).toHaveAccessibleName(/Time left (5:00|4:59)/)
  await page.clock.runFor('01:00')
  await expect(pill).toHaveAccessibleName(/Time left 3:5\d/)

  // Tap the pill: the card is hidden and silent, with a calm panel instead.
  await pill.click()
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: /^Type the/ })).toBeHidden()
  await page.clock.runFor('02:00') // time passes, but not on the session clock
  await page.keyboard.press('Enter') // Enter resumes
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeHidden()
  await expect(page.getByRole('textbox', { name: /^Type the/ })).toBeVisible()
  await expect(pill).toHaveAccessibleName(/Time left 3:5\d/)

  // Hiding the tab pauses it by itself.
  await page.evaluate(
    "Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))"
  )
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.evaluate(
    "Object.defineProperty(document, 'hidden', { value: false, configurable: true })"
  )
  await page.getByRole('button', { name: 'Resume' }).click()

  // The last 30 seconds, then zero.
  await page.clock.runFor('03:35')
  await expect(pill).toHaveAccessibleName(/Time left 0:\d\d/)
  await page.clock.runFor('00:30')
  await expect(page.getByRole('status').filter({ hasText: 'Time’s up' })).toBeVisible()

  // A card is never cut in half: finish this one, then the summary.
  await page.getByRole('button', { name: 'Show me' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /Five minutes\s*well spent/ })).toBeVisible()
  await expect(page.getByText('5:00', { exact: true })).toBeVisible()

  // Another block of the same length starts over with a fresh clock.
  await page.getByRole('button', { name: 'Keep going' }).click()
  await expect(page.getByRole('button', { name: /^Time left (5:00|4:59)/ })).toBeVisible()
  resetDeck('review-demo')
})

test('timed practice: the clock is part of the tally, and time up ends it after this card', async ({
  page,
}) => {
  await startTimed(page, 5, { hangul: 'check' })
  await page.clock.install()
  await page.goto('/#/practice/hangul')
  await expect(page.getByTestId('study-word').first()).toBeVisible()

  const clock = page.getByRole('button', { name: /^Time left/ })
  await expect(clock).toBeVisible()
  await clock.click()
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await page.getByRole('button', { name: 'Resume' }).click()

  await page.clock.runFor('05:01')
  await expect(page.getByRole('status').filter({ hasText: 'Time’s up' })).toBeVisible()

  // Finish the card (Show answer, then grade): the time's up summary follows.
  await page.getByRole('button', { name: 'Show answer' }).click()
  await page.getByRole('button', { name: /^Got it/ }).click()
  await expect(page.getByRole('heading', { name: 'Nice reps.' })).toBeVisible()
  await expect(page.getByText('Five minutes of practice, done.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep going' }).click()
  await expect(page.getByRole('button', { name: /^Time left/ })).toBeVisible()
})
