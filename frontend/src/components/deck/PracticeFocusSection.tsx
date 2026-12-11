import styled from 'styled-components'
import type { PracticeFocus } from '@shared/types'
import { color, font, text } from '../../styles/tokens'
import { SegmentedControl } from '../ui'
import type { SegmentOption } from '../ui'

const Note = styled.p`
  margin: 10px 0 0;
  color: ${color.textSecondary};
  font: 600 ${text.caption} / 1.35 ${font.body};
`

const OPTIONS: SegmentOption<PracticeFocus>[] = [
  { value: 'both', label: 'Meaning + reading' },
  { value: 'meaning', label: 'Meaning' },
  { value: 'reading', label: 'Reading' },
]

export interface PracticeFocusSectionProps {
  focus: PracticeFocus
  onSelect: (focus: PracticeFocus) => void
}

/** What a practice deck asks, for a deck whose items have both a meaning and a reading. */
export function PracticeFocusSection({ focus, onSelect }: PracticeFocusSectionProps) {
  return (
    <>
      <SegmentedControl<PracticeFocus>
        label="What to practice"
        value={focus}
        options={OPTIONS}
        onChange={onSelect}
      />
      <Note>Each character gives you a meaning card and a reading card. Pick one to focus.</Note>
    </>
  )
}
