import { useRef } from 'react'
import type { KeyboardEvent } from 'react'

/** Roving tabindex plus arrow, Home and End keys for a radio group. */
export function useRadioGroup<T>(values: readonly T[], value: T, onChange: (value: T) => void) {
  const ref = useRef<HTMLDivElement>(null)
  const selected = values.includes(value) ? value : values[0]

  const move = (index: number) => {
    onChange(values[index])
    ref.current?.querySelectorAll<HTMLElement>('[role="radio"]')[index]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (values.length === 0) {
      return
    }
    const current = Math.max(0, values.indexOf(value))
    let next = current
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = (current + 1) % values.length
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        next = (current - 1 + values.length) % values.length
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = values.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    move(next)
  }

  return {
    ref,
    onKeyDown,
    tabIndex: (option: T) => (option === selected ? 0 : -1),
  }
}
