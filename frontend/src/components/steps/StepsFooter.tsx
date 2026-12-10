import styled from 'styled-components'
import { border, color, font } from '../../styles/tokens'
import { Button } from '../ui/Button'

/**
 * `changes` is the count line; `problems` counts steps still to fix; `dirty` makes the first button Cancel.
 */
interface StepsFooterProps {
  label: string
  detail: string
  problems: number
  busy: boolean
  canSave: boolean
  dirty: boolean
  onClose: () => void
  onSave: () => void
}

const Root = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding-top: 14px;
  border-top: ${border.width} solid ${color.border};
`

const Summary = styled.span<{ $problem: boolean }>`
  color: ${p => (p.$problem ? color.notYet : color.textSecondary)};
  font: 700 14px/1.3 ${font.body};

  b {
    color: ${p => (p.$problem ? 'inherit' : color.text)};
  }
`

const Actions = styled.div`
  display: flex;
  flex: none;
  gap: 8px;
`

export function StepsFooter({
  label,
  detail,
  problems,
  busy,
  canSave,
  dirty,
  onClose,
  onSave,
}: StepsFooterProps) {
  return (
    <Root>
      <Summary $problem={problems > 0} aria-live="polite">
        {problems > 0 ? (
          <>
            <b>{problems === 1 ? '1 thing to fix' : `${problems} things to fix`}</b> before saving
          </>
        ) : (
          <>
            <b>{label}</b>
            {detail && ` · ${detail}`}
          </>
        )}
      </Summary>
      <Actions>
        <Button variant="quiet" disabled={busy} onClick={onClose}>
          {dirty ? 'Cancel' : 'Close'}
        </Button>
        <Button variant="primary" disabled={!canSave || busy} onClick={onSave}>
          Save
        </Button>
      </Actions>
    </Root>
  )
}
