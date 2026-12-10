import type { CSSProperties } from 'react'
import styled from 'styled-components'
import coralBud from '../../assets/brand/coral-bud.svg'
import coralBudEmpty from '../../assets/brand/coral-bud-empty.svg'
import { growIn } from '../../styles/motion'

/**
 * `empty` is the unfilled bud; `size` is px height; `grow` plays once; `index` staggers several buds.
 */
export interface CoralBudProps {
  empty?: boolean
  size?: number
  grow?: boolean
  index?: number
}

const Img = styled.img<{ $grow: boolean }>`
  display: inline-block;
  flex: none;
  height: 18px;
  ${p => p.$grow && growIn}
`

/** One coral bud: the brand's unit of progress and the signature of a reef word. */
export function CoralBud({ empty = false, size, grow = false, index }: CoralBudProps) {
  const style: CSSProperties & { '--i'?: number } = {}
  if (size) {
    style.height = size
  }
  if (index != null) {
    style['--i'] = index
  }
  return (
    <Img
      src={empty ? coralBudEmpty : coralBud}
      alt=""
      aria-hidden="true"
      $grow={grow}
      style={style}
    />
  )
}
