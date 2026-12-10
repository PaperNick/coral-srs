import type { HTMLAttributes } from 'react'
import styled from 'styled-components'
import { color } from '../../styles/tokens'

/**
 * `as` picks the element (`article` for a deck); `compact` tightens padding for stacked cards.
 */
export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article' | 'section'
  compact?: boolean
}

const Root = styled.div<{ $compact: boolean }>`
  padding: ${p => (p.$compact ? '14px' : '18px')};
  border-radius: 26px;
  background: ${color.surface};
`

/** A white (dark: Trench) rounded surface. Flat: separated by space, never by a shadow. */
export function Card({ as, compact = false, ...rest }: CardProps) {
  return <Root as={as} $compact={compact} {...rest} />
}
