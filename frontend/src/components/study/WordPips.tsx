import styled, { css } from 'styled-components'
import { font, paint } from '../../styles/tokens'
import { IconMeaning, IconReading } from '../ui/icons'

/** Where a word stands on one of its two questions. */
export type PipState = 'todo' | 'now' | 'done' | 'missed'

const Row = styled.div`
  display: inline-flex;
  gap: 6px;
  margin-top: 12px;
`

const Pip = styled.span<{ $state: PipState }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 9px 0 7px;
  border: 2px solid transparent;
  border-radius: 99px;
  background: var(--c-panel);
  color: var(--c-sub);
  font: 800 12px/1 ${font.body};
  letter-spacing: 0.06em;
  text-transform: uppercase;

  svg {
    width: 14px;
    height: 14px;
  }
  ${p =>
    p.$state === 'now' &&
    css`
      border-color: ${paint.coral};
      color: var(--c-fg);
    `}
  ${p =>
    p.$state === 'done' &&
    css`
      background: var(--c-tag-bg);
      color: var(--c-tag-fg);
      &::after {
        content: '✓';
      }
    `}
  ${p =>
    p.$state === 'missed' &&
    css`
      background: ${paint.peach};
      color: ${paint.ink};
      &::after {
        content: '↺';
      }
    `}
`

export interface WordPipsProps {
  meaning: PipState
  reading: PipState
}

const PIP_LABEL: Record<PipState, string> = {
  todo: 'not answered',
  now: 'current',
  done: 'done',
  missed: 'not yet',
}

/** This word's two questions: meaning now, reading to come. Smart review only; practice has no word progress. */
export function WordPips({ meaning, reading }: WordPipsProps) {
  return (
    <Row
      role="group"
      aria-label={`This word: meaning ${PIP_LABEL[meaning]}, reading ${PIP_LABEL[reading]}`}
    >
      <Pip $state={meaning}>
        <IconMeaning />
        Meaning
      </Pip>
      <Pip $state={reading}>
        <IconReading />
        Reading
      </Pip>
    </Row>
  )
}
