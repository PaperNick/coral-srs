import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { resetDeck } from './support/db'

/**
 * The memory side of a smart-review deck: the Memory row on the home screen, the retention
 * choice in deck settings, and the reef list with Back to the queue. They use the Review Demo
 * fixture, whose reef threshold is one minute so a word reaches the reef in two answers.
 */
test.describe.configure({ mode: 'serial' })

const DECK = 'review-demo'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('coralsrs-autoplay-lesson', 'off')
    localStorage.setItem('coralsrs-autoplay-review', 'off')
  })
  resetDeck(DECK)
})

test.afterAll(() => resetDeck(DECK))

const demoCard = (page: Page) => page.getByRole('article').filter({ hasText: 'Review Demo' })

interface Word {
  id: number
  characters: string
}

/** Start learning the first `count` words of the demo deck, as a finished lesson would. */
async function learn(page: Page, count: number): Promise<Word[]> {
  const lesson = await page.request.get(`/api/decks/${DECK}/lessons/next`)
  const { items } = (await lesson.json()) as { items: Word[] }
  const words = items.slice(0, count)
  const done = await page.request.post(`/api/decks/${DECK}/lessons`, {
    data: { item_ids: words.map(word => word.id) },
  })
  expect(done.ok()).toBeTruthy()
  return words
}

/** Answer Easy on both memories of a word, which takes it into the reef. */
async function sendToReef(page: Page, word: Word): Promise<void> {
  for (const question_type of ['meaning', 'reading']) {
    const rated = await page.request.post(`/api/items/${word.id}/reviews`, {
      data: { rating: 4, question_type },
    })
    expect(rated.ok()).toBeTruthy()
  }
}

const reefWords = async (page: Page): Promise<Word[]> =>
  ((await (await page.request.get(`/api/decks/${DECK}/reef`)).json()) as { words: Word[] }).words

test('the home screen shows a Memory row', async ({ page }) => {
  await learn(page, 3)
  await page.goto('/')

  const card = demoCard(page)
  await expect(card.getByText('Memory', { exact: true })).toBeVisible()
  for (const name of [/Fresh, next review in under 1d: 3 words/, /Growing/, /Strong/, /Rooted/]) {
    await expect(card.getByLabel(name)).toBeVisible()
  }
})

test('memory is three plain choices, and the choice goes with the review', async ({ page }) => {
  await learn(page, 3)
  await page.goto('/')

  await demoCard(page).getByRole('button', { name: 'Deck settings' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('button', { name: /^Memory/ })).toContainText('Balanced · 90%')
  await dialog.getByRole('button', { name: /^Memory/ }).click()
  await expect(dialog.getByRole('button', { name: /^Balanced/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await dialog.getByRole('button', { name: /^Thorough/ }).click()
  await page.getByRole('button', { name: 'Back to deck settings' }).click()
  await expect(dialog.getByRole('button', { name: /^Memory/ })).toContainText('Thorough · 95%')
  await dialog.getByRole('button', { name: 'Close' }).click()

  // The learner's own target is sent with the review, so it wins over the deck file.
  const requested = page.waitForRequest(/\/api\/decks\/[^/]+\/review-queue/)
  await demoCard(page)
    .getByRole('button', { name: /^Review/ })
    .click()
  expect((await requested).url()).toContain('retention=0.95')
})

test('a reef word can be seen in the reef list and brought back to the queue, with Undo', async ({
  page,
}) => {
  const [word] = await learn(page, 3)
  await sendToReef(page, word)
  expect(await reefWords(page)).toHaveLength(1)

  await page.goto('/')
  const card = demoCard(page)
  await card.getByRole('button', { name: /1 reef words in Review Demo/ }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Reef words' })).toBeVisible()
  await expect(dialog.getByText('1 word is out of your queue')).toBeVisible()
  await expect(dialog.getByText(word.characters).first()).toBeVisible()

  // The search narrows the list.
  await dialog.getByRole('searchbox', { name: 'Search reef words' }).fill('zzzz')
  await expect(dialog.getByText('Nothing matches that.')).toBeVisible()
  await dialog.getByRole('searchbox', { name: 'Search reef words' }).fill('')

  // A word opens in full: each memory, and the one action.
  await dialog.getByRole('button', { name: new RegExp(word.characters) }).click()
  await expect(dialog.getByText('Reef word', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Two memories')).toBeVisible()
  await expect(dialog.getByText(/Meaning/)).toBeVisible()
  await expect(dialog.getByText(/Reading/)).toBeVisible()
  await expect(dialog.getByText(/Reviewed 2 times, missed 0/)).toBeVisible()

  // Back to the queue is held back so Undo can take it back: nothing has changed yet.
  await dialog.getByRole('button', { name: 'Back to the queue' }).click()
  await expect(dialog.getByText('In your queue', { exact: true })).toBeVisible()
  const toast = page.getByRole('status').filter({ hasText: 'Back in your queue.' })
  await expect(toast).toBeVisible()
  expect(await reefWords(page)).toHaveLength(1)
  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(dialog.getByText('Reef word', { exact: true })).toBeVisible()
  expect(await reefWords(page)).toHaveLength(1)

  // Do it for real and close the dialog: the word is sent back at once and is due now.
  await dialog.getByRole('button', { name: 'Back to the queue' }).click()
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await reefWords(page)).length).toBe(0)
  // Two of the three learned words were due while one was in the reef; now all three are.
  await expect(card.getByRole('button', { name: /^Review 3/ })).toBeVisible()
})
