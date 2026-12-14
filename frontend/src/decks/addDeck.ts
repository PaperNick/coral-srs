import {
  askableKinds,
  DEFAULT_SRS_SEED,
  deckEntry,
  deckIdProblem,
  firstGlyph,
  formatDuration,
  isValidDeckId,
  slugifyDeckId,
  uniqueDeckId,
} from '@shared/domain'
import type {
  AnswerMode,
  AskKind,
  DatasetConfig,
  DatasetMode,
  InstallDeckRequest,
} from '@shared/types'
import { formatItems } from '../format'
import { languageName } from '../lang'
import type { LoadedDeck } from './loadDeck'

export interface DeckForm {
  name: string
  language: string
  unit: string
  mode: DatasetMode
  ask: AskKind[]
  answer: AnswerMode
  id: string
}

/** What a deck's items can be called, as the wizard offers them. Any other word still works from a file. */
export const UNIT_PRESETS = ['words', 'characters', 'cards'] as const

/** The language for a deck that does not say, or is not about a language. */
export const NO_LANGUAGE = 'und'

const COMMON_LANGUAGES = [
  'ar',
  'bg',
  'cs',
  'da',
  'de',
  'el',
  'en',
  'es',
  'fa',
  'fi',
  'fr',
  'he',
  'hi',
  'hu',
  'id',
  'it',
  'ja',
  'ko',
  'nl',
  'no',
  'pl',
  'pt',
  'ro',
  'ru',
  'sv',
  'th',
  'tr',
  'uk',
  'vi',
  'zh',
]

/** Language choices by name; a language the deck declared is kept even when it is not on the list. */
export function languageChoices(declared?: string): Array<{ code: string; name: string }> {
  const codes = new Set(COMMON_LANGUAGES)
  if (declared && declared !== NO_LANGUAGE) {
    codes.add(declared)
  }
  return [
    ...[...codes]
      .map(code => ({ code, name: languageName(code) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en')),
    { code: NO_LANGUAGE, name: 'Not a language' },
  ]
}

/** A readable name from the end of a link: ".../mandarin-starter.json" gives "Mandarin Starter". */
export function nameFromLink(link: string): string {
  try {
    const file = new URL(link).pathname.split('/').filter(Boolean).pop() ?? ''
    const base = decodeURIComponent(file).replace(/\.json$/i, '')
    const words = base.split(/[-_\s]+/).filter(Boolean)
    return words.map(word => word[0].toUpperCase() + word.slice(1)).join(' ') || 'My deck'
  } catch {
    return 'My deck'
  }
}

/** The id a deck name suggests, or one from the link when the name is empty. */
export function idForName(
  name: string,
  loaded: Pick<LoadedDeck, 'itemsUrl'>,
  takenIds: Iterable<string>
): string {
  return uniqueDeckId(slugifyDeckId(name || nameFromLink(loaded.itemsUrl)), takenIds)
}

export function startForm(loaded: LoadedDeck, takenIds: Iterable<string>): DeckForm {
  const { declared } = loaded
  const name = declared.name ?? nameFromLink(loaded.itemsUrl)
  const possible = askableKinds(loaded.stats)
  const declaredAsk = (declared.ask ?? []).filter(kind => possible.includes(kind))
  const wanted = declared.id && isValidDeckId(declared.id) ? declared.id : slugifyDeckId(name)
  return {
    name,
    language: declared.language ?? NO_LANGUAGE,
    unit: declared.unit ?? 'cards',
    mode: declared.mode ?? 'srs',
    ask: declaredAsk.length > 0 ? declaredAsk : possible,
    answer: declared.answer ?? 'type',
    id: uniqueDeckId(wanted, takenIds),
  }
}

export interface FormProblems {
  name?: string
  id?: string
  ask?: string
}

/** Why the choices cannot be used yet, field by field. `deckNames` maps taken ids to deck names. */
export function formProblems(form: DeckForm, deckNames: Map<string, string>): FormProblems {
  const problems: FormProblems = {}
  if (!form.name.trim()) {
    problems.name = 'Give the deck a name.'
  }
  if (form.ask.length === 0) {
    problems.ask = 'Pick at least one question to ask.'
  }
  const id = deckIdProblem(form.id, deckNames.keys(), deckNames)
  if (id) {
    problems.id = id
  }
  return problems
}

export function entryOf(form: DeckForm, loaded: LoadedDeck): DatasetConfig {
  return deckEntry(form, loaded.itemsUrl, {
    description: loaded.declared.description,
    glyph: loaded.declared.glyph ?? firstGlyph(loaded.items),
    version: loaded.declared.version,
  })
}

export function installRequest(form: DeckForm, loaded: LoadedDeck): InstallDeckRequest {
  return {
    entry: entryOf(form, loaded),
    items: loaded.items,
    origin: loaded.origin,
    declaredId: loaded.declared.id,
    source: 'custom',
  }
}

export function addedFromLink<T extends { origin?: string }>(
  loaded: Pick<LoadedDeck, 'origin'>,
  decks: readonly T[]
): T | undefined {
  return decks.find(deck => deck.origin === loaded.origin)
}

export interface IdChange {
  declared: string
  owner: string
  becomes: string
}

/** When the id the file declared is taken, the one it will be added as instead. */
export function idChange(
  loaded: Pick<LoadedDeck, 'declared'>,
  form: Pick<DeckForm, 'id'>,
  deckNames: Map<string, string>
): IdChange | null {
  const declared = loaded.declared.id
  if (!declared) {
    return null
  }
  const owner = deckNames.get(declared)
  if (!owner || form.id === declared) {
    return null
  }
  return { declared, owner, becomes: form.id }
}

/** "meanings, readings, audio on 1 card": what a checked deck's cards contain. */
export function describeFound(loaded: Pick<LoadedDeck, 'stats'>): string {
  const { stats } = loaded
  const parts: string[] = []
  if (stats.withMeanings > 0) {
    parts.push('meanings')
  }
  if (stats.withReadings > 0) {
    parts.push('readings')
  }
  if (stats.withAudio > 0) {
    parts.push(`audio on ${formatItems(stats.withAudio, 'cards')}`)
  }
  return parts.join(', ')
}

/** "Standard 8 steps, from 1h to 20d. You can change them anytime." */
export function describeDefaultSteps(): string {
  const stages = DEFAULT_SRS_SEED.stages
  const first = stages[0]
  const last = stages[stages.length - 1]
  return `Standard ${stages.length} steps, from ${formatDuration(first.interval)} to ${formatDuration(last.interval)}. You can change them anytime.`
}
