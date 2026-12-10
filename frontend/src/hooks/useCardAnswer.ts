import { useRef, useState } from 'react'
import type { RefObject } from 'react'

/** How a typed card was answered. "Show me" carries no typed text. */
export type Outcome = { kind: 'typed'; correct: boolean; typed: string } | { kind: 'shown' }

/** "Show me" is a miss for scoring; the screens decide whether to count it. */
export const isCorrect = (outcome: Outcome): boolean => outcome.kind === 'typed' && outcome.correct

/**
 * `outcome` is null while the card is still being answered.
 */
export interface CardAnswer {
  typed: string
  setTyped: (value: string) => void
  outcome: Outcome | null
  inputRef: RefObject<HTMLInputElement>
  submit: () => Promise<void>
  showMe: () => void
  markAsRight: () => void
}

/**
 * `onSettled` runs once per card, right after it is graded or shown.
 */
interface Options {
  check: (input: string) => Promise<boolean>
  onSettled?: (outcome: Outcome) => void
  onOverride?: () => void
}

/** The answering of one typed card: type and check, or show me. One answer per card. */
export function useCardAnswer({ check, onSettled, onOverride }: Options): CardAnswer {
  const [typed, setTyped] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const lockedRef = useRef(false)

  const settle = (next: Outcome) => {
    setOutcome(next)
    onSettled?.(next)
  }

  // Locks first so a double press cannot ask twice.
  const ask = async (input: string): Promise<boolean | null> => {
    if (lockedRef.current) {
      return null
    }
    lockedRef.current = true
    try {
      return await check(input)
    } catch {
      return false
    }
  }

  const submit = async () => {
    if (!typed.trim()) {
      inputRef.current?.focus()
      return
    }
    const correct = await ask(typed)
    if (correct !== null) {
      settle({ kind: 'typed', correct, typed })
    }
  }

  const showMe = () => {
    if (lockedRef.current) {
      return
    }
    lockedRef.current = true
    settle({ kind: 'shown' })
  }

  const markAsRight = () => {
    if (outcome?.kind !== 'typed' || outcome.correct) {
      return
    }
    setOutcome({ ...outcome, correct: true })
    onOverride?.()
  }

  return { typed, setTyped, outcome, inputRef, submit, showMe, markAsRight }
}
