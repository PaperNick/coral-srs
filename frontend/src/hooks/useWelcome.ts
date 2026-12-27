import { useCallback, useEffect, useState } from 'react'
import type { DatasetSummary } from '@shared/types'
import type { Prefs } from '../prefs'
import { withOnlyDecksShown } from '../prefs'
import { DASHBOARD, replaceRoute } from '../route'
import { decksOf, isNewLearner, pickedNote } from '../welcome'
import { useStoredFlag } from './useStoredFlag'

const WELCOMED_KEY = 'coralsrs-welcomed'

/**
 * What the welcome renders.
 * @property pickLanguages - True on a first visit, which picks languages; false when replayed.
 */
export interface WelcomeScreen {
  datasets: DatasetSummary[]
  pickLanguages: boolean
}

interface UseWelcomeOptions {
  datasets: DatasetSummary[] | null
  visibleDatasets: DatasetSummary[] | null
  onDashboard: boolean
  updatePrefs: (update: (current: Prefs) => Prefs) => void
}

interface UseWelcomeResult {
  screen: WelcomeScreen | null
  note: string
  finish: (picked: string[]) => void
  replay: () => void
}

/**
 * The first-visit welcome and its replay from Settings: hides the languages left unpicked,
 * remembers that the welcome was seen, and leaves a short note on the shore afterwards.
 */
export function useWelcome({
  datasets,
  visibleDatasets,
  onDashboard,
  updatePrefs,
}: UseWelcomeOptions): UseWelcomeResult {
  const [welcomed, setWelcomed] = useStoredFlag(WELCOMED_KEY)
  const [replaying, setReplaying] = useState(false)
  const [note, setNote] = useState('')

  const firstVisit = !welcomed && datasets !== null && isNewLearner(datasets)
  const active = onDashboard && (firstVisit || replaying)

  useEffect(() => {
    if (!onDashboard) {
      setNote('')
    }
  }, [onDashboard])

  const finish = useCallback(
    (picked: string[]) => {
      setReplaying(false)
      if (!firstVisit || !datasets) {
        return
      }
      const shown = new Set(decksOf(datasets, picked).map(deck => deck.id))
      updatePrefs(previous =>
        withOnlyDecksShown(
          previous,
          datasets.map(deck => deck.id),
          shown
        )
      )
      setNote(picked.length ? pickedNote(picked) : '')
      setWelcomed(true)
    },
    [firstVisit, datasets, updatePrefs, setWelcomed]
  )

  const replay = useCallback(() => {
    setReplaying(true)
    if (!onDashboard) {
      replaceRoute(DASHBOARD)
    }
  }, [onDashboard])

  if (!active || !datasets) {
    return { screen: null, note, finish, replay }
  }
  return {
    screen: {
      datasets: firstVisit ? datasets : (visibleDatasets ?? []),
      pickLanguages: firstVisit,
    },
    note,
    finish,
    replay,
  }
}
