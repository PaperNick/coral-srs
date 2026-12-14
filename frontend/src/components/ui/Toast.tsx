import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import styled, { css, keyframes } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color, dur, ease, font, paint, radius, rise, text } from '../../styles/tokens'

export interface ToastProps {
  children: ReactNode
  onDismiss: () => void
}

const toastIn = keyframes`
  from { opacity: 0; transform: translate(-50%, ${rise}); }
  to { opacity: 1; transform: translate(-50%, 0); }
`

const toastSurface = css`
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 150;
  display: flex;
  align-items: center;
  gap: 10px;
  width: max-content;
  max-width: min(480px, calc(100vw - 32px));
  padding: 12px 18px;
  border: 0;
  border-radius: ${radius.md};
  background: ${color.inverse};
  color: ${color.textInverse};
  font: 700 ${text.caption} / 1.35 ${font.body};
  text-align: left;
  transform: translateX(-50%);
  animation: ${toastIn} ${dur.base} ${ease.out} both;
`

const Root = styled.button`
  ${toastSurface}
  cursor: pointer;
`

/** Tap to dismiss. Never says "wrong" or "error!". */
export function Toast({ children, onDismiss }: ToastProps) {
  return (
    <Root type="button" aria-live="polite" onClick={onDismiss}>
      <RotateCcw size={18} aria-hidden="true" />
      <span>{children}</span>
    </Root>
  )
}

/** How long an Undo stays: long enough to notice a slip. */
const UNDO_MS = 6000

export interface UndoToastProps {
  children: ReactNode
  icon?: ReactNode
  onUndo: () => void
  onDismiss: () => void
}

const UndoRoot = styled.div`
  ${toastSurface}
  cursor: default;
`

const Badge = styled.span`
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: ${paint.peach};
  color: ${paint.ink};
`

/** Foam on the dark toast, Sea on the light one it becomes in the dark theme. */
const UndoButton = styled.button`
  margin-left: auto;
  padding: 6px 4px 6px 12px;
  border: 0;
  background: transparent;
  color: ${paint.foam};
  font: 800 ${text.caption} / 1 ${font.body};
  cursor: pointer;
  html.dark & {
    color: ${paint.sea};
  }
  ${focusRing}
`

/** Dismisses itself after a few seconds; Undo takes the action back. */
export function UndoToast({ children, icon, onUndo, onDismiss }: UndoToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [onDismiss])

  return (
    <UndoRoot role="status" aria-live="polite">
      {icon && <Badge>{icon}</Badge>}
      <span>{children}</span>
      <UndoButton type="button" onClick={onUndo}>
        Undo
      </UndoButton>
    </UndoRoot>
  )
}
