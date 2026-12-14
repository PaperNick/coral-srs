import { useEffect, useMemo, useRef, useState } from 'react'
import { askableKinds } from '@shared/domain'
import type { AskKind, DatasetConfig, DatasetSummary } from '@shared/types'
import {
  addedFromLink,
  formProblems,
  idChange,
  idForName,
  installRequest,
  startForm,
} from '../../decks/addDeck'
import type { DeckForm } from '../../decks/addDeck'
import { DeckLinkError, loadDeck } from '../../decks/loadDeck'
import type { LoadedDeck } from '../../decks/loadDeck'
import { plainErrorMessage } from '../../errors'
import { store } from '../../store'

export type AddDeckStep = 'link' | 'study' | 'confirm' | 'done'

export function useAddDeck(open: boolean, decks: DatasetSummary[], onAdded: () => void) {
  const [step, setStep] = useState<AddDeckStep>('link')
  const [link, setLink] = useState('')
  const [checking, setChecking] = useState(false)
  const [loaded, setLoaded] = useState<LoadedDeck | null>(null)
  const [problem, setProblem] = useState<DeckLinkError | null>(null)
  const [form, setForm] = useState<DeckForm | null>(null)
  const [idTouched, setIdTouched] = useState(false)
  const [changingId, setChangingId] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [added, setAdded] = useState<DatasetConfig | null>(null)
  // Each check gets a run id so a late answer from an old link cannot replace the current one.
  const latestCheck = useRef(0)

  const names = useMemo(() => new Map(decks.map(deck => [deck.id, deck.name])), [decks])

  useEffect(() => {
    if (!open) {
      return
    }
    latestCheck.current += 1
    setStep('link')
    setLink('')
    setChecking(false)
    setLoaded(null)
    setProblem(null)
    setForm(null)
    setIdTouched(false)
    setChangingId(false)
    setSaving(false)
    setSaveError('')
    setAdded(null)
  }, [open])

  const editLink = (value: string) => {
    latestCheck.current += 1
    setLink(value)
    setChecking(false)
    setLoaded(null)
    setProblem(null)
  }

  const check = async () => {
    const run = ++latestCheck.current
    setChecking(true)
    setProblem(null)
    setLoaded(null)
    try {
      const deck = await loadDeck(link)
      if (run !== latestCheck.current) {
        return
      }
      setLoaded(deck)
      setForm(startForm(deck, names.keys()))
      setIdTouched(false)
    } catch (error) {
      if (run !== latestCheck.current) {
        return
      }
      setProblem(
        error instanceof DeckLinkError
          ? error
          : new DeckLinkError('unreachable', plainErrorMessage(error))
      )
    } finally {
      if (run === latestCheck.current) {
        setChecking(false)
      }
    }
  }

  const update = (patch: Partial<DeckForm>) => {
    setForm(previous => {
      if (!previous || !loaded) {
        return previous
      }
      const next = { ...previous, ...patch }
      // Until the id is chosen by hand (or the file named one), it follows the name.
      if (patch.name !== undefined && !idTouched && !loaded.declared.id) {
        next.id = idForName(patch.name, loaded, names.keys())
      }
      return next
    })
  }

  const toggleAsk = (kind: AskKind) => {
    if (!form) {
      return
    }
    update({
      ask: form.ask.includes(kind) ? form.ask.filter(other => other !== kind) : [...form.ask, kind],
    })
  }

  const already = loaded ? addedFromLink(loaded, decks) : undefined
  const problems = form ? formProblems(form, names) : {}
  const renamed = loaded && form ? idChange(loaded, form, names) : null
  const possible = loaded ? askableKinds(loaded.stats) : []

  const submitLink = () => {
    if (loaded && !already) {
      setStep('study')
      return
    }
    if (!link.trim() || checking) {
      return
    }
    void check()
  }

  const goToConfirm = () => {
    if (!form || problems.name || problems.ask) {
      return
    }
    setStep('confirm')
  }

  const changeId = (value: string) => {
    setIdTouched(true)
    update({ id: value })
  }

  const add = async () => {
    if (!form || !loaded || saving || problems.id) {
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      const { dataset } = await store.installDeck(installRequest(form, loaded))
      setAdded(dataset)
      setStep('done')
      onAdded()
    } catch (error) {
      setSaveError(plainErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return {
    step,
    link,
    checking,
    loaded,
    problem,
    form,
    problems,
    already,
    renamed,
    possible,
    changingId,
    saving,
    saveError,
    added,
    editLink,
    submitLink,
    update,
    toggleAsk,
    goToConfirm,
    backToLink: () => setStep('link'),
    backToStudy: () => setStep('study'),
    startChangingId: () => setChangingId(true),
    changeId,
    add,
  }
}
