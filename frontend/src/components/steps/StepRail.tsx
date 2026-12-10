import styled, { css } from 'styled-components'
import { border, color, font, paint, radius } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'
import { IconAdd } from '../ui/icons'

const NODE = 46

/** One timeline: every step, "Add a step" and the reef-word end share this column. */
export const Rail = styled.ol`
  position: relative;
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;

  &::before {
    content: '';
    position: absolute;
    top: ${NODE / 2}px;
    bottom: ${NODE / 2}px;
    left: ${NODE / 2 - 2}px;
    width: 4px;
    border-radius: 2px;
    background: ${color.border};
  }
`

export const RailRow = styled.li`
  position: relative;
  display: grid;
  grid-template-columns: ${NODE}px 1fr;
  gap: 10px;
  align-items: start;
`

type NodeTone = 'filled' | 'plain' | 'new' | 'removed' | 'add' | 'reef'

interface NodePaints {
  bg: string
  fg: string
}

const NodeRoot = styled.span<{ $tone: NodeTone; $light?: NodePaints; $dark?: NodePaints }>`
  --node: ${p => p.$light?.bg ?? color.bg};
  --node-fg: ${p => p.$light?.fg ?? color.text};
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: ${NODE}px;
  height: ${NODE}px;
  border-radius: 50%;
  background: var(--node);
  color: var(--node-fg);
  font: 800 16px/1 ${font.display};

  html.dark & {
    --node: ${p => p.$dark?.bg ?? color.bg};
    --node-fg: ${p => p.$dark?.fg ?? color.text};
  }

  ${p =>
    p.$tone === 'reef' &&
    css`
      --node: ${paint.sun};
      background: ${paint.sun};
    `}
  ${p =>
    (p.$tone === 'plain' || p.$tone === 'removed' || p.$tone === 'add' || p.$tone === 'new') &&
    css`
      background: ${color.bg};
      border: 4px solid ${p.$tone === 'new' ? paint.coral : color.border};
      color: ${p.$tone === 'plain' ? color.text : color.textSecondary};
    `}
  ${p =>
    p.$tone === 'add' &&
    css`
      border-color: ${color.textSecondary};
    `}
  /* A dashed ring marks a step that is not saved yet. */
  ${p =>
    p.$tone === 'new' &&
    css`
      color: ${color.text};
      &::after {
        content: '';
        position: absolute;
        inset: -9px;
        border: 2px dashed ${paint.coral};
        border-radius: 50%;
      }
    `}
`

/**
 * `number` is shown for every tone except add and reef.
 */
interface StepNodeProps {
  tone: NodeTone
  number?: number
  light?: NodePaints
  dark?: NodePaints
}

export function StepNode({ tone, number, light, dark }: StepNodeProps) {
  return (
    <NodeRoot $tone={tone} $light={light} $dark={dark} aria-hidden="true">
      {tone === 'add' && <IconAdd size={22} />}
      {tone === 'reef' && <CoralBud size={22} />}
      {number}
    </NodeRoot>
  )
}

type CardTone = 'idle' | 'open' | 'removed' | 'deleting' | 'reef'

export const StepCard = styled.div<{ $tone: CardTone }>`
  min-width: 0;
  min-height: ${NODE}px;
  border-radius: ${radius.lg};
  background: ${color.surface};

  ${p =>
    p.$tone === 'open' &&
    css`
      background: ${color.panel};
    `}
  ${p =>
    p.$tone === 'removed' &&
    css`
      background: transparent;
      border: ${border.width} solid ${color.border};
    `}
  ${p =>
    p.$tone === 'reef' &&
    css`
      background: transparent;
      border: ${border.width} solid ${paint.sun};
    `}
`

export const CardHead = styled.div`
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 10px;
  align-items: center;
  min-height: ${NODE}px;
  padding: 8px 10px 8px 14px;
  text-align: left;
`

export const HeadButton = styled(CardHead).attrs({ as: 'button', type: 'button' })`
  width: 100%;
  border: 0;
  border-radius: ${radius.lg};
  background: transparent;
  color: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid ${color.focus};
    outline-offset: 2px;
  }
`

export const StepName = styled.div<{ $struck?: boolean; $danger?: boolean }>`
  font: 800 16px/1.2 ${font.body};
  ${p =>
    p.$danger &&
    css`
      color: ${color.notYet};
    `}
  ${p =>
    p.$struck &&
    css`
      color: ${color.textSecondary};
      text-decoration: line-through;
    `}
`

export const StepWhen = styled.div<{ $danger?: boolean }>`
  font: 600 14px/1.3 ${font.body};
  color: ${p => (p.$danger ? color.notYet : 'inherit')};
  opacity: ${p => (p.$danger ? 1 : 0.8)};
`

export const Count = styled.span<{ $has?: boolean }>`
  padding: 6px 9px;
  border-radius: ${radius.pill};
  background: ${p => (p.$has ? color.water : color.panel)};
  color: ${p => (p.$has ? color.text : color.textSecondary)};
  font: 800 12px/1 ${font.body};
  white-space: nowrap;
`

export function wordsLabel(words: number): string {
  if (words === 0) {
    return '0'
  }
  return words === 1 ? '1 word' : `${words} words`
}

export const CardBody = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  padding: 4px 14px 14px;
`
