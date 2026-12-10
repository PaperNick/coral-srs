import styled from 'styled-components'
import { useShortcut } from '../../hooks/useShortcut'
import { SHORTCUTS, shortcutLabel } from '../../shortcuts'
import { color, font, tracking } from '../../styles/tokens'
import { Button } from '../ui/Button'
import { Kbd } from '../ui/Kbd'
import { Pippy } from '../ui/Pippy'

const Root = styled.div`
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 26px 18px 24px;
  border-radius: 28px;
  background: ${color.water};
  text-align: center;

  h3 {
    margin: 0;
    font: 800 28px/1.05 ${font.display};
    letter-spacing: ${tracking.heading};
  }
  p {
    max-width: 30ch;
    margin: 0;
    color: ${color.textSecondary};
    font-size: 16px;
  }
`

/**
 * What a paused session shows instead of the question, so a pause can't be used to look things
 * up. Pippy is at low tide; Enter resumes.
 */
export function PausedPanel({ onResume }: { onResume: () => void }) {
  useShortcut(SHORTCUTS.next, onResume)
  return (
    <Root>
      <Pippy pose="sleepy" size={120} />
      <h3>Paused</h3>
      <p>Take a breath. Your card is waiting.</p>
      <Button variant="primary" onClick={onResume}>
        Resume <Kbd>{shortcutLabel(SHORTCUTS.next)}</Kbd>
      </Button>
    </Root>
  )
}
