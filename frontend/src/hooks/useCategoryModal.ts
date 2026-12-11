import { useLayoutEffect, useRef, useState } from 'react'

/**
 * State for a modal that lists category cards and opens each one in place: the current view,
 * the home view's height (so other views do not resize the modal), and focus returning to the
 * card that was opened.
 */
export function useCategoryModal<View extends string>(home: View) {
  const [view, setView] = useState<View>(home)
  const wrapRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const lastOpened = useRef<string | null>(null)
  const [homeHeight, setHomeHeight] = useState<number | undefined>()

  // No dependency list: the home content mounts when the modal opens, after this hook ran.
  useLayoutEffect(() => {
    if (view === home && wrapRef.current) {
      setHomeHeight(wrapRef.current.offsetHeight)
    }
  })

  useLayoutEffect(() => {
    if (view === home && lastOpened.current) {
      cardRefs.current[lastOpened.current]?.focus()
    }
  }, [home, view])

  const open = (next: View) => {
    lastOpened.current = next
    setView(next)
  }

  const goHome = () => setView(home)

  const close = () => {
    lastOpened.current = null
    setView(home)
  }

  const registerCard = (key: string) => (element: HTMLButtonElement | null) => {
    cardRefs.current[key] = element
  }

  return { view, wrapRef, homeHeight, open, goHome, close, registerCard }
}
