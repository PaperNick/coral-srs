import { DEFAULT_LESSON_SIZE, DEFAULT_SRS_SEED, formatDuration } from '../../shared/domain'
import type { AskKind, DatasetConfig, ItemType } from '../../shared/types'

interface DeckInfo {
  id: string
  name: string
  /** BCP-47 tag. */
  language: string
  file: string
  type: ItemType
  description: string
  /** One script sample for the deck tile. */
  glyph: string
  ask: AskKind[]
}

const ANSWER = { default: 'type', allowed: ['type', 'check'] } as const

/**
 * Registry entries are written out in full, so a deck never leans on app defaults and every
 * generator script produces the same shape.
 */
export function practiceDeck(info: DeckInfo & { lengths: Array<'all' | number> }): DatasetConfig {
  return {
    id: info.id,
    name: info.name,
    language: info.language,
    file: info.file,
    mode: 'practice',
    type: info.type,
    version: 1,
    description: info.description,
    display: { glyph: info.glyph },
    answer: { default: ANSWER.default, allowed: [...ANSWER.allowed] },
    ask: info.ask,
    practice: { length: 'endless', lengths: info.lengths },
  }
}

/** A smart-review deck on the default step ladder. */
export function srsDeck(info: DeckInfo): DatasetConfig {
  return {
    id: info.id,
    name: info.name,
    language: info.language,
    file: info.file,
    mode: 'srs',
    type: info.type,
    version: 1,
    description: info.description,
    display: { glyph: info.glyph },
    answer: { default: ANSWER.default, allowed: [...ANSWER.allowed] },
    ask: info.ask,
    srs: {
      lessonSize: DEFAULT_LESSON_SIZE,
      stages: DEFAULT_SRS_SEED.stages.map((stage, index) => ({
        name: `Step ${index + 1}`,
        interval: formatDuration(stage.interval),
        color: stage.color,
      })),
      lapse: {
        resetTo: DEFAULT_SRS_SEED.lapseResetPosition,
        delay: formatDuration(DEFAULT_SRS_SEED.lapseDelay),
      },
      labels: { new: DEFAULT_SRS_SEED.newLabel, burned: 'Reef words' },
    },
  }
}
