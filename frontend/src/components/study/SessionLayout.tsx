import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { color } from '../../styles/tokens'

export const SessionColumn = styled.div`
  max-width: 640px;
  margin: 0 auto;
  padding: 18px 16px 64px;
`

const Footer = styled.div<{ $withUndo: boolean }>`
  margin-top: 14px;
  ${p =>
    p.$withUndo
      ? css`
          /* Undo at the left edge; the way out always in the middle column, so it stays
             centered with or without Undo and never moves with Undo's width. */
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          align-items: center;
          gap: 6px;

          > :first-child {
            grid-column: 1;
            justify-self: start;
          }
          > :last-child {
            grid-column: 2;
          }
        `
      : css`
          display: flex;
          justify-content: center;
        `}
`

interface SessionFooterProps {
  undo?: ReactNode
  children: ReactNode
}

/** Under the card: the way out, centered, and, in Check yourself, Undo at the left edge. */
export function SessionFooter({ undo, children }: SessionFooterProps) {
  const withUndo = undo !== undefined
  return (
    <Footer $withUndo={withUndo}>
      {withUndo && undo}
      {children}
    </Footer>
  )
}

/** A line of quiet text under the card, with Pippy beside it. */
export const SessionNote = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 14px;
  color: ${color.textSecondary};
  font-size: 14px;
`
