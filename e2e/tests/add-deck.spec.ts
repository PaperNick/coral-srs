import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Adding a deck from a link, and removing it again, against the real server. The deck "files"
 * are answered by the browser's network layer, so no real site is involved. Decks added here live
 * in the test database, so every test removes what it added.
 */
test.describe.configure({ mode: 'serial' })

const HOST = 'https://decks.example.test'
const LINK = `${HOST}/mandarin-starter.json`

const CARDS = [
  { characters: '你好', meanings: ['hello'], readings: ['nihao'], key: 'hello' },
  { characters: '谢谢', meanings: ['thanks'], readings: ['xiexie'], key: 'thanks' },
  {
    characters: '再见',
    meanings: ['goodbye'],
    readings: ['zaijian'],
    key: 'bye',
    audio: 'bye.mp3',
  },
]

type Pages = Record<string, unknown>

/** Answer the links of the fake site; any other link under it fails like an unreachable site. */
async function serve(page: Page, pages: Pages): Promise<void> {
  await page.route(`${HOST}/**`, route => {
    const body = pages[route.request().url()]
    if (body === undefined) {
      return route.abort('failed')
    }
    return route.fulfill({
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(body),
    })
  })
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('coralsrs-autoplay-lesson', 'off')
    localStorage.setItem('coralsrs-autoplay-review', 'off')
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

async function openDialog(page: Page, pages: Pages): Promise<void> {
  await serve(page, pages)
  await page.goto('/#/decks')
  await page.getByRole('button', { name: 'Add from link' }).click()
  await expect(
    page.getByRole('dialog').getByRole('heading', { name: 'Add from a link' })
  ).toBeVisible()
}

async function checkLink(page: Page, link: string): Promise<void> {
  await page.getByLabel('Deck link').fill(link)
  await page.getByRole('button', { name: 'Check link' }).click()
}

const dialog = (page: Page) => page.getByRole('dialog')
const deckSwitch = (page: Page, name: string) =>
  page.getByRole('switch', { name: `Show ${name} on your home screen` })

async function apiDecks(page: Page) {
  const response = await page.request.get('/api/decks')
  return ((await response.json()) as { datasets: Array<Record<string, unknown>> }).datasets
}

test('adds a deck from a bare list of cards, step by step', async ({ page }) => {
  await openDialog(page, { [LINK]: CARDS })

  await checkLink(page, LINK)
  await expect(dialog(page).getByText('Link is reachable')).toBeVisible()
  await expect(dialog(page).getByText('Valid deck file, 3 cards')).toBeVisible()
  await expect(dialog(page).getByText(/Found: meanings, readings, audio on 1 card/)).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Next' }).click()

  // The name comes from the link, and the choices start from what the cards can answer.
  await expect(dialog(page).getByRole('heading', { name: 'How to study it' })).toBeVisible()
  await expect(dialog(page).getByLabel('Name')).toHaveValue('Mandarin Starter')
  await expect(dialog(page).getByRole('button', { name: /^Smart review/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(dialog(page).getByRole('button', { name: /^Meaning/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(dialog(page).getByRole('button', { name: /^Reading/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  // Check yourself is listed first and preselected; the wizard says nothing about scheduling.
  await expect(dialog(page).getByRole('button', { name: /^Check yourself/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(dialog(page).getByRole('button', { name: /^Type it/ })).toHaveAttribute(
    'aria-pressed',
    'false'
  )
  await dialog(page).getByLabel('Language').selectOption({ label: 'Chinese' })
  await dialog(page).getByRole('radio', { name: 'Words' }).click()
  await dialog(page).getByRole('button', { name: 'Next' }).click()

  await expect(dialog(page).getByRole('heading', { name: 'Ready to add' })).toBeVisible()
  await expect(dialog(page).getByText(/answer by checking yourself/)).toBeVisible()
  await expect(dialog(page).getByText('mandarin-starter', { exact: true })).toBeVisible()
  await expect(dialog(page).getByText(/3 words · asks meaning and reading/)).toBeVisible()
  await expect(
    dialog(page).getByText(/decks\.example\.test, not from the Coral SRS catalog/)
  ).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()

  await expect(dialog(page).getByText('A new part of the reef is open.')).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Done' }).click()

  const added = (await apiDecks(page)).find(deck => deck.id === 'mandarin-starter')!
  expect(added).toMatchObject({
    name: 'Mandarin Starter',
    language: 'zh',
    unit: 'words',
    mode: 'srs',
    source: 'custom',
    origin: LINK,
    total: 3,
    ask: ['meaning', 'reading'],
  })

  // It is on the Decks page with its source, and on the home screen with its own count.
  const row = page.getByTestId('deck-row').filter({ hasText: 'Mandarin Starter' })
  await expect(row).toContainText('Custom link')
  await expect(row).toContainText('3 words')
  await expect(page.getByRole('heading', { name: 'Chinese', level: 2 })).toBeVisible()
  await page.getByRole('button', { name: 'Decks' }).click()
  const card = page.getByRole('article').filter({ hasText: 'Mandarin Starter' })
  await expect(card.getByTestId('deck-meta')).toContainText('3 words')
  await expect(card.getByRole('button', { name: /Learn 3 new/ })).toBeVisible()
})

test('"Start lesson" opens the first lesson of the new deck', async ({ page }) => {
  await openDialog(page, { [LINK]: CARDS })
  await checkLink(page, LINK)
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()

  await dialog(page).getByRole('button', { name: 'Start lesson' }).click()

  await expect(page).toHaveURL(/#\/lesson\/mandarin-starter$/)
  await expect(page.getByText('你好')).toBeVisible()
})

test('a deck description pre-fills the choices and names its cards file', async ({ page }) => {
  const deck = `${HOST}/zh/deck.json`
  await openDialog(page, {
    [deck]: {
      id: 'zh-mandarin',
      name: 'Mandarin Basics',
      language: 'zh',
      unit: 'words',
      mode: 'practice',
      ask: ['meaning'],
      answer: { default: 'check' },
      display: { glyph: '你' },
      file: 'cards.json',
    },
    [`${HOST}/zh/cards.json`]: CARDS,
  })

  await checkLink(page, deck)
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await expect(dialog(page).getByLabel('Name')).toHaveValue('Mandarin Basics')
  await expect(dialog(page).getByLabel('Language')).toHaveValue('zh')
  await expect(dialog(page).getByRole('button', { name: /^Practice/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(dialog(page).getByRole('button', { name: /^Reading/ })).toHaveAttribute(
    'aria-pressed',
    'false'
  )
  await expect(dialog(page).getByRole('button', { name: /^Check yourself/ })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()
  await dialog(page).getByRole('button', { name: 'Start practice' }).click()
  await expect(page).toHaveURL(/#\/practice\/zh-mandarin$/)

  expect(await apiDecks(page)).toContainEqual(
    expect.objectContaining({
      id: 'zh-mandarin',
      mode: 'practice',
      file: `${HOST}/zh/cards.json`,
      display: { glyph: '你' },
    })
  )
})

test('says plainly what is wrong with a link', async ({ page }) => {
  await openDialog(page, {
    [`${HOST}/notes.json`]: { title: 'notes' },
    [`${HOST}/bare.json`]: [{ characters: 'a' }],
  })

  await checkLink(page, `${HOST}/nowhere.json`)
  await expect(dialog(page).getByText(/We couldn’t read that link/)).toBeVisible()
  await expect(dialog(page).getByText(/CORS/)).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Next' })).toHaveCount(0)

  await checkLink(page, `${HOST}/notes.json`)
  await expect(dialog(page).getByText(/This isn’t a Coral SRS deck/)).toBeVisible()

  await checkLink(page, `${HOST}/bare.json`)
  await expect(dialog(page).getByText(/nothing to ask/)).toBeVisible()

  await checkLink(page, 'not a link')
  await expect(dialog(page).getByText(/doesn’t look like a web link/)).toBeVisible()
  expect((await apiDecks(page)).every(deck => deck.source === 'builtin')).toBe(true)
})

test('a taken id is added with a suffix, and the id can be chosen by hand', async ({ page }) => {
  const deck = `${HOST}/words.json`
  await openDialog(page, {
    [deck]: { id: 'words', name: 'My Words', mode: 'srs', file: 'cards.json' },
    [`${HOST}/cards.json`]: CARDS,
  })

  await checkLink(page, deck)
  await expect(dialog(page).getByText(/already used by/)).toBeVisible()
  await expect(dialog(page).getByText('words-2', { exact: true })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Next' }).click()

  await expect(dialog(page).getByText('words-2', { exact: true })).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Change' }).click()
  const id = dialog(page).getByLabel('Deck id')
  await id.fill('Bad Id')
  await expect(dialog(page).getByText(/lowercase letters, numbers and hyphens/)).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Add deck' })).toBeDisabled()
  await id.fill('words')
  await expect(dialog(page).getByText(/Already used by Korean Words/)).toBeVisible()
  await id.fill('my-words')
  await expect(dialog(page).getByText(/Free to use/)).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()
  await expect(dialog(page).getByText('A new part of the reef is open.')).toBeVisible()

  const added = (await apiDecks(page)).find(deck => deck.id === 'my-words')
  expect(added).toBeTruthy()
  // The built-in deck with the id the file asked for is untouched.
  expect((await apiDecks(page)).find(deck => deck.id === 'words')).toMatchObject({
    source: 'builtin',
    name: 'Korean Words',
  })
})

test('the same link twice is not added again', async ({ page }) => {
  await openDialog(page, { [LINK]: CARDS })
  await checkLink(page, LINK)
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()

  await page.getByRole('button', { name: 'Add from link' }).click()
  await checkLink(page, `${LINK}#again`)

  await expect(dialog(page).getByText(/You already added this deck/)).toBeVisible()
  await expect(dialog(page).getByRole('button', { name: 'Next' })).toHaveCount(0)
  expect((await apiDecks(page)).filter(deck => deck.source === 'custom')).toHaveLength(1)
})

test('an added deck can be hidden, and removing it asks first and takes its progress', async ({
  page,
}) => {
  await openDialog(page, { [LINK]: CARDS })
  await checkLink(page, LINK)
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()

  // Built-in decks have no way to remove them.
  await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Remove Korean Words' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Remove Mandarin Starter' }).click()
  await expect(dialog(page).getByText(/all your progress on its 3 cards/)).toBeVisible()
  await dialog(page).getByRole('button', { name: 'Hide instead' }).click()
  await expect(deckSwitch(page, 'Mandarin Starter')).not.toBeChecked()
  expect((await apiDecks(page)).some(deck => deck.id === 'mandarin-starter')).toBe(true)

  await page.getByRole('button', { name: 'Remove Mandarin Starter' }).click()
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByTestId('deck-row').filter({ hasText: 'Mandarin Starter' })).toBeVisible()

  await page.getByRole('button', { name: 'Remove Mandarin Starter' }).click()
  await dialog(page).getByRole('button', { name: 'Remove deck' }).click()
  await expect(page.getByTestId('deck-row').filter({ hasText: 'Mandarin Starter' })).toHaveCount(0)
  expect((await apiDecks(page)).some(deck => deck.id === 'mandarin-starter')).toBe(false)

  // Nothing is kept about it: adding it again starts from a clean, shown deck.
  await page.getByRole('button', { name: 'Add from link' }).click()
  await checkLink(page, LINK)
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()
  await dialog(page).getByRole('button', { name: 'Done' }).click()
  await expect(deckSwitch(page, 'Mandarin Starter')).toBeChecked()
})

test('the dialog fits a small phone and still works', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await openDialog(page, { [LINK]: CARDS })
  await checkLink(page, LINK)
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await expect(dialog(page).getByRole('heading', { name: 'How to study it' })).toBeVisible()

  expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
    true
  )
  await dialog(page).getByRole('button', { name: 'Next' }).click()
  await dialog(page).getByRole('button', { name: 'Add deck' }).click()
  await expect(dialog(page).getByText('A new part of the reef is open.')).toBeVisible()
})
