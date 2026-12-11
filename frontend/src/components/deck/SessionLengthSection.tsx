import styled from 'styled-components'
import { SESSION_LENGTH_RANGE } from '../../sessionLength'
import type { SessionLength } from '../../sessionLength'
import { color, font, text } from '../../styles/tokens'
import { Button, Chip, IconUndo, Overline, SegmentedControl, Stepper } from '../ui'
import type { SegmentOption } from '../ui'

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
`

const Setup = styled.div`
  display: grid;
  gap: 10px;
  padding: 10px 0 2px;
`

const Row = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;
`

const Note = styled.p`
  margin: 0;
  color: ${color.textSecondary};
  font: 600 ${text.caption} / 1.35 ${font.body};
`

/**
 * `kind` picks review or practice wording; `custom` is true when the deck has its own length.
 */
export interface SessionLengthSectionProps {
  kind: 'review' | 'practice'
  length: SessionLength
  custom: boolean
  settingsLength: SessionLength
  onChange: (length: SessionLength) => void
  onReset: () => void
}

type Choice = 'limit' | 'all'

const describe = ({ on, amount }: SessionLength, kind: 'review' | 'practice'): string => {
  if (on) {
    return kind === 'review' ? `${amount} cards` : `a round of ${amount}`
  }
  return kind === 'review' ? 'all due' : 'endless'
}

const WORDS = {
  review: {
    limit: (amount: number) => `Up to ${amount}`,
    off: 'All due',
    label: 'Cards per review',
    on: 'A review takes the cards that have waited longest. The rest stay due for the next one.',
    none: 'A review takes every due card. The number above is not used.',
  },
  practice: {
    limit: (amount: number) => `Round of ${amount}`,
    off: 'Endless',
    label: 'Cards in a round',
    on: 'A round has this many different cards. A card you miss comes back until you get it.',
    none: 'Endless: it keeps going until you press Finish. The number above is not used.',
  },
} as const

/**
 * A smart-review deck's session length: the same stepper as in Settings, with an explicit choice
 * between "Up to N" and "All due". It follows Settings until the deck gets its own, marked Custom.
 */
export function SessionLengthSection({
  kind,
  length,
  custom,
  settingsLength,
  onChange,
  onReset,
}: SessionLengthSectionProps) {
  const { on, amount } = length
  const words = WORDS[kind]
  const options: SegmentOption<Choice>[] = [
    { value: 'limit', label: words.limit(amount) },
    { value: 'all', label: words.off },
  ]

  return (
    <>
      <Head>{custom ? <Chip>Custom</Chip> : <Chip tone="quiet">Same as Settings</Chip>}</Head>
      <SegmentedControl<Choice>
        variant="pill"
        label="Session length"
        value={on ? 'limit' : 'all'}
        options={options}
        onChange={choice => onChange({ ...length, on: choice === 'limit' })}
      />
      <Setup>
        <Overline>{words.label}</Overline>
        <Row>
          <Stepper
            label={words.label}
            value={amount}
            {...SESSION_LENGTH_RANGE}
            disabled={!on}
            onChange={next => onChange({ ...length, amount: next })}
          />
          <Note>cards</Note>
        </Row>
        <Note>{on ? words.on : words.none}</Note>
      </Setup>
      {custom && (
        <Button variant="quiet" icon={<IconUndo size={18} />} onClick={onReset}>
          Use Settings default ({describe(settingsLength, kind)})
        </Button>
      )}
    </>
  )
}
