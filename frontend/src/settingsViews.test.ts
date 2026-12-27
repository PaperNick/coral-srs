import { describe, expect, it } from 'vitest'
import { settingsSummaries } from './settingsViews'
import type { SettingsValues } from './settingsViews'

const base: SettingsValues = {
  theme: 'system',
  reduceMotion: false,
  autoplayLesson: true,
  autoplayReview: true,
  markCorrect: false,
  ratingButtons: 2,
  sessionLength: { on: true, amount: 50 },
  sessionTimer: { on: false, amount: 5, unit: 'minutes' },
}

describe('settingsSummaries', () => {
  it('says the current choice for each category', () => {
    expect(settingsSummaries(base)).toEqual({
      appearance: 'System theme · Calm motion off',
      sound: 'Auto-play on',
      grading: '2 buttons · Mark Correct off',
      length: '50 cards per session',
      timer: 'Off',
    })
  })

  it('follows each setting', () => {
    const summaries = settingsSummaries({
      ...base,
      theme: 'dark',
      reduceMotion: true,
      autoplayReview: false,
      markCorrect: true,
      ratingButtons: 4,
      sessionLength: { on: false, amount: 50 },
      sessionTimer: { on: true, amount: 80, unit: 'minutes' },
    })

    expect(summaries).toEqual({
      appearance: 'Dark theme · Calm motion on',
      sound: 'Auto-play in lessons',
      grading: '4 buttons · Mark Correct on',
      length: 'No limit',
      timer: '1h 20m',
    })
  })

  it('names the sound states', () => {
    expect(settingsSummaries({ ...base, autoplayLesson: false }).sound).toBe('Auto-play in reviews')
    expect(settingsSummaries({ ...base, autoplayLesson: false, autoplayReview: false }).sound).toBe(
      'Auto-play off'
    )
  })
})
