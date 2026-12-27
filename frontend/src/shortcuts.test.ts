import { afterEach, describe, expect, it, vi } from 'vitest'
import { SHORTCUTS, isShortcut, shortcutLabel } from './shortcuts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('isShortcut', () => {
  it('matches keys case-insensitively', () => {
    expect(isShortcut({ key: 'P' }, 'p')).toBe(true)
    expect(isShortcut({ key: 'Enter' }, 'Enter')).toBe(true)
    expect(isShortcut({ key: ' ' }, ' ')).toBe(true)
  })

  it('rejects non-matching keys', () => {
    expect(isShortcut({ key: 'x' }, 'p')).toBe(false)
    expect(isShortcut({ key: 'Enter' }, 'Escape')).toBe(false)
  })
})

describe('shortcutLabel', () => {
  it('writes letters as key caps', () => {
    expect(shortcutLabel('j')).toBe('J')
    expect(shortcutLabel('1')).toBe('1')
  })

  it('names special keys', () => {
    expect(shortcutLabel(' ')).toBe('Space')
    expect(shortcutLabel('space')).toBe('Space')
    expect(shortcutLabel('Spacebar')).toBe('Space')
    expect(shortcutLabel('Enter')).toBe('Enter')
    expect(shortcutLabel('enter')).toBe('Enter')
  })
})

describe('SHORTCUTS', () => {
  it('undoes with z unless overridden', () => {
    expect(SHORTCUTS.undo).toBe('z')
  })

  it('lowercases an env override', async () => {
    vi.stubEnv('VITE_KEY_PLAY_AUDIO', 'J')
    vi.resetModules()

    const { SHORTCUTS: reloaded } = await import('./shortcuts')

    expect(reloaded.playAudio).toBe('j')
  })

  it('falls back to the default when the override is empty', async () => {
    vi.stubEnv('VITE_KEY_PLAY_AUDIO', '')
    vi.resetModules()

    const { SHORTCUTS: reloaded } = await import('./shortcuts')

    expect(reloaded.playAudio).toBe('p')
  })

  it('uses separate two-button and four-button rating defaults', () => {
    expect([SHORTCUTS.twoButtonNotYet, SHORTCUTS.twoButtonGotIt]).toEqual(['1', '2'])
    expect([
      SHORTCUTS.fourButtonNotYet,
      SHORTCUTS.fourButtonHard,
      SHORTCUTS.fourButtonGotIt,
      SHORTCUTS.fourButtonEasy,
    ]).toEqual(['1', '2', '3', '4'])
  })

  it('overrides two-button and four-button shortcuts independently', async () => {
    vi.stubEnv('VITE_KEY_TWO_BUTTON_NOT_YET', 'A')
    vi.stubEnv('VITE_KEY_FOUR_BUTTON_GOT_IT', 'G')
    vi.resetModules()

    const { SHORTCUTS: reloaded } = await import('./shortcuts')

    expect(reloaded.twoButtonNotYet).toBe('a')
    expect(reloaded.fourButtonGotIt).toBe('g')
  })

  it('pins the hard-coded action keys', () => {
    expect(SHORTCUTS.submit).toBe('Enter')
    expect(SHORTCUTS.reveal).toBe('Enter')
    expect(SHORTCUTS.next).toBe('Enter')
  })
})
