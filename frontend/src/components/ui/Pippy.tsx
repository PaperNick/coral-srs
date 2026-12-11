import type { CSSProperties } from 'react'
import styled from 'styled-components'
import { popIn } from '../../styles/motion'

const Img = styled.img`
  display: block;
  flex: none;
  height: auto;
  ${popIn}
`

/** Pose names match `pippy-<name>.svg`; a pose arrives with the first screen that uses it. */
export type PippyPose =
  'wave' | 'curious' | 'happy' | 'anchor' | 'study' | 'wink' | 'wow' | 'sleepy' | 'oops' | 'bud'

const files = import.meta.glob('../../assets/brand/pippy*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

function poseUrl(pose: PippyPose): string {
  return files[`../../assets/brand/pippy-${pose}.svg`]
}

/**
 * `size` is width in px; `alt` is empty by default so decorative Pippy is skipped by screen readers.
 */
export interface PippyProps {
  pose: PippyPose
  size?: number
  label?: string
  className?: string
  style?: CSSProperties
}

/**
 * Pippy the octopus. One illustration per screen, at the edges, never over the
 * answer. Changing `pose` plays a small pop; Pippy is never sad or nagging.
 */
export function Pippy({ pose, size, label = '', className, style }: PippyProps) {
  return (
    <Img
      key={pose}
      className={className}
      src={poseUrl(pose)}
      alt={label}
      aria-hidden={label ? undefined : true}
      style={size ? { width: size, ...style } : style}
    />
  )
}
