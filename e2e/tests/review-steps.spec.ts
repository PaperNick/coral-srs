import { test, expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { resetDeck } from './support/db'

/**
 * The review steps dialog against the real server. Every test starts from a freshly reset
 * "Steps Demo" deck (six words, four steps) and resets it again afterwards, so edits,
 * deleted steps and reef words never reach another test.
 */
test.describe.configure({ mode: 'serial' })

const DECK = 'steps-demo'
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

test.beforeEach(() => resetDeck(DECK))
test.afterEach(() => resetDeck(DECK))

interface Step {
  id: number
  name: string
  interval: number
  color?: string | null
}

async function readSteps(page: Page): Promise<Step[]> {
  const response = await page.request.get(`/api/datasets/${DECK}/srs`)
  expect(response.ok()).toBeTruthy()
  return ((await response.json()) as { stages: Step[] }).stages
}

interface DeckSummary {
  new: number
  reef: number
  stages: Array<{ name: string; count: number }>
}

async function readDeck(page: Page): Promise<DeckSummary> {
  const response = await page.request.get('/api/datasets')
  const { datasets } = (await response.json()) as { datasets: Array<DeckSummary & { id: string }> }
  return datasets.find(deck => deck.id === DECK)!
}

/** Learn words, then move some on: `plan[0]` words stay on step 1, `plan[1]` go on to step 2, and so on. */
async function putWordsOnSteps(page: Page, plan: number[]): Promise<void> {
  const total = plan.reduce((sum, count) => sum + count, 0)
  const lesson = await page.request.get(`/api/lesson/start?dataset=${DECK}`)
  const ids = ((await lesson.json()) as { items: Array<{ id: number }> }).items
    .slice(0, total)
    .map(item => item.id)
  await page.request.post('/api/lesson/complete', { data: { item_ids: ids } })

  let from = 0
  for (const [stepIndex, count] of plan.entries()) {
    for (const id of ids.slice(from, from + count)) {
      for (let advance = 0; advance < stepIndex; advance++) {
        await page.request.post('/api/review/schedule', { data: { item_id: id, correct: true } })
      }
    }
    from += count
  }
}

async function openReviewSteps(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Edit review steps for Steps Demo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Review steps' })
  await expect(dialog.getByText('Step 1', { exact: true })).toBeVisible()
  return dialog
}

const stepButton = (dialog: ReturnType<Page['getByRole']>, n: number) =>
  dialog.getByRole('button', { name: new RegExp(`^Step ${n} Next`) })

test('every step sits on one rail with its interval and word count', async ({ page }) => {
  await putWordsOnSteps(page, [4, 2])
  const dialog = await openReviewSteps(page)

  const rows = dialog.getByRole('listitem')
  await expect(rows).toHaveCount(6)
  await expect(rows.nth(0)).toContainText('Next review in 1 hour')
  await expect(rows.nth(0)).toContainText('4 words')
  await expect(rows.nth(1)).toContainText('Next review in 4 hours')
  await expect(rows.nth(1)).toContainText('2 words')
  await expect(rows.nth(2)).toContainText('Next review in 8 hours')
  await expect(rows.nth(3)).toContainText('Next review in 1 day')
  await expect(rows.nth(4)).toContainText('Add a step')
  await expect(rows.nth(5)).toContainText('Reef word')
  await expect(dialog.getByText('No changes')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()
})

test('change intervals with the stepper and the unit switch, then save', async ({ page }) => {
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 2).click()
  await dialog.getByRole('button', { name: 'More' }).click()
  await dialog.getByRole('button', { name: 'More' }).click()
  await expect(dialog.getByText('comes back 6 hours after you answer it')).toBeVisible()
  await expect(dialog.getByText('Next review in 6 hours · edited')).toBeVisible()
  await expect(dialog.getByText('step 2 interval')).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()

  await stepButton(dialog, 4).click()
  await dialog.getByRole('radio', { name: 'weeks' }).click()
  await expect(dialog.getByText('comes back 1 week after you answer it')).toBeVisible()
  await expect(dialog.getByText('2 changes')).toBeVisible()

  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()
  await expect(dialog.getByText('Next review in 1 week')).toBeVisible()

  const saved = await readSteps(page)
  expect(saved[1].interval).toBe(6 * HOUR)
  expect(saved[3].interval).toBe(7 * DAY)

  await dialog.getByRole('button', { name: 'Close' }).last().click()
  const card = page.getByRole('article').filter({ hasText: 'Steps Demo' })
  // Four steps get roomy cells, which spell the interval out.
  await expect(card.getByText('6 hours', { exact: true })).toBeVisible()
  await expect(card.getByText('1 week', { exact: true })).toBeVisible()
})

test('on a phone the step cells use the short interval', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  const card = page.getByRole('article').filter({ hasText: 'Steps Demo' })
  await expect(card.getByText('4h', { exact: true })).toBeVisible()
  await expect(card.getByText('4 hours', { exact: true })).toHaveCount(0)
})

