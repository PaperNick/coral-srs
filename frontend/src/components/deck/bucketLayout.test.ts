import { describe, expect, it } from 'vitest'
import { balancedColumns, bucketDensity, moreBucketLabel, splitBuckets } from './bucketLayout'

const steps = (count: number) => Array.from({ length: count }, (_, i) => ({ count: i + 1 }))

describe('bucketDensity', () => {
  it('is roomy up to 4 steps and compact from 5', () => {
    expect(bucketDensity(1)).toBe('roomy')
    expect(bucketDensity(4)).toBe('roomy')
    expect(bucketDensity(5)).toBe('compact')
    expect(bucketDensity(8)).toBe('compact')
  })
})

describe('splitBuckets', () => {
  it('shows every step up to 6', () => {
    const split = splitBuckets(steps(6), false)
    expect(split.shown).toHaveLength(6)
    expect(split.hidden).toHaveLength(0)
    expect(split.collapsible).toBe(false)
  })

  it('shows the first 6 and adds up the rest from 7 steps', () => {
    const one = splitBuckets(steps(7), false)
    expect(one.shown).toHaveLength(6)
    expect(one.hidden).toHaveLength(1)
    expect(one.hiddenWords).toBe(7)

    const many = splitBuckets(steps(14), false)
    expect(many.hidden).toHaveLength(8)
    expect(many.hiddenWords).toBe(7 + 8 + 9 + 10 + 11 + 12 + 13 + 14)
    expect(many.collapsible).toBe(true)
  })

  it('shows every step when expanded, and still says it can collapse', () => {
    const split = splitBuckets(steps(14), true)
    expect(split.shown).toHaveLength(14)
    expect(split.hidden).toHaveLength(0)
    expect(split.collapsible).toBe(true)
  })
})

describe('moreBucketLabel', () => {
  it('names one hidden step or a range, with the combined word count', () => {
    expect(moreBucketLabel(7, 1, 2)).toBe('Show step 7: 2 words')
    expect(moreBucketLabel(14, 8, 111)).toBe('Show steps 7 to 14: 111 words')
    expect(moreBucketLabel(28, 22, 0)).toBe('Show steps 7 to 28: 0 words')
  })
})

describe('balancedColumns', () => {
  it('splits into even rows without passing the maximum', () => {
    expect(balancedColumns(14, 7)).toBe(7)
    expect(balancedColumns(14, 5)).toBe(5)
    expect(balancedColumns(7, 7)).toBe(7)
    expect(balancedColumns(9, 7)).toBe(5)
    expect(balancedColumns(30, 7)).toBe(6)
    expect(balancedColumns(3, 7)).toBe(3)
  })
})
