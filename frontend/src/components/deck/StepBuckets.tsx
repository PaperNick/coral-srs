import { useEffect, useRef, useState } from 'react'
import styled, { css } from 'styled-components'
import type { SrsStageColor } from '@shared/types'
import { formatCount } from '../../format'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { focusRing } from '../../styles/mixins'
import { bp, color, font, paint, text } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'
import { IconButton } from '../ui/IconButton'
import { IconEdit } from '../ui/icons'
import { Overline } from '../ui/Overline'
import { balancedColumns, bucketDensity, moreBucketLabel, splitBuckets } from './bucketLayout'
import { stageDot } from './stageColors'

/** Expanded grid column caps: 7 on a desktop card, 5 on a phone. */
const MAX_COLUMNS = 7
const MAX_COLUMNS_PHONE = 5

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
`

const Row = styled.div<{
  $cols: number
  $open: boolean
  $openCols: number
  $openColsPhone: number
}>`
  display: grid;
  grid-template-columns: ${p =>
    p.$open ? `repeat(${p.$openCols}, 1fr)` : `repeat(${p.$cols}, 1fr) 1.35fr`};
  gap: 5px;

  @media ${bp.md} {
    grid-template-columns: repeat(${p => (p.$open ? p.$openColsPhone : p.$cols)}, 1fr);
    gap: 4px;
  }
`

const Actions = styled.div`
  display: flex;
  gap: 4px;
  align-items: center;
`

const Fewer = styled.button`
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 99px;
  background: ${color.panel};
  color: ${color.text};
  font: 800 13px/1 ${font.body};
  cursor: pointer;
  ${focusRing}
`

/** Few steps get wide cells so the card does not look empty; phones stay compact. */
const roomyCell = css`
  @media not ${bp.md} {
    padding: 14px 6px 12px;
    border-radius: 16px;

    b {
      margin-bottom: 4px;
      font-size: 26px;
    }
    span {
      gap: 6px;
      font-size: 13px;
    }
  }
`

const roomyBucket = css`
  ${roomyCell}
  @media not ${bp.md} {
    span::before {
      width: 9px;
      height: 9px;
    }
  }
`

const Bucket = styled.div<{
  $zero: boolean
  $dot?: { light: string; dark: string }
  $roomy?: boolean
}>`
  --dot: ${p => p.$dot?.light ?? 'transparent'};
  min-width: 0;
  padding: 9px 2px 8px;
  border-radius: 12px;
  background: ${color.panel};
  color: ${color.text};
  text-align: center;
  container-type: inline-size;

  /* a 320px phone cell shrinks its number so "169k" keeps room on both sides */
  @container (max-width: 31px) {
    b {
      font-size: 13px;
    }
  }
  &:is(button) {
    padding-inline: 6px;
    @media ${bp.md} {
      padding-inline: 2px;
    }
    border: 0;
    font: inherit;
    cursor: pointer;
    ${focusRing}
  }
  html.dark & {
    --dot: ${p => p.$dot?.dark ?? 'transparent'};
  }
  b {
    display: block;
    font: ${p => (p.$zero ? 700 : 800)} 17px/1 ${font.display};
    ${p => p.$zero && `color: ${color.textSecondary};`}
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font: 600 ${text.overline} / 1 ${font.mono};
    color: ${color.textSecondary};
  }
  span::before {
    content: '';
    flex: none;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--dot);
  }
  ${p => p.$roomy && roomyBucket}
  @media ${bp.md} {
    padding: 7px 0 6px;
    border-radius: 9px;
    b {
      font-size: 15px;
    }
    /* the smallest text in the app: dense numeric labels only */
    span {
      gap: 2px;
      font-size: 12px;
    }
    span::before {
      width: 5px;
      height: 5px;
    }
  }
`

/** The reef as a slim bar under the row on a phone, and under every step when expanded. */
const reefBar = css`
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 0;

  b {
    display: inline;
    margin: 0;
    font-size: 17px;
  }
`

/** The "+N more" label has no step dot and uses the narrower body font. */
const MoreLabel = styled.span<{ $zero: boolean }>`
  && {
    display: inline-flex;
    justify-content: center;
    color: ${p => (p.$zero ? color.textSecondary : color.text)};
    font: 800 12px/1 ${font.body};
    white-space: nowrap;
  }
  &&::before {
    display: none;
  }
  @media ${bp.md} {
    && {
      font-size: 11px;
    }
  }
