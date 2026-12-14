import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Hiding only changes a device preference, so these tests never touch the server's data. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('coralsrs-autoplay-lesson', 'off')
    localStorage.setItem('coralsrs-autoplay-review', 'off')
  })
})

const deckSwitch = (page: Page, name: string) =>
  page.getByRole('switch', { name: `Show ${name} on your home screen` })

const dashboardDeck = (page: Page, name: string) =>
  page.getByRole('article').filter({ hasText: name })

async function openDecks(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Decks' }).click()
  await expect(page.getByRole('heading', { name: 'Decks', level: 1 })).toBeVisible()
}

test('lists every deck by language, all shown to begin with', async ({ page }) => {
  await openDecks(page)

  await expect(page).toHaveURL(/#\/decks$/)
  await expect(page.getByRole('heading', { name: 'Korean', level: 2 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Japanese', level: 2 })).toBeVisible()
  for (const name of ['Korean Words', 'Hangul Alphabet', 'Kanji Demo']) {
    await expect(deckSwitch(page, name)).toBeChecked()
  }
  await expect(page.getByRole('button', { name: 'Decks' })).toHaveAttribute('aria-current', 'page')
})

test('a hidden deck leaves the dashboard and comes back with Undo', async ({ page }) => {
  await openDecks(page)

  await deckSwitch(page, 'Kanji Demo').click()
  await expect(deckSwitch(page, 'Kanji Demo')).not.toBeChecked()
  const toast = page.getByRole('status')
  await expect(toast).toContainText('Kanji Demo hidden. Progress is kept.')

  await toast.getByRole('button', { name: 'Undo' }).click()
  await expect(deckSwitch(page, 'Kanji Demo')).toBeChecked()
  await expect(toast).toHaveCount(0)
})

test('hiding survives a reload and keeps the deck off the dashboard only', async ({ page }) => {
  await openDecks(page)
  await deckSwitch(page, 'Kanji Demo').click()

  await page.getByRole('button', { name: 'Decks' }).click()
  await expect(
    page.getByRole('heading', { name: /^Good (morning|afternoon|evening)/ })
  ).toBeVisible()
  await expect(dashboardDeck(page, 'Kanji Demo')).toHaveCount(0)
  await expect(dashboardDeck(page, 'Korean Words')).toBeVisible()
  // Its language section goes with its last deck.
  await expect(page.getByRole('heading', { name: 'Japanese', level: 2 })).toHaveCount(0)

  await page.reload()
  await expect(dashboardDeck(page, 'Korean Words')).toBeVisible()
  await expect(dashboardDeck(page, 'Kanji Demo')).toHaveCount(0)

  // The deck is still there for a direct link: hiding is not removing.
  await page.goto('/#/practice/kanji-demo')
  await expect(page.getByTestId('empty-state')).toHaveCount(0)

  await page.goto('/#/decks')
  await expect(deckSwitch(page, 'Kanji Demo')).not.toBeChecked()
})

test('with every deck hidden the dashboard is calm and leads back', async ({ page }) => {
  await openDecks(page)
  const switches = page.getByRole('switch')
  for (let remaining = await switches.count(); remaining > 0; remaining--) {
    await switches.nth(remaining - 1).click()
  }
  await expect(page.getByText(/^0 of \d+ decks are on your home screen/)).toBeVisible()

  await page.getByRole('button', { name: 'Decks' }).click()
  await expect(page.getByRole('heading', { name: 'The shore is quiet.' })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)

  await page.getByRole('button', { name: 'Show a deck' }).click()
  await expect(page).toHaveURL(/#\/decks$/)
  await deckSwitch(page, 'Korean Words').click()
  await expect(deckSwitch(page, 'Korean Words')).toBeChecked()

  await page.getByRole('button', { name: 'Decks' }).click()
  await expect(dashboardDeck(page, 'Korean Words')).toBeVisible()
})

test('a hidden deck on a phone: the switch alone says it, and nothing overflows', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await openDecks(page)
  await deckSwitch(page, 'Hangul Alphabet').click()

  await expect(page.getByText('Shown', { exact: true }).first()).toBeHidden()
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true
  )
})
