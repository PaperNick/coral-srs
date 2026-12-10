import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { font, paint } from '../../styles/tokens'
import { IconDown, IconListen, IconMeaning, IconNext, IconReading } from '../ui/icons'
import { Kbd } from '../ui/Kbd'

const Toggle = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  margin-top: 10px;
  padding: 0 12px;
  border: 0;
  border-radius: 14px;
  background: var(--c-panel);
  color: var(--c-fg);
  font: 700 14.5px/1 ${font.body};
  cursor: pointer;
  --kbd-bg: var(--c-bg);
  --kbd-fg: var(--c-fg);

  svg {
    width: 18px;
    height: 18px;
    opacity: 0.8;
  }
  small {
    font-weight: 600;
    color: var(--c-sub);
  }
  ${Kbd} {
    margin-left: auto;
  }
  ${focusRing}
`

export interface DetailsToggleProps {
  open: boolean
  onToggle: () => void
  /** The small hint after the label, e.g. "meaning & reading". */
  hint?: string
}

/** The "Details" row under a result (`E` toggles). Details hold every meaning and reading. */
export function DetailsToggle({ open, onToggle, hint = 'meaning & reading' }: DetailsToggleProps) {
  return (
    <Toggle type="button" aria-expanded={open} onClick={onToggle}>
      {open ? <IconDown /> : <IconNext />}
      Details <small>{hint}</small>
      <Kbd>E</Kbd>
    </Toggle>
  )
}

export const DetailList = styled.div`
  display: grid;
  gap: 8px;
  margin-top: 12px;
`

const Panel = styled.div<{ $kind: 'meaning' | 'reading' }>`
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: start;
  gap: 12px;
  padding: 12px 14px;
  border: 2px solid transparent;
  border-radius: 16px;
  ${p =>
    p.$kind === 'meaning'
      ? css`
          background: ${paint.shell};
          border-color: var(--neutral-line);
          color: ${paint.ink};
        `
      : css`
          background: ${paint.ink};
          border-color: ${paint.sea};
          color: ${paint.shell};
        `}
`

const Glyph = styled.span<{ $kind: 'meaning' | 'reading' }>`
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin-top: 2px;
  border-radius: 9px;
  background: ${p => (p.$kind === 'meaning' ? paint.ink : paint.foam)};
  color: ${p => (p.$kind === 'meaning' ? paint.shell : paint.ink)};

  svg {
    width: 18px;
    height: 18px;
  }
`

const Label = styled.div`
  font: 800 12px/1 ${font.body};
  letter-spacing: 0.1em;
  text-transform: uppercase;
  opacity: 0.8;
`

const Value = styled.div<{ $kind: 'meaning' | 'reading' }>`
  font: 700 18px/1.25 ${p => (p.$kind === 'reading' ? font.mono : font.body)};
`

const Speak = styled.button`
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 50%;
  background: ${paint.foam};
  color: ${paint.ink};
  cursor: pointer;

  svg {
    width: 18px;
    height: 18px;
  }
  ${focusRing}
`

const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 7px;
`

const Chip = styled.span<{ $kind: 'meaning' | 'reading'; $hit: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 6px 10px;
  border: 2px solid transparent;
  border-radius: 12px;
  font: 700 14.5px/1.3 ${p => (p.$kind === 'reading' ? font.mono : font.body)};
  overflow-wrap: anywhere;
  ${p =>
    p.$kind === 'meaning'
      ? css`
          background: var(--neutral-white);
          border-color: var(--neutral-line);
          color: ${paint.ink};
        `
      : css`
          background: var(--neutral-abyss);
          border-color: ${paint.sea};
          color: ${paint.foam};
        `}
  ${p =>
    p.$hit &&
    css`
      border-color: transparent;
      background: ${p.$kind === 'meaning' ? paint.sea : paint.foam};
      color: ${p.$kind === 'meaning' ? paint.shell : paint.ink};
      &::before {
        content: '✓';
        font-size: 12px;
      }
    `}
`

const MoreButton = styled.button`
  padding: 6px 10px;
  border: 2px solid ${paint.sea};
  border-radius: 12px;
  background: transparent;
  color: ${paint.sea};
  font: 700 14.5px/1.3 ${font.body};
  cursor: pointer;
  ${focusRing}
`

export interface DetailPanelProps {
  kind: 'meaning' | 'reading'
  /** One answer (a plain value) or several (chips). */
  values: string[]
  /** The answer the learner matched, highlighted with a ✓. */
  hit?: string
  /** Show only this many chips and a "+N more" button for the rest. */
  limit?: number
  expanded?: boolean
  onExpand?: () => void
  /** Reading panels get a speaker when the item has audio. */
  onListen?: () => void
}

/** One detail panel. Each keeps its own identity: Meaning on paper, Reading in deep water. */
export function DetailPanel({
  kind,
  values,
  hit,
  limit = 6,
  expanded,
  onExpand,
  onListen,
}: DetailPanelProps) {
  if (values.length === 0) {
    return null
  }
  const Icon = kind === 'meaning' ? IconMeaning : IconReading
  const many = values.length > 1
  const shown = many && !expanded ? values.slice(0, limit) : values
  const hidden = values.length - shown.length
  return (
    <Panel $kind={kind}>
      <Glyph $kind={kind}>
        <Icon />
      </Glyph>
      <div>
        <Label>{kind === 'meaning' ? 'Meaning' : 'Reading'}</Label>
        {many ? (
          <ChipRow>
            {shown.map(value => (
              <Chip key={value} $kind={kind} $hit={value === hit}>
                {value}
              </Chip>
            ))}
            {hidden > 0 && (
              <MoreButton type="button" onClick={onExpand}>
                +{hidden} more
              </MoreButton>
            )}
          </ChipRow>
        ) : (
          <Value $kind={kind}>{values[0]}</Value>
        )}
      </div>
      {onListen ? (
        <Speak type="button" aria-label="Play audio" onClick={onListen}>
          <IconListen />
        </Speak>
      ) : (
        <span />
      )}
    </Panel>
  )
}
