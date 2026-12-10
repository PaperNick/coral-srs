import type { ReactNode } from 'react'
import styled from 'styled-components'
import { SHORTCUTS, shortcutLabel } from '../../shortcuts'
import { focusRing } from '../../styles/mixins'
import { dur, ease, font, paint } from '../../styles/tokens'
import { Kbd } from '../ui/Kbd'

/** The main action inside a card: full width, Coral with Ink text in both themes, with its key. */
const Main = styled.button`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 54px;
  margin-top: 14px;
  border: 0;
  border-radius: 14px;
  background: ${paint.coral};
  color: ${paint.ink};
  font: 800 17px/1 ${font.body};
  cursor: pointer;
  transition: transform ${dur.instant} ${ease.out};
  --kbd-bg: rgba(18, 59, 68, 0.14);
  --kbd-fg: ${paint.ink};

  ${Kbd} {
    position: absolute;
    right: 14px;
  }
  &:active {
    transform: translateY(1px);
  }
  ${focusRing}
`

export interface CardActionProps {
  children: ReactNode
  onClick?: () => void
}

/** "Continue", "Next", "Show me", "Finish round": the one next step on a card. */
export function CardAction({ children, onClick }: CardActionProps) {
  return (
    <Main type="button" onClick={onClick}>
      {children}
      <Kbd>{shortcutLabel(SHORTCUTS.next)}</Kbd>
    </Main>
  )
}

/** A quiet text button under the field ("Show me"). Takes the card's secondary color. */
export const CardQuiet = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 0 10px;
  border: 0;
  background: transparent;
  color: var(--c-sub);
  font: 800 16px/1 ${font.body};
  cursor: pointer;

  &:hover {
    color: var(--c-fg);
  }
  ${focusRing}
`

export const CardActionsRow = styled.div`
  display: flex;
  justify-content: center;
  margin-top: 8px;
`

/** The lesson's dashed "answer hidden" slot: keeps the card the same height before and after Show me. */
export const RevealSlot = styled.div`
  display: grid;
  place-items: center;
  height: 54px;
  margin-bottom: 4px;
  border: 3px dashed var(--c-field-line);
  border-radius: 16px;
  color: var(--c-sub);
  font: 700 16px/1 ${font.body};
`
