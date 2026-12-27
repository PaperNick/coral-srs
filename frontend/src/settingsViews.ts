import type { Theme } from '@shared/types'
import type { RatingCount } from './ratings'
import type { SessionLength } from './sessionLength'
import { formatSession, sessionMinutesOf } from './timer'
import type { SessionSetting } from './timer'

/** The Settings modal's screens: the list of categories, then one view per category. */
export type SettingsView = 'home' | 'appearance' | 'sound' | 'grading' | 'length' | 'timer'
export type SettingsCategory = Exclude<SettingsView, 'home'>

export const SETTINGS_TITLES: Record<SettingsView, string> = {
  home: 'Settings',
  appearance: 'Appearance',
  sound: 'Sound',
  grading: 'Grading',
  length: 'Session length',
  timer: 'Session timer',
}

export const SETTINGS_CATEGORIES: SettingsCategory[] = [
  'appearance',
  'sound',
  'grading',
  'length',
  'timer',
]

export interface SettingsValues {
  theme: Theme
  reduceMotion: boolean
  autoplayLesson: boolean
  autoplayReview: boolean
  markCorrect: boolean
  ratingButtons: RatingCount
  sessionLength: SessionLength
  sessionTimer: SessionSetting
}

const THEME_NAMES: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' }

function soundSummary(lesson: boolean, review: boolean): string {
  if (lesson && review) {
    return 'Auto-play on'
  }
  if (lesson) {
    return 'Auto-play in lessons'
  }
  return review ? 'Auto-play in reviews' : 'Auto-play off'
}

/** One line per category with its current choice, so most checks need no tap. */
export function settingsSummaries(values: SettingsValues): Record<SettingsCategory, string> {
  const { sessionLength, sessionTimer } = values
  return {
    appearance: `${THEME_NAMES[values.theme]} theme · Calm motion ${values.reduceMotion ? 'on' : 'off'}`,
    sound: soundSummary(values.autoplayLesson, values.autoplayReview),
    grading: `${values.ratingButtons} buttons · Mark Correct ${values.markCorrect ? 'on' : 'off'}`,
    length: sessionLength.on ? `${sessionLength.amount} cards per session` : 'No limit',
    timer: sessionTimer.on ? formatSession(sessionMinutesOf(sessionTimer)) : 'Off',
  }
}
