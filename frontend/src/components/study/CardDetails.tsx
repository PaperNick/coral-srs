import { useState } from 'react'
import type { Card } from '@shared/types'
import { DetailList, DetailPanel, DetailsToggle } from './Details'

type Kind = 'meaning' | 'reading'

/**
 * `hits` maps each question type to the accepted answer the person gave.
 */
interface CardDetailsProps {
  item: Card
  open: boolean
  onToggle: () => void
  hits?: Partial<Record<Kind, string>>
  onListen?: () => void
}

/** What an item holds, for the toggle's hint: "meaning & reading", "reading". */
function holds(item: Card): Kind[] {
  const kinds: Kind[] = []
  if (item.meanings.length) {
    kinds.push('meaning')
  }
  if (item.readings.length) {
    kinds.push('reading')
  }
  return kinds
}

/**
 * `first` is the panel to list first: the one the step was about.
 */
interface DetailPanelsProps {
  item: Card
  first?: Kind
  hits?: Partial<Record<Kind, string>>
  onListen?: () => void
}

/** A panel for each thing the item holds: Meaning on paper, Reading in deep water. */
export function DetailPanels({ item, first = 'meaning', hits, onListen }: DetailPanelsProps) {
  const [expanded, setExpanded] = useState<Kind | null>(null)
  const kinds = holds(item).sort((a, b) => Number(b === first) - Number(a === first))
  if (kinds.length === 0) {
    return null
  }
  const values: Record<Kind, string[]> = { meaning: item.meanings, reading: item.readings }
  return (
    <DetailList>
      {kinds.map(kind => (
        <DetailPanel
          key={kind}
          kind={kind}
          values={values[kind]}
          hit={hits?.[kind]}
          expanded={expanded === kind}
          onExpand={() => setExpanded(kind)}
          onListen={kind === 'reading' ? onListen : undefined}
        />
      ))}
    </DetailList>
  )
}

/** The Details row under a result and, when open, the panels. */
export function CardDetails({ item, open, onToggle, hits, onListen }: CardDetailsProps) {
  const kinds = holds(item)
  if (kinds.length === 0) {
    return null
  }
  return (
    <>
      <DetailsToggle open={open} onToggle={onToggle} hint={kinds.join(' & ')} />
      {open && <DetailPanels item={item} hits={hits} onListen={onListen} />}
    </>
  )
}
