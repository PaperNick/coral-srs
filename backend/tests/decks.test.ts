import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { DatasetItem } from '@shared/types'
import {
  askableKinds,
  deckEntry,
  deckIdProblem,
  describeItems,
  firstGlyph,
  MAX_DECK_ITEMS,
  normalizeDataset,
  normalizeDeckUrl,
  parseDeckDocument,
  readItems,
  slugifyDeckId,
  uniqueDeckId,
} from '../../shared/domain'

const same = (path: string) => path

describe('normalizeDeckUrl', () => {
  it('keeps http and https links and drops the #fragment', () => {
    assert.equal(
      normalizeDeckUrl(' https://example.org/decks/a.json#top '),
      'https://example.org/decks/a.json'
    )
    assert.equal(normalizeDeckUrl('http://localhost:8080/a.json'), 'http://localhost:8080/a.json')
  })

  it('treats the same link written two ways as one', () => {
    assert.equal(
      normalizeDeckUrl('HTTPS://Example.org/a.json'),
      normalizeDeckUrl('https://example.org/a.json#x')
    )
  })

  it('refuses anything that is not a web link', () => {
    for (const bad of [
      '',
      'not a link',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'ftp://x/y',
    ]) {
      assert.equal(normalizeDeckUrl(bad), null)
    }
  })
})

describe('deck ids', () => {
  it('makes a URL-safe id from a name', () => {
    assert.equal(slugifyDeckId('Kanji N5'), 'kanji-n5')
    assert.equal(slugifyDeckId('  Café Français!  '), 'cafe-francais')
    assert.equal(slugifyDeckId('日本語'), 'deck')
    assert.equal(slugifyDeckId(''), 'deck')
  })

  it('adds -2, -3 and so on to an id that is taken', () => {
    assert.equal(uniqueDeckId('kanji', ['hiragana']), 'kanji')
    assert.equal(uniqueDeckId('kanji', ['kanji']), 'kanji-2')
    assert.equal(uniqueDeckId('kanji', ['kanji', 'kanji-2', 'kanji-3']), 'kanji-4')
  })

  it('says why an id cannot be used', () => {
    const names = new Map([['hiragana', 'Hiragana']])
    assert.match(deckIdProblem('Hiragana', ['hiragana'], names) ?? '', /lowercase letters/)
    assert.equal(deckIdProblem('hiragana', ['hiragana'], names), 'Already used by Hiragana.')
    assert.equal(deckIdProblem('hiragana', ['hiragana']), 'Already used by another deck.')
    assert.equal(deckIdProblem('hiragana-2', ['hiragana'], names), null)
  })
})

describe('parseDeckDocument', () => {
  it('tells a bare list of cards from a deck that names its cards file', () => {
    assert.deepEqual(parseDeckDocument([{ characters: 'a' }]), {
      kind: 'items',
      items: [{ characters: 'a' }],
    })
    const deck = { id: 'x', file: ' cards.json ' }
    assert.deepEqual(parseDeckDocument(deck), { kind: 'deck', entry: deck, file: 'cards.json' })
  })

  it('refuses everything else', () => {
    for (const json of [null, 7, 'text', {}, { file: '' }, { file: 3 }]) {
      assert.deepEqual(parseDeckDocument(json), { kind: 'invalid' })
    }
  })
})

