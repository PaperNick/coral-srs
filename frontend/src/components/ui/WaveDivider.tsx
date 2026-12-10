import type { CSSProperties } from 'react'
import styled from 'styled-components'
import { driftLoop } from '../../styles/motion'
import { color } from '../../styles/tokens'

/**
 * `depth` picks the wavelength (deeper is calmer); `tone` is water or panel.
 */
export interface WaveDividerProps {
  depth?: number
  tone?: 'water' | 'panel'
}

const Root = styled.div<{ $tone: 'water' | 'panel' }>`
  position: relative;
  height: var(--wave-height);
  margin-top: 30px;
  overflow: hidden;
  color: ${p => (p.$tone === 'panel' ? color.panel : color.water)};

  i {
    position: absolute;
    inset: 0 auto 0 0;
    width: calc(100% + var(--wave-len, 160px));
    background: currentColor;
    -webkit-mask: var(--wave-shape) 0 0 / var(--wave-len, 160px) 100% repeat-x;
    mask: var(--wave-shape) 0 0 / var(--wave-len, 160px) 100% repeat-x;
    ${driftLoop}
  }
`

/** A flat band with a wavy edge that drifts slowly. Decorative; never a gradient. */
export function WaveDivider({ depth = 0, tone = 'water' }: WaveDividerProps) {
  const style = { '--wave-len': `${150 + depth * 70}px` } as CSSProperties
  return (
    <Root $tone={tone} style={style} aria-hidden="true">
      <i />
    </Root>
  )
}
