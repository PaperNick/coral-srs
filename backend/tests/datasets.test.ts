import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  DECK_SCHEMA_VERSION,
  DEFAULT_LESSON_SIZE,
  allowedAnswerModes,
  normalizeDataset,
  normalizeRegistry,
  resolveAnswerMode,
} from '../../shared/domain'
import { DEFAULT_PARAMETERS } from '../../shared/fsrs7'

const PRACTICE = {
  id: 'hangul',
  name: 'Hangul',
  language: 'ko',
  file: 'hangul.json',
  mode: 'practice',
  unit: 'characters',
}
const SRS = { ...PRACTICE, id: 'words', name: 'Words', mode: 'srs', unit: 'words' }

const normalize = (entry: unknown) => normalizeDataset(entry)

describe('normalizeDataset defaults', () => {
  it('fills a bare practice deck', () => {
    const { dataset, warnings } = normalize(PRACTICE)
    assert.deepEqual(warnings, [])
    assert.equal(dataset?.schemaVersion, DECK_SCHEMA_VERSION)
    assert.equal(dataset?.version, 1)
    assert.deepEqual(dataset?.answer, { default: 'check', allowed: ['check', 'type'] })
    assert.equal(dataset?.srs, undefined)
    assert.equal(dataset?.ask, undefined)
  })

  it('fills a bare smart-review deck', () => {
    const { dataset, warnings } = normalize(SRS)
    assert.deepEqual(warnings, [])
    assert.deepEqual(dataset?.srs, {
      lessonSize: DEFAULT_LESSON_SIZE,
      desiredRetention: 0.9,
      reefAfter: '60d',
      labels: { new: 'New', reef: 'Reef words' },
    })
  })

  it('drops srs settings on a practice deck, and a leftover practice key on any deck', () => {
    assert.equal(normalize({ ...PRACTICE, srs: { lessonSize: 3 } }).dataset?.srs, undefined)
    const old = normalize({ ...PRACTICE, practice: { length: 10 } }).dataset
    assert.equal((old as unknown as Record<string, unknown>)?.practice, undefined)
  })

  it('keeps unknown keys so newer decks load', () => {
    const { dataset } = normalize({ ...PRACTICE, futureField: { a: 1 } })
    assert.deepEqual((dataset as unknown as Record<string, unknown>).futureField, { a: 1 })
  })

  it('keeps unknown srs and label keys for newer deck files', () => {
    const { dataset, warnings } = normalize({
      ...SRS,
      srs: {
        futureSetting: { a: 1 },
        labels: { new: 'Fresh', futureLabel: 'Soon' },
      },
    })
    assert.deepEqual(warnings, [])
    const srs = dataset?.srs as unknown as Record<string, unknown>
    assert.deepEqual(srs.futureSetting, { a: 1 })
    assert.equal((srs.labels as Record<string, unknown>).futureLabel, 'Soon')
  })

  it('keeps a newer schemaVersion with a warning, and fixes an unusable one', () => {
    const newer = normalize({ ...PRACTICE, schemaVersion: DECK_SCHEMA_VERSION + 1 })
    assert.equal(newer.dataset?.schemaVersion, DECK_SCHEMA_VERSION + 1)
    assert.match(newer.warnings[0], /newer than this app supports/)

    for (const schemaVersion of [0, -1, '2', null]) {
      const bad = normalize({ ...PRACTICE, schemaVersion })
      assert.equal(bad.dataset?.schemaVersion, DECK_SCHEMA_VERSION)
      assert.equal(bad.warnings.length, 1)
    }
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

  it('skips a deck without a name, file or a known mode', () => {
    for (const patch of [{ name: ' ' }, { file: undefined }, { mode: 'endless' }]) {
      const { dataset, warnings } = normalize({ ...PRACTICE, ...patch })
      assert.equal(dataset, null)
      assert.equal(warnings.length, 1)
    }
  })
})

describe('normalizeDataset unit', () => {
  it('keeps what the deck calls its items, lowercased', () => {
    assert.equal(normalize({ ...PRACTICE, unit: 'Kanji' }).dataset?.unit, 'kanji')
  })

  it('calls the items "cards" when the deck does not say, or says something unusable', () => {
    for (const unit of [undefined, '', '   ', 7, 'x'.repeat(40)]) {
      assert.equal(normalize({ ...PRACTICE, unit }).dataset?.unit, 'cards')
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
    assert.deepEqual(dataset?.answer?.allowed, ['check', 'type'])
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

  it('keeps the retention, reef threshold and labels as declared', () => {
    const srs = {
      lessonSize: 4,
      desiredRetention: 0.95,
      reefAfter: '2w',
      labels: { new: 'Fresh', reef: 'Deep' },
    }
    const { dataset, warnings } = normalize({ ...SRS, srs })
    assert.deepEqual(warnings, [])
    assert.deepEqual(dataset?.srs, { ...srs, reefAfter: '2w' })
  })
})

describe('normalizeDataset memory settings', () => {
  it('accepts a retention from 0.7 to 0.97', () => {
    for (const desiredRetention of [0.7, 0.8, 0.9, 0.97]) {
      const { dataset, warnings } = normalize({ ...SRS, srs: { desiredRetention } })
      assert.equal(dataset?.srs?.desiredRetention, desiredRetention)
      assert.deepEqual(warnings, [])
    }
  })

  it('falls back to 0.9 with a warning for a retention it cannot use', () => {
    for (const desiredRetention of [0.5, 0.99, 1, '0.9', null]) {
      const { dataset, warnings } = normalize({ ...SRS, srs: { desiredRetention } })
      assert.equal(dataset?.srs?.desiredRetention, 0.9, String(desiredRetention))
      assert.match(warnings[0], /srs\.desiredRetention must be a number from 0\.7 to 0\.97/)
    }
  })

  it('reads the reef threshold in any duration unit and writes it back in the largest whole unit', () => {
    assert.equal(normalize({ ...SRS, srs: { reefAfter: '90d' } }).dataset?.srs?.reefAfter, '90d')
    assert.equal(normalize({ ...SRS, srs: { reefAfter: '1440m' } }).dataset?.srs?.reefAfter, '1d')
    assert.equal(normalize({ ...SRS, srs: { reefAfter: '8w' } }).dataset?.srs?.reefAfter, '8w')
  })

  it('falls back to 60d with a warning for a reef threshold it cannot read', () => {
    for (const reefAfter of ['soon', '', 0, '0d']) {
      const { dataset, warnings } = normalize({ ...SRS, srs: { reefAfter } })
      assert.equal(dataset?.srs?.reefAfter, '60d')
      assert.match(warnings[0], /srs\.reefAfter must be a duration/)
    }
  })

  it('accepts custom FSRS-7 parameters and falls back with a warning when they are invalid', () => {
    const custom = [...DEFAULT_PARAMETERS]
    custom[0] = 0.25
    const good = normalize({ ...SRS, srs: { parameters: custom } })
    assert.deepEqual(good.warnings, [])
    assert.deepEqual(good.dataset?.srs?.parameters, custom)

    const wrongCount = normalize({ ...SRS, srs: { parameters: [1, 2, 3] } })
    assert.equal(wrongCount.dataset?.srs?.parameters, undefined)
    assert.match(wrongCount.warnings[0], /srs\.parameters are not valid FSRS-7 weights/)

    const notList = normalize({ ...SRS, srs: { parameters: 'default' } })
    assert.equal(notList.dataset?.srs?.parameters, undefined)
    assert.match(notList.warnings[0], /srs\.parameters must be a list/)

    const unordered = [...DEFAULT_PARAMETERS]
    unordered[0] = 5
    const badOrder = normalize({ ...SRS, srs: { parameters: unordered } })
    assert.equal(badOrder.dataset?.srs?.parameters, undefined)
    assert.match(badOrder.warnings[0], /must not be smaller/)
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

  it('gives every smart-review deck its memory settings', () => {
    for (const deck of shipped) {
      if (deck.mode !== 'srs') {
        continue
      }
      const srs = deck.srs as Record<string, unknown>
      assert.equal(srs.desiredRetention, 0.9, `${String(deck.id)} retention`)
      assert.equal(srs.reefAfter, '60d', `${String(deck.id)} reefAfter`)
    }
  })
})

describe('answer mode', () => {
  it('offers both modes when the deck does not restrict them', () => {
    assert.deepEqual(allowedAnswerModes(undefined), ['check', 'type'])
  })

  it('offers only what the deck allows', () => {
    assert.deepEqual(allowedAnswerModes({ allowed: ['check'] }), ['check'])
  })

  it("uses the person's choice when the deck allows it", () => {
    assert.equal(resolveAnswerMode({ default: 'type' }, 'check'), 'check')
  })

  it('falls back to the deck default, then to Check yourself', () => {
    assert.equal(resolveAnswerMode({ default: 'type' }), 'type')
    assert.equal(resolveAnswerMode(undefined), 'check')
  })

  it('ignores a choice the deck does not allow', () => {
    assert.equal(resolveAnswerMode({ default: 'check', allowed: ['check'] }, 'type'), 'check')
    assert.equal(resolveAnswerMode({ allowed: ['check'] }), 'check')
  })
})
