import styled from 'styled-components'
import type { RatingCount } from '../../ratings'
import { color, font, paint, radius, text } from '../../styles/tokens'
import { ChoiceCard, ChoiceList, SwitchRow } from '../ui'

const Title = styled.h3`
  margin: 0 0 4px;
  font: 800 ${text.caption} / 1.3 ${font.body};
`

const Note = styled.p`
  margin: 0 0 10px;
  color: ${color.textSecondary};
  font-size: ${text.overline};
`

const Section = styled.div`
  margin-bottom: 16px;
`

const OPTIONS: readonly { value: RatingCount; label: string }[] = [
  { value: 2, label: 'Two buttons' },
  { value: 4, label: 'Four buttons' },
]

/** The review's buttons in miniature, lightest to heaviest, in their own paints in both themes. */
const Swatch = styled.span`
  display: flex;
  flex: none;
  gap: 4px;
  width: 72px;
  height: 40px;
  padding: 10px 6px;
  border-radius: ${radius.sm};
  background: var(--neutral-paper);
`

interface SwatchTone {
  key: string
  border: string
  fill?: string
}

const SWATCH_TONES: Record<RatingCount, readonly SwatchTone[]> = {
  2: [
    { key: 'notYet', border: paint.peach },
    { key: 'gotIt', border: paint.sea, fill: paint.sea },
  ],
  4: [
    { key: 'notYet', border: paint.peach },
    { key: 'hard', border: paint.sea },
    { key: 'gotIt', border: paint.sea, fill: paint.sea },
    { key: 'easy', border: paint.ink, fill: paint.ink },
  ],
}

const Bar = styled.i<{ $border: string; $fill?: string }>`
  flex: 1;
  border: 2px solid ${p => p.$border};
  border-radius: 5px;
  background: ${p => p.$fill ?? 'transparent'};
`

function RatingSwatch({ count }: { count: RatingCount }) {
  return (
    <Swatch aria-hidden="true">
      {SWATCH_TONES[count].map(tone => (
        <Bar key={tone.key} $border={tone.border} $fill={tone.fill} />
      ))}
    </Swatch>
  )
}

export interface GradingViewProps {
  ratingButtons: RatingCount
  markCorrect: boolean
  onChangeRatingButtons: (count: RatingCount) => void
  onSetMarkCorrect: (markCorrect: boolean) => void
}

export function GradingView({
  ratingButtons,
  markCorrect,
  onChangeRatingButtons,
  onSetMarkCorrect,
}: GradingViewProps) {
  return (
    <>
      <Section>
        <Title>Check yourself reviews</Title>
        <Note>
          Two buttons let you say whether you got it right or not. Four buttons give finer control
          over the FSRS schedule: Hard brings the next review sooner, Easy later, and Got it as
          usual.
        </Note>
        <ChoiceList>
          {OPTIONS.map(option => (
            <ChoiceCard
              key={option.value}
              selected={ratingButtons === option.value}
              label={option.label}
              preview={<RatingSwatch count={option.value} />}
              onClick={() => onChangeRatingButtons(option.value)}
            />
          ))}
        </ChoiceList>
      </Section>
      <SwitchRow
        label="Mark Correct"
        description="Show a button to mark a mistyped answer correct after grading."
        checked={markCorrect}
        onChange={onSetMarkCorrect}
      />
    </>
  )
}
