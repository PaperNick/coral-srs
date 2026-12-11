import styled from 'styled-components'
import type { SrsStageColor } from '@shared/types'
import { bp, color, font, paint, text } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'
import { IconButton } from '../ui/IconButton'
import { IconEdit } from '../ui/icons'
import { Overline } from '../ui/Overline'
import { stageDot } from './stageColors'
import { formatCount } from '../../format'

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
`

const Row = styled.div<{ $cols: number }>`
  display: grid;
  grid-template-columns: repeat(${p => p.$cols}, 1fr) 1.35fr;
  gap: 5px;

  @media ${bp.md} {
    grid-template-columns: repeat(${p => p.$cols}, 1fr);
    gap: 4px;
  }
`

const Bucket = styled.div<{ $zero: boolean; $light: string; $dark: string }>`
  --dot: ${p => p.$light};
  min-width: 0;
  padding: 9px 2px 8px;
  border-radius: 12px;
  background: ${color.panel};
  text-align: center;

  html.dark & {
    --dot: ${p => p.$dark};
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

const Reef = styled.div`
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
  @media ${bp.md} {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 7px 0;

    b {
      display: inline;
      font-size: 15px;
    }
  }
`

/**
 * `interval` is the compact label ("1h", "20d").
 */
export interface BucketSpec {
  id: number | string
  count: number
  label: string
  color?: SrsStageColor
}

/**
 * `reef` is the final Sun bucket with a coral bud.
 */
export interface StepBucketsProps {
  buckets: BucketSpec[]
  reef: number
  deckName: string
  onEdit: () => void
}

/** One bucket per review step (how many words wait at each), then the reef. The pencil opens the step editor. */
export function StepBuckets({ buckets, reef, deckName, onEdit }: StepBucketsProps) {
  return (
    <div>
      <Head>
        <Overline>Review steps</Overline>
        <IconButton size="sm" label={`Edit review steps for ${deckName}`} onClick={onEdit}>
          <IconEdit size={16} />
        </IconButton>
      </Head>
      <Row $cols={Math.max(buckets.length, 1)}>
        {buckets.map(bucket => {
          const dot = stageDot(bucket.color)
          return (
            <Bucket key={bucket.id} $zero={bucket.count === 0} $light={dot.light} $dark={dot.dark}>
              <b>{formatCount(bucket.count, true)}</b>
              <span>{bucket.label}</span>
            </Bucket>
          )
        })}
        <Reef>
          <b>{formatCount(reef)}</b>
          <span>
            <CoralBud size={13} />
            reef
          </span>
        </Reef>
      </Row>
    </div>
  )
}
