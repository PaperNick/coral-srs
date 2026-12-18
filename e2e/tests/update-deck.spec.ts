import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Updating a deck that was added from a link, against the real server. The deck "file" is answered
 * by the browser's network layer and can be swapped between steps, so a newer version is just a
 * new body. Every test removes the decks it added.
 */
test.describe.configure({ mode: 'serial' })

const HOST = 'https://decks.example.test'
const LINK = `${HOST}/mandarin-starter.json`

const card = (key: string, characters: string, meaning: string) => ({
  key,
  characters,
  meanings: [meaning],
  readings: [],
})
const V1 = [
  card('hello', '你好', 'hello'),
  card('thanks', '谢谢', 'thanks'),
  card('bye', '再见', 'goodbye'),
]
const ENTRY = {
  id: 'mandarin-starter',
  name: 'Mandarin Starter',
  language: 'zh',
  file: LINK,
  mode: 'srs',
  unit: 'words',
  version: 1,
  ask: ['meaning'],
}

/** What the fake site answers right now, by link; tests change it to publish a newer version. */
let pages: Record<string, unknown> = {}
let reachable = true

test.beforeEach(async ({ page }) => {
  pages = { [LINK]: V1 }
  reachable = true
  await page.route(`${HOST}/**`, route => {
    const body = pages[route.request().url()]
    if (!reachable || body === undefined) {
      return route.abort('failed')
    }
    return route.fulfill({
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(body),
    })
  })
  await page.addInitScript(() => {
    localStorage.setItem('coralsrs-autoplay-lesson', 'off')
  })
})

test.afterEach(async ({ page }) => {
  const response = await page.request.get('/api/decks')
  const { datasets } = (await response.json()) as {
    datasets: Array<{ id: string; source: string }>
  }
  for (const deck of datasets.filter(deck => deck.source !== 'builtin')) {
    await page.request.delete(`/api/decks/${deck.id}`)
  }
})

const dialog = (page: Page) => page.getByRole('dialog')

async function deck(page: Page) {
  const response = await page.request.get('/api/decks')
  const { datasets } = (await response.json()) as {
    datasets: Array<Record<string, unknown>>
  }
  return datasets.find(entry => entry.id === 'mandarin-starter')!
}

/** Add the deck through the API, and start learning two of its cards: `hello` and `bye`. */
async function addDeck(page: Page): Promise<void> {
  const added = await page.request.post('/api/decks', {
    data: { entry: ENTRY, items: V1, origin: LINK },
  })
  expect(added.status()).toBe(201)
  const lesson = await page.request.get('/api/decks/mandarin-starter/lessons/next')
  const { items } = (await lesson.json()) as { items: Array<{ id: number; characters: string }> }
  const ids = items.filter(item => ['你好', '再见'].includes(item.characters)).map(item => item.id)
  const done = await page.request.post('/api/decks/mandarin-starter/lessons', {
    data: { item_ids: ids },
  })
  expect(done.ok()).toBe(true)
}

const refresh = (page: Page) =>
  page.getByRole('button', { name: 'Check Mandarin Starter for updates' })

/** Version 2: `thanks` is corrected, `welcome` is new, and `bye` is no longer in the file. */
const V2 = [
  card('hello', '你好', 'hello'),
  card('thanks', '谢谢', 'thank you'),
  card('welcome', '欢迎', 'welcome'),
]

test('says so when the deck is up to date, and changes nothing', async ({ page }) => {
  await addDeck(page)
  await page.goto('/#/decks')

  await refresh(page).click()

  await expect(dialog(page).getByText('Up to date.')).toBeVisible()
  await expect(dialog(page).getByText(/All 3 cards match version 1/)).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: /Update/ })).toHaveCount(0)
})

