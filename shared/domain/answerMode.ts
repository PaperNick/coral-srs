import type { AnswerMode, DatasetConfig } from '../types'

export const ANSWER_MODES: readonly AnswerMode[] = ['check', 'type']

/** The answer modes a deck offers: what its JSON allows, otherwise both. */
export function allowedAnswerModes(answer: DatasetConfig['answer']): AnswerMode[] {
  return answer?.allowed?.length ? answer.allowed : [...ANSWER_MODES]
}

/**
 * How a deck is answered: the person's choice if the deck allows it, else the deck's own
 * default, else "check" (or the only mode the deck allows).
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
  return allowed.includes('check') ? 'check' : (allowed[0] ?? 'check')
}
