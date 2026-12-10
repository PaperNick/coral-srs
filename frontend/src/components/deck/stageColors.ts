import type { SrsStageColor } from '@shared/types'

/**
 * A deck's review steps can be tinted. The tints are BRAND PAINTS, not a rainbow: several
 * named colors share one paint, so the interval label stays the primary cue and the dot is a
 * grouping hint only. Ink flips to Shell in dark so it never vanishes.
 */
const LIGHT: Record<SrsStageColor, string> = {
  purple: 'var(--paint-ink)',
  blue: 'var(--paint-sea)',
  teal: 'var(--paint-foam)',
  green: 'var(--paint-sea)',
  gold: 'var(--paint-sun)',
  orange: 'var(--paint-coral)',
  red: 'var(--paint-clay)',
  pink: 'var(--paint-peach)',
}

const DARK: Record<SrsStageColor, string> = {
  ...LIGHT,
  purple: 'var(--paint-shell)',
  blue: 'var(--paint-foam)',
  teal: 'var(--paint-sea)',
  green: 'var(--paint-foam)',
  red: 'var(--paint-peach)',
}

export const stageDot = (color: SrsStageColor | undefined) => ({
  light: color ? LIGHT[color] : 'var(--color-border)',
  dark: color ? DARK[color] : 'var(--color-border)',
})
