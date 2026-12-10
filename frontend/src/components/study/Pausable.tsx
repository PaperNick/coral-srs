import type { ReactNode } from 'react'
import { ShortcutsSuspended } from '../../hooks/useShortcut'

/**
 * Keeps a card mounted, so a pause loses nothing, but invisible, unreachable and silent
 * (its shortcuts stop too) while the session is paused.
 */
export function Pausable({ paused, children }: { paused: boolean; children: ReactNode }) {
  const inert = paused ? ({ inert: '' } as object) : {}
  return (
    <ShortcutsSuspended.Provider value={paused}>
      <div hidden={paused} {...inert}>
        {children}
      </div>
    </ShortcutsSuspended.Provider>
  )
}
