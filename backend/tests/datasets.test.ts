import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  DEFAULT_LESSON_SIZE,
  allowedAnswerModes,
  normalizeDataset,
  normalizeRegistry,
  resolveAnswerMode,
} from '../../shared/domain'

const PRACTICE = {
  id: 'hangul',
  name: 'Hangul',
  language: 'ko',
  file: 'hangul.json',
  mode: 'practice',
  type: 'character',
}
const SRS = { ...PRACTICE, id: 'words', name: 'Words', mode: 'srs', type: 'vocabulary' }

const normalize = (entry: unknown) => normalizeDataset(entry)

describe('normalizeDataset defaults', () => {
  it('fills a bare practice deck', () => {
    const { dataset, warnings } = normalize(PRACTICE)
    assert.deepEqual(warnings, [])
    assert.equal(dataset?.version, 1)
    assert.deepEqual(dataset?.answer, { default: 'type', allowed: ['type', 'check'] })
    assert.deepEqual(dataset?.practice, { length: 'endless', lengths: [10, 20, 50, 'all'] })
    assert.equal(dataset?.srs, undefined)
    assert.equal(dataset?.ask, undefined)
  })

  it('fills a bare smart-review deck', () => {
    const { dataset, warnings } = normalize(SRS)
    assert.deepEqual(warnings, [])
    assert.equal(dataset?.srs?.lessonSize, DEFAULT_LESSON_SIZE)
    assert.equal(dataset?.practice, undefined)
  })

  it('drops practice settings on a smart-review deck and srs on a practice deck', () => {
    assert.equal(normalize({ ...SRS, practice: { length: 10 } }).dataset?.practice, undefined)
    assert.equal(normalize({ ...PRACTICE, srs: { lessonSize: 3 } }).dataset?.srs, undefined)
  })

  it('keeps unknown keys so newer decks load', () => {
    const { dataset } = normalize({ ...PRACTICE, futureField: { a: 1 } })
    assert.deepEqual((dataset as unknown as Record<string, unknown>).futureField, { a: 1 })
  })
})

