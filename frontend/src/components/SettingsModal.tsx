import type { ReactNode } from 'react'
import { CircleHelp, Moon } from 'lucide-react'
import type { Theme } from '@shared/types'
import { useCategoryModal } from '../hooks/useCategoryModal'
import type { RatingCount } from '../ratings'
import type { SessionLength } from '../sessionLength'
import { SETTINGS_CATEGORIES, SETTINGS_TITLES, settingsSummaries } from '../settingsViews'
import type { SettingsCategory, SettingsView } from '../settingsViews'
import type { SessionSetting } from '../timer'
import {
  AppearanceView,
  GradingView,
  SessionLengthSetting,
  SessionTimerSetting,
  SoundView,
} from './settings'
import { CategoryCard, IconListen, IconReview, IconRight, IconTime, Modal } from './ui'

interface SettingsModalProps {
  open: boolean
  theme: Theme
  autoplayLesson: boolean
  autoplayReview: boolean
  markCorrect: boolean
  ratingButtons: RatingCount
  reduceMotion: boolean
  sessionLength: SessionLength
  sessionTimer: SessionSetting
  onSelectTheme: (theme: Theme) => void
  onSetAutoplayLesson: (autoplay: boolean) => void
  onSetAutoplayReview: (autoplay: boolean) => void
  onSetMarkCorrect: (markCorrect: boolean) => void
  onChangeRatingButtons: (count: RatingCount) => void
  onSetReduceMotion: (reduced: boolean) => void
  onChangeSessionLength: (length: SessionLength) => void
  onChangeSessionTimer: (setting: SessionSetting) => void
  onShowWelcome: () => void
  onClose: () => void
}

const CATEGORY_ICONS: Record<SettingsCategory, ReactNode> = {
  appearance: <Moon aria-hidden="true" />,
  sound: <IconListen />,
  grading: <IconRight />,
  length: <IconReview />,
  timer: <IconTime />,
}

/**
 * Global app settings in the kit's modal: a list of category cards, each opening its own view
 * inside the same modal. Every change applies at once, so there is nothing to save.
 */
export default function SettingsModal(props: SettingsModalProps) {
  const { open, onClose } = props
  const {
    view,
    wrapRef,
    homeHeight,
    open: openView,
    goHome,
    close,
    registerCard,
  } = useCategoryModal<SettingsView>('home')

  const summaries = settingsSummaries(props)

  const renderView = (current: SettingsCategory): ReactNode => {
    switch (current) {
      case 'appearance':
        return (
          <AppearanceView
            theme={props.theme}
            reduceMotion={props.reduceMotion}
            onSelectTheme={props.onSelectTheme}
            onSetReduceMotion={props.onSetReduceMotion}
          />
        )
      case 'sound':
        return (
          <SoundView
            autoplayLesson={props.autoplayLesson}
            autoplayReview={props.autoplayReview}
            onSetAutoplayLesson={props.onSetAutoplayLesson}
            onSetAutoplayReview={props.onSetAutoplayReview}
          />
        )
      case 'grading':
        return (
          <GradingView
            ratingButtons={props.ratingButtons}
            markCorrect={props.markCorrect}
            onChangeRatingButtons={props.onChangeRatingButtons}
            onSetMarkCorrect={props.onSetMarkCorrect}
          />
        )
      case 'length':
        return (
          <SessionLengthSetting
            length={props.sessionLength}
            onChange={props.onChangeSessionLength}
          />
        )
      case 'timer':
        return (
          <SessionTimerSetting setting={props.sessionTimer} onChange={props.onChangeSessionTimer} />
        )
    }
  }

  const handleClose = () => {
    close()
    onClose()
  }

  const showWelcome = () => {
    handleClose()
    props.onShowWelcome()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={SETTINGS_TITLES[view]}
      onBack={view === 'home' ? undefined : goHome}
      backLabel="Back to Settings"
    >
      <div ref={wrapRef} style={{ minHeight: view === 'home' ? undefined : homeHeight }}>
        {view === 'home' ? (
          <>
            {SETTINGS_CATEGORIES.map(category => (
              <CategoryCard
                key={category}
                ref={registerCard(category)}
                icon={CATEGORY_ICONS[category]}
                title={SETTINGS_TITLES[category]}
                summary={summaries[category]}
                onClick={() => openView(category)}
              />
            ))}
            <CategoryCard
              icon={<CircleHelp aria-hidden="true" />}
              title="How Coral works"
              summary="Lessons and reviews"
              onClick={showWelcome}
            />
          </>
        ) : (
          renderView(view)
        )}
      </div>
    </Modal>
  )
}
