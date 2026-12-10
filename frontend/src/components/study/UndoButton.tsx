import styled from 'styled-components'
import { SHORTCUTS, shortcutLabel } from '../../shortcuts'
import { bp } from '../../styles/tokens'
import { Button } from '../ui/Button'
import { IconUndo } from '../ui/icons'
import { Kbd } from '../ui/Kbd'

const Word = styled.span`
  @media (max-width: 380px) {
    display: none;
  }
`
const Key = styled(Kbd)`
  /* No keyboard on a phone, so the key hint goes; on the narrowest screens only the icon stays. */
  @media ${bp.sm} {
    display: none;
  }
`

const Root = styled(Button)<{ $hidden: boolean }>`
  padding: 0 6px;
  gap: 6px;
  ${p => p.$hidden && 'visibility: hidden;'}

  svg {
    width: 18px;
    height: 18px;
  }
`

interface UndoButtonProps {
  /** What the last grade was ("Got it", "Not yet"); `null` when there is nothing to undo. */
  last: string | null
  onUndo: () => void
}

/**
 * Takes back the last grade. It keeps its place when there is nothing to undo, so the footer
 * never shifts. The grade it takes back is in its name and tooltip, not on the button.
 */
export function UndoButton({ last, onUndo }: UndoButtonProps) {
  const available = last !== null
  return (
    <Root
      variant="quiet"
      icon={<IconUndo />}
      $hidden={!available}
      disabled={!available}
      tabIndex={-1}
      aria-label={available ? `Undo ${last}` : 'Undo'}
      title={available ? `Undo ${last}` : undefined}
      onClick={onUndo}
    >
      <Word>Undo</Word> <Key>{shortcutLabel(SHORTCUTS.undo)}</Key>
    </Root>
  )
}
