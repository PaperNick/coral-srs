import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import styled from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color, dur, ease, font, radius, tapMin, text } from '../../styles/tokens'

export interface ChoiceCardProps {
  selected: boolean
  label: string
  /** A line explaining the choice. Makes the card the "rich" layout. */
  description?: string
  /** A leading icon for the rich layout. */
  icon?: ReactNode
  /** A small flat preview shown at the end (theme swatches). */
  preview?: ReactNode
  /** Shown dimmed and not pickable, with the reason in `description`. */
  disabled?: boolean
  onClick: () => void
}

const Root = styled.button<{ $rich: boolean }>`
  display: grid;
  grid-template-columns: ${p => (p.$rich ? 'auto 1fr auto' : '1fr auto')};
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: ${tapMin};
  padding: ${p => (p.$rich ? '12px 14px' : '10px 14px')};
  border: 0;
  border-radius: ${radius.lg};
  background: ${color.panel};
  color: ${color.text};
  font: 800 ${text.small} / 1.2 ${font.body};
  text-align: left;
  cursor: pointer;
  transition: background-color ${dur.fast} ${ease.out};

  @media (hover: hover) {
    &:not(:disabled):hover {
      background: ${color.water};
    }
  }
  &[aria-pressed='true'] {
    background: ${color.water};
  }
  &:disabled {
    cursor: not-allowed;
    opacity: 0.55;
  }
  ${focusRing}
`
const Glyph = styled.span`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: ${color.surface};

  svg {
    width: 24px;
    height: 24px;
  }
`
const Text = styled.span`
  display: grid;
  gap: 3px;
  min-width: 0;
`
const Desc = styled.span`
  font: 500 ${text.caption} / 1.35 ${font.body};
  color: ${color.textSecondary};
`
const Label = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`
const Tick = styled.span<{ $on: boolean }>`
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: ${p => (p.$on ? color.link : 'transparent')};
  color: ${color.textInverse};
`

export const ChoiceList = styled.div`
  display: grid;
  gap: 8px;
`

/**
 * One option in a pick-one list (theme, answer mode…). Simple (label + preview) or
 * rich (icon + description). A tick, not only color, shows the pick.
 */
export function ChoiceCard({
  selected,
  label,
  description,
  icon,
  preview,
  disabled,
  onClick,
}: ChoiceCardProps) {
  const rich = Boolean(icon || description)
  return (
    <Root type="button" aria-pressed={selected} disabled={disabled} $rich={rich} onClick={onClick}>
      {rich && <Glyph>{icon}</Glyph>}
      {rich ? (
        <Text>
          {label}
          {description && <Desc>{description}</Desc>}
        </Text>
      ) : (
        <Label>
          {label}
          {selected && <Check size={18} aria-hidden="true" />}
        </Label>
      )}
      {rich ? (
        <Tick $on={selected}>{selected && <Check size={16} aria-hidden="true" />}</Tick>
      ) : (
        preview
      )}
    </Root>
  )
}
