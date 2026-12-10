import { describe, expect, it } from 'vitest'
import { headlineAnswer } from './answer'
import type { Card } from '@shared/types'

const card: Card = {
  id: 1,
  type: 'vocabulary',
  level: 1,
  characters: '차',
  readings: ['cha', 'ca'],
  meanings: ['A vehicle', 'Tea', 'Car'],
  audio: null,
}

describe('headlineAnswer', () => {
  it('headlines the meaning the person matched', () => {
    expect(headlineAnswer(card, 'meaning', 'tea')).toEqual({ text: 'Tea', more: 2, hit: 'Tea' })
  })

  it('headlines the first form when nothing matched', () => {
    expect(headlineAnswer(card, 'meaning', 'zzz')).toEqual({
      text: 'A vehicle',
      more: 2,
      hit: undefined,
    })
  })

  it('headlines the first form when nothing was typed', () => {
    expect(headlineAnswer(card, 'reading', '  ').text).toBe('cha')
  })

  it('matches readings loosely, like grading does', () => {
    expect(headlineAnswer(card, 'reading', 'Ca').hit).toBe('ca')
  })

  it('has no more answers when there is one form', () => {
    expect(headlineAnswer({ ...card, meanings: ['Tea'] }, 'meaning', 'tea').more).toBe(0)
  })

  it('is empty when the card has no forms of that kind', () => {
    expect(headlineAnswer({ ...card, readings: [] }, 'reading', 'x')).toEqual({
      text: '',
      more: 0,
      hit: undefined,
    })
  })
})
