import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { Rating } from '@shared/fsrs7'
import type { RatingIntervals } from '@shared/types'
import { formatWait } from '../../format'
import { RATING_CHOICES, RATING_LABELS } from '../../ratings'
import type { RatingCount } from '../../ratings'
import { shortcutLabel } from '../../shortcuts'
import { focusRing } from '../../styles/mixins'
import { bp, font, paint } from '../../styles/tokens'
import { IconNotYet, IconRight } from '../ui/icons'
import { Kbd } from '../ui/Kbd'
import type { StudyVariant } from './StudyCard'

const Caption = styled.div`
  margin: 14px 2px 8px;
  color: var(--c-sub, currentColor);
  font: 800 11.5px/1 ${font.body};
  letter-spacing: 0.1em;
  text-transform: uppercase;
`

const Row = styled.div<{ $count: RatingCount }>`
  display: grid;
  grid-template-columns: repeat(${p => p.$count}, 1fr);
  gap: 8px;

  @media ${bp.sm} {
    gap: 6px;
  }
`

type RatingKey = 'notYet' | 'hard' | 'gotIt' | 'easy'

const RATING_KEYS: Record<Rating, RatingKey> = {
  [Rating.NotYet]: 'notYet',
  [Rating.Hard]: 'hard',
  [Rating.GotIt]: 'gotIt',
  [Rating.Easy]: 'easy',
}

const SIMPLE_ICONS: Partial<Record<Rating, ReactNode>> = {
  [Rating.NotYet]: <IconNotYet />,
  [Rating.GotIt]: <IconRight />,
}

/**
 * A ramp from a peach outline to an Ink fill: the more you recalled, the heavier the button. The
 * reading card is dark, so its buttons use that card's own paints.
 */
const tone = (key: RatingKey, variant: StudyVariant) => {
  const reading = variant === 'reading'
  switch (key) {
    case 'notYet':
      return css`
        background: ${reading ? 'transparent' : '#fff'};
        color: ${reading ? paint.peach : paint.clay};
        box-shadow: inset 0 0 0 3px ${paint.peach};
      `
    case 'hard':
      return css`
        background: ${reading ? 'transparent' : '#fff'};
        color: ${reading ? paint.foam : paint.ink};
        box-shadow: inset 0 0 0 3px ${reading ? paint.foam : paint.sea};
      `
    case 'gotIt':
      return css`
        background: ${reading ? paint.foam : paint.sea};
        color: ${reading ? paint.ink : paint.shell};
      `
    case 'easy':
      return css`
        background: ${reading ? paint.shell : paint.ink};
        color: ${reading ? paint.ink : paint.shell};
      `
  }
}

const Btn = styled.button<{ $key: RatingKey; $variant: StudyVariant }>`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 80px;
  padding: 10px 4px 8px;
  border: 0;
  border-radius: 16px;
  font: 800 17px/1 ${font.body};
  white-space: nowrap;
  cursor: pointer;
  --kbd-bg: color-mix(in srgb, currentColor 16%, transparent);
  --kbd-fg: currentColor;
  ${p => tone(p.$key, p.$variant)}

  &:disabled {
    cursor: default;
    opacity: 0.45;
  }
  &[aria-pressed='true'] {
    opacity: 1;
    outline: 3px solid ${paint.coral};
    outline-offset: 2px;
  }
  ${Kbd} {
    position: absolute;
    top: 6px;
    right: 6px;
    min-width: 18px;
    height: 18px;
    padding: 0 4px;
    border: 0;
    font-size: 11px;
  }
  @media ${bp.sm} {
    min-height: 72px;
    gap: 7px;
    font-size: 15px;

    ${Kbd} {
      display: none;
    }
  }
  ${focusRing}
`

const Name = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;

  svg {
    width: 20px;
    height: 20px;
  }
`

const When = styled.span`
  font: 700 13px/1 ${font.mono};
  opacity: 0.9;

  @media ${bp.sm} {
    font-size: 12px;
  }
`

/**
 * `chosen` locks the row after a rating and keeps the chosen button bright.
 */
export interface RatingButtonsProps {
  variant: StudyVariant
  count: RatingCount
  next: RatingIntervals
  onRate: (rating: Rating) => void
  chosen?: Rating
}

/**
 * Check yourself: Not yet and Got it (keys 1 and 2), or also Hard and Easy (keys 1 to 4), each
 * saying when the word comes back.
 */
export function RatingButtons({ variant, count, next, onRate, chosen }: RatingButtonsProps) {
  const locked = chosen !== undefined
  const simple = count === 2
  return (
    <>
      <Caption>Next review in</Caption>
      <Row $count={count}>
        {RATING_CHOICES[count].map(({ rating, shortcut }) => {
          const label = RATING_LABELS[rating]
          const when = formatWait(next[rating])
          const icon = simple ? SIMPLE_ICONS[rating] : undefined
          return (
            <Btn
              key={rating}
              type="button"
              $key={RATING_KEYS[rating]}
              $variant={variant}
              disabled={locked}
              aria-pressed={chosen === rating}
              aria-label={`${label}, next review in ${when}`}
              onClick={() => onRate(rating)}
            >
              <Kbd>{shortcutLabel(shortcut)}</Kbd>
              <Name>
                {icon}
                {label}
              </Name>
              <When>{when}</When>
            </Btn>
          )
        })}
      </Row>
    </>
  )
}