`

/** "more" only when the cell can hold "+22 more" with room on both sides. */
const MoreWord = styled.small`
  font: inherit;

  @container (max-width: 58px) {
    display: none;
  }
`

const Reef = styled.div<{ $roomy: boolean; $open: boolean }>`
  min-width: 0;
  padding: 9px 2px 8px;
  border-radius: 12px;
  background: ${paint.sun};
  color: ${paint.ink};
  text-align: center;

  b {
    display: block;
    font: 800 17px/1 ${font.display};
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font: 800 ${text.overline} / 1 ${font.body};
  }
  ${p => p.$roomy && roomyCell}
  ${p => p.$open && reefBar}
  @media ${bp.md} {
    ${reefBar}
    padding: 7px 0;

    b {
      font-size: 15px;
    }
  }
`

/**
 * `label` is the compact interval ("1h", "20d"); `longLabel` is the same in words ("1 hour"), shown
 * on the wide cells of a deck with few steps.
 */
export interface BucketSpec {
  id: number | string
  count: number
  label: string
  longLabel?: string
  color?: SrsStageColor
}

export interface StepBucketsProps {
  buckets: BucketSpec[]
  reef: number
  deckName: string
  onEdit: () => void
}

/** One bucket per review step, then the reef; the pencil opens the step editor. */
export function StepBuckets({ buckets, reef, deckName, onEdit }: StepBucketsProps) {
  const [expanded, setExpanded] = useState(false)
  const phone = useMediaQuery(bp.md)
  const moreRef = useRef<HTMLButtonElement>(null)
  const fewerRef = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)

  const roomy = bucketDensity(buckets.length) === 'roomy'
  const longLabels = roomy && !phone
  const { shown, hidden, hiddenWords, collapsible } = splitBuckets(buckets, expanded)
  const open = collapsible && expanded

  // The pressed button unmounts, so focus moves to the one that replaced it.
  useEffect(() => {
    if (!moveFocus.current) {
      return
    }
    moveFocus.current = false
    const target = expanded ? fewerRef.current : moreRef.current
    target?.focus()
  }, [expanded])

  const toggle = (next: boolean) => {
    moveFocus.current = true
    setExpanded(next)
  }

  return (
    <div>
      <Head>
        <Overline>Review steps</Overline>
        <Actions>
          {open && (
            <Fewer ref={fewerRef} type="button" aria-expanded onClick={() => toggle(false)}>
              Show fewer
            </Fewer>
          )}
          <IconButton size="sm" label={`Edit review steps for ${deckName}`} onClick={onEdit}>
            <IconEdit size={16} />
          </IconButton>
        </Actions>
      </Head>
      <Row
        $cols={Math.max(shown.length + (hidden.length > 0 ? 1 : 0), 1)}
        $open={open}
        $openCols={balancedColumns(buckets.length, MAX_COLUMNS)}
        $openColsPhone={balancedColumns(buckets.length, MAX_COLUMNS_PHONE)}
      >
        {shown.map(bucket => {
          const dot = stageDot(bucket.color)
          const label = longLabels ? (bucket.longLabel ?? bucket.label) : bucket.label
          return (
            <Bucket key={bucket.id} $zero={bucket.count === 0} $roomy={roomy} $dot={dot}>
              <b>{formatCount(bucket.count, true)}</b>
              <span>{label}</span>
            </Bucket>
          )
        })}
        {hidden.length > 0 && (
          <Bucket
            as="button"
            ref={moreRef}
            type="button"
            aria-expanded={false}
            aria-label={moreBucketLabel(buckets.length, hidden.length, hiddenWords)}
            $zero={hiddenWords === 0}
            onClick={() => toggle(true)}
          >
            <b>{formatCount(hiddenWords, true)}</b>
            <MoreLabel $zero={hiddenWords === 0}>
              +{hidden.length}
              {hidden.length < 100 && <MoreWord>more</MoreWord>}
            </MoreLabel>
          </Bucket>
        )}
        <Reef $roomy={roomy} $open={open}>
          <b>{formatCount(reef)}</b>
          <span>
            <CoralBud size={longLabels ? 17 : 13} />
            reef
          </span>
        </Reef>
      </Row>
    </div>
  )
}
