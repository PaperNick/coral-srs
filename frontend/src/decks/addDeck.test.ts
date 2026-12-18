import { describe, expect, it } from 'vitest'
import {
  addedFromLink,
  describeFound,
  entryOf,
  formProblems,
  idChange,
  idForName,
  installRequest,
  languageChoices,
  nameFromLink,
  startForm,
} from './addDeck'
import type { LoadedDeck } from './loadDeck'

const loaded = (declared: LoadedDeck['declared'] = { id: null }, over: Partial<LoadedDeck> = {}) =>
  ({
    origin: 'https://example.org/decks/mandarin-starter.json',
    itemsUrl: 'https://example.org/decks/mandarin-starter.json',
    declared,
    items: [{ characters: '你', meanings: ['you'], readings: ['ni'], level: 1, audio: null }],
    stats: { count: 1, withMeanings: 1, withReadings: 1, withAudio: 0 },
    ...over,
  }) satisfies LoadedDeck

describe('nameFromLink', () => {
  it('reads a name from the end of the link', () => {
    expect(nameFromLink('https://example.org/decks/mandarin-starter.json')).toBe('Mandarin Starter')
    expect(nameFromLink('https://example.org/a/kanji_n5.JSON')).toBe('Kanji N5')
    expect(nameFromLink('https://example.org/')).toBe('My deck')
    expect(nameFromLink('nope')).toBe('My deck')
  })
})

describe('idForName', () => {
  it('slugs the name, or falls back to the link when the name is empty', () => {
    expect(idForName('Kanji N5', loaded(), [])).toBe('kanji-n5')
    expect(idForName('', loaded(), [])).toBe('mandarin-starter')
    expect(idForName('Kanji N5', loaded(), ['kanji-n5'])).toBe('kanji-n5-2')
  })
})

describe('copy for the checked deck', () => {
  it('lists what the cards have', () => {
    expect(
      describeFound(
        loaded(
          { id: null },
          { stats: { count: 3, withMeanings: 3, withReadings: 1, withAudio: 1 } }
        )
      )
    ).toBe('meanings, readings, audio on 1 card')
  })
})

describe('startForm', () => {
  it('starts from defaults for a bare list of cards, with Check yourself selected', () => {
    expect(startForm(loaded(), ['hiragana'])).toEqual({
      name: 'Mandarin Starter',
      language: 'und',
      unit: 'cards',
      mode: 'srs',
      ask: ['meaning', 'reading'],
      answer: 'check',
      id: 'mandarin-starter',
    })
  })

  it('starts from what the file declares', () => {
    const form = startForm(
      loaded({
        id: 'zh-mandarin',
        name: 'Mandarin',
        language: 'zh',
        unit: 'words',
        mode: 'practice',
        ask: ['reading'],
        answer: 'check',
      }),
      []
    )

    expect(form).toEqual({
      name: 'Mandarin',
      language: 'zh',
      unit: 'words',
      mode: 'practice',
      ask: ['reading'],
      answer: 'check',
      id: 'zh-mandarin',
    })
  })

  it('suffixes an id that is taken, whether declared or made from the name', () => {
    expect(startForm(loaded({ id: 'ja-kanji-n5' }), ['ja-kanji-n5']).id).toBe('ja-kanji-n5-2')
    expect(startForm(loaded(), ['mandarin-starter', 'mandarin-starter-2']).id).toBe(
      'mandarin-starter-3'
    )
  })

  it('does not ask what the cards cannot answer', () => {
    const readingsOnly = loaded(
      { id: null, ask: ['meaning', 'reading'] },
      { stats: { count: 2, withMeanings: 0, withReadings: 2, withAudio: 0 } }
    )

    expect(startForm(readingsOnly, []).ask).toEqual(['reading'])
  })

  it('ignores a declared id that is not URL-safe', () => {
    expect(startForm(loaded({ id: 'Not Valid!', name: 'Fresh Words' }), []).id).toBe('fresh-words')
  })
})

describe('formProblems', () => {
  const names = new Map([['hiragana', 'Hiragana']])
  const good = startForm(loaded(), [])

  it('has none for good choices', () => {
    expect(formProblems(good, names)).toEqual({})
  })

  it('names each problem on its field', () => {
    expect(formProblems({ ...good, name: '  ' }, names).name).toBe('Give the deck a name.')
    expect(formProblems({ ...good, ask: [] }, names).ask).toBe('Pick at least one question to ask.')
    expect(formProblems({ ...good, id: 'Hira gana' }, names).id).toMatch(/lowercase letters/)
    expect(formProblems({ ...good, id: 'hiragana' }, names).id).toBe('Already used by Hiragana.')
  })
})

describe('what is sent to be installed', () => {
  it('builds the entry and the request from the choices and the file', () => {
    const file = loaded({
      id: 'zh-mandarin',
      description: 'Hello',
      glyph: '你',
      version: 2,
      srs: { desiredRetention: 0.95, reefAfter: '30d' },
    })
    const form = startForm(file, [])

    const entry = entryOf(form, file)
    expect(entry).toMatchObject({
      id: 'zh-mandarin',
      schemaVersion: 1,
      file: file.itemsUrl,
      mode: 'srs',
      version: 2,
      description: 'Hello',
      display: { glyph: '你' },
      srs: { lessonSize: 5, desiredRetention: 0.95, reefAfter: '30d' },
      answer: { default: 'check', allowed: ['type', 'check'] },
    })
    expect(installRequest(form, file)).toMatchObject({
      origin: file.origin,
      declaredId: 'zh-mandarin',
      source: 'custom',
      items: file.items,
    })
  })
})

describe('the deck tile', () => {
  it('uses the first character of the first card when the file names no glyph', () => {
    const file = loaded()

    expect(entryOf(startForm(file, []), file).display).toEqual({ glyph: '你' })
  })
})

describe('links already added, and ids that changed', () => {
  it('finds the deck added from the same link', () => {
    const decks = [{ id: 'a', origin: 'https://example.org/x.json' }, { id: 'b' }]

    expect(addedFromLink({ origin: 'https://example.org/x.json' }, decks)?.id).toBe('a')
    expect(addedFromLink({ origin: 'https://example.org/y.json' }, decks)).toBeUndefined()
  })

  it('says which deck holds the id the file declared, and what it becomes', () => {
    const names = new Map([['ja-kanji-n5', 'Kanji N5']])
    const file = loaded({ id: 'ja-kanji-n5' })

    expect(idChange(file, { id: 'ja-kanji-n5-2' }, names)).toEqual({
      declared: 'ja-kanji-n5',
      owner: 'Kanji N5',
      becomes: 'ja-kanji-n5-2',
    })
    expect(idChange(file, { id: 'ja-kanji-n5' }, names)).toBeNull()
    expect(idChange(loaded(), { id: 'x' }, names)).toBeNull()
  })
})

describe('languageChoices', () => {
  it('lists languages by name, a declared one that is not common, and "Not a language" last', () => {
    const choices = languageChoices('eo')
    const names = choices.map(choice => choice.name)

    expect(names.indexOf('Chinese')).toBeLessThan(names.indexOf('Korean'))
    expect(choices.some(choice => choice.code === 'eo')).toBe(true)
    expect(choices[choices.length - 1]).toEqual({ code: 'und', name: 'Not a language' })
  })
})
