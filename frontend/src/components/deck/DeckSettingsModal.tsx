import type { ReactNode } from 'react'
import styled from 'styled-components'
import { allowedAnswerModes, formatDuration as formatInterval } from '@shared/domain'
import type { AnswerMode, DatasetSummary } from '@shared/types'
import {
  Button,
  ChoiceCard,
  ChoiceList,
  IconButton,
  IconEdit,
  IconRecall,
  IconType,
  LinkRow,
  Modal,
  ModalFooter,
  ModalSection,
  Overline,
} from '../ui'

/** The section label, with room before its first option (the label itself is inline). */
const Heading = styled(Overline)`
  display: block;
  margin-bottom: 10px;
`

interface ModeOption {
  mode: AnswerMode
  label: string
  description: string
  icon: ReactNode
}

const OPTIONS: ModeOption[] = [
  {
    mode: 'type',
    label: 'Type it',
    description: 'Type the meaning or the reading. Small typos are forgiven.',
    icon: <IconType />,
  },
  {
    mode: 'check',
    label: 'Check yourself',
    description: 'Recall it, show the answer, then say how you did.',
    icon: <IconRecall />,
  },
]

/** "8 steps · 1h → 20d" for the review steps row. */
function describeSteps(deck: DatasetSummary): string | undefined {
  const stages = deck.stages ?? []
  const first = stages[0]?.interval
  const last = stages[stages.length - 1]?.interval
  if (!first || !last) {
    return stages.length ? `${stages.length} steps` : undefined
  }
  return `${stages.length} steps · ${formatInterval(first)} → ${formatInterval(last)}`
}

interface DeckSettingsModalProps {
  /** The deck being set up; `null` while the modal is closed. */
  deck: DatasetSummary | null
  /** How the deck is answered now (the person's choice, else the deck's default). */
  mode: AnswerMode
  onSelectMode: (deckId: string, mode: AnswerMode) => void
  onEditSteps: (deckId: string) => void
  onClose: () => void
}

/** Per-deck settings, for now how you answer. Changes apply at once; Done just closes. */
export function DeckSettingsModal({
  deck,
  mode,
  onSelectMode,
  onEditSteps,
  onClose,
}: DeckSettingsModalProps) {
  const allowed = deck ? allowedAnswerModes(deck.answer) : []
  return (
    <Modal open={deck !== null} onClose={onClose} title={deck?.name ?? ''}>
      {deck && (
        <>
          <ModalSection>
            <Heading>How you answer</Heading>
            <ChoiceList>
              {OPTIONS.map(option => {
                const offered = allowed.includes(option.mode)
                return (
                  <ChoiceCard
                    key={option.mode}
                    selected={mode === option.mode}
                    label={option.label}
                    description={
                      offered
                        ? option.description
                        : 'This deck does not offer this way of answering.'
                    }
                    icon={option.icon}
                    disabled={!offered}
                    onClick={() => onSelectMode(deck.id, option.mode)}
                  />
                )
              })}
            </ChoiceList>
            {deck.mode === 'srs' && (
              <LinkRow
                title="Review steps"
                description={describeSteps(deck)}
                action={
                  <IconButton
                    label="Edit review steps"
                    onClick={() => {
                      onClose()
                      onEditSteps(deck.id)
                    }}
                  >
                    <IconEdit />
                  </IconButton>
                }
              />
            )}
          </ModalSection>
          <ModalFooter>
            <span />
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </ModalFooter>
        </>
      )}
    </Modal>
  )
}