test('the stepper never goes below 1', async ({ page }) => {
  const dialog = await openReviewSteps(page)
  await stepButton(dialog, 1).click()
  await expect(dialog.getByRole('button', { name: 'Less' })).toBeDisabled()
})

test('blocks saving a step that does not wait longer than the one before', async ({ page }) => {
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 4).click()
  await dialog.getByRole('radio', { name: 'hours' }).click()
  await expect(dialog.getByText('Must come back later than step 3 (8 hours).')).toBeVisible()
  await expect(dialog.getByText('1 thing to fix')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()

  // An equal interval is not later either.
  await dialog.getByRole('radio', { name: 'days' }).click()
  await expect(dialog.getByText('Must come back later')).toHaveCount(0)
  await expect(dialog.getByText('No changes')).toBeVisible()
})

test('lengthening a step past the next one flags the next, and saves once both are longer', async ({
  page,
}) => {
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 2).click()
  for (let times = 0; times < 6; times++) {
    await dialog.getByRole('button', { name: 'More' }).click()
  }
  await expect(dialog.getByText('Next review in 10 hours · edited')).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()

  // Step 3 is closed, and still says what needs fixing.
  await expect(stepButton(dialog, 3)).toContainText('needs to be later than step 2')
  await expect(dialog.getByText('1 thing to fix')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()

  await stepButton(dialog, 3).click()
  for (let times = 0; times < 3; times++) {
    await dialog.getByRole('button', { name: 'More' }).click()
  }
  await expect(dialog.getByText('Must come back later')).toHaveCount(0)
  await expect(dialog.getByText('2 changes')).toBeVisible()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()

  expect((await readSteps(page)).map(step => step.interval)).toEqual([
    HOUR,
    10 * HOUR,
    11 * HOUR,
    DAY,
  ])
})

test('the server refuses a ladder that does not get longer, and saves nothing', async ({
  page,
}) => {
  const before = await readSteps(page)
  const response = await page.request.put(`/api/datasets/${DECK}/srs`, {
    data: {
      steps: before.map((step, index) => ({
        id: step.id,
        name: step.name,
        interval: index === 2 ? '1h' : `${step.interval / 60000}m`,
      })),
    },
  })
  expect(response.status()).toBe(400)
  expect(((await response.json()) as { error: string }).error).toMatch(
    /Step 3 "Step 3" must come back later than step 2 "Step 2"/
  )
  expect(await readSteps(page)).toEqual(before)
})

test('pick a color with a swatch, or none', async ({ page }) => {
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 2).click()
  await expect(dialog.getByRole('radio', { name: 'Ink' })).toBeChecked()
  await dialog.getByRole('radio', { name: 'Coral' }).click()
  await expect(dialog.getByRole('radio', { name: 'Coral' })).toBeChecked()
  await expect(dialog.getByText('step 2 color')).toBeVisible()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()
  expect((await readSteps(page))[1].color).toBe('coral')

  await stepButton(dialog, 2).click()
  await dialog.getByRole('radio', { name: 'No color' }).click()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()
  expect((await readSteps(page))[1].color ?? null).toBeNull()
})

