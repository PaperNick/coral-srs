import type { DatasetSummary, DeckUpdateSummary, UpdateDeckRequest } from '@shared/types'
import { store } from '../store'
import { DeckLinkError, loadDeck } from './loadDeck'
import type { FetchLike, LoadedDeck } from './loadDeck'

/** What to do with cards the newer file no longer has. */
export type DroppedChoice = 'keep' | 'remove'

/** The newer copy read from the link, and what applying it would change. */
export interface UpdateCheck {
  loaded: LoadedDeck
  summary: DeckUpdateSummary
}

export function updateRequest(
  loaded: LoadedDeck,
  options: { dropped?: DroppedChoice; dryRun?: boolean } = {}
): UpdateDeckRequest {
  const { version, description, glyph } = loaded.declared
  return { items: loaded.items, version, description, glyph, ...options }
}

/** Read the deck's link again and compare it with the deck; nothing is changed. */
export async function checkForUpdate(
  deck: Pick<DatasetSummary, 'id' | 'origin'>,
  fetchImpl?: FetchLike
): Promise<UpdateCheck> {
  if (!deck.origin) {
    throw new DeckLinkError('bad-link', 'This deck has no link to check.')
  }
  const loaded = await loadDeck(deck.origin, fetchImpl)
  const { summary } = await store.updateDeck(deck.id, updateRequest(loaded, { dryRun: true }))
  return { loaded, summary }
}

/** "1 card", "14 cards". */
export const cards = (count: number): string => `${count} ${count === 1 ? 'card' : 'cards'}`

/** True when the file matches the deck: no new, changed or dropped cards and no newer version. */
export function isUpToDate(summary: DeckUpdateSummary): boolean {
  return (
    summary.added === 0 &&
    summary.changed === 0 &&
    summary.dropped === 0 &&
    summary.toVersion <= summary.fromVersion
  )
}

/** True when applying would change nothing: no new or changed cards, no new version, nothing removed. */
export function nothingToApply(summary: DeckUpdateSummary, dropped: DroppedChoice): boolean {
  return (
    summary.added + summary.changed === 0 &&
    summary.toVersion <= summary.fromVersion &&
    (dropped === 'keep' || summary.dropped === 0)
  )
}

/** The sentences after an update: what is waiting, what was corrected, what happened to dropped cards. */
export function describeApplied(
  summary: DeckUpdateSummary,
  dropped: DroppedChoice,
  practice: boolean
): string {
  const parts: string[] = []
  if (summary.added > 0) {
    parts.push(
      `${cards(summary.added)} ${summary.added === 1 ? 'is' : 'are'} ${
        practice ? 'ready to practice' : 'waiting in your next lesson'
      }.`
    )
  }
  if (summary.changed > 0) {
    parts.push(`${summary.changed} ${summary.changed === 1 ? 'was' : 'were'} corrected.`)
  }
  if (summary.dropped > 0) {
    const was = summary.dropped === 1 ? 'was' : 'were'
    parts.push(
      `${summary.dropped} old ${summary.dropped === 1 ? 'card' : 'cards'} ${was} ${dropped === 'remove' ? 'removed' : 'kept'}.`
    )
  }
  return parts.length > 0 ? parts.join(' ') : `You are on version ${summary.toVersion}.`
}

/** What choosing "Remove them" deletes, said plainly: the cards, and how many have progress. */
export function describeRemoval(summary: DeckUpdateSummary): string {
  const { dropped, droppedWithProgress } = summary
  if (droppedWithProgress === 0) {
    return dropped === 1
      ? 'Deletes the card. It has no progress yet.'
      : 'Deletes the cards. None of them has progress yet.'
  }
  if (dropped === 1) {
    return 'Deletes the card and your progress on it.'
  }
  const some =
    droppedWithProgress === dropped
      ? 'All of them have progress.'
      : `${droppedWithProgress} of the ${dropped} have progress.`
  return `Deletes the cards and your progress on them. ${some}`
}
