import type { ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import styled, { keyframes } from 'styled-components'
import { color, dur, ease, font, radius, rise, text } from '../../styles/tokens'

export interface ToastProps {
  children: ReactNode
  onDismiss: () => void
}

const toastIn = keyframes`
  from { opacity: 0; transform: translate(-50%, ${rise}); }
  to { opacity: 1; transform: translate(-50%, 0); }
`

const Root = styled.button`
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 150;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(480px, calc(100vw - 32px));
  padding: 12px 18px;
  border: 0;
  border-radius: ${radius.md};
  background: ${color.inverse};
  color: ${color.textInverse};
  font: 700 ${text.caption} / 1.35 ${font.body};
  text-align: left;
  cursor: pointer;
  transform: translateX(-50%);
  animation: ${toastIn} ${dur.base} ${ease.out} both;
`

/** A short message at the bottom edge. Tap to dismiss. Never says "wrong" or "error!". */
export function Toast({ children, onDismiss }: ToastProps) {
  return (
    <Root type="button" aria-live="polite" onClick={onDismiss}>
      <RotateCcw size={18} aria-hidden="true" />
      <span>{children}</span>
    </Root>
  )
}
