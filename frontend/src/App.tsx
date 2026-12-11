import { useCallback, useEffect, useRef, useState } from 'react'
import Dashboard from './components/Dashboard'
import { DeckSettingsModal } from './components/deck'
import Session from './components/Session'
import Practice from './components/Practice'
import SettingsModal from './components/SettingsModal'
import { ReviewStepsDialog } from './components/steps/ReviewStepsDialog'
import { AppBar, Main, Shell, ViewFade } from './components/layout'
import { Button, EmptyState, Loading, Toast } from './components/ui'
import { useMotionPreference } from './hooks/useMotionPreference'
import {
  chosenAnswerMode,
  chosenFocus,
  chosenSessionLength,
  effectiveSessionLength,
  readPrefs,
  withAnswerMode,
  withDeckFocus,
  withDeckSessionLength,
  withSessionLength,
  withSessionTimer,
  writePrefs,
} from './prefs'
import { limitOf } from './sessionLength'
import type { SessionLength } from './sessionLength'
import { sessionMinutesOf } from './timer'
import type { SessionSetting } from './timer'
import { leave, navigate, replaceRoute, routeTitle, routeToHash, useRoute } from './route'
import { store } from './store'
import { resolveAnswerMode, resolveFocus } from '@shared/domain'
import type { AnswerMode, DatasetSummary, PracticeFocus, Theme } from '@shared/types'

/** Browser chrome (mobile address bar) follows the page background in the current theme. */
const readThemeColor = (): string =>
  getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()

const THEME_KEY = 'coralsrs-theme'
const AUTOPLAY_LESSON_KEY = 'coralsrs-autoplay-lesson'
const AUTOPLAY_REVIEW_KEY = 'coralsrs-autoplay-review'
const MARK_CORRECT_KEY = 'coralsrs-mark-correct'

const prefersDark = (): boolean => window.matchMedia('(prefers-color-scheme: dark)').matches

const effectiveTheme = (theme: Theme, systemDark: boolean): 'dark' | 'light' => {
  if (theme === 'system') {
    return systemDark ? 'dark' : 'light'
  }
  return theme
}

/** Read/write a boolean flag persisted in localStorage as 'on'/'off'. */
function useStoredFlag(key: string, defaultValue = false): [boolean, (next: boolean) => void] {
  const [value, setValue] = useState(() => {
    const stored = window.localStorage.getItem(key)
    if (stored === null) {
      return defaultValue
    }
    return stored === 'on'
  })
  const set = (next: boolean) => {
    window.localStorage.setItem(key, next ? 'on' : 'off')
    setValue(next)
  }
  return [value, set]
}

/**
 * Root component: reads the current route (dashboard / session / practice, kept in
 * the URL hash so Back and refresh work), the theme, and the app-level state shared
 * across the screens.
 */
