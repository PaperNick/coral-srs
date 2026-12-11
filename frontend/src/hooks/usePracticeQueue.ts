import { useCallback, useEffect, useRef, useState } from 'react'
import { arrangeSteps, practiceSteps } from '../practice'
import { roundWindow } from '../rounds'
import { store } from '../store'
import type { Card, PracticeFocus, ReviewCard } from '@shared/types'

/** Cards fetched per request; also bounds the in-memory queue. */
const PAGE_SIZE = 200
/** Fetch the next page once this many cards remain. */
const PREFETCH_THRESHOLD = 20

/**
 * The practice queue. `roundTotal` is set for a round and undefined for endless practice;
 * `turn` changes with every card shown; `returnTo` restores the card Undo takes back.
 */
export interface PracticeQueue {
  current: ReviewCard | null
  roundTotal: number | undefined
  turn: number
  startedAt: number
  advance: () => Promise<boolean>
  requeue: (card: ReviewCard, offset: number) => void
  returnTo: (card: ReviewCard, dropRequeued: boolean) => void
}

/**
 * `roundLimit` undefined is endless practice; `deckSize` bounds the round's random window.
 */
export interface PracticeQueueOptions {
  roundLimit?: number
  deckSize?: number
  focus?: PracticeFocus
}

/**
 * Owns the practice queue of cards: each item gives a meaning card and a reading card (or only
 * the one `focus` wants), never next to each other. Endless: it loads items by keyset, appends
 * their cards shuffled, recycles missed cards, and wraps to the first page so the session never
 * runs out. A round of `roundLimit` cards: it picks them from a random window of the deck,
 * recycles missed cards inside them, and runs out when every card has been shown right.
 */
