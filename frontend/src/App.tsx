import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Dashboard from './components/Dashboard'
import Decks from './components/Decks'
import { DeckSettingsModal } from './components/deck'
import Session from './components/Session'
import Practice from './components/Practice'
import SettingsModal from './components/SettingsModal'
import Welcome from './components/welcome/Welcome'
import { AppBar, Main, Shell, ViewFade } from './components/layout'
import { Button, EmptyState, IconHidden, Loading, Toast, UndoToast } from './components/ui'
import { errorMessage } from './errors'
import { useMotionPreference } from './hooks/useMotionPreference'
import { useStoredFlag } from './hooks/useStoredFlag'
import { useWelcome } from './hooks/useWelcome'
import {
  chosenAnswerMode,
  chosenFocus,
  chosenRetention,
  chosenSessionLength,
  effectiveSessionLength,
  isDeckHidden,
  readPrefs,
  withAnswerMode,
  withDeckFocus,
  withDeckHidden,
  withDeckRetention,
  withoutDeck,
  withDeckSessionLength,
  withRatingButtons,
  withSessionLength,
  withSessionTimer,
  writePrefs,
} from './prefs'
import type { Prefs } from './prefs'
import { limitOf } from './sessionLength'
import type { SessionLength } from './sessionLength'
import type { RatingCount } from './ratings'
import { sessionMinutesOf } from './timer'
import type { SessionSetting } from './timer'
import { DECKS, leave, navigate, replaceRoute, routeTitle, routeToHash, useRoute } from './route'
import { store } from './store'
import { resolveAnswerMode, resolveFocus, resolveSrsSettings } from '@shared/domain'
import { DEFAULT_DESIRED_RETENTION } from '@shared/fsrs7'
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

/**
 * Root component: the current route (dashboard, decks, sessions; kept in the URL hash
 * so Back and refresh work), the theme, and the app-level state shared across screens.
 */