test('shows the delta, keeps dropped cards by default, and keeps progress', async ({ page }) => {
  await addDeck(page)
  pages = { [LINK]: { ...ENTRY, version: 2, file: 'cards.json' }, [`${HOST}/cards.json`]: V2 }
  const before = await deck(page)
  await page.goto('/#/decks')

  await refresh(page).click()

  await expect(dialog(page).getByRole('heading', { name: 'Update available' })).toBeVisible()
  await expect(dialog(page).getByTitle('Version 1', { exact: true })).toBeVisible()
  await expect(dialog(page).getByTitle('Version 2', { exact: true })).toBeVisible()
  await expect(dialog(page).getByText(/New cards|Changed|Not in file/)).toHaveCount(3)
  await expect(dialog(page).getByRole('button', { name: /^Keep them/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )

  await dialog(page).getByRole('button', { name: 'Update to v2' }).click()

  await expect(dialog(page).getByRole('heading', { name: 'Updated to version 2' })).toBeVisible()
  await expect(
    dialog(page).getByText(
      '1 card is waiting in your next lesson. 1 was corrected. 1 old card was kept.'
    )
  ).toBeVisible()
  const after = await deck(page)
  expect(after).toMatchObject({ total: 4, version: 2, new: 2, learning: before.learning })
})

test('removes the dropped cards, with their progress, only when asked', async ({ page }) => {
  await addDeck(page)
  pages = { [LINK]: V2 }
  await page.goto('/#/decks')

  await refresh(page).click()
  await dialog(page)
    .getByRole('button', { name: /^Remove them/ })
    .click()
  await expect(dialog(page).getByText(/This can’t be undone/)).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Update and remove 1' }).click()

  await expect(dialog(page).getByText(/1 old card was removed/)).toBeVisible()
  const cards = await page.request.get('/api/decks/mandarin-starter/items')
  const { items } = (await cards.json()) as { items: Array<{ characters: string }> }
  expect(items.map(item => item.characters).sort()).toEqual(['你好', '欢迎', '谢谢'].sort())
})

test('"Not now" leaves the deck as it is, and the row offers the update until it is applied', async ({
  page,
}) => {
  await addDeck(page)
  pages = { [LINK]: V2 }
  await page.goto('/#/decks')
  const update = page.getByRole('button', { name: 'Update Mandarin Starter' })
  await expect(update).toHaveCount(0)

  await refresh(page).click()
  await dialog(page).getByRole('button', { name: 'Not now' }).click()

  await expect(update).toBeVisible()
  await expect(refresh(page)).toHaveCount(0)
  expect((await deck(page)).total).toBe(3)

  await update.click()
  await dialog(page).getByRole('button', { name: 'Update', exact: true }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  await expect(update).toHaveCount(0)
  await expect(refresh(page)).toBeVisible()
})

test('each count opens the cards behind it, and the dropped list can jump to removing them', async ({
  page,
}) => {
  await addDeck(page)
  pages = { [LINK]: V2 }
  await page.goto('/#/decks')
  await refresh(page).click()
  const tile = (name: RegExp) => dialog(page).getByRole('button', { name })

  await tile(/new cards\. Show them/).click()
  await expect(dialog(page).getByRole('heading', { name: 'New cards' })).toBeVisible()
  await expect(dialog(page).getByRole('list', { name: 'Cards' })).toContainText('欢迎')
  await dialog(page).getByRole('button', { name: 'Back to the update' }).click()

  await tile(/changed cards\. Show them/).click()
  await expect(dialog(page).getByRole('heading', { name: 'Changed' })).toBeVisible()
  const changed = dialog(page).getByRole('list', { name: 'Cards' })
  await expect(changed).toContainText('thanks')
  await expect(changed).toContainText('thank you')
  await dialog(page).getByRole('button', { name: 'Back', exact: true }).click()

  await tile(/not in the file\. Show them/).click()
  await expect(dialog(page).getByRole('heading', { name: 'Not in file' })).toBeVisible()
  const dropped = dialog(page).getByRole('list', { name: 'Cards' })
  await expect(dropped).toContainText('再见')
  await expect(dropped).toContainText('Learning')
  await dialog(page).getByRole('button', { name: 'Remove this card' }).click()

  await expect(dialog(page).getByRole('heading', { name: 'Update available' })).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: /^Remove them/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(dialog(page).getByRole('button', { name: 'Update and remove 1' })).toBeVisible()
})

test('a file that only dropped cards is not an update until cards are removed', async ({
  page,
}) => {
  await addDeck(page)
  pages = { [LINK]: V1.slice(0, 2) }
  await page.goto('/#/decks')

  await refresh(page).click()
  await expect(dialog(page).getByRole('heading', { name: 'Check for updates' })).toBeVisible()
  await expect(dialog(page).getByText(/The cards are the same, except/)).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Nothing to update' })).toBeDisabled()

  await dialog(page)
    .getByRole('button', { name: /^Remove them/ })
    .click()
  await expect(dialog(page).getByRole('button', { name: 'Update and remove 1' })).toBeEnabled()
})

test('a count of zero does nothing', async ({ page }) => {
  await addDeck(page)
  pages = { [LINK]: [...V1, card('welcome', '欢迎', 'welcome')] }
  await page.goto('/#/decks')

  await refresh(page).click()

  await expect(
    dialog(page).getByRole('button', { name: /changed cards\. Show them/ })
  ).toBeDisabled()
  await expect(
    dialog(page).getByRole('button', { name: /cards not in the file\. Show them/ })
  ).toBeDisabled()
  await expect(dialog(page).getByRole('button', { name: /new cards\. Show them/ })).toBeEnabled()
})

test('long cards stay clear of the tag and play button, and open on a tap', async ({ page }) => {
  await addDeck(page)
  const longMeaning =
    'thank you; thanks; much obliged; I am grateful for everything you have done for me today'
  pages = {
    [LINK]: [
      ...V1,
      {
        key: 'long',
        characters: 'ありがとうございます',
        meanings: [longMeaning],
        readings: ['arigatou gozaimasu'],
        audio: 'long.mp3',
      },
      {
        key: 'school',
        characters: '学校',
        meanings: [longMeaning],
        readings: ['gakkou'],
        audio: 'a.mp3',
      },
    ],
  }
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/#/decks')
  await refresh(page).click()

  await dialog(page)
    .getByRole('button', { name: /new cards\. Show them/ })
    .click()
  const rows = dialog(page).getByRole('list', { name: 'Cards' }).getByRole('listitem')
  await expect(rows).toHaveCount(2)
  for (const index of [0, 1]) {
    const row = rows.nth(index)
    const text = await row.getByRole('button', { expanded: false }).boundingBox()
    const play = await row.getByRole('button', { name: /^Play/ }).boundingBox()
    expect(text!.x + text!.width).toBeLessThanOrEqual(play!.x)
  }

  const first = rows.nth(0).getByRole('button', { expanded: false })
  const closed = (await first.boundingBox())!.height
  await first.click()
  await expect(rows.nth(0).getByRole('button', { expanded: true })).toBeVisible()
  expect(
    (await rows.nth(0).getByRole('button', { expanded: true }).boundingBox())!.height
  ).toBeGreaterThan(closed)
  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true
  )
})

test('adding the same link again offers to check for updates', async ({ page }) => {
  await addDeck(page)
  await page.goto('/#/decks')

  await page.getByRole('button', { name: 'Add from link' }).click()
  await page.getByLabel('Deck link').fill(LINK)
  await page.getByRole('button', { name: 'Check link' }).click()
  await expect(dialog(page).getByText(/You already added this deck/)).toBeVisible()
  await expect(dialog(page).getByText(/version 1/)).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Check for updates' }).click()

  await expect(dialog(page).getByRole('heading', { name: 'Mandarin Starter' })).toBeVisible()
  await expect(dialog(page).getByText('Up to date.')).toBeVisible()
})

test('says what went wrong when the link fails, and can try again', async ({ page }) => {
  await addDeck(page)
  reachable = false
  await page.goto('/#/decks')

  await refresh(page).click()
  await expect(dialog(page).getByText(/We couldn’t read that link/)).toBeVisible()
  await expect(dialog(page).getByText('Your deck is unchanged.')).toBeVisible()

  reachable = true
  await dialog(page).getByRole('button', { name: 'Try again' }).click()
  await expect(dialog(page).getByText('Up to date.')).toBeVisible()
})

test('built-in decks have no update button', async ({ page }) => {
  await page.goto('/#/decks')
  await expect(page.getByRole('button', { name: /^Check .* for updates$/ })).toHaveCount(0)
})
