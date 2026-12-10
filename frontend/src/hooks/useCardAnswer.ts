import { useRef, useState } from 'react'
import type { RefObject } from 'react'

/** How a card was answered. "Show me" and a recall grade carry no typed text. */
export type Outcome =
  | { kind: 'typed'; correct: boolean; typed: string }
  | { kind: 'shown' }
  | { kind: 'graded'; correct: boolean }

/** "Show me" is a miss for scoring; the screens decide whether to count it. */
export const isCorrect = (outcome: Outcome): boolean => outcome.kind !== 'shown' && outcome.correct

export interface CardAnswer {
  typed: string
  setTyped: (value: string) => void
  outcome: Outcome | null
  inputRef: RefObject<HTMLInputElement>
  submit: () => Promise<void>
  grade: (recalled: boolean) => Promise<void>
  showMe: () => void
  /** "I was right": flips a typed miss to right. */
  markAsRight: () => void
}

interface Options {
  /** Asks whether the answer was right. A failed request counts as a miss (or as recalled, for a grade). */
  check: (input: string, recalled?: boolean) => Promise<boolean>
  /** Called once, right after the card is answered, graded or shown. */
  onSettled?: (outcome: Outcome) => void
  /** Called when "I was right" turns a miss into a right answer. */
  onOverride?: () => void
}

/** The answering of one card: type and check, grade yourself, or show me. One answer per card. */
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
  const ask = async (input: string, recalled?: boolean): Promise<boolean | null> => {
    if (lockedRef.current) {
      return null
    }
    lockedRef.current = true
    try {
      return await check(input, recalled)
    } catch {
      return recalled === true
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

  const grade = async (recalled: boolean) => {
    const correct = await ask('', recalled)
    if (correct !== null) {
      settle({ kind: 'graded', correct })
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

  return { typed, setTyped, outcome, inputRef, submit, grade, showMe, markAsRight }
}
