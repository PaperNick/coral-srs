import type { AskKind, DatasetConfig, PracticeFocus } from '../types'

export const ASK_KINDS: readonly AskKind[] = ['meaning', 'reading']

/** What a deck asks: what its JSON says, otherwise whatever its items have, so both. */
export function askedKinds(ask: DatasetConfig['ask']): AskKind[] {
  return ask?.length ? ask : [...ASK_KINDS]
}

/** Whether the person can choose what to practice: only for a deck that asks both. */
export function offersFocus(ask: DatasetConfig['ask']): boolean {
  return askedKinds(ask).length > 1
}

/**
 * What a practice session asks: the person's choice if the deck offers one, otherwise the only
 * thing the deck asks, otherwise both.
 */
export function resolveFocus(ask: DatasetConfig['ask'], chosen?: PracticeFocus): PracticeFocus {
  const asked = askedKinds(ask)
  return asked.length === 1 ? asked[0] : (chosen ?? 'both')
}
