import { isMeaningMatch, normalize, similar } from '@shared/domain'
import type { Card } from '@shared/types'

export type AnswerKind = 'meaning' | 'reading'

/**
 * The one answer to show big, how many other accepted answers exist, and the matched one.
 */
export interface Headline {
  text: string
  more: number
  hit?: string
}

/**
 * The headline answer for a question: the form the person matched (so "tea" stays "tea" among
 * nine meanings), otherwise the first one. The rest become "+N more".
 */
export function headlineAnswer(item: Card, kind: AnswerKind, typed: string): Headline {
  const forms = kind === 'meaning' ? item.meanings : item.readings
  if (forms.length === 0) {
    return { text: '', more: 0 }
  }
  const matches =
    kind === 'meaning'
      ? (form: string) => isMeaningMatch(form, typed)
      : (form: string) => similar(normalize(form), normalize(typed))
  const hit = typed.trim() ? forms.find(matches) : undefined
  return { text: hit ?? forms[0], more: forms.length - 1, hit }
}
