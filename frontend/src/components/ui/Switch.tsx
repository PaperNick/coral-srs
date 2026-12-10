import styled from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { border, color, dur, ease, font, radius, text } from '../../styles/tokens'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

const Track = styled.button`
  position: relative;
  flex: none;
  width: 56px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: ${radius.pill};
  background: ${color.panel};
  cursor: pointer;
  transition: background-color ${dur.fast} ${ease.out};

  &::after {
    content: '';
    position: absolute;
    top: 4px;
    left: 4px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: ${color.textSecondary};
    transition:
      transform ${dur.base} ${ease.spring},
      background-color ${dur.fast} ${ease.out};
  }
  &[aria-checked='true'] {
    background: ${color.link};
  }
  &[aria-checked='true']::after {
    background: ${color.textInverse};
    transform: translateX(24px);
  }
  ${focusRing}
`

/** A bare on/off switch. The thumb position, not only color, shows the state. */
export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <Track
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    />
  )
}

const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;

  & + & {
    border-top: ${border.width} solid ${color.border};
  }
`
const Text = styled.div`
  display: grid;
  gap: 3px;
  min-width: 0;
`
const Title = styled.span`
  font: 800 ${text.small} / 1.2 ${font.body};
`
const Sub = styled.span`
  font: 500 ${text.caption} / 1.4 ${font.body};
  color: ${color.textSecondary};
`

export interface SwitchRowProps extends SwitchProps {
  description?: string
}

export function SwitchRow({ label, description, checked, onChange }: SwitchRowProps) {
  return (
    <Row>
      <Text>
        <Title>{label}</Title>
        {description && <Sub>{description}</Sub>}
      </Text>
      <Switch label={label} checked={checked} onChange={onChange} />
    </Row>
  )
}
