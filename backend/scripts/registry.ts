import {
  DECK_SCHEMA_VERSION,
  DEFAULT_LABELS,
  DEFAULT_LESSON_SIZE,
  DEFAULT_REEF_AFTER,
  formatDuration,
} from '../../shared/domain'
import { DEFAULT_DESIRED_RETENTION } from '../../shared/fsrs7'
import type { AskKind, DatasetConfig } from '../../shared/types'

/** Build-time deck details: BCP-47 `language`, count label `unit`, tile sample `glyph`. */
interface DeckInfo {
  id: string
  name: string
  language: string
  file: string
  unit: string
  description: string
  glyph: string
  ask: AskKind[]
}

const ANSWER = { default: 'check', allowed: ['check', 'type'] } as const

/**
 * Registry entries are written out in full, so a deck never leans on app defaults and every
 * generator script produces the same shape.
 */
export function practiceDeck(info: DeckInfo): DatasetConfig {
  return {
    id: info.id,
    schemaVersion: DECK_SCHEMA_VERSION,
    name: info.name,
    language: info.language,
    file: info.file,
    mode: 'practice',
    unit: info.unit,
    version: 1,
    description: info.description,
    display: { glyph: info.glyph },
    answer: { default: ANSWER.default, allowed: [...ANSWER.allowed] },
    ask: info.ask,
  }
}

/** A smart-review deck, scheduled by FSRS-7 with the default retention. */
export function srsDeck(info: DeckInfo): DatasetConfig {
  return {
    id: info.id,
    schemaVersion: DECK_SCHEMA_VERSION,
    name: info.name,
    language: info.language,
    file: info.file,
    mode: 'srs',
    unit: info.unit,
    version: 1,
    description: info.description,
    display: { glyph: info.glyph },
    answer: { default: ANSWER.default, allowed: [...ANSWER.allowed] },
    ask: info.ask,
    srs: {
      lessonSize: DEFAULT_LESSON_SIZE,
      desiredRetention: DEFAULT_DESIRED_RETENTION,
      reefAfter: formatDuration(DEFAULT_REEF_AFTER),
      labels: { new: DEFAULT_LABELS.new, reef: DEFAULT_LABELS.reef },
    },
  }
}
