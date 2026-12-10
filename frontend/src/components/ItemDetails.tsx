import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { itemAudioSrc, playItemAudio } from '../audio'
import { SHORTCUTS, isShortcut } from '../shortcuts'
import type { Card } from '@shared/types'

interface ItemDetailsProps {
  item: Card
  defaultOpen?: string[] | string | null
}

/**
 * Render the collapsible "Meaning" and "Reading" detail panels for an item, and
 * sync their open state (both expandable via the shortcut).
 */
export function ItemDetails({ item, defaultOpen = null }: ItemDetailsProps) {
  const [open, setOpen] = useState<Set<string>>(() => {
    const panels = Array.isArray(defaultOpen) ? defaultOpen : defaultOpen ? [defaultOpen] : []
    return new Set(panels)
  })
  const audio = itemAudioSrc(item)

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!isShortcut(event, SHORTCUTS.expandDetails)) {
        return
      }
      setOpen(
        new Set(
          ['meaning', 'reading'].filter(panel => panel === 'reading' || item.meanings.length > 0)
        )
      )
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [item])

  const toggle = (panel: string) => {
    setOpen(previous => {
      const next = new Set(previous)
      if (next.has(panel)) {
        next.delete(panel)
      } else {
        next.add(panel)
      }
      return next
    })
  }

  return (
    <div className="details">
      {item.meanings.length > 0 && (
        <div className={`detail-row ${open.has('meaning') ? 'open' : ''}`}>
          <div className="detail-head" onClick={() => toggle('meaning')}>
            <span className="chev">›</span>
            <span>Meaning</span>
          </div>
          {open.has('meaning') && (
            <div className="detail-body">
              {item.meanings.map(meaning => (
                <div key={meaning} className="meaning-text">
                  {meaning}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={`detail-row ${open.has('reading') ? 'open' : ''}`}>
        <div className="detail-head" onClick={() => toggle('reading')}>
          <span className="chev">›</span>
          <span>Reading</span>
        </div>
        {open.has('reading') && (
          <div className="detail-body">
            {item.readings.map(reading => (
              <div key={reading} className="reading-item">
                {audio && (
                  <button
                    className="speak-btn"
                    type="button"
                    aria-label="Play audio"
                    onClick={() => playItemAudio(item)}
                  >
                    <Volume2 size={18} />
                  </button>
                )}
                <span className="reading-text">{reading}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
