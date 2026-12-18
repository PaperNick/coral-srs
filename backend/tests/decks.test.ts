import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { DatasetItem } from '@shared/types'
import {
  askableKinds,
  cardKeys,
  deckEntry,
  deckIdProblem,
  describeChanges,
  describeItems,
  firstGlyph,
  MAX_DECK_ITEMS,
  normalizeDataset,
  normalizeDeckUrl,
  parseDeckDocument,
  planDeckUpdate,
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
      key: '猫',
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

  it('builds an entry the registry accepts, with the standard memory settings', () => {
    const entry = deckEntry(choices, 'https://example.org/a.json')
    const { dataset, warnings } = normalizeDataset(entry)
    assert.deepEqual(warnings, [])
    assert.equal(dataset?.name, 'Mandarin Starter')
    assert.equal(dataset?.unit, 'words')
    assert.equal(dataset?.mode, 'srs')
    assert.deepEqual(dataset?.ask, ['meaning', 'reading'])
    assert.equal(dataset?.srs?.desiredRetention, 0.9)
    assert.equal(dataset?.srs?.reefAfter, '60d')
  })

  it('leaves SRS settings out of a practice deck and keeps what the file declared', () => {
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

describe('card keys', () => {
  it('uses the key a card names, else its characters, and numbers repeats', () => {
    assert.deepEqual(
      cardKeys([
        { key: 'hello', characters: '你好' },
        { characters: '谢谢' },
        { characters: '谢谢' },
        { key: '谢谢#2', characters: 'x' },
      ]),
      ['hello', '谢谢', '谢谢#3', '谢谢#2']
    )
  })

  it('gives every card read from a file a key', () => {
    const { items } = readItems(
      [
        { characters: 'a', meanings: ['x'] },
        { characters: 'b', key: 'bee', meanings: ['y'] },
      ],
      same
    )
    assert.deepEqual(
      items.map(item => item.key),
      ['a', 'bee']
    )
  })
})

describe('planning an update', () => {
  const stored = (id: number, key: string | null, characters: string, meanings: string[]) => ({
    id,
    key,
    type: 'vocabulary',
    level: 1,
    characters,
    readings: [],
    meanings,
    audio: null,
  })
  const card = (key: string, characters: string, meanings: string[]): DatasetItem => ({
    key,
    characters,
    meanings,
    readings: [],
    level: 1,
    audio: null,
  })

  it('matches cards by key: new ones are added, edited ones changed, missing ones dropped', () => {
    const plan = planDeckUpdate(
      [stored(1, 'a', 'A', ['one']), stored(2, 'b', 'B', ['two']), stored(3, 'c', 'C', ['three'])],
      [card('b', 'B', ['two']), card('c', 'C', ['3']), card('d', 'D', ['four'])]
    )

    assert.deepEqual(
      plan.add.map(item => item.key),
      ['d']
    )
    assert.deepEqual(
      plan.change.map(entry => [entry.id, entry.item.meanings]),
      [[3, ['3']]]
    )
    assert.deepEqual(plan.remove, [1])
    assert.equal(plan.unchanged, 1)
  })

  it('finds a card again when the deck is reordered', () => {
    const plan = planDeckUpdate(
      [stored(1, 'a', 'A', ['one']), stored(2, 'b', 'B', ['two'])],
      [card('b', 'B', ['two']), card('a', 'A', ['one'])]
    )

    assert.deepEqual([plan.add, plan.change, plan.remove], [[], [], []])
    assert.equal(plan.unchanged, 2)
  })

  it('matches keyless stored cards by their characters', () => {
    const plan = planDeckUpdate([stored(1, null, 'A', ['one'])], [card('A', 'A', ['one'])])

    assert.deepEqual([plan.add, plan.change, plan.remove], [[], [], []])
  })

  it('treats a fixed typo in the characters as the same card when its meanings are unchanged', () => {
    const plan = planDeckUpdate(
      [stored(1, null, 'colour', ['color']), stored(2, null, 'B', ['two'])],
      [card('colur', 'colur', ['color']), card('B', 'B', ['two'])]
    )

    assert.deepEqual(plan.add, [])
    assert.deepEqual(plan.remove, [])
    assert.deepEqual(
      plan.change.map(entry => [entry.id, entry.item.characters, entry.item.key]),
      [[1, 'colur', 'colur']]
    )
    assert.equal(plan.unchanged, 1)
  })

  it('does not guess when it is ambiguous, or when both the characters and the meaning changed', () => {
    const ambiguous = planDeckUpdate(
      [stored(1, null, 'a', ['same']), stored(2, null, 'b', ['same'])],
      [card('c', 'c', ['same']), card('d', 'd', ['same'])]
    )
    assert.deepEqual(
      [ambiguous.add.length, ambiguous.change.length, ambiguous.remove],
      [2, 0, [1, 2]]
    )

    const both = planDeckUpdate([stored(1, null, 'a', ['one'])], [card('z', 'z', ['other'])])
    assert.deepEqual([both.add.length, both.change.length, both.remove], [1, 0, [1]])
  })

  it('never pairs cards that have a key of their own', () => {
    const plan = planDeckUpdate([stored(1, 'old', 'A', ['one'])], [card('new', 'A', ['one'])])

    assert.deepEqual([plan.add.length, plan.change.length, plan.remove], [1, 0, [1]])
  })
})

describe('describing what changed on a card', () => {
  const stored = {
    id: 1,
    key: 'a',
    type: 'vocabulary',
    level: 1,
    characters: '日',
    readings: ['hi'],
    meanings: ['day'],
    audio: null,
  }

  it('lists each field that differs, old and new', () => {
    const changes = describeChanges(stored, {
      characters: '日',
      readings: ['hi', 'ka'],
      meanings: ['sun', 'day'],
      level: 2,
      audio: 'https://example.org/a.mp3',
    })

    assert.deepEqual(changes, [
      { field: 'meanings', before: ['day'], after: ['sun', 'day'] },
      { field: 'readings', before: ['hi'], after: ['hi', 'ka'] },
      { field: 'level', before: ['1'], after: ['2'] },
      { field: 'audio', before: [], after: ['https://example.org/a.mp3'] },
    ])
  })

  it('is empty for an identical card', () => {
    assert.deepEqual(
      describeChanges(stored, {
        characters: '日',
        readings: ['hi'],
        meanings: ['day'],
        level: 1,
        audio: null,
      }),
      []
    )
  })

  it('includes a change of type', () => {
    assert.deepEqual(
      describeChanges(stored, {
        type: 'character',
        characters: '日',
        readings: ['hi'],
        meanings: ['day'],
        level: 1,
        audio: null,
      }),
      [{ field: 'type', before: ['vocabulary'], after: ['character'] }]
    )
  })
})