export default function App() {
  const [datasets, setDatasets] = useState<DatasetSummary[] | null>(null)
  const route = useRoute()
  const [error, setError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  /** Bumped for "Keep going": the session starts over, with a fresh timer. */
  const [sessionRuns, setSessionRuns] = useState(0)
  const [settingsDeckId, setSettingsDeckId] = useState<string | null>(null)
  const [justHidden, setJustHidden] = useState<{ id: string; name: string } | null>(null)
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

  const updatePrefs = useCallback((update: (current: Prefs) => Prefs) => {
    setPrefs(previous => {
      const next = update(previous)
      writePrefs(next)
      return next
    })
  }, [])

  // How a deck is answered: the person's choice, else the deck's default, else Check yourself.
  const answerModeOf = useCallback(
    (deck: DatasetSummary): AnswerMode =>
      resolveAnswerMode(deck.answer, chosenAnswerMode(prefs, deck.id)),
    [prefs]
  )
  const sessionMinutes = sessionMinutesOf(prefs.global.sessionTimer)
  const chooseSessionTimer = useCallback(
    (setting: SessionSetting) => updatePrefs(previous => withSessionTimer(previous, setting)),
    [updatePrefs]
  )
  /** How many cards a session of this deck takes: its own choice, else Settings; undefined is no limit. */
  const sessionLimitOf = useCallback(
    (deckId: string) => limitOf(effectiveSessionLength(prefs, deckId)),
    [prefs]
  )
  const customLengthOf = useCallback(
    (deckId: string) => chosenSessionLength(prefs, deckId),
    [prefs]
  )
  const chooseRatingButtons = useCallback(
    (count: RatingCount) => updatePrefs(previous => withRatingButtons(previous, count)),
    [updatePrefs]
  )

  const chooseSessionLength = useCallback(
    (length: SessionLength) => updatePrefs(previous => withSessionLength(previous, length)),
    [updatePrefs]
  )
  /** What practice asks of a deck: the person's choice if the deck offers one, else what it asks. */
  const focusOf = useCallback(
    (deck: DatasetSummary): PracticeFocus => resolveFocus(deck.ask, chosenFocus(prefs, deck.id)),
    [prefs]
  )
  const chooseFocus = useCallback(
    (deckId: string, focus: PracticeFocus) =>
      updatePrefs(previous => withDeckFocus(previous, deckId, focus)),
    [updatePrefs]
  )
  const chooseDeckSessionLength = useCallback(
    (deckId: string, length: SessionLength | null) =>
      updatePrefs(previous => withDeckSessionLength(previous, deckId, length)),
    [updatePrefs]
  )
  /** The memory target a deck is scheduled to: the person's choice, else the deck file's. */
  const retentionOf = useCallback(
    (deck: DatasetSummary): number =>
      chosenRetention(prefs, deck.id) ?? resolveSrsSettings(deck.srs).desiredRetention,
    [prefs]
  )
  const chooseRetention = useCallback(
    (deckId: string, retention: number) =>
      updatePrefs(previous => withDeckRetention(previous, deckId, retention)),
    [updatePrefs]
  )
  const isHidden = useCallback((deckId: string) => isDeckHidden(prefs, deckId), [prefs])
  const setHidden = useCallback(
    (deck: Pick<DatasetSummary, 'id' | 'name'>, hidden: boolean) => {
      updatePrefs(previous => withDeckHidden(previous, deck.id, hidden))
      setJustHidden(hidden ? { id: deck.id, name: deck.name } : null)
    },
    [updatePrefs]
  )
  const settingsDeck = datasets?.find(dataset => dataset.id === settingsDeckId) ?? null
  const chooseAnswerMode = useCallback(
    (deckId: string, mode: AnswerMode) =>
      updatePrefs(previous => withAnswerMode(previous, deckId, mode)),
    [updatePrefs]
  )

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
      setError(errorMessage(cause))
    }
  }, [])
  /** Stable callback for screens that refresh after a change. */
  const refreshDecks = useCallback(() => void refresh(), [refresh])

  /** A removed deck takes everything saved about it with it, hidden or not. */
  const deckRemoved = useCallback(
    (deck: Pick<DatasetSummary, 'id'>) => {
      updatePrefs(previous => withoutDeck(previous, deck.id))
      setJustHidden(null)
      void refresh()
    },
    [updatePrefs, refresh]
  )

  const onDashboard = route.name === 'dashboard'
  const onDecks = route.name === 'decks'
  const { visibleDatasets, hiddenCount } = useMemo(() => {
    if (!datasets) {
      return { visibleDatasets: null, hiddenCount: 0 }
    }
    const visible = datasets.filter(dataset => !isHidden(dataset.id))
    return { visibleDatasets: visible, hiddenCount: datasets.length - visible.length }
  }, [datasets, isHidden])

  // Fresh numbers whenever a list screen shows; the deck list is also needed
  // (for titles and link checks) when the app opens straight into a session.
  const bootstrapped = useRef(false)
  useEffect(() => {
    if (!onDashboard && !onDecks && bootstrapped.current) {
      return
    }
    bootstrapped.current = true
    refresh()
  }, [onDashboard, onDecks, refresh])

  const welcome = useWelcome({ datasets, visibleDatasets, onDashboard, updatePrefs })

  // The Undo only makes sense on the page where it was offered.
  useEffect(() => {
    if (onDecks) {
      return
    }
    setJustHidden(null)
  }, [onDecks])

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
      return
    }
    leave()
  }, [onDashboard, refresh])

  const goToDecks = useCallback(() => navigate(DECKS), [])
  const toggleDecks = useCallback(() => {
    if (onDecks) {
      return leave()
    }
    goToDecks()
  }, [goToDecks, onDecks])
  const dismissUndo = useCallback(() => setJustHidden(null), [])
  const undoHidden = useCallback(() => {
    if (!justHidden) {
      return
    }
    setHidden(justHidden, false)
  }, [justHidden, setHidden])

  if (welcome.screen) {
    return (
      <Welcome
        datasets={welcome.screen.datasets}
        pickLanguages={welcome.screen.pickLanguages}
        onFinish={welcome.finish}
      />
    )
  }

  return (
    <Shell>
      <AppBar
        stuck={navStuck}
        onHome={goHome}
        onDecks={toggleDecks}
        decksActive={onDecks}
        onSettings={() => setSettingsOpen(true)}
      />

      <Main>
        <ViewFade key={routeToHash(route)}>
          {route.name === 'dashboard' && (
            <Dashboard
              datasets={visibleDatasets}
              hiddenCount={hiddenCount}
              welcomeNote={welcome.note}
              onShowDecks={goToDecks}
              onPractice={dataset => navigate({ name: 'practice', dataset })}
              onLesson={dataset => navigate({ name: 'session', mode: 'lesson', dataset })}
              onReview={dataset => navigate({ name: 'session', mode: 'review', dataset })}
              onChanged={refreshDecks}
              answerModeOf={answerModeOf}
              sessionMinutes={sessionMinutes}
              sessionLimitOf={sessionLimitOf}
              customLengthOf={customLengthOf}
              onDeckSettings={setSettingsDeckId}
            />
          )}
          {route.name === 'decks' && (
            <Decks
              datasets={datasets}
              isHidden={isHidden}
              onSetHidden={setHidden}
              onChanged={refreshDecks}
              onRemoved={deckRemoved}
              onLesson={dataset => navigate({ name: 'session', mode: 'lesson', dataset })}
              onPractice={dataset => navigate({ name: 'practice', dataset })}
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
              unit={routeDeck?.unit}
              answerMode={routeDeck ? answerModeOf(routeDeck) : 'check'}
              sessionMinutes={sessionMinutes}
              reviewLimit={sessionLimitOf(route.dataset)}
              retention={chosenRetention(prefs, route.dataset)}
              mode={route.mode}
              autoplayLesson={autoplayLesson}
              autoplayReview={autoplayReview}
              markCorrect={markCorrect}
              ratingButtons={prefs.global.ratingButtons}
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
              answerMode={routeDeck ? answerModeOf(routeDeck) : 'check'}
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
      {justHidden && !error && onDecks && (
        <UndoToast
          key={justHidden.id}
          icon={<IconHidden size={18} />}
          onUndo={undoHidden}
          onDismiss={dismissUndo}
        >
          {justHidden.name} hidden. Progress is kept.
        </UndoToast>
      )}

      <SettingsModal
        open={settingsOpen}
        theme={theme}
        autoplayLesson={autoplayLesson}
        autoplayReview={autoplayReview}
        markCorrect={markCorrect}
        reduceMotion={reduceMotion}
        ratingButtons={prefs.global.ratingButtons}
        sessionLength={prefs.global.sessionLength}
        sessionTimer={prefs.global.sessionTimer}
        onSelectTheme={selectTheme}
        onSetAutoplayLesson={setAutoplayLesson}
        onSetAutoplayReview={setAutoplayReview}
        onSetMarkCorrect={setMarkCorrect}
        onChangeRatingButtons={chooseRatingButtons}
        onSetReduceMotion={setReduceMotion}
        onChangeSessionLength={chooseSessionLength}
        onChangeSessionTimer={chooseSessionTimer}
        onShowWelcome={welcome.replay}
        onClose={() => setSettingsOpen(false)}
      />

      <DeckSettingsModal
        deck={settingsDeck}
        mode={settingsDeck ? answerModeOf(settingsDeck) : 'check'}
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
        retention={settingsDeck ? retentionOf(settingsDeck) : DEFAULT_DESIRED_RETENTION}
        onSelectRetention={chooseRetention}
        onClose={() => setSettingsDeckId(null)}
      />
    </Shell>
  )
}
