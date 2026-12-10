import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color, dur, ease, font, radius } from '../../styles/tokens'
import { useRadioGroup } from './useRadioGroup'

export interface SegmentOption<T extends string | number> {
  value: T
  label: ReactNode
  sub?: ReactNode
}

/**
 * `variant` is tiles (water fill) or a compact ink pill.
 */
export interface SegmentedControlProps<T extends string | number> {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  label: string
  variant?: 'tiles' | 'pill'
}

const Group = styled.div<{ $variant: 'tiles' | 'pill'; $count: number }>`
  display: ${p => (p.$variant === 'pill' ? 'inline-grid' : 'grid')};
  grid-auto-flow: ${p => (p.$variant === 'pill' ? 'column' : 'row')};
  grid-template-columns: ${p => (p.$variant === 'pill' ? 'none' : `repeat(${p.$count}, 1fr)`)};
  gap: ${p => (p.$variant === 'pill' ? '2px' : '6px')};
  ${p =>
    p.$variant === 'pill' &&
    css`
      max-width: 100%;
      height: 46px;
      padding: 4px;
      border-radius: ${radius.md};
      background: ${color.panel};
    `}
`

const Option = styled.button<{ $variant: 'tiles' | 'pill' }>`
  display: grid;
  place-items: center;
  align-content: center;
  border: 0;
  cursor: pointer;
  font: 800 15px/1.1 ${font.body};
  text-align: center;
  transition:
    background-color ${dur.fast} ${ease.out},
    color ${dur.fast} ${ease.out};
  ${p =>
    p.$variant === 'pill'
      ? css`
          min-width: 0;
          padding: 0 8px;
          border-radius: 9px;
          background: transparent;
          color: ${color.textSecondary};
          font-size: 14px;
          &[aria-checked='true'] {
            background: ${color.inverse};
            color: ${color.textInverse};
          }
        `
      : css`
          min-height: 48px;
          border-radius: ${radius.md};
          background: ${color.panel};
          color: ${color.text};
          &[aria-checked='true'] {
            background: ${color.water};
          }
        `}
  small {
    display: block;
    margin-top: 3px;
    font: 600 11.5px/1 ${font.body};
    color: ${color.textSecondary};
  }
  ${focusRing}
`

/**
 * A pick-one row of options (radio group). The picked option is filled; the picked
 * state is also in `aria-checked`, so it never relies on color alone for assistive tech.
 */
export function SegmentedControl<T extends string | number>({
  value,
  options,
  onChange,
  label,
  variant = 'tiles',
}: SegmentedControlProps<T>) {
  const { ref, onKeyDown, tabIndex } = useRadioGroup(
    options.map(option => option.value),
    value,
    onChange
  )

  return (
    <Group
      ref={ref}
      role="radiogroup"
      aria-label={label}
      $variant={variant}
      $count={options.length}
      onKeyDown={onKeyDown}
    >
      {options.map(option => (
        <Option
          key={String(option.value)}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={tabIndex(option.value)}
          $variant={variant}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.sub != null && <small>{option.sub}</small>}
        </Option>
      ))}
    </Group>
  )
}
