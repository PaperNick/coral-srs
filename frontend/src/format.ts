/** Accuracy as a whole percentage, defaulting to 100% when nothing was answered. */
export function formatAccuracy(correct: number, total: number): string {
  const accuracy = total ? Math.round((correct / total) * 100) : 100
  return `${accuracy}%`
}

/**
 * A count for a tile, chip or button: in full up to 9,999 ("9,234"), then short: "12k", "1.2M".
 * `tight` is for a cell too narrow for five characters: short from 1,000 ("1.2k"). It rounds
 * down, so a count is never shown as more than it is.
 */
export function formatCount(count: number, tight = false): string {
  const whole = Math.max(0, Math.floor(count))
  if (whole < 1000 || (whole < 10_000 && !tight)) {
    return whole.toLocaleString('en')
  }
  const [divisor, suffix] = whole < 1_000_000 ? [1000, 'k'] : [1_000_000, 'M']
  const scaled = whole / divisor
  // One decimal below 10 ("2.3k"), none above ("12k").
  const shown = scaled < 10 ? Math.floor(scaled * 10) / 10 : Math.floor(scaled)
  return `${shown}${suffix}`
}

/** Split seconds into clock parts, rounded and never negative. */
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
