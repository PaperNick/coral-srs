/** Accuracy as a whole percentage, defaulting to 100% when nothing was answered. */
export function formatAccuracy(correct: number, total: number): string {
  const accuracy = total ? Math.round((correct / total) * 100) : 100
  return `${accuracy}%`
}

/**
 * Full to 9,999 ("9,234"), then one decimal below 100k ("10.2k"), whole thousands ("102k") and
 * millions ("1.2M"); rounded down, zero decimal dropped. `tight` shortens from 1k with a decimal
 * only below 10k (max four characters).
 */
export function formatCount(count: number, tight = false): string {
  const whole = Math.max(0, Math.floor(count))
  if (whole < 1000 || (whole < 10_000 && !tight)) {
    return whole.toLocaleString('en')
  }
  const [divisor, suffix] = whole < 1_000_000 ? ([1000, 'k'] as const) : ([1_000_000, 'M'] as const)
  const scaled = whole / divisor
  const decimalBelow = tight ? 10 : 100
  const shown = scaled < decimalBelow ? Math.floor(scaled * 10) / 10 : Math.floor(scaled)
  return `${shown}${suffix}`
}

const DEFAULT_UNIT = 'cards'

/** The deck's item noun in plural: "words", "characters", "kanji". */
export function itemNounPlural(unit?: string): string {
  return unit || DEFAULT_UNIT
}

/** The deck's item noun in singular: "word", "character", "kanji". */
export function itemNounSingular(unit?: string): string {
  const noun = itemNounPlural(unit)
  return noun.endsWith('s') ? noun.slice(0, -1) : noun
}

/** What the deck calls its items, singular or plural for `count`: "word"/"words", "kanji". */
export function itemNoun(count: number, unit?: string): string {
  return count === 1 ? itemNounSingular(unit) : itemNounPlural(unit)
}

/** The deck's item noun capitalized for headings and labels: "Words", "Characters", "Kanji". */
export function itemNounHeading(unit?: string): string {
  const noun = itemNounPlural(unit)
  return noun.charAt(0).toUpperCase() + noun.slice(1)
}

/** "1 word", "46 characters", "103 kanji": the count with what the deck calls its items. */
export function formatItems(count: number, unit?: string): string {
  return `${formatCount(count)} ${itemNoun(count, unit)}`
}

function splitSeconds(totalSeconds: number) {
  const total = Math.max(0, Math.round(totalSeconds))
  return {
    seconds: total % 60,
    minutes: Math.floor(total / 60) % 60,
    hours: Math.floor(total / 3600),
  }
}

/** A clock reading: "2:41" under an hour; from an hour on, hours and minutes: "1h 20m", "2h". */
export function formatClock(totalSeconds: number): string {
  const { seconds, minutes, hours } = splitSeconds(totalSeconds)
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

const SMALL_NUMBERS = [
  'Zero',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
  'Twenty',
]

/** A count for the start of a sentence: "Five" up to twenty, short digits after that ("25", "1.2k"). */
export function spelledCount(count: number): string {
  return SMALL_NUMBERS[count] ?? formatCount(count)
}

const WAIT_UNITS: ReadonlyArray<readonly [string, number]> = [
  ['y', 365 * 24 * 60],
  ['mo', 30 * 24 * 60],
  ['d', 24 * 60],
  ['h', 60],
  ['m', 1],
]

/**
 * How long until a memory comes back, as the label under a rating button: "10m", "3d", "2mo".
 * Rounded to the nearest whole unit from a minute up, in the largest unit that is at least one.
 */
export function formatWait(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  const [unit, size] =
    WAIT_UNITS.find(([, size]) => minutes >= size) ?? WAIT_UNITS[WAIT_UNITS.length - 1]
  return `${Math.round(minutes / size)}${unit}`
}