export default function App() {
  const [datasets, setDatasets] = useState<DatasetSummary[] | null>(null)
  const route = useRoute()
  const [error, setError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [stageEditorDataset, setStageEditorDataset] = useState<string | null>(null)
  /** Bumped for "Keep going": the session starts over, with a fresh timer. */
  const [sessionRuns, setSessionRuns] = useState(0)
  const [settingsDeckId, setSettingsDeckId] = useState<string | null>(null)
  const [prefs, setPrefs] = useState(readPrefs)
  const [systemDark, setSystemDark] = useState<boolean>(prefersDark)
  const [navStuck, setNavStuck] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = window.localStorage.getItem(THEME_KEY)
    return saved === 'dark' || saved === 'light' || saved === 'system' ? saved : 'system'
  })

  const [autoplayLesson, setAutoplayLesson] = useStoredFlag(AUTOPLAY_LESSON_KEY, true)
  const [autoplayReview, setAutoplayReview] = useStoredFlag(AUTOPLAY_REVIEW_KEY, true)
  const [markCorrect, setMarkCorrect] = useStoredFlag(MARK_CORRECT_KEY, true)
  const { reduced: reduceMotion, setReduced: setReduceMotion } = useMotionPreference()

  // Follow the OS color-scheme so the 'system' theme tracks changes.
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [])

  // The app bar gains its frame once the page scrolls, like the landing nav.
  useEffect(() => {
    const onScroll = () => setNavStuck(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const themeMode = effectiveTheme(theme, systemDark)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', readThemeColor())
  }, [themeMode])

  const selectTheme = (next: Theme) => {
    window.localStorage.setItem(THEME_KEY, next)
    setTheme(next)
  }

  // How a deck is answered: the person's choice, else the deck's default, else typing.
  const answerModeOf = useCallback(
    (deck: DatasetSummary): AnswerMode =>
      resolveAnswerMode(deck.answer, chosenAnswerMode(prefs, deck.id)),
    [prefs]
  )
  const sessionMinutes = sessionMinutesOf(prefs.global.sessionTimer)
  const chooseSessionTimer = useCallback((setting: SessionSetting) => {
    setPrefs(previous => {
      const next = withSessionTimer(previous, setting)
      writePrefs(next)
      return next
    })
  }, [])
  /** How many cards a session of this deck takes: its own choice, else Settings; undefined is no limit. */
  const sessionLimitOf = useCallback(
    (deckId: string) => limitOf(effectiveSessionLength(prefs, deckId)),
    [prefs]
  )
  const customLengthOf = useCallback(
    (deckId: string) => chosenSessionLength(prefs, deckId),
    [prefs]
  )
  const chooseSessionLength = useCallback((length: SessionLength) => {
    setPrefs(previous => {
      const next = withSessionLength(previous, length)
      writePrefs(next)
      return next
    })
  }, [])
  /** What practice asks of a deck: the person's choice if the deck offers one, else what it asks. */
  const focusOf = useCallback(
    (deck: DatasetSummary): PracticeFocus => resolveFocus(deck.ask, chosenFocus(prefs, deck.id)),
    [prefs]
  )
  const chooseFocus = useCallback((deckId: string, focus: PracticeFocus) => {
    setPrefs(previous => {
      const next = withDeckFocus(previous, deckId, focus)
      writePrefs(next)
      return next
    })
  }, [])
  const chooseDeckSessionLength = useCallback((deckId: string, length: SessionLength | null) => {
    setPrefs(previous => {
      const next = withDeckSessionLength(previous, deckId, length)
      writePrefs(next)
      return next
    })
  }, [])
  const settingsDeck = datasets?.find(dataset => dataset.id === settingsDeckId) ?? null
  const chooseAnswerMode = useCallback((deckId: string, mode: AnswerMode) => {
    setPrefs(previous => {
      const next = withAnswerMode(previous, deckId, mode)
      writePrefs(next)
      return next
    })
  }, [])

  const warnedAboutDecks = useRef(false)
  const refresh = useCallback(async () => {
    try {
      const { datasets, warnings } = await store.getDatasets()
      setDatasets(datasets)
      if (warnings?.length && !warnedAboutDecks.current) {
        warnedAboutDecks.current = true
        setError(warnings.join(' '))
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }, [])

  // Fresh numbers whenever the dashboard shows; the deck list is also needed
  // (for titles and link checks) when the app opens straight into a session.
  const onDashboard = route.name === 'dashboard'
  const bootstrapped = useRef(false)
  useEffect(() => {
    if (onDashboard || !bootstrapped.current) {
      bootstrapped.current = true
      refresh()
    }
  }, [onDashboard, refresh])

  const routeDataset = 'dataset' in route ? route.dataset : null
  const routeDeck = datasets?.find(dataset => dataset.id === routeDataset)
  const deckName = routeDeck?.name
  // A deck screen waits for the deck list, so a direct link never opens a session for an unknown id.
  const deckPending = Boolean(routeDataset && !datasets)
  const deckMissing = Boolean(datasets && routeDataset && deckName === undefined)
  const title = routeTitle(route, deckName, deckMissing)
  useEffect(() => {
    document.title = title
  }, [title])

  // Coming from the lesson summary, "review these now" replaces the lesson entry,
  // so Back never drops you into a fresh lesson.
  const reviewCurrentDataset = useCallback(() => {
    if (routeDataset) {
      replaceRoute({ name: 'session', mode: 'review', dataset: routeDataset })
    }
  }, [routeDataset])

  const goHome = useCallback(() => {
    if (onDashboard) {
      refresh()
    } else {
      leave()
    }
  }, [onDashboard, refresh])

  return (
    <Shell>
      <AppBar stuck={navStuck} onHome={goHome} onSettings={() => setSettingsOpen(true)} />

      <Main>
        <ViewFade key={routeToHash(route)}>
          {route.name === 'dashboard' && (
            <Dashboard
              datasets={datasets}
              onPractice={dataset => navigate({ name: 'practice', dataset })}
              onLesson={dataset => navigate({ name: 'session', mode: 'lesson', dataset })}
              onReview={dataset => navigate({ name: 'session', mode: 'review', dataset })}
              onEditStages={setStageEditorDataset}
              answerModeOf={answerModeOf}
              sessionMinutes={sessionMinutes}
              sessionLimitOf={sessionLimitOf}
              customLengthOf={customLengthOf}
              onDeckSettings={setSettingsDeckId}
            />
          )}
          {deckPending && <Loading label="Opening your deck…" />}
          {deckMissing && (
            <EmptyState
              pose="oops"
              title="That deck isn't in your reef."
              action={
                <Button variant="primary" onClick={goHome}>
                  Back to your decks
                </Button>
              }
            >
              The link may be old, or the deck was removed.
            </EmptyState>
          )}
          {!deckPending && !deckMissing && route.name === 'session' && (
            <Session
              key={`${route.dataset}:${sessionRuns}`}
              dataset={route.dataset}
              language={routeDeck?.language ?? ''}
              answerMode={routeDeck ? answerModeOf(routeDeck) : 'type'}
              sessionMinutes={sessionMinutes}
              reviewLimit={sessionLimitOf(route.dataset)}
              mode={route.mode}
              autoplayLesson={autoplayLesson}
              autoplayReview={autoplayReview}
              markCorrect={markCorrect}
              onDone={leave}
              onReview={reviewCurrentDataset}
              onMore={() => setSessionRuns(runs => runs + 1)}
            />
          )}
          {!deckPending && !deckMissing && route.name === 'practice' && (
            <Practice
              key={`${route.dataset}:${sessionRuns}`}
              dataset={route.dataset}
              language={routeDeck?.language ?? ''}
              answerMode={routeDeck ? answerModeOf(routeDeck) : 'type'}
              sessionMinutes={sessionMinutes}
              sessionLimit={sessionLimitOf(route.dataset)}
              deckSize={routeDeck?.total ?? 0}
              focus={routeDeck ? focusOf(routeDeck) : 'both'}
              autoplay={autoplayReview}
              markCorrect={markCorrect}
              onStop={leave}
              onMore={() => setSessionRuns(runs => runs + 1)}
            />
          )}
        </ViewFade>
      </Main>

      {error && <Toast onDismiss={() => setError('')}>{error}</Toast>}

      <SettingsModal
        open={settingsOpen}
        theme={theme}
        autoplayLesson={autoplayLesson}
        autoplayReview={autoplayReview}
        markCorrect={markCorrect}
        reduceMotion={reduceMotion}
        sessionLength={prefs.global.sessionLength}
        sessionTimer={prefs.global.sessionTimer}
        onSelectTheme={selectTheme}
        onSetAutoplayLesson={setAutoplayLesson}
        onSetAutoplayReview={setAutoplayReview}
        onSetMarkCorrect={setMarkCorrect}
        onSetReduceMotion={setReduceMotion}
        onChangeSessionLength={chooseSessionLength}
        onChangeSessionTimer={chooseSessionTimer}
        onClose={() => setSettingsOpen(false)}
      />

      <DeckSettingsModal
        deck={settingsDeck}
        mode={settingsDeck ? answerModeOf(settingsDeck) : 'type'}
        onSelectMode={chooseAnswerMode}
        focus={settingsDeck ? focusOf(settingsDeck) : 'both'}
        onSelectFocus={chooseFocus}
        sessionLength={
          settingsDeck ? effectiveSessionLength(prefs, settingsDeck.id) : prefs.global.sessionLength
        }
        sessionLengthCustom={
          settingsDeck ? chosenSessionLength(prefs, settingsDeck.id) !== undefined : false
        }
        settingsLength={prefs.global.sessionLength}
        onChangeSessionLength={chooseDeckSessionLength}
        onResetSessionLength={deckId => chooseDeckSessionLength(deckId, null)}
        onEditSteps={setStageEditorDataset}
        onClose={() => setSettingsDeckId(null)}
      />

      <ReviewStepsDialog
        deck={datasets?.find(dataset => dataset.id === stageEditorDataset) ?? null}
        onClose={() => setStageEditorDataset(null)}
        onSaved={refresh}
      />
    </Shell>
  )
}
