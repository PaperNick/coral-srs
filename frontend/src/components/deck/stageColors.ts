import type { SrsStageColor } from '@shared/types'
import { color as themeColor, paint } from '../../styles/tokens'

/**
 * `light` and `dark` are the dot and step-node fills.
 */
interface Paints {
  bg: string
  fg: string
}

/**
 * Step colors are BRAND PAINTS, not a rainbow. Ink flips to Shell in dark so it never
 * vanishes, and Clay flips to Peach.
 */
const PAINTS: Record<SrsStageColor, { light: Paints; dark: Paints }> = {
  purple: {
    light: { bg: paint.ink, fg: paint.shell },
    dark: { bg: paint.shell, fg: paint.ink },
  },
  blue: {
    light: { bg: paint.sea, fg: paint.shell },
    dark: { bg: paint.foam, fg: paint.ink },
  },
  teal: {
    light: { bg: paint.foam, fg: paint.ink },
    dark: { bg: paint.sea, fg: paint.shell },
  },
  gold: {
    light: { bg: paint.sun, fg: paint.ink },
    dark: { bg: paint.sun, fg: paint.ink },
  },
  orange: {
    light: { bg: paint.coral, fg: paint.ink },
    dark: { bg: paint.coral, fg: paint.ink },
  },
  red: {
    light: { bg: paint.clay, fg: paint.shell },
    dark: { bg: paint.peach, fg: paint.ink },
  },
}

const NONE: Paints = { bg: themeColor.border, fg: themeColor.textSecondary }

export function stepPaints(color: SrsStageColor | null | undefined): {
  light: Paints
  dark: Paints
} {
  return color ? PAINTS[color] : { light: NONE, dark: NONE }
}

export const stageDot = (color: SrsStageColor | undefined) => {
  const { light, dark } = stepPaints(color)
  return { light: light.bg, dark: dark.bg }
}
