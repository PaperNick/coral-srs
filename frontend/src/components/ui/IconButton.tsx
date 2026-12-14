import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color, dur, ease } from '../../styles/tokens'

/**
 * `label` is required and is the tooltip; `turn` gives the icon a small turn on hover.
 */
export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string
  children: ReactNode
  size?: 'md' | 'sm'
  turn?: boolean
}

const Root = styled.button<{ $size: 'md' | 'sm'; $turn: boolean }>`
  display: grid;
  place-items: center;
  flex: none;
  width: ${p => (p.$size === 'sm' ? '32px' : '40px')};
  height: ${p => (p.$size === 'sm' ? '32px' : '40px')};
  border: 0;
  border-radius: 50%;
  background: ${color.panel};
  color: ${color.text};
  cursor: pointer;
  transition:
    background-color ${dur.fast} ${ease.out},
    color ${dur.fast} ${ease.out},
    transform ${dur.instant} ${ease.out};

  svg {
    transition: transform ${dur.base} ${ease.spring};
  }
  @media (hover: hover) {
    &:hover {
      background: ${color.water};
    }
    ${p =>
      p.$turn &&
      css`
        &:hover svg {
          transform: rotate(35deg);
        }
      `}
  }
  &[aria-current='page'] {
    background: ${color.inverse};
    color: ${color.textInverse};
  }
  &:active {
    transform: scale(0.94);
  }
  ${focusRing}
`

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, children, size = 'md', turn = false, type, ...rest },
  ref
) {
  return (
    <Root
      ref={ref}
      type={type ?? 'button'}
      aria-label={label}
      title={label}
      $size={size}
      $turn={turn}
      {...rest}
    >
      {children}
    </Root>
  )
})
