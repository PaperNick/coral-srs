import type { DatasetSummary } from '@shared/types'
import { formatItems } from './format'
import { groupByLanguage, languageGlyph, languageName } from './lang'

/**
 * A language as the welcome picker lists it.
 * @property about - What its decks hold.
 */
export interface LanguageOption {
  code: string
  name: string
  glyph: string
  about: string
}

/** A few sample words from one language, shown when explaining lessons. */
export interface WordSample {
  language: string
  words: readonly string[]
}

/** Words a lesson might teach, shown in the welcome; a language without them shows none. */
const SAMPLE_WORDS: Record<string, readonly string[]> = {
  bg: ['вода', 'книга', 'град'],
  es: ['agua', 'libro', 'casa'],
  ja: ['水', '学校', '本'],
  ko: ['물', '학교', '친구'],
}

/** The welcome is for someone who hasn't learned anything on any deck yet. */
export function isNewLearner(datasets: readonly DatasetSummary[]): boolean {
  return datasets.length > 0 && datasets.every(deck => !deck.learning && !deck.reef)
}

/** "Hiragana, Katakana · 2,000 words": practice decks by name, then what smart review teaches. */
function describeDecks(language: string, decks: readonly DatasetSummary[]): string {
  const practice: string[] = []
  const words: string[] = []
  for (const deck of decks) {
    if (deck.mode === 'srs') {
      words.push(formatItems(deck.total, deck.unit))
    } else {
      practice.push(deck.name.replace(`${language} `, ''))
    }
  }
  return [practice.join(', '), ...words].filter(Boolean).join(' · ')
}

export function languageOptions(datasets: readonly DatasetSummary[]): LanguageOption[] {
  return groupByLanguage(datasets).map(([code, decks]) => {
    const name = languageName(code)
    return { code, name, glyph: languageGlyph(code, name), about: describeDecks(name, decks) }
  })
}

/** The decks of the picked languages; picking none means all of them. */
export function decksOf(
  datasets: readonly DatasetSummary[],
  picked: readonly string[]
): DatasetSummary[] {
  if (!picked.length) {
    return [...datasets]
  }
  const languages = new Set(picked)
  return groupByLanguage(datasets)
    .filter(([code]) => languages.has(code))
    .flatMap(([, decks]) => decks)
}

/** Sample words from the first of these decks' languages that has some. */
export function sampleWords(decks: readonly DatasetSummary[]): WordSample | null {
  for (const deck of decks) {
    const { language } = deck
    if (!language) {
      continue
    }
    const words = SAMPLE_WORDS[language]
    if (words) {
      return { language, words }
    }
  }
  return null
}

/** The line that greets the learner on the shore after picking. */
export function pickedNote(picked: readonly string[]): string {
  if (!picked.length) {
    return ''
  }
  const names = picked.map(languageName)
  if (names.length === 1) {
    return `Showing ${names[0]}. Add more in Decks.`
  }
  const last = names[names.length - 1]
  const leading = names.slice(0, -1).join(', ')
  return `Showing ${leading} and ${last}. Add more in Decks.`
}
