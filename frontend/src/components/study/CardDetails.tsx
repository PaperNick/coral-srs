import { useState } from 'react'
import type { Card } from '@shared/types'
import { DetailList, DetailPanel, DetailsToggle } from './Details'

type Kind = 'meaning' | 'reading'

interface CardDetailsProps {
  item: Card
  open: boolean
  onToggle: () => void
  /** The accepted answers the person matched, highlighted with a check. */
  hits?: Partial<Record<Kind, string>>
  /** Plays the word; offered on the reading panel when the item has audio. */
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

/** The Details row under a result and, when open, a panel for each thing the item holds. */
export function CardDetails({ item, open, onToggle, hits, onListen }: CardDetailsProps) {
  const [expanded, setExpanded] = useState<Kind | null>(null)
  const kinds = holds(item)
  if (kinds.length === 0) {
    return null
  }
  const values: Record<Kind, string[]> = { meaning: item.meanings, reading: item.readings }
  return (
    <>
      <DetailsToggle open={open} onToggle={onToggle} hint={kinds.join(' & ')} />
      {open && (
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
      )}
    </>
  )
}
