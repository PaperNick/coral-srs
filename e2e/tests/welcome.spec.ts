import { test, expect } from '@playwright/test'
import { resetDeck } from './support/db'

// A first visit: nothing saved on the device and nothing learned on any deck.
test.use({ storageState: { cookies: [], origins: [] } })

test.beforeEach(async ({ page }) => {
  const response = await page.request.get('/api/decks')
  expect(response.ok()).toBeTruthy()
  const { datasets } = (await response.json()) as { datasets: { id: string }[] }
  for (const dataset of datasets) {
    resetDeck(dataset.id)
  }
  await page.goto('/')
})

test('picking a language leaves only its decks on the shore, once', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Welcome to the shore.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pick a language' })).toBeDisabled()

  await page.getByRole('button', { name: /Korean/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Go to the shore' }).click()

  await expect(page.getByText('Showing Korean. Add more in Decks.')).toBeVisible()
  await expect(page.getByRole('article').filter({ hasText: 'Korean Words' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Japanese' })).toBeHidden()

  await page.reload()
  await expect(page.getByRole('article').filter({ hasText: 'Korean Words' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Welcome to the shore.' })).toBeHidden()
})

test('show me everything hides nothing, and Settings replays the explanation', async ({ page }) => {
  await page.getByRole('button', { name: 'Show me everything' }).click()
  const japanese = page.getByRole('heading', { name: 'Japanese' })
  await expect(japanese).toBeVisible()

  await page.getByRole('button', { name: 'Open settings' }).click()
  await page.getByRole('button', { name: /How Coral works/ }).click()
  await expect(page.getByRole('heading', { name: 'Lessons bring new words.' })).toBeVisible()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(japanese).toBeVisible()
})
