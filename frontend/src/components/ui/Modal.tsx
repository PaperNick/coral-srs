import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import styled from 'styled-components'
import { dropKf, fadeIn, fadeOut, riseIn } from '../../styles/motion'
import { border, bp, color, dur, ease, font, scrim } from '../../styles/tokens'
import { IconButton } from './IconButton'

/**
 * `onClose` handles Escape, the close button and a click outside; `onBack` adds a back
 * button; `size` is sm 500, md 640, lg 840.
 */
export interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  onBack?: () => void
  backLabel?: string
  size?: 'sm' | 'md' | 'lg'
  children: ReactNode
}

const WIDTHS = { sm: '500px', md: '640px', lg: '840px' } as const

/** Time to wait for the exit animation before giving up and closing anyway. */
const EXIT_FALLBACK_MS = 600

/*
 * A native <dialog>: focus trap, Escape and an inert page come for free. The dialog
 * itself fills the screen and is the scrim; clicking outside the panel closes it.
 */
const Dialog = styled.dialog`
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 6vh 16px 32px;
  border: 0;
  background: ${scrim};
  color: ${color.text};
  overflow-y: auto;
  overscroll-behavior: contain;
  ${fadeIn}

  &[open] {
    display: flex;
    align-items: flex-start;
    justify-content: center;
  }
  &::backdrop {
    background: transparent;
  }
  &[data-closing] {
    animation: ${fadeOut} ${dur.base} ${ease.in} both;
  }
`

const Panel = styled.div<{ $size: 'sm' | 'md' | 'lg' }>`
  width: 100%;
  max-width: ${p => WIDTHS[p.$size]};
  padding: 20px;
  border-radius: 26px;
  background: ${color.bg};
  ${riseIn}

  ${Dialog}[data-closing] & {
    animation: ${dropKf} ${dur.base} ${ease.in} both;
  }
  @media ${bp.sm} {
    padding: 16px;
  }
`

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;

  > div {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  h2 {
    margin: 0;
    font: 800 26px/1.05 ${font.display};
  }
`

export const ModalFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  margin-top: 16px;
`

/** A block inside a modal; consecutive sections are divided by a line. */
export const ModalSection = styled.div`
  & + & {
    margin-top: 18px;
    padding-top: 6px;
    border-top: ${border.width} solid ${color.border};
  }
`

let scrollLocks = 0
function lockScroll(): () => void {
  if (scrollLocks++ === 0) {
    document.body.style.overflow = 'hidden'
  }
  return () => {
    if (--scrollLocks === 0) {
      document.body.style.overflow = ''
    }
  }
}

/**
 * The one modal for the whole app: a native `<dialog>` (focus stays inside, Escape
 * works, the page behind is inert, focus returns to what opened it) with a soft
 * entrance and a quieter exit. Content keeps rendering while it leaves, so a
 * closing modal never flashes empty.
 */
export function Modal({
  open,
  onClose,
  title,
  onBack,
  backLabel = 'Back',
  size = 'sm',
  children,
}: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const frozen = useRef(children)
  const frozenHead = useRef({ title, hasBack: onBack !== undefined })
  const backRef = useRef<HTMLButtonElement>(null)
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)

  // Keep the last open content so a closing modal never flashes empty.
  useEffect(() => {
    if (open) {
      frozen.current = children
      frozenHead.current = { title, hasBack: onBack !== undefined }
    }
  }, [open, children, title, onBack])

  // A subview opened: focus its back button, since what you tapped is gone.
  const hasBack = onBack !== undefined
  useEffect(() => {
    if (open && hasBack) {
      backRef.current?.focus()
    }
  }, [open, hasBack])

  // Open: mount, then show as a modal. Close: play the exit, then unmount.
  useEffect(() => {
    if (open) {
      setMounted(true)
      setClosing(false)
    } else if (mounted) {
      setClosing(true)
    }
  }, [open, mounted])

  const finishClose = useCallback(() => {
    dialogRef.current?.close()
    setMounted(false)
    setClosing(false)
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (mounted && open && dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [mounted, open])

  useEffect(() => {
    if (!closing) {
      return
    }
    const timer = window.setTimeout(finishClose, EXIT_FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [closing, finishClose])

  useEffect(() => (mounted ? lockScroll() : undefined), [mounted])

  if (!mounted) {
    return null
  }

  return (
    <Dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-closing={closing ? '' : undefined}
      onCancel={event => {
        // Escape: let the parent decide, so state and dialog never disagree.
        event.preventDefault()
        onClose()
      }}
      onClick={event => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
      onAnimationEnd={event => {
        if (closing && event.target === event.currentTarget) {
          finishClose()
        }
      }}
    >
      <Panel $size={size}>
        <Head>
          <div>
            {(open ? hasBack : frozenHead.current.hasBack) && (
              <IconButton ref={backRef} label={backLabel} onClick={onBack}>
                <ChevronLeft size={20} aria-hidden="true" />
              </IconButton>
            )}
            <h2 id={titleId}>{open ? title : frozenHead.current.title}</h2>
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </IconButton>
        </Head>
        {open ? children : frozen.current}
      </Panel>
    </Dialog>
  )
}
