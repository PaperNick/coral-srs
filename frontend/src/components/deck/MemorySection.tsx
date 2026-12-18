import styled from 'styled-components'
import { nearestRetentionChoice, RETENTION_CHOICES } from '@shared/domain'
import { color, font, text } from '../../styles/tokens'
import { Chip, ChoiceCard, ChoiceList } from '../ui'

const Lead = styled.p`
  margin: 0 2px 12px;
  color: ${color.textSecondary};
  font: 600 ${text.caption} / 1.4 ${font.body};

  b {
    color: ${color.text};
  }
`

const Note = styled(Lead)`
  margin: 12px 2px 0;
`

const DESCRIPTIONS: Record<(typeof RETENTION_CHOICES)[number]['id'], string> = {
  relaxed: 'Fewer reviews. Some words slip between visits.',
  balanced: 'A steady pace that suits most people.',
  thorough: 'More reviews. Words rarely slip.',
}

/** `retention` is the deck's memory target, from 0.7 to 0.97. */
export interface MemorySectionProps {
  retention: number
  onSelect: (retention: number) => void
}

/** How sure to be that a word is still there when it comes back: three choices, not a number. */
export function MemorySection({ retention, onSelect }: MemorySectionProps) {
  const selected = nearestRetentionChoice(retention)
  return (
    <>
      <Lead>
        How sure do you want to be that a word is still there when it comes back?{' '}
        <b>Higher means more reviews.</b>
      </Lead>
      <ChoiceList>
        {RETENTION_CHOICES.map(choice => (
          <ChoiceCard
            key={choice.id}
            selected={selected.id === choice.id}
            label={`${choice.label} · ${Math.round(choice.value * 100)}%`}
            description={DESCRIPTIONS[choice.id]}
            preview={choice.id === 'balanced' ? <Chip tone="hot">Recommended</Chip> : undefined}
            onClick={() => onSelect(choice.value)}
          />
        ))}
      </ChoiceList>
      <Note>Applies from your next review. Words already scheduled keep their dates.</Note>
    </>
  )
}
