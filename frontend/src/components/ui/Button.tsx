import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color, dur, ease, font, radius, tapMin, text } from '../../styles/tokens'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet'

/**
 * `variant` is primary (next step), secondary (panel) or quiet (text); `size` lg is the
 * big next-step button; `meta` is trailing text shown only on lg.
 */
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'md' | 'lg'
  icon?: ReactNode
  meta?: ReactNode
  block?: boolean
}

const variants = {
  primary: css`
    background: ${color.primary};
    color: ${color.onPrimary};
  `,
  secondary: css`
    background: ${color.panel};
    color: ${color.text};
    @media (hover: hover) {
      &:not(:disabled):hover {
        background: ${color.water};
      }
    }
  `,
  quiet: css`
    background: transparent;
    color: ${color.textSecondary};
    min-height: 40px;
    padding: 0 10px;
    &:not(:disabled):hover {
      color: ${color.text};
    }
  `,
}

const Root = styled.button<{ $variant: ButtonVariant; $size: 'md' | 'lg'; $block: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: ${tapMin};
  padding: 0 18px;
  border: 0;
  border-radius: ${radius.md};
  font: var(--weight-extrabold) 16px/1 ${font.body};
  white-space: nowrap;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color ${dur.fast} ${ease.out},
    color ${dur.fast} ${ease.out},
    transform ${dur.instant} ${ease.out};

  ${p => variants[p.$variant]}
  ${p =>
    p.$size === 'lg' &&
    css`
      min-height: 64px;
      justify-content: space-between;
      font-size: 18px;
    `}
  ${p =>
    p.$block &&
    css`
      width: 100%;
    `}

  @media (hover: hover) {
    &:not(:disabled):hover {
      transform: translateY(-1px);
    }
  }
  &:not(:disabled):active {
    transform: translateY(1px);
  }
  &:disabled {
    cursor: not-allowed;
    background: ${p => (p.$variant === 'quiet' ? 'transparent' : color.panel)};
    color: ${color.textSecondary};
  }
  ${focusRing}
`

const Lead = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 10px;
`

const Meta = styled.span`
  font: 600 ${text.overline} / 1 ${font.body};
`

/** The brand button. One primary per screen; never white text on Coral (the token handles it). */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, meta, block = false, type, children, ...rest },
  ref
) {
  return (
    <Root
      ref={ref}
      type={type ?? 'button'}
      $variant={variant}
      $size={size}
      $block={block}
      {...rest}
    >
      {size === 'lg' ? (
        <>
          <Lead>
            {icon}
            {children}
          </Lead>
          {meta != null && <Meta>{meta}</Meta>}
        </>
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </Root>
  )
})
