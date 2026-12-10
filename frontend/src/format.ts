/** Accuracy as a whole percentage, defaulting to 100% when nothing was answered. */
export function formatAccuracy(correct: number, total: number): string {
  const accuracy = total ? Math.round((correct / total) * 100) : 100
  return `${accuracy}%`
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

/** Compact duration, e.g. "45s", "2m 05s", or "1h 15m 30s". */
export function formatDuration(milliseconds: number): string {
  const { seconds, minutes, hours } = splitSeconds(milliseconds / 1000)

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}s`
  }
  return `${seconds}s`
}

/** A clock reading: "2:41", or "1:05:30" past an hour. */
export function formatClock(totalSeconds: number): string {
  const { seconds, minutes, hours } = splitSeconds(totalSeconds)
  const clockSeconds = String(seconds).padStart(2, '0')
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${clockSeconds}`
  }
  return `${minutes}:${clockSeconds}`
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

/** A count for the start of a sentence: "Five" up to twenty, digits after that. */
export function spelledCount(count: number): string {
  return SMALL_NUMBERS[count] ?? String(count)
}