export function usePracticeQueue(
  dataset: string,
  onStop: () => void,
  { roundLimit, deckSize = 0, focus = 'both' }: PracticeQueueOptions = {}
): PracticeQueue {
  const sequenceRef = useRef<ReviewCard[]>([])
  const positionRef = useRef(0)
  const nextAfterIdRef = useRef<number | undefined>(undefined)
  const hasMoreRef = useRef(true)
  const loadingRef = useRef<Promise<{ items: Card[]; added: number }> | null>(null)
  const requestIdRef = useRef(0)
  const sessionRef = useRef(0)
  const turnRef = useRef(0)
  /** Bumped by Undo so an in-flight advance cannot overlay the restored card. */
  const revisionRef = useRef(0)
  const [shown, setShown] = useState<{ card: ReviewCard; turn: number } | null>(null)
  const [startedAt, setStartedAt] = useState(0)
  const [roundTotal, setRoundTotal] = useState<number | undefined>()

  const fetchPage = useCallback(
    async (afterId: number | undefined, session: number): Promise<Card[]> => {
      const { items } = await store.getPracticeItems(dataset, { afterId, limit: PAGE_SIZE })
      if (sessionRef.current !== session) {
        return []
      }
      nextAfterIdRef.current = items.length ? items[items.length - 1].id : afterId
      hasMoreRef.current = items.length === PAGE_SIZE
      return items
    },
    [dataset]
  )

  const appendPage = useCallback(
    (afterId: number | undefined, session: number): Promise<{ items: Card[]; added: number }> => {
      // Keep one page request in flight so the keyset cursor stays ordered.
      if (loadingRef.current) {
        return loadingRef.current
      }

      const requestId = ++requestIdRef.current
      const request = fetchPage(afterId, session)
        .then(items => {
          const steps =
            sessionRef.current === session ? arrangeSteps(practiceSteps(items, focus)) : []
          sequenceRef.current.push(...steps)
          return { items, added: steps.length }
        })
        .finally(() => {
          if (requestIdRef.current === requestId) {
            loadingRef.current = null
          }
        })

      loadingRef.current = request
      return request
    },
    [fetchPage, focus]
  )

  /** Load enough cards for the next position, wrapping at the end. */
  const loadMore = useCallback(
    async (session: number): Promise<boolean> => {
      // Finish any prefetch before reading the cursor again.
      if (loadingRef.current) {
        await loadingRef.current.catch(() => null)
        if (sessionRef.current !== session) {
          return false
        }
        if (sequenceRef.current.length > positionRef.current + 1) {
          return true
        }
      }

      // Read pages until one gives cards (a page may have none for the focus) or they run out.
      while (hasMoreRef.current) {
        const { items, added } = await appendPage(nextAfterIdRef.current, session)
        if (sessionRef.current !== session) {
          return false
        }
        if (added > 0) {
          return true
        }
        if (items.length === 0) {
          break
        }
      }

      // The keyset cursor is exhausted; restart it for endless practice.
      nextAfterIdRef.current = undefined
      hasMoreRef.current = true
      const { added } = await appendPage(undefined, session)
      return sessionRef.current === session && added > 0
    },
    [appendPage]
  )

  const advance = useCallback(async (): Promise<boolean> => {
    const session = sessionRef.current
    const revision = revisionRef.current
    let next = positionRef.current + 1

    // A round has all its cards from the start: when they are used up, it is over.
    if (roundLimit !== undefined && next >= sequenceRef.current.length) {
      return false
    }

    while (next >= sequenceRef.current.length) {
      let loaded = false
      try {
        loaded = await loadMore(session)
      } catch {
        if (sessionRef.current === session && revisionRef.current === revision) {
          onStop()
        }
        return false
      }
      if (sessionRef.current !== session || revisionRef.current !== revision) {
        return false
      }
      if (!loaded) {
        return false
      }
      next = positionRef.current + 1
    }

    positionRef.current = next
    // Drop consumed cards so a long session keeps a bounded queue.
    if (positionRef.current > PAGE_SIZE) {
      sequenceRef.current = sequenceRef.current.slice(positionRef.current)
      positionRef.current = 0
    }

    setShown({ card: sequenceRef.current[positionRef.current], turn: ++turnRef.current })

    if (
      hasMoreRef.current &&
      sequenceRef.current.length - positionRef.current <= PREFETCH_THRESHOLD
    ) {
      // Failures are retried on demand; prefetching must never stop the session.
      void appendPage(nextAfterIdRef.current, session).catch(() => {})
    }
    return true
  }, [appendPage, loadMore, onStop, roundLimit])

  const requeue = useCallback((card: ReviewCard, offset: number) => {
    const insertAt = Math.min(positionRef.current + offset, sequenceRef.current.length)
    sequenceRef.current.splice(insertAt, 0, card)
  }, [])

  const returnTo = useCallback((card: ReviewCard, dropRequeued: boolean) => {
    revisionRef.current += 1
    const sequence = sequenceRef.current
    if (dropRequeued) {
      // The same object was requeued, so identity finds the extra copy and not a later page's.
      const copy = sequence.indexOf(card, positionRef.current)
      if (copy !== -1) {
        sequence.splice(copy, 1)
      }
    }
    sequence.splice(positionRef.current, 0, card)
    setShown({ card, turn: ++turnRef.current })
  }, [])

  useEffect(() => {
    const session = ++sessionRef.current
    let cancelled = false

    sequenceRef.current = []
    positionRef.current = 0
    nextAfterIdRef.current = undefined
    hasMoreRef.current = true
    loadingRef.current = null

    const load = async () => {
      try {
        if (roundLimit !== undefined) {
          const { offset, limit } = roundWindow(roundLimit, deckSize)
          const { items: window } = await store.getPracticeItems(dataset, { offset, limit })
          if (cancelled || sessionRef.current !== session) {
            return
          }
          const round = arrangeSteps(practiceSteps(window, focus)).slice(0, roundLimit)
          if (round.length === 0) {
            onStop()
            return
          }
          hasMoreRef.current = false
          sequenceRef.current = round
          setRoundTotal(round.length)
          setShown({ card: round[0], turn: ++turnRef.current })
          setStartedAt(Date.now())
          return
        }

        setRoundTotal(undefined)
        const items = await fetchPage(undefined, session)
        if (cancelled || sessionRef.current !== session) {
          return
        }
        const steps = arrangeSteps(practiceSteps(items, focus))
        if (steps.length === 0) {
          onStop()
          return
        }

        sequenceRef.current = steps
        setShown({ card: steps[0], turn: ++turnRef.current })
        setStartedAt(Date.now())
        if (hasMoreRef.current) {
          void appendPage(nextAfterIdRef.current, session).catch(() => {})
        }
      } catch {
        if (!cancelled && sessionRef.current === session) {
          onStop()
        }
      }
    }

    void load()

    return () => {
      cancelled = true
      sessionRef.current += 1
    }
  }, [appendPage, dataset, deckSize, fetchPage, focus, onStop, roundLimit])

  return {
    current: shown?.card ?? null,
    roundTotal,
    turn: shown?.turn ?? 0,
    startedAt,
    advance,
    requeue,
    returnTo,
  }
}
