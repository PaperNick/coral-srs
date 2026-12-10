import { useEffect, useState } from 'react'
import styled from 'styled-components'
import { color, dur, ease, paint } from '../../styles/tokens'

export type SegmentTone = 'reef' | 'learn' | 'done'

/**
 * `share` is 0 to 100.
 */
export interface ProgressSegment {
  tone: SegmentTone
  value: number
}

/**
 * `remember` remembers the last value per deck so a fresh bar grows from it;
 * `onPanel` keeps the track readable on a panel.
 */
export interface ProgressBarProps {
  segments: ProgressSegment[]
  size?: 'sm' | 'md' | 'lg'
  onSurface?: boolean
  growKey?: string
}

const TONES: Record<SegmentTone, string> = {
  reef: paint.sun,
  learn: paint.coral,
  done: color.correct,
}

const Track = styled.span<{ $size: 'sm' | 'md' | 'lg'; $onSurface: boolean }>`
  display: flex;
  height: ${p => (p.$size === 'lg' ? '16px' : p.$size === 'sm' ? '8px' : '14px')};
  border-radius: 8px;
  overflow: hidden;
  background: ${p => (p.$onSurface ? color.panel : color.surface)};
`

const Segment = styled.i<{ $tone: SegmentTone }>`
  display: block;
  height: 100%;
  background: ${p => TONES[p.$tone]};
  transition: width ${dur.celebration} ${ease.out};
`

const lastShown = new Map<string, number[]>()

/** Flat segmented bar. Tones: reef = Sun, learn = Coral, done = correct. */
export function ProgressBar({
  segments,
  size = 'md',
  onSurface = false,
  growKey,
}: ProgressBarProps) {
  const target = segments.map(segment => Math.max(0, Math.min(100, segment.value)))
  const targetKey = target.join(',')
  const [shown, setShown] = useState<number[]>(() =>
    growKey ? (lastShown.get(growKey) ?? target.map(() => 0)) : target
  )

  useEffect(() => {
    // Two frames: let the starting widths paint first, so the change is animated.
    let second = 0
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setShown(targetKey.split(',').map(Number)))
    })
    if (growKey) {
      lastShown.set(growKey, targetKey.split(',').map(Number))
    }
    return () => {
      cancelAnimationFrame(first)
      cancelAnimationFrame(second)
    }
  }, [targetKey, growKey])

  return (
    <Track $size={size} $onSurface={onSurface} aria-hidden="true">
      {segments.map((segment, index) => (
        <Segment
          key={`${segment.tone}-${index}`}
          $tone={segment.tone}
          style={{ width: `${shown[index] ?? 0}%` }}
        />
      ))}
    </Track>
  )
}