test('add a step at the end, which must be named', async ({ page }) => {
  const dialog = await openReviewSteps(page)

  await dialog.getByRole('button', { name: 'Add a step' }).click()
  await expect(dialog.getByRole('textbox', { name: 'Step name' })).toHaveValue('Step 5')
  await expect(dialog.getByText('one more than the step before (1 day)')).toBeVisible()
  await expect(dialog.getByText('new step')).toBeVisible()

  await dialog.getByRole('textbox', { name: 'Step name' }).fill('')
  await expect(dialog.getByText('Give this step a name.')).toBeVisible()
  await expect(dialog.getByText('1 thing to fix')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()

  await dialog.getByRole('textbox', { name: 'Step name' }).fill('Deep')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()

  const saved = await readSteps(page)
  expect(saved).toHaveLength(5)
  expect(saved[4]).toMatchObject({ name: 'Deep', interval: 2 * DAY })
})

test('the interval number can be typed, and never holds an invalid value', async ({ page }) => {
  const dialog = await openReviewSteps(page)
  await stepButton(dialog, 4).click()
  const amount = dialog.getByRole('textbox', { name: 'Amount' })
  await expect(amount).toHaveValue('1')

  await amount.fill('90')
  await expect(dialog.getByText('comes back 90 days after you answer it')).toBeVisible()
  await expect(dialog.getByText('Next review in 90 days · edited')).toBeVisible()

  await amount.fill('12ab')
  await expect(amount).toHaveValue('12')
  await amount.fill('5000')
  await expect(amount).toHaveValue('999')

  // Cleared, then left: the last number comes back instead of an empty step.
  await amount.fill('')
  await expect(amount).toHaveValue('')
  await amount.blur()
  await expect(amount).toHaveValue('999')
  await amount.fill('0')
  await amount.blur()
  await expect(amount).toHaveValue('999')

  await amount.fill('30')
  await amount.press('ArrowDown')
  await expect(amount).toHaveValue('29')
  await expect(dialog.getByText('Next review in 29 days · edited')).toBeVisible()

  await dialog.getByRole('button', { name: 'Done' }).click()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()
  expect((await readSteps(page))[3].interval).toBe(29 * DAY)
})

test('a deck with 7 or more steps shows the first 6 and a "+N more" cell that opens', async ({
  page,
}) => {
  const before = await readSteps(page)
  const response = await page.request.put(`/api/datasets/${DECK}/srs`, {
    data: {
      steps: [
        ...before.map(step => ({
          id: step.id,
          name: step.name,
          interval: `${step.interval / 60000}m`,
        })),
        { name: 'Step 5', interval: '2d' },
        { name: 'Step 6', interval: '3d' },
        { name: 'Step 7', interval: '4d' },
      ],
    },
  })
  expect(response.ok()).toBeTruthy()
  await putWordsOnSteps(page, [1, 0, 0, 0, 0, 0, 2])

  await page.goto('/')
  const card = page.getByRole('article').filter({ hasText: 'Steps Demo' })
  const more = card.getByRole('button', { name: 'Show step 7: 2 words' })
  await expect(more).toContainText(/\+1\s*more/)
  await expect(card.getByText('3d', { exact: true })).toBeVisible()
  await expect(card.getByText('4d', { exact: true })).toHaveCount(0)

  await more.click()
  await expect(card.getByText('4d', { exact: true })).toBeVisible()
  const fewer = card.getByRole('button', { name: 'Show fewer' })
  await expect(fewer).toBeFocused()

  await fewer.click()
  await expect(card.getByText('4d', { exact: true })).toHaveCount(0)
  await expect(more).toBeFocused()
})

test('the "+N more" label stays inside its cell on every width', async ({ page }) => {
  const before = await readSteps(page)
  const response = await page.request.put(`/api/datasets/${DECK}/srs`, {
    data: {
      steps: [
        ...before.map(step => ({
          id: step.id,
          name: step.name,
          interval: `${step.interval / 60000}m`,
        })),
        ...Array.from({ length: 24 }, (_, index) => ({
          name: `Step ${index + 5}`,
          interval: `${index + 2}d`,
        })),
      ],
    },
  })
  expect(response.ok()).toBeTruthy()

  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    const cell = page
      .getByRole('article')
      .filter({ hasText: 'Steps Demo' })
      .getByRole('button', { name: 'Show steps 7 to 28: 0 words' })
    // Wide cells spell out "more"; narrow ones keep "+22", never a clipped word.
    const label = cell.locator('span')
    const shown = (await label.innerText()).replace(/\s+/g, ' ').trim()
    expect(shown, `label at ${width}px`).toBe(width >= 768 ? '+22 more' : '+22')
    const cellBox = (await cell.boundingBox())!
    const labelBox = (await label.boundingBox())!
    expect(labelBox.x, `label left edge at ${width}px`).toBeGreaterThanOrEqual(cellBox.x + 5)
    expect(labelBox.x + labelBox.width, `label right edge at ${width}px`).toBeLessThanOrEqual(
      cellBox.x + cellBox.width - 5
    )
  }
})

test('deleting a step with words asks where they go, and moves them', async ({ page }) => {
  await putWordsOnSteps(page, [4, 2])
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 1).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await expect(dialog.getByText('Delete “Step 1”?')).toBeVisible()
  await expect(
    dialog.getByText('4 words on this step (4 due now). Where should they go?')
  ).toBeVisible()
  await expect(
    dialog.getByText('Missed words will restart at the first step that is left.')
  ).toBeVisible()
  await expect(dialog.getByRole('combobox', { name: 'Move the words to' })).toHaveValue(
    String((await readSteps(page))[1].id)
  )
  await dialog.getByRole('button', { name: 'Delete step' }).click()

  await expect(dialog.getByText('Removed · 4 words move to step 2')).toBeVisible()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()

  expect((await readSteps(page)).map(step => step.name)).toEqual(['Step 2', 'Step 3', 'Step 4'])
  const summary = await readDeck(page)
  expect(summary.stages.find(stage => stage.name === 'Step 2')!.count).toBe(6)
})

