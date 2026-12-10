import { Check, X } from 'lucide-react'
import styled from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color } from '../../styles/tokens'
import { useRadioGroup } from './useRadioGroup'

/**
 * `fill` is the swatch color; `tick` is shown when it is picked.
 */
export interface SwatchPaints {
  bg: string
  fg: string
}

/**
 * `name` is the accessible name ("Blue").
 */
export interface SwatchOption<T extends string> {
  value: T
  label: string
  light: SwatchPaints
  dark: SwatchPaints
}

/**
 * `value` is the picked color, or null for "no color".
 */
export interface SwatchesProps<T extends string> {
  options: readonly SwatchOption<T>[]
  value: T | null
  onChange: (value: T | null) => void
  label: string
  noneLabel?: string
}

const Group = styled.div`
  display: flex;
  flex-wrap: wrap;
`

const Option = styled.button<{ $light: SwatchPaints; $dark: SwatchPaints }>`
  --sw: ${p => p.$light.bg};
  --sw-fg: ${p => p.$light.fg};
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;

  html.dark & {
    --sw: ${p => p.$dark.bg};
    --sw-fg: ${p => p.$dark.fg};
  }
  i {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--sw);
    color: var(--sw-fg);
  }
  ${focusRing}
`

const None = styled(Option)`
  i {
    border: 2px solid ${color.border};
    background: ${color.bg};
    color: ${color.textSecondary};
  }
`

const NONE_PAINTS: SwatchPaints = { bg: color.bg, fg: color.textSecondary }

/**
 * A row of color circles plus "no color". The picked one shows a tick (never only a ring),
 * and each circle is a radio with a name, so the choice never relies on color alone.
 */
export function Swatches<T extends string>({
  options,
  value,
  onChange,
  label,
  noneLabel = 'No color',
}: SwatchesProps<T>) {
  const values: Array<T | null> = [...options.map(option => option.value), null]
  const { ref, onKeyDown, tabIndex } = useRadioGroup<T | null>(values, value, onChange)

  return (
    <Group ref={ref} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map(option => (
        <Option
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={tabIndex(option.value)}
          aria-label={option.label}
          $light={option.light}
          $dark={option.dark}
          onClick={() => onChange(option.value)}
        >
          <i>{option.value === value && <Check size={18} strokeWidth={3} aria-hidden="true" />}</i>
        </Option>
      ))}
      <None
        type="button"
        role="radio"
        aria-checked={value === null}
        tabIndex={tabIndex(null)}
        aria-label={noneLabel}
        title={noneLabel}
        $light={NONE_PAINTS}
        $dark={NONE_PAINTS}
        onClick={() => onChange(null)}
      >
        <i>
          {value === null ? (
            <Check size={16} strokeWidth={3} aria-hidden="true" />
          ) : (
            <X size={16} aria-hidden="true" />
          )}
        </i>
      </None>
    </Group>
  )
}
