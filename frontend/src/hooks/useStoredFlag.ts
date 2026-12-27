import { useCallback, useState } from 'react'

/** Read/write a boolean flag persisted in localStorage as 'on'/'off'. */
export function useStoredFlag(
  key: string,
  defaultValue = false
): [boolean, (next: boolean) => void] {
  const [value, setValue] = useState(() => {
    const stored = window.localStorage.getItem(key)
    if (stored === null) {
      return defaultValue
    }
    return stored === 'on'
  })

  const set = useCallback(
    (next: boolean) => {
      window.localStorage.setItem(key, next ? 'on' : 'off')
      setValue(next)
    },
    [key]
  )

  return [value, set]
}