test('deleting a step can make its words reef words', async ({ page }) => {
  await putWordsOnSteps(page, [4, 2])
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 1).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await dialog.getByRole('button', { name: /Make them reef words/ }).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await expect(dialog.getByText('Removed · 4 words become reef words')).toBeVisible()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()

  expect((await readDeck(page)).reef).toBe(4)
  await expect(dialog.getByRole('listitem').last()).toContainText('4 words')
})

test('deleting a step can start its words over', async ({ page }) => {
  await putWordsOnSteps(page, [4, 2])
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 1).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await dialog.getByRole('button', { name: /Start them over/ }).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await expect(dialog.getByText('Removed · 4 words start over')).toBeVisible()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()

  expect((await readDeck(page)).new).toBe(4)
})

test('a removed step can be brought back before saving', async ({ page }) => {
  await putWordsOnSteps(page, [4, 2])
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 1).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await expect(dialog.getByText('step 1 removed')).toBeVisible()
  await dialog.getByRole('button', { name: 'Undo' }).click()
  await expect(dialog.getByText('No changes')).toBeVisible()
  expect(await readSteps(page)).toHaveLength(4)
})

test('a step with no words is removed straight away', async ({ page }) => {
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 3).click()
  await dialog.getByRole('button', { name: 'Delete step' }).click()
  await expect(dialog.getByText('Removed', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Undo' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Saved')).toBeVisible()

  expect((await readSteps(page)).map(step => step.name)).toEqual(['Step 1', 'Step 2', 'Step 4'])
})

test('the last step cannot be deleted', async ({ page }) => {
  const [first, ...others] = await readSteps(page)
  const response = await page.request.put(`/api/datasets/${DECK}/srs`, {
    data: {
      steps: [{ id: first.id, name: first.name, interval: '1h' }],
      removals: Object.fromEntries(others.map(step => [step.id, { action: 'reset-new' }])),
    },
  })
  expect(response.ok()).toBeTruthy()
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 1).click()
  await expect(dialog.getByRole('button', { name: 'Only step left' })).toBeDisabled()
})

test('Cancel throws away unsaved changes', async ({ page }) => {
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 2).click()
  await dialog.getByRole('button', { name: 'More' }).click()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  expect((await readSteps(page))[1].interval).toBe(4 * HOUR)

  await page.getByRole('button', { name: 'Edit review steps for Steps Demo' }).click()
  await expect(page.getByText('Next review in 4 hours')).toBeVisible()
})

test('shows the server error when saving fails, and saves nothing', async ({ page }) => {
  await page.route(`**/api/datasets/${DECK}/srs`, route =>
    route.request().method() === 'PUT'
      ? route.fulfill({
          status: 400,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'That interval is not allowed' }),
        })
      : route.continue()
  )
  const dialog = await openReviewSteps(page)

  await stepButton(dialog, 2).click()
  await dialog.getByRole('button', { name: 'More' }).click()
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(dialog.getByText(/That interval is not allowed/)).toBeVisible()
  expect((await readSteps(page))[1].interval).toBe(4 * HOUR)
})

/** Fail if any of `parts` sticks out past the right edge of the row that holds `inside`. */
async function expectWithinRow(page: Page, inside: Locator, parts: Locator[]): Promise<void> {
  const row = page.getByRole('listitem').filter({ has: inside })
  const edge = await row.boundingBox().then(box => box!.x + box!.width)
  for (const part of parts) {
    const box = (await part.boundingBox())!
    expect(box.x + box.width, `${part} sticks out of its row`).toBeLessThanOrEqual(edge + 0.5)
  }
}

for (const width of [360, 320]) {
  test(`nothing leaks out of an open row on a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 760 })
    await putWordsOnSteps(page, [2])
    const dialog = await openReviewSteps(page)

    await stepButton(dialog, 1).click()
    await expectWithinRow(page, page.getByRole('textbox', { name: 'Step name' }), [
      dialog.getByRole('textbox', { name: 'Step name' }),
      dialog.getByRole('group', { name: 'Interval' }),
      dialog.getByRole('radiogroup', { name: 'Interval unit' }),
      dialog.getByRole('radiogroup', { name: 'Color' }),
      dialog.getByRole('button', { name: 'Delete step' }),
      dialog.getByRole('button', { name: 'Done' }),
    ])

    await dialog.getByRole('button', { name: 'Delete step' }).click()
    await expect(dialog.getByText('Delete “Step 1”?')).toBeVisible()
    await expectWithinRow(page, page.getByRole('combobox', { name: 'Move the words to' }), [
      dialog.getByRole('combobox', { name: 'Move the words to' }),
      dialog.getByRole('button', { name: /Move them to another step/ }),
      dialog.getByRole('button', { name: /Make them reef words/ }),
      dialog.getByRole('button', { name: 'Keep step' }),
      dialog.getByRole('button', { name: 'Delete step' }),
    ])

    expect(await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')).toBe(
      true
    )
  })
}
