import styled from 'styled-components'
import { SESSION_AMOUNT, SESSION_STEP } from '../../timer'
import type { SessionSetting, SessionUnit } from '../../timer'
import { Overline, SegmentedControl, Stepper, SwitchRow } from '../ui'
import type { SegmentOption } from '../ui'

const UNITS: SegmentOption<SessionUnit>[] = [
  { value: 'minutes', label: 'min' },
  { value: 'hours', label: 'hours' },
]

const Setup = styled.div`
  display: grid;
  gap: 10px;
  padding: 2px 0 6px;
`

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
`

export interface SessionTimerSettingProps {
  setting: SessionSetting
  onChange: (setting: SessionSetting) => void
}

/** The session timer: a switch, then a stepper with a min / hours switch. The number never changes with the unit. */
export function SessionTimerSetting({ setting, onChange }: SessionTimerSettingProps) {
  const { on, amount, unit } = setting

  return (
    <>
      <SwitchRow
        label="End after a set time"
        description="Reviews and practice stop when time’s up. You finish the card you’re on, then see your summary. Lessons aren’t timed."
        checked={on}
        onChange={next => onChange({ ...setting, on: next })}
      />
      {on && (
        <Setup>
          <Overline>Ends after</Overline>
          <Row>
            <Stepper
              label="Length"
              value={amount}
              min={SESSION_AMOUNT.min}
              max={SESSION_AMOUNT.max}
              step={SESSION_STEP[unit]}
              onChange={next => onChange({ ...setting, amount: next })}
            />
            <SegmentedControl
              variant="pill"
              label="Length unit"
              value={unit}
              options={UNITS}
              onChange={next => onChange({ ...setting, unit: next })}
            />
          </Row>
        </Setup>
      )}
    </>
  )
}
