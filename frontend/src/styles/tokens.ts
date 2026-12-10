/**
 * Typed handles on the CSS variables in `tokens.css` (the source of truth, shared with the
 * landing page). Values are `var(--…)`, so theme and reduced motion switch
 * in the browser without re-rendering.
 */
const v = (name: string) => `var(--${name})`

/** Semantic roles; they flip with the theme. Prefer these over `paint`. */
export const color = {
  bg: v('color-bg'),
  surface: v('color-surface'),
  panel: v('color-panel'),
  water: v('color-water'),
  inverse: v('color-inverse'),
  text: v('color-text'),
  textSecondary: v('color-text-secondary'),
  textInverse: v('color-text-inverse'),
  border: v('color-border'),
  primary: v('color-primary'),
  onPrimary: v('color-on-primary'),
  accent: v('color-accent'),
  link: v('color-link'),
  correct: v('color-correct'),
  notYet: v('color-not-yet'),
  reward: v('color-reward'),
  progress: v('color-progress'),
  progressTrack: v('color-progress-track'),
  focus: v('color-focus'),
} as const

/** Fixed in both themes. Sun is reserved for reef words. */
export const paint = {
  ink: v('paint-ink'),
  sea: v('paint-sea'),
  foam: v('paint-foam'),
  shell: v('paint-shell'),
  coral: v('paint-coral'),
  clay: v('paint-clay'),
  peach: v('paint-peach'),
  sun: v('paint-sun'),
} as const

export const font = {
  display: v('font-display'),
  body: v('font-body'),
  /** Text in the learned language; follows the element's `lang`. */
  script: v('font-script'),
  /** CJK chain for places with no `lang`. */
  cjk: v('font-cjk'),
  mono: v('font-mono'),
} as const

export const text = {
  overline: v('text-overline'), // 14
  caption: v('text-caption'), // 16
  small: v('text-small'), // 18
  body: v('text-body'), // 20
} as const

export const radius = {
  sm: v('radius-sm'),
  md: v('radius-md'),
  lg: v('radius-lg'),
  xl: v('radius-xl'),
  pill: v('radius-pill'),
} as const

export const border = { width: v('border-width') } as const
export const tapMin = v('tap-min')
export const scrim = v('scrim')
export const tracking = { heading: v('tracking-heading') } as const

/** Shrink to ~0 under reduced motion; never hardcode one. */
export const dur = {
  instant: v('motion-instant'),
  fast: v('motion-fast'),
  base: v('motion-base'),
  slow: v('motion-slow'),
  celebration: v('motion-celebration'),
  drift: v('motion-drift'),
  stagger: v('motion-stagger'),
} as const

export const ease = {
  out: v('ease-out'),
  in: v('ease-in'),
  spring: v('ease-spring'),
} as const

/** 0 under reduced motion. */
export const rise = v('motion-rise')
/** `paused` under reduced motion; set on every looping animation. */
export const play = v('motion-play')

/** Use as `@media ${bp.md}`. */
export const bp = {
  sm: '(max-width: 480px)',
  md: '(max-width: 720px)',
} as const
