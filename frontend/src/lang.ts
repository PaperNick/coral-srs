/** BCP-47 tags: `ko`, `ja`, `zh-Hans`, `ar`. */

const RTL = new Set(['ar', 'fa', 'ur', 'ps', 'he', 'yi', 'dv', 'ckb'])

export function textDirection(language: string | null | undefined): 'ltr' | 'rtl' {
  const base = (language ?? '').toLowerCase().split('-')[0]
  return RTL.has(base) ? 'rtl' : 'ltr'
}

/** Script sample for the dashboard badge. Never a flag. */
const SCRIPT_SAMPLES: Record<string, string> = {
  ko: '한',
  ja: 'あ',
  zh: '中',
  ar: 'ش',
  fa: 'پ',
  ur: 'ٹ',
  hi: 'क',
  mr: 'म',
  ne: 'न',
  th: 'ก',
  ru: 'Я',
  uk: 'Ї',
  bg: 'Ж',
  sr: 'Љ',
  he: 'א',
  yi: 'ש',
  el: 'Ω',
  es: 'ñ',
  fr: 'é',
  de: 'ß',
  pt: 'ã',
  it: 'à',
  vi: 'ẫ',
  tr: 'ı',
  pl: 'ł',
  nl: 'ij',
  id: 'a',
}

export function languageGlyph(language: string | null | undefined, name?: string): string {
  const base = (language ?? '').toLowerCase().split('-')[0]
  return SCRIPT_SAMPLES[base] ?? (name || language || '?').charAt(0).toUpperCase()
}

export function deckGlyph(deck: {
  language?: string | null
  display?: { glyph?: string }
}): string {
  return deck.display?.glyph ?? languageGlyph(deck.language)
}

const displayNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' })
  } catch {
    return null
  }
})()

export function languageName(language: string | null | undefined): string {
  // "und" is BCP-47 for "no language", which is how a deck that is not about one is filed.
  if (!language || language.toLowerCase() === 'und') {
    return 'Other'
  }
  try {
    return displayNames?.of(language) ?? language.toUpperCase()
  } catch {
    return language.toUpperCase()
  }
}

/** Items grouped by language, in the order the languages first appear. Unknown languages share `other`. */
export function groupByLanguage<T extends { language?: string | null }>(
  items: readonly T[]
): Array<[string, T[]]> {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = item.language || 'other'
    const group = groups.get(key)
    if (group) {
      group.push(item)
    } else {
      groups.set(key, [item])
    }
  }
  return [...groups.entries()]
}
