import type { AnswerMode, DatasetConfig } from '../types'

const BOTH: readonly AnswerMode[] = ['type', 'check']

/** The answer modes a deck offers: what its JSON allows, otherwise both. */
export function allowedAnswerModes(answer: DatasetConfig['answer']): AnswerMode[] {
  return answer?.allowed?.length ? answer.allowed : [...BOTH]
}

/**
 * How a deck is answered: the person's choice if the deck allows it, else the deck's own
 * default, else "type" (or the only mode the deck allows).
 */
export function resolveAnswerMode(
  answer: DatasetConfig['answer'],
  chosen?: AnswerMode
): AnswerMode {
  const allowed = allowedAnswerModes(answer)
  if (chosen && allowed.includes(chosen)) {
    return chosen
  }
  if (answer?.default && allowed.includes(answer.default)) {
    return answer.default
  }
  return allowed.includes('type') ? 'type' : (allowed[0] ?? 'type')
}
