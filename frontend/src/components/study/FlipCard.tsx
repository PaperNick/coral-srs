import type { ReactNode } from 'react'
import styled from 'styled-components'
import { dur, ease } from '../../styles/tokens'

/* Both faces share one grid cell, so the card is as tall as the taller face. */
const Inner = styled.div<{ $flipped: boolean }>`
  display: grid;
  transform-style: preserve-3d;
  transform: rotateY(${p => (p.$flipped ? '180deg' : '0deg')});
  transition: transform ${dur.slow} ${ease.out};
`

const Side = styled.div<{ $back?: boolean }>`
  grid-area: 1 / 1;
  min-width: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  ${p => p.$back && 'transform: rotateY(180deg);'}
`

/**
 * `front` is the question card and `back` the answer card, both complete `StudyCard`s.
 */
export interface FlipCardProps {
  flipped: boolean
  front: ReactNode
  back: ReactNode
}

/**
 * Turns a card over to show its answer (Check yourself: Show answer flips the card).
 * One flat turn around the vertical axis (no perspective, so mid-turn is the squashed
 * card) in the slow motion token; with Calm motion the duration collapses and the answer
 * simply appears. The face that is turned away is hidden from assistive tech and from
 * keyboard focus.
 */
export function FlipCard({ flipped, front, back }: FlipCardProps) {
  const hide = (hidden: boolean) =>
    ({ 'aria-hidden': hidden || undefined, inert: hidden ? '' : undefined }) as object
  return (
    <Inner $flipped={flipped}>
      <Side {...hide(flipped)}>{front}</Side>
      <Side $back {...hide(!flipped)}>
        {back}
      </Side>
    </Inner>
  )
}