describe('readItems', () => {
  it('cleans up the cards and resolves audio links', () => {
    const { items, problem } = readItems(
      [
        {
          characters: ' 犬 ',
          meanings: ['dog', '', 3],
          readings: ['inu'],
          level: 2,
          audio: 'dog.mp3',
          key: ' dog ',
        },
        { characters: '猫' },
      ],
      path => `https://example.org/audio/${path}`
    )
    assert.equal(problem, null)
    assert.deepEqual(items[0], {
      characters: '犬',
      meanings: ['dog'],
      readings: ['inu'],
      level: 2,
      audio: 'https://example.org/audio/dog.mp3',
      key: 'dog',
    })
    assert.deepEqual(items[1], {
      characters: '猫',
      meanings: [],
      readings: [],
      level: 1,
      audio: null,
    })
  })

  it('names the first card that has no characters', () => {
    const { problem } = readItems([{ characters: 'a' }, { meanings: ['b'] }], same)
    assert.equal(problem, 'Card 2 has no "characters".')
    assert.equal(readItems(['text'], same).problem, 'Card 1 has no "characters".')
  })

  it('refuses an empty file, a huge one and a repeated key', () => {
    assert.equal(readItems(null, same).problem, 'The cards must be a list.')
    assert.equal(readItems([], same).problem, 'The file has no cards.')
    assert.match(
      readItems(new Array(MAX_DECK_ITEMS + 1).fill({ characters: 'a' }), same).problem ?? '',
      /the most a deck can have/
    )
    assert.match(
      readItems(
        [
          { characters: 'a', key: 'k' },
          { characters: 'b', key: 'k' },
        ],
        same
      ).problem ?? '',
      /share the key "k"/
    )
  })

  it('ignores a level that is not a whole number from 1', () => {
    for (const level of [0, -1, 1.5, '2', null]) {
      assert.equal(readItems([{ characters: 'a', level }], same).items[0].level, 1)
    }
  })
})

describe('what the cards support', () => {
  const items: DatasetItem[] = [
    { characters: 'a', meanings: ['x'], readings: ['y'], level: 1, audio: 'u' },
    { characters: 'b', meanings: ['x'], readings: [], level: 1, audio: null },
  ]

  it('counts what the cards have', () => {
    assert.deepEqual(describeItems(items), {
      count: 2,
      withMeanings: 2,
      withReadings: 1,
      withAudio: 1,
    })
  })

  it('offers a question only when every card can answer it', () => {
    assert.deepEqual(askableKinds(describeItems(items)), ['meaning'])
    assert.deepEqual(askableKinds(describeItems([])), [])
    assert.deepEqual(
      askableKinds(
        describeItems([
          { characters: 'a', meanings: ['x'], readings: ['y'], level: 1, audio: null },
        ])
      ),
      ['meaning', 'reading']
    )
  })
})

describe('firstGlyph', () => {
  it('is the first character of the first card, whole even when it takes two code units', () => {
    const card = (characters: string): DatasetItem => ({
      characters,
      readings: [],
      level: 1,
      audio: null,
    })

    assert.equal(firstGlyph([card('你好')]), '你')
    assert.equal(firstGlyph([card('𠮷野')]), '𠮷')
    assert.equal(firstGlyph([]), undefined)
  })
})

describe('deckEntry', () => {
  const choices = {
    id: 'mandarin-starter',
    name: ' Mandarin Starter ',
    language: 'zh',
    unit: ' Words ',
    mode: 'srs' as const,
    ask: ['meaning' as const, 'reading' as const],
    answer: 'type' as const,
  }

  it('builds an entry the registry accepts, on the standard steps', () => {
    const entry = deckEntry(choices, 'https://example.org/a.json')
    const { dataset, warnings } = normalizeDataset(entry)
    assert.deepEqual(warnings, [])
    assert.equal(dataset?.name, 'Mandarin Starter')
    assert.equal(dataset?.unit, 'words')
    assert.equal(dataset?.mode, 'srs')
    assert.deepEqual(dataset?.ask, ['meaning', 'reading'])
    assert.equal(dataset?.srs?.stages, undefined)
  })

  it('leaves review steps out of a practice deck and keeps what the file declared', () => {
    const entry = deckEntry({ ...choices, mode: 'practice' }, 'cards.json', {
      description: 'Hello',
      glyph: '你',
      version: 3,
    })
    assert.equal(entry.srs, undefined)
    assert.equal(entry.version, 3)
    assert.equal(entry.description, 'Hello')
    assert.deepEqual(entry.display, { glyph: '你' })
  })
})
