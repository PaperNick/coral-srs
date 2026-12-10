import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { DatasetSummary, ResolvedSrsConfig, SrsStageRemoval } from '@shared/types'
import { store } from '../../store'
import {
  countChanges,
  describeChanges,
  initialSteps,
  keptSteps,
  newStep,
  problemCount,
  saveRequest,
  stepsReducer,
  totalChanges,
  type StepDraft,
  type StepsAction,
  type StepsState,
} from './draft'

export interface PendingDelete {
  id: number
  learning: number
  due: number
}

const EMPTY: StepsState = { steps: [], removals: {}, open: null }

const errorMessage = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause)

/** Owns the draft, the API calls and the derived footer state. */
export function useStepsEditor(deck: DatasetSummary | null, onSaved: () => void) {
  const deckId = deck?.id ?? null
  const [config, setConfig] = useState<ResolvedSrsConfig | null>(null)
  const [state, dispatch] = useReducer(stepsReducer, EMPTY)
  const [deleting, setDeleting] = useState<PendingDelete | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const nextKey = useRef(0)

  const adopt = useCallback((next: ResolvedSrsConfig) => {
    setConfig(next)
    setDeleting(null)
    dispatch({ type: 'reset', state: initialSteps(next) })
  }, [])

  useEffect(() => {
    setConfig(null)
    setError('')
    setSaved(false)
    if (deckId === null) {
      return
    }
    let canceled = false
    store
      .getSrsConfig(deckId)
      .then(next => {
        if (!canceled) {
          adopt(next)
        }
      })
      .catch(cause => {
        if (!canceled) {
          setError(errorMessage(cause))
        }
      })
    return () => {
      canceled = true
    }
  }, [deckId, adopt])

  const edit = (action: StepsAction) => {
    setSaved(false)
    dispatch(action)
  }

  const addStep = () => {
    setDeleting(null)
    edit({ type: 'add', step: newStep(`new-${nextKey.current++}`, state) })
  }

  const toggle = (key: string) => {
    setDeleting(null)
    dispatch({ type: 'toggle', key })
  }

  const closeRow = () => dispatch({ type: 'close' })

  const keep = () => setDeleting(null)

  const undo = (id: number) => edit({ type: 'restore', id })

  const remove = (id: number, removal: SrsStageRemoval) => {
    edit({ type: 'remove', id, removal })
    setDeleting(null)
  }

  const beginDelete = async (step: StepDraft) => {
    if (deckId === null) {
      return
    }
    if (step.id === null) {
      edit({ type: 'discard', key: step.key })
      return
    }
    setBusy(true)
    setError('')
    try {
      const impact = await store.getSrsStageImpact(deckId, step.id)
      if (impact.learning === 0) {
        edit({ type: 'remove', id: step.id, removal: { action: 'reset-new' } })
        return
      }
      dispatch({ type: 'close' })
      setDeleting({ id: step.id, learning: impact.learning, due: impact.due })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    if (deckId === null) {
      return
    }
    setBusy(true)
    setError('')
    try {
      await store.saveSrsSteps(deckId, saveRequest(state))
      adopt(await store.getSrsConfig(deckId))
      setSaved(true)
      onSaved()
    } catch (cause) {
      setError(errorMessage(cause))
      const latest = await store.getSrsConfig(deckId).catch(() => null)
      if (latest) {
        adopt(latest)
      }
    } finally {
      setBusy(false)
    }
  }

  const kept = keptSteps(state)
  const problems = problemCount(state)
  const changeCount = config ? totalChanges(countChanges(config, state)) : 0
  const summary = config ? describeChanges(config, state) : { label: '', detail: '' }

  return {
    config,
    state,
    deleting,
    error,
    busy,
    saved,
    kept,
    problems,
    changeCount,
    summary,
    edit,
    addStep,
    toggle,
    closeRow,
    keep,
    undo,
    remove,
    beginDelete,
    save,
  }
}
