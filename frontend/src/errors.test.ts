import { describe, expect, it } from 'vitest'
import { errorMessage, plainErrorMessage } from './errors'

describe('errorMessage', () => {
  it('reads the message of an Error or converts anything else', () => {
    expect(errorMessage(new Error('nope'))).toBe('nope')
    expect(errorMessage('nope')).toBe('nope')
  })
})

describe('plainErrorMessage', () => {
  it('keeps the server explanation from an HttpStore error and leaves other errors alone', () => {
    const requestError = new Error(
      'Request failed: 409 Conflict (/api/decks): Another deck already uses the id.'
    )

    expect(plainErrorMessage(requestError)).toBe('Another deck already uses the id.')
    expect(plainErrorMessage(new Error('plain'))).toBe('plain')
  })
})
