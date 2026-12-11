import styled from 'styled-components'
import { SESSION_LENGTH_RANGE } from '../../sessionLength'
import type { SessionLength } from '../../sessionLength'
import { color, text } from '../../styles/tokens'
import { Overline, Stepper, SwitchRow } from '../ui'

const Setup = styled.div`
  display: grid;
  gap: 10px;
  padding: 2px 0 6px;
`

const Row = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;
`

const Note = styled.span`
  color: ${color.textSecondary};
  font-size: ${text.caption};
`

export interface SessionLengthSettingProps {
  length: SessionLength
  onChange: (length: SessionLength) => void
}

/**
 * How many cards one session takes, for reviews and practice alike: a switch, then a stepper in
 * tens. Off means no limit, and the stepper stays in place, dimmed, still showing its number.
 */
export function SessionLengthSetting({ length, onChange }: SessionLengthSettingProps) {
  const { on, amount } = length

  return (
    <>
      <SwitchRow
        label="Limit each session"
        description="A review or a practice round takes up to this many cards. Reviews take the ones that have waited longest; the rest stay due."
        checked={on}
        onChange={next => onChange({ ...length, on: next })}
      />
      <Setup>
        <Overline>Up to</Overline>
        <Row>
          <Stepper
            label="Cards per session"
            value={amount}
            {...SESSION_LENGTH_RANGE}
            disabled={!on}
            onChange={next => onChange({ ...length, amount: next })}
          />
          <Note>cards</Note>
        </Row>
        {!on && <Note>Not used while the limit is off.</Note>}
      </Setup>
    </>
  )
}
