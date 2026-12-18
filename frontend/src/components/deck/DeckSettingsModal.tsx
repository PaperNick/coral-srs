import type { ReactNode } from 'react'
import { allowedAnswerModes } from '@shared/domain'
import type { AnswerMode, DatasetSummary, PracticeFocus } from '@shared/types'
import { ANSWER_MODE_LABELS } from '../../answerModes'
import { DECK_TITLES, deckCategories, deckSummaries } from '../../deckSettingsViews'
import type { DeckCategory, DeckView } from '../../deckSettingsViews'
import { useCategoryModal } from '../../hooks/useCategoryModal'
import type { SessionLength } from '../../sessionLength'
import {
  CategoryCard,
  Chip,
  ChoiceCard,
  ChoiceList,
  IconMemory,
  IconMeaning,
  IconRecall,
  IconReview,
  IconType,
  Modal,
} from '../ui'
import { MemorySection } from './MemorySection'
import { PracticeFocusSection } from './PracticeFocusSection'
import { SessionLengthSection } from './SessionLengthSection'

interface ModeOption {
  mode: AnswerMode
  label: string
  description: string
  icon: ReactNode
}

const OPTIONS: ModeOption[] = [
  {
    mode: 'check',
    label: ANSWER_MODE_LABELS.check,
    description: 'Recall it, show the answer, then say how you did.',
    icon: <IconRecall />,
  },
  {
    mode: 'type',
    label: ANSWER_MODE_LABELS.type,
    description: 'Type the meaning or the reading. Small typos are forgiven.',
    icon: <IconType />,
  },
]

/**
 * `sessionLength` is the deck's effective length; `sessionLengthCustom` is false while it follows Settings.
 */
interface DeckSettingsModalProps {
  deck: DatasetSummary | null
  mode: AnswerMode
  onSelectMode: (deckId: string, mode: AnswerMode) => void
  focus: PracticeFocus
  onSelectFocus: (deckId: string, focus: PracticeFocus) => void
  sessionLength: SessionLength
  sessionLengthCustom: boolean
  settingsLength: SessionLength
  onChangeSessionLength: (deckId: string, length: SessionLength) => void
  onResetSessionLength: (deckId: string) => void
  retention: number
  onSelectRetention: (deckId: string, retention: number) => void
  onClose: () => void
}

/**
 * Per-deck settings in the kit's modal, laid out like Settings: a list of category cards, each
 * opening its own view inside the same modal. Changes apply at once, so there is nothing to save.
 */
export function DeckSettingsModal({
  deck,
  mode,
  onSelectMode,
  focus,
  onSelectFocus,
  sessionLength,
  sessionLengthCustom,
  settingsLength,
  onChangeSessionLength,
  onResetSessionLength,
  retention,
  onSelectRetention,
  onClose,
}: DeckSettingsModalProps) {
  const {
    view,
    wrapRef,
    homeHeight,
    open,
    goHome,
    close: resetView,
    registerCard,
  } = useCategoryModal<DeckView>('home')

  const close = () => {
    resetView()
    onClose()
  }

  const renderView = (current: Exclude<DeckView, 'home'>, theDeck: DatasetSummary): ReactNode => {
    switch (current) {
      case 'answer': {
        const allowed = allowedAnswerModes(theDeck.answer)
        return (
          <ChoiceList>
            {OPTIONS.map(option => {
              const offered = allowed.includes(option.mode)
              return (
                <ChoiceCard
                  key={option.mode}
                  selected={mode === option.mode}
                  label={option.label}
                  description={
                    offered ? option.description : 'This deck does not offer this way of answering.'
                  }
                  icon={option.icon}
                  disabled={!offered}
                  onClick={() => onSelectMode(theDeck.id, option.mode)}
                  preview={
                    option.mode === 'check' && offered ? <Chip tone="hot">Default</Chip> : undefined
                  }
                />
              )
            })}
          </ChoiceList>
        )
      }
      case 'memory':
        return (
          <MemorySection
            retention={retention}
            onSelect={value => onSelectRetention(theDeck.id, value)}
          />
        )
      case 'focus':
        return (
          <PracticeFocusSection focus={focus} onSelect={next => onSelectFocus(theDeck.id, next)} />
        )
      case 'length':
        return (
          <SessionLengthSection
            kind={theDeck.mode === 'srs' ? 'review' : 'practice'}
            length={sessionLength}
            custom={sessionLengthCustom}
            settingsLength={settingsLength}
            onChange={length => onChangeSessionLength(theDeck.id, length)}
            onReset={() => onResetSessionLength(theDeck.id)}
          />
        )
    }
  }

  const icons: Record<DeckCategory, ReactNode> = {
    answer: mode === 'check' ? <IconRecall /> : <IconType />,
    focus: <IconMeaning />,
    length: <IconReview />,
    memory: <IconMemory />,
  }

  const summaries = deck
    ? deckSummaries({
        mode: deck.mode,
        answer: mode,
        focus,
        length: sessionLength,
        custom: sessionLengthCustom,
        retention,
      })
    : null

  const openCard = (category: DeckCategory) => {
    if (!deck) {
      return
    }
    open(category)
  }

  return (
    <Modal
      open={deck !== null}
      onClose={close}
      title={view === 'home' ? (deck?.name ?? '') : DECK_TITLES[view]}
      onBack={view === 'home' ? undefined : goHome}
      backLabel="Back to deck settings"
    >
      {deck && summaries && (
        <div ref={wrapRef} style={{ minHeight: view === 'home' ? undefined : homeHeight }}>
          {view === 'home'
            ? deckCategories(deck).map(category => (
                <CategoryCard
                  key={category}
                  ref={registerCard(category)}
                  icon={icons[category]}
                  title={DECK_TITLES[category]}
                  tag={
                    summaries[category].tag && (
                      <Chip tone={summaries[category].tag === 'Custom' ? 'default' : 'quiet'}>
                        {summaries[category].tag}
                      </Chip>
                    )
                  }
                  summary={summaries[category].text}
                  onClick={() => openCard(category)}
                />
              ))
            : renderView(view, deck)}
        </div>
      )}
    </Modal>
  )
}
