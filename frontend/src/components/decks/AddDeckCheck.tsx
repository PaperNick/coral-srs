import type { ReactNode } from 'react'
import { IconRight } from '../ui'
import { Tick } from './AddDeckDialog.styles'

interface AddDeckCheckProps {
  warn?: boolean
  children: ReactNode
}

export function AddDeckCheck({ warn = false, children }: AddDeckCheckProps) {
  return (
    <li>
      <Tick $warn={warn}>{warn ? '!' : <IconRight aria-hidden="true" />}</Tick>
      <span>{children}</span>
    </li>
  )
}
