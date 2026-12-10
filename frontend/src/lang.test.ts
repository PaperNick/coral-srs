import { describe, expect, it } from 'vitest'
import { languageGlyph, languageName, textDirection } from './lang'

describe('textDirection', () => {
  it('is right to left for Arabic and Hebrew scripts, including regional tags', () => {
    expect(textDirection('ar')).toBe('rtl')
    expect(textDirection('ar-EG')).toBe('rtl')
    expect(textDirection('he')).toBe('rtl')
    expect(textDirection('fa')).toBe('rtl')
  })

  it('is left to right for everything else, and for nothing', () => {
    for (const tag of [
      'ko',
      'ja',
      'zh-Hans',
      'zh-Hant',
      'ru',
      'bg',
      'hi',
      'th',
      'es',
      undefined,
      null,
      '',
    ]) {
      expect(textDirection(tag)).toBe('ltr')
    }
  })
})

describe('languageGlyph', () => {
  it('shows a script sample, never a flag', () => {
    expect(languageGlyph('ko')).toBe('한')
    expect(languageGlyph('zh-Hant')).toBe('中')
    expect(languageGlyph('ar')).toBe('ش')
    expect(languageGlyph('ru')).toBe('Я')
    expect(languageGlyph('bg')).toBe('Ж')
  })

  it('falls back to the first letter of the name', () => {
    expect(languageGlyph('xx', 'Klingon')).toBe('K')
  })
})

describe('languageName', () => {
  it('names a language in English, with a safe fallback', () => {
    expect(languageName('ko')).toBe('Korean')
    expect(languageName('bg')).toBe('Bulgarian')
    expect(languageName(undefined)).toBe('Other')
  })
})