describe('normalizeDataset required fields', () => {
  it('skips entries that are not objects', () => {
    for (const entry of [null, 'hangul', 7, ['hangul']]) {
      const { dataset, warnings } = normalizeDataset(entry, 'entry #3')
      assert.equal(dataset, null)
      assert.match(warnings[0], /^Skipped entry #3/)
    }
  })

  it('skips ids that are not lowercase words joined by hyphens', () => {
    for (const id of ['', 'Hangul', 'my deck', 'my_deck', 'ja/kanji', '-a', 'a-', 'a--b', 'é']) {
      const { dataset, warnings } = normalize({ ...PRACTICE, id })
      assert.equal(dataset, null, `'${id}' is skipped`)
      assert.match(warnings[0], /id must be lowercase letters, digits and hyphens/)
    }
  })

  it('accepts ids with a language prefix and digits', () => {
    for (const id of ['hangul', 'ja-kanji-n5', 'words-6000', 'a1']) {
      assert.equal(normalize({ ...PRACTICE, id }).dataset?.id, id)
    }
  })

  it('skips a deck without a name, file, mode or type', () => {
    for (const patch of [
      { name: ' ' },
      { file: undefined },
      { mode: 'endless' },
      { type: 'word' },
    ]) {
      const { dataset, warnings } = normalize({ ...PRACTICE, ...patch })
      assert.equal(dataset, null)
      assert.equal(warnings.length, 1)
    }
  })
})

describe('normalizeDataset optional fields', () => {
  it('accepts BCP-47 language tags and falls back to "und" otherwise', () => {
    for (const language of ['ko', 'ja', 'zh-Hans', 'zh-Hant', 'pt-BR', 'es-419']) {
      assert.equal(normalize({ ...PRACTICE, language }).dataset?.language, language)
    }
    for (const language of ['', 'korean', 'k', 'ko_KR', undefined]) {
      const { dataset, warnings } = normalize({ ...PRACTICE, language })
      assert.equal(dataset?.language, 'und')
      assert.match(warnings[0], /BCP-47/)
    }
  })

  it('keeps a whole-number version and resets anything else to 1', () => {
    assert.equal(normalize({ ...PRACTICE, version: 4 }).dataset?.version, 4)
    for (const version of [0, -1, 1.5, '2', null]) {
      const { dataset, warnings } = normalize({ ...PRACTICE, version })
      assert.equal(dataset?.version, 1)
      assert.equal(warnings.length, 1)
    }
  })

  it('trims the description and the display glyph, and drops empty ones', () => {
    const { dataset } = normalize({
      ...PRACTICE,
      description: '  Hi  ',
      display: { glyph: ' 한 ' },
    })
    assert.equal(dataset?.description, 'Hi')
    assert.deepEqual(dataset?.display, { glyph: '한' })
    const empty = normalize({ ...PRACTICE, description: ' ', display: { glyph: '' } }).dataset
    assert.equal(empty?.description, undefined)
    assert.equal(empty?.display, undefined)
  })

  it('keeps allowed answer modes in order and picks a default inside them', () => {
    const only = normalize({ ...PRACTICE, answer: { allowed: ['check'] } }).dataset
    assert.deepEqual(only?.answer, { default: 'check', allowed: ['check'] })

    const chosen = normalize({
      ...PRACTICE,
      answer: { default: 'check', allowed: ['type', 'check'] },
    })
    assert.equal(chosen.dataset?.answer?.default, 'check')

    const clash = normalize({ ...PRACTICE, answer: { default: 'type', allowed: ['check'] } })
    assert.equal(clash.dataset?.answer?.default, 'check')
    assert.match(clash.warnings[0], /answer.default/)
  })

  it('drops unknown answer modes and falls back to both when none are left', () => {
    const { dataset, warnings } = normalize({
      ...PRACTICE,
      answer: { allowed: ['speak', 'speak'] },
    })
    assert.deepEqual(dataset?.answer?.allowed, ['type', 'check'])
    assert.match(warnings[0], /answer.allowed/)
  })

  it('keeps what a deck asks, without repeats, and omits an empty list', () => {
    assert.deepEqual(normalize({ ...PRACTICE, ask: ['reading', 'meaning'] }).dataset?.ask, [
      'reading',
      'meaning',
    ])
    assert.deepEqual(normalize({ ...PRACTICE, ask: ['reading', 'reading'] }).dataset?.ask, [
      'reading',
    ])
    const bad = normalize({ ...PRACTICE, ask: ['spelling'] })
    assert.equal(bad.dataset?.ask, undefined)
    assert.equal(bad.warnings.length, 1)
  })
})

describe('normalizeDataset practice', () => {
  it('sorts offered lengths, puts "all" last and removes repeats', () => {
    const { dataset, warnings } = normalize({
      ...PRACTICE,
      practice: { lengths: ['all', 50, 10, 10, 20] },
    })
    assert.deepEqual(dataset?.practice?.lengths, [10, 20, 50, 'all'])
    assert.equal(warnings.length, 1)
  })

  it('removes lengths that are not counts', () => {
    const { dataset, warnings } = normalize({
      ...PRACTICE,
      practice: { lengths: [0, -5, 2.5, 'x', 20] },
    })
    assert.deepEqual(dataset?.practice?.lengths, [20])
    assert.equal(warnings.length, 1)
  })

  it('uses the default lengths when none are valid', () => {
    const { dataset } = normalize({ ...PRACTICE, practice: { lengths: [] } })
    assert.deepEqual(dataset?.practice?.lengths, [10, 20, 50, 'all'])
  })

  it('warns when lengths is not a list', () => {
    const { dataset, warnings } = normalize({ ...PRACTICE, practice: { lengths: 'all' } })
    assert.deepEqual(dataset?.practice?.lengths, [10, 20, 50, 'all'])
    assert.match(warnings[0], /practice.lengths/)
  })

  it('accepts endless, "all" or an offered count as the length', () => {
    const lengths = [10, 'all']
    for (const length of ['endless', 'all', 10]) {
      const { dataset, warnings } = normalize({ ...PRACTICE, practice: { length, lengths } })
      assert.equal(dataset?.practice?.length, length)
      assert.deepEqual(warnings, [])
    }
  })

  it('falls back to endless when the length is not offered', () => {
    const { dataset, warnings } = normalize({
      ...PRACTICE,
      practice: { length: 30, lengths: [10] },
    })
    assert.equal(dataset?.practice?.length, 'endless')
    assert.match(warnings[0], /practice.length/)
  })
})

describe('normalizeDataset smart review', () => {
  it('clamps the lesson size to whole numbers from 1 to 20', () => {
    const cases: Array<[unknown, number]> = [
      [5, 5],
      [1, 1],
      [20, 20],
      [0, 1],
      [-3, 1],
      [99, 20],
      [2.6, 3],
    ]
    for (const [lessonSize, expected] of cases) {
      const { dataset, warnings } = normalize({ ...SRS, srs: { lessonSize } })
      assert.equal(dataset?.srs?.lessonSize, expected, `lessonSize ${String(lessonSize)}`)
      assert.equal(warnings.length, [1, 20, 5].includes(lessonSize as number) ? 0 : 1)
    }
  })

  it('uses the default lesson size when it is not a number', () => {
    for (const lessonSize of ['5', null, Number.NaN]) {
      const { dataset, warnings } = normalize({ ...SRS, srs: { lessonSize } })
      assert.equal(dataset?.srs?.lessonSize, DEFAULT_LESSON_SIZE)
      assert.equal(warnings.length, 1)
    }
  })

  it('leaves stages, lapse and labels as declared', () => {
    const srs = {
      lessonSize: 4,
      stages: [{ name: 'One', interval: '1h' }],
      lapse: { resetTo: 0, delay: '10m' },
      labels: { new: 'New', burned: 'Reef words' },
    }
    assert.deepEqual(normalize({ ...SRS, srs }).dataset?.srs, srs)
  })
})

describe('normalizeDataset review steps', () => {
  const steps = (...intervals: string[]) => ({
    ...SRS,
    srs: { stages: intervals.map((interval, index) => ({ name: `Step ${index + 1}`, interval })) },
  })

  it('accepts steps that each wait longer than the one before', () => {
    const { dataset, warnings } = normalize(steps('1h', '4h', '1d'))
    assert.deepEqual(warnings, [])
    assert.equal(dataset?.srs?.stages?.length, 3)
  })

  it('skips a deck whose steps do not get longer', () => {
    for (const intervals of [
      ['4h', '1h'],
      ['1h', '1h'],
      ['1h', '4h', '2h'],
    ]) {
      const { dataset, warnings } = normalize(steps(...intervals))
      assert.equal(dataset, null, intervals.join(', '))
      assert.match(
        warnings[0],
        /'words' has review steps that cannot be used\. Step \d "Step \d" must come back later/
      )
    }
  })

  it('skips a deck with an interval that cannot be read', () => {
    const { dataset, warnings } = normalize(steps('1h', 'soon'))
    assert.equal(dataset, null)
    assert.match(warnings[0], /Step 2: Invalid SRS interval 'soon'/)
  })

  it('leaves a deck without declared steps alone', () => {
    assert.ok(normalize(SRS).dataset)
    assert.ok(normalize({ ...SRS, srs: { stages: [] } }).dataset)
  })
})

describe('normalizeRegistry', () => {
  it('keeps the first deck for a repeated id and says so', () => {
    const { datasets, warnings } = normalizeRegistry([
      PRACTICE,
      { ...PRACTICE, name: 'Later copy' },
      SRS,
    ])
    assert.deepEqual(
      datasets.map(deck => deck.name),
      ['Hangul', 'Words']
    )
    assert.deepEqual(warnings, ["Skipped deck 'hangul': another deck already uses that id."])
  })

  it('names the entry that was skipped by its position', () => {
    const { datasets, warnings } = normalizeRegistry([PRACTICE, { ...SRS, id: 'Bad Id' }])
    assert.equal(datasets.length, 1)
    assert.match(warnings[0], /^Skipped entry #2: id must be/)
  })

  it('returns nothing for an empty registry', () => {
    assert.deepEqual(normalizeRegistry([]), { datasets: [], warnings: [] })
  })
})

describe('the shipped registry', () => {
  const file = path.join(import.meta.dirname, '..', '..', 'data', 'datasets.json')
  const shipped = fs.existsSync(file)
    ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Array<Record<string, unknown>>)
    : []

  it('is valid, with no warnings and no skipped decks', () => {
    const { datasets, warnings } = normalizeRegistry(shipped)
    assert.deepEqual(warnings, [])
    assert.equal(datasets.length, shipped.length)
  })

  it('spells out every field, so normalizing changes nothing', () => {
    assert.deepEqual(normalizeRegistry(shipped).datasets, shipped)
  })

  it('has a glyph, a description and a version on every deck', () => {
    for (const deck of shipped) {
      assert.ok(deck.description, `${String(deck.id)} description`)
      assert.ok((deck.display as { glyph?: string })?.glyph, `${String(deck.id)} glyph`)
      assert.ok(Number.isInteger(deck.version), `${String(deck.id)} version`)
      assert.ok(Array.isArray(deck.ask), `${String(deck.id)} ask`)
    }
  })
})

describe('answer mode', () => {
  it('offers both modes when the deck does not restrict them', () => {
    assert.deepEqual(allowedAnswerModes(undefined), ['type', 'check'])
  })

  it('offers only what the deck allows', () => {
    assert.deepEqual(allowedAnswerModes({ allowed: ['check'] }), ['check'])
  })

  it("uses the person's choice when the deck allows it", () => {
    assert.equal(resolveAnswerMode({ default: 'type' }, 'check'), 'check')
  })

  it('falls back to the deck default, then to type', () => {
    assert.equal(resolveAnswerMode({ default: 'check' }), 'check')
    assert.equal(resolveAnswerMode(undefined), 'type')
  })

  it('ignores a choice the deck does not allow', () => {
    assert.equal(resolveAnswerMode({ default: 'check', allowed: ['check'] }, 'type'), 'check')
    assert.equal(resolveAnswerMode({ allowed: ['check'] }), 'check')
  })
})
