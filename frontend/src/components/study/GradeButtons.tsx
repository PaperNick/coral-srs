import styled, { css } from 'styled-components'
import { SHORTCUTS, shortcutLabel } from '../../shortcuts'
import { focusRing } from '../../styles/mixins'
import { bp, font, paint } from '../../styles/tokens'
import { IconNotYet, IconRight } from '../ui/icons'
import { Kbd } from '../ui/Kbd'
import type { StudyVariant } from './StudyCard'

const Row = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;

  @media ${bp.sm} {
    gap: 8px;
  }
`

const buttonTone = (kind: 'missed' | 'got', variant: StudyVariant) => {
  if (kind === 'got') {
    return variant === 'reading'
      ? css`
          background: ${paint.foam};
          color: ${paint.ink};
        `
      : css`
          background: ${paint.sea};
          color: ${paint.shell};
        `
  }
  return variant === 'reading'
    ? css`
        background: transparent;
        border-color: ${paint.peach};
        color: ${paint.peach};
      `
    : css`
        background: var(--neutral-white);
        border-color: ${paint.peach};
        color: ${paint.clay};
      `
}

const Btn = styled.button<{ $kind: 'missed' | 'got'; $variant: StudyVariant }>`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 64px;
  border: 3px solid transparent;
  border-radius: 16px;
  font: 800 17px/1 ${font.body};
  white-space: nowrap;
  cursor: pointer;
  --kbd-bg: var(--c-bg);
  --kbd-fg: var(--c-fg);

  svg {
    width: 22px;
    height: 22px;
  }
  ${p => buttonTone(p.$kind, p.$variant)}
  &:disabled {
    cursor: default;
    opacity: 0.45;
  }
  /* On phones: tighter, and no key hints (there is no keyboard), so "Not yet" never wraps. */
  @media ${bp.sm} {
    gap: 8px;
    padding: 0 8px;

    ${Kbd} {
      display: none;
    }
  }
  &[aria-pressed='true'] {
    opacity: 1;
    border-color: ${paint.coral};
  }
  ${focusRing}
`

/**
 * `state` locks both buttons after grading and keeps the chosen one bright.
 */
export interface GradeButtonsProps {
  variant: StudyVariant
  onMissed: () => void
  onGot: () => void
  chosen?: 'missed' | 'got'
}

/** "Check yourself": Not yet (1) / Got it (2). Grading is also how the answer is revealed. */
export function GradeButtons({ variant, onMissed, onGot, chosen }: GradeButtonsProps) {
  const locked = chosen !== undefined
  return (
    <Row>
      <Btn
        type="button"
        $kind="missed"
        $variant={variant}
        disabled={locked}
        aria-pressed={chosen === 'missed'}
        onClick={onMissed}
      >
        <IconNotYet />
        Not yet <Kbd>{shortcutLabel(SHORTCUTS.twoButtonNotYet)}</Kbd>
      </Btn>
      <Btn
        type="button"
        $kind="got"
        $variant={variant}
        disabled={locked}
        aria-pressed={chosen === 'got'}
        onClick={onGot}
      >
        <IconRight />
        Got it <Kbd>{shortcutLabel(SHORTCUTS.twoButtonGotIt)}</Kbd>
      </Btn>
    </Row>
  )
}
