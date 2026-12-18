import { describe, expect, it } from 'vitest'
import { DeckLinkError, loadDeck } from './loadDeck'
import type { FetchLike } from './loadDeck'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** A fake web: each link answers with a response, or fails like a blocked request. */
const web =
  (pages: Record<string, () => Response>): FetchLike =>
  async url => {
    const page = pages[url]
    if (!page) {
      throw new TypeError('Failed to fetch')
    }
    return page()
  }

const CARDS = [
  {
    characters: '你好',
    meanings: ['hello'],
    readings: ['nihao'],
    audio: 'hello.mp3',
    key: 'hello',
  },
  { characters: '谢谢', meanings: ['thanks'], readings: ['xiexie'] },
]

const problemOf = async (promise: Promise<unknown>) => {
  const error = await promise.then(
    () => null,
    (cause: unknown) => cause
  )
  expect(error).toBeInstanceOf(DeckLinkError)
  return (error as DeckLinkError).problem
}

describe('loadDeck', () => {
  it('reads a bare list of cards and resolves audio against the link', async () => {
    const fetchImpl = web({ 'https://example.org/decks/words.json': () => json(CARDS) })

    const deck = await loadDeck(' https://example.org/decks/words.json#x ', fetchImpl)

    expect(deck.origin).toBe('https://example.org/decks/words.json')
    expect(deck.itemsUrl).toBe(deck.origin)
    expect(deck.declared).toEqual({ id: null })
    expect(deck.stats).toEqual({ count: 2, withMeanings: 2, withReadings: 2, withAudio: 1 })
    expect(deck.items[0].audio).toBe('https://example.org/decks/hello.mp3')
    expect(deck.items[0].key).toBe('hello')
  })

  it('reads a deck description and fetches the cards it names, relative to the link', async () => {
    const fetchImpl = web({
      'https://example.org/decks/mandarin/deck.json': () =>
        json({
          id: 'zh-mandarin',
          name: 'Mandarin Starter',
          language: 'zh',
          unit: 'words',
          mode: 'srs',
          ask: ['meaning', 'reading', 'nonsense'],
          answer: { default: 'check' },
          srs: { lessonSize: 4, desiredRetention: 0.95, reefAfter: '30d' },
          display: { glyph: '你' },
          version: 3,
          file: 'cards.json',
        }),
      'https://example.org/decks/mandarin/cards.json': () =>
        json([{ characters: '你', meanings: ['you'], audio: 'audio/ni.mp3' }]),
    })

    const deck = await loadDeck('https://example.org/decks/mandarin/deck.json', fetchImpl)

    expect(deck.itemsUrl).toBe('https://example.org/decks/mandarin/cards.json')
    expect(deck.declared).toMatchObject({
      id: 'zh-mandarin',
      name: 'Mandarin Starter',
      language: 'zh',
      unit: 'words',
      mode: 'srs',
      ask: ['meaning', 'reading'],
      answer: 'check',
      srs: { lessonSize: 4, desiredRetention: 0.95, reefAfter: '30d' },
      glyph: '你',
      version: 3,
    })
    expect(deck.items[0].audio).toBe('https://example.org/decks/mandarin/audio/ni.mp3')
  })

  it('refuses something that is not a web link', async () => {
    expect(await problemOf(loadDeck('hello', web({})))).toBe('bad-link')
    expect(await problemOf(loadDeck('file:///etc/passwd', web({})))).toBe('bad-link')
  })

  it('explains a link that cannot be reached, with the reason for the person to act on', async () => {
    const error = await loadDeck('https://example.org/a.json', web({})).catch(cause => cause)

    expect(error.problem).toBe('unreachable')
    expect(error.message).toMatch(/couldn’t read that link/)
    expect(error.hint).toMatch(/CORS/)
  })

  it('tells a missing page, a page that is not JSON, and JSON that is not a deck apart', async () => {
    const pages = {
      'https://example.org/missing.json': () => new Response('no', { status: 404 }),
      'https://example.org/page.html': () => new Response('<html>', { status: 200 }),
      'https://example.org/notes.json': () => json({ title: 'notes' }),
      'https://example.org/empty.json': () => json([]),
    }
    const fetchImpl = web(pages)

    expect(await problemOf(loadDeck('https://example.org/missing.json', fetchImpl))).toBe('status')
    expect(await problemOf(loadDeck('https://example.org/page.html', fetchImpl))).toBe('not-json')
    expect(await problemOf(loadDeck('https://example.org/notes.json', fetchImpl))).toBe(
      'not-a-deck'
    )
    expect(await problemOf(loadDeck('https://example.org/empty.json', fetchImpl))).toBe('bad-cards')
  })

  it('says when the cards file a deck names is not a list', async () => {
    const fetchImpl = web({
      'https://example.org/deck.json': () => json({ file: 'cards.json' }),
      'https://example.org/cards.json': () => json({ cards: [] }),
    })

    expect(await problemOf(loadDeck('https://example.org/deck.json', fetchImpl))).toBe('not-a-deck')
  })

  it('refuses cards that have nothing to ask', async () => {
    const fetchImpl = web({
      'https://example.org/bare.json': () => json([{ characters: 'a' }, { characters: 'b' }]),
      'https://example.org/mixed.json': () =>
        json([
          { characters: 'a', meanings: ['x'] },
          { characters: 'b', readings: ['y'] },
        ]),
    })

    expect(await problemOf(loadDeck('https://example.org/bare.json', fetchImpl))).toBe('bad-cards')
    expect(await problemOf(loadDeck('https://example.org/mixed.json', fetchImpl))).toBe('bad-cards')
  })
})
