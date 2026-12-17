import assert from 'node:assert/strict'

export function assertClose(actual: number, expected: number, tolerance = 1e-9, label = ''): void {
  const scale = Math.max(1, Math.abs(expected))
  assert.ok(
    Math.abs(actual - expected) <= tolerance * scale,
    `${label}expected ${expected}, got ${actual} (tolerance ${tolerance})`
  )
}
