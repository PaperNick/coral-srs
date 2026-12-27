/**
 * Centralized keyboard shortcuts for the app.
 *
 * Every shortcut can be overridden with a Vite env var (must be VITE_-prefixed to be exposed to the client), e.g.:
 *   VITE_KEY_PLAY_AUDIO=space   (or "Spacebar")
 *   VITE_KEY_EXPAND_DETAILS=x
 *
 * Keys are matched case-insensitively against event.key, so values like 'p', 'P', 'Enter', ' ' (space) all work.
 */

const env = (import.meta.env || {}) as Record<string, string | undefined>

/** Resolve a shortcut value from a VITE_ env variable, falling back to a default. */
function key(name: string, fallback: string): string {
  return String(env['VITE_KEY_' + name] || fallback).toLowerCase()
}

/**
 * @property knowThis - A new card in a lesson that the person already knows.
 * @property revealAlt - Space also shows the answer on a Check yourself card.
 */
export const SHORTCUTS = {
  playAudio: key('PLAY_AUDIO', 'p'),
  expandDetails: key('EXPAND_DETAILS', 'e'),
  twoButtonNotYet: key('TWO_BUTTON_NOT_YET', '1'),
  twoButtonGotIt: key('TWO_BUTTON_GOT_IT', '2'),
  fourButtonNotYet: key('FOUR_BUTTON_NOT_YET', '1'),
  fourButtonHard: key('FOUR_BUTTON_HARD', '2'),
  fourButtonGotIt: key('FOUR_BUTTON_GOT_IT', '3'),
  fourButtonEasy: key('FOUR_BUTTON_EASY', '4'),
  undo: key('UNDO', 'z'),
  knowThis: key('KNOW_THIS', 'k'),
  submit: 'Enter',
  reveal: 'Enter',
  revealAlt: ' ',
  next: 'Enter',
} as const

/** Whether a keyboard event matches the given shortcut (case-insensitive). */
export function isShortcut(event: { key: string }, shortcut: string): boolean {
  return String(event.key).toLowerCase() === shortcut.toLowerCase()
}

/** How a key is written on a key cap: "P", "Space", "Enter", "1". */
export function shortcutLabel(shortcut: string): string {
  const name = shortcut.toLowerCase()
  if (name === ' ' || name === 'space' || name === 'spacebar') {
    return 'Space'
  }
  if (name === 'enter') {
    return 'Enter'
  }
  return shortcut.length === 1 ? shortcut.toUpperCase() : shortcut
}
