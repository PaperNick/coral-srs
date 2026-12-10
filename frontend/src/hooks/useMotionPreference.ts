import { useCallback, useEffect, useState } from 'react'

const MOTION_KEY = 'coral-motion'
const QUERY = '(prefers-reduced-motion: reduce)'

type Saved = 'reduced' | 'full' | null

function readSaved(): Saved {
  const value = window.localStorage.getItem(MOTION_KEY)
  return value === 'reduced' || value === 'full' ? value : null
}

/**
 * Follows the system's reduce-motion setting until the person chooses. The choice is saved and
 * set as `<html data-motion>`, which tokens.css turns into the global switch.
 */
export function useMotionPreference(): {
  reduced: boolean
  setReduced: (reduced: boolean) => void
} {
  const [saved, setSaved] = useState<Saved>(readSaved)
  const [system, setSystem] = useState(() => window.matchMedia(QUERY).matches)

  useEffect(() => {
    const query = window.matchMedia(QUERY)
    const onChange = () => setSystem(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (saved) {
      document.documentElement.dataset.motion = saved
    } else {
      delete document.documentElement.dataset.motion
    }
  }, [saved])

  const setReduced = useCallback((reduced: boolean) => {
    const next: Saved = reduced ? 'reduced' : 'full'
    window.localStorage.setItem(MOTION_KEY, next)
    setSaved(next)
  }, [])

  return { reduced: saved ? saved === 'reduced' : system, setReduced }
}
