import type { StoredItem } from '../storage/types'
import type { Card } from '../types'

/** Map a persisted item to the public card shape used by the UI. */
export function toCard(item: StoredItem): Card {
  return {
    id: item.id,
    type: item.type,
    level: item.level,
    characters: item.characters,
    readings: item.readings,
    meanings: item.meanings,
    audio: item.audio || null,
  }
}
