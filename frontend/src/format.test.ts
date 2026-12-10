import { describe, expect, it } from 'vitest'
import { formatAccuracy, formatClock, spelledCount } from './format'

describe('formatAccuracy', () => {
  it('rounds to the nearest whole percent', () => {
    expect(formatAccuracy(1, 3)).toBe('33%')
    expect(formatAccuracy(2, 3)).toBe('67%')
  })

  it('defaults to 100% when nothing was answered', () => {
    expect(formatAccuracy(0, 0)).toBe('100%')
  })

  it('handles perfect and zero scores', () => {
    expect(formatAccuracy(5, 5)).toBe('100%')
    expect(formatAccuracy(0, 5)).toBe('0%')
  })
})

describe('formatClock', () => {
  it('shows minutes and padded seconds', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(161)).toBe('2:41')
  })

  it('adds hours past the hour', () => {
    expect(formatClock(3930)).toBe('1:05:30')
  })

  it('rounds and never goes negative', () => {
    expect(formatClock(59.6)).toBe('1:00')
    expect(formatClock(-5)).toBe('0:00')
  })
})

describe('spelledCount', () => {
  it('spells small counts', () => {
    expect(spelledCount(1)).toBe('One')
    expect(spelledCount(5)).toBe('Five')
    expect(spelledCount(20)).toBe('Twenty')
  })

  it('uses digits past twenty', () => {
    expect(spelledCount(21)).toBe('21')
  })
})
