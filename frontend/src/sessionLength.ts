/** How many cards one session takes: a review, and a practice round. Off means no limit. */
export interface SessionLength {
  on: boolean
  amount: number
}

export const DEFAULT_SESSION_LENGTH: SessionLength = { on: true, amount: 50 }

/** What the stepper offers: tens, from 10 to 500. */
export const SESSION_LENGTH_RANGE = { min: 10, max: 500, step: 10 }

export const isSessionLength = (value: unknown): value is SessionLength => {
  const length = value as Partial<SessionLength> | null
  const { min, max, step } = SESSION_LENGTH_RANGE
  return (
    typeof length?.on === 'boolean' &&
    Number.isInteger(length.amount) &&
    (length.amount as number) >= min &&
    (length.amount as number) <= max &&
    (length.amount as number) % step === 0
  )
}

/** The number of cards a session takes, or undefined when there is no limit. */
export const limitOf = ({ on, amount }: SessionLength): number | undefined =>
  on ? amount : undefined

/** How many cards the next review takes of `due`. */
export const reviewBatch = (due: number, limit: number | undefined): number =>
  limit === undefined ? due : Math.min(due, limit)
