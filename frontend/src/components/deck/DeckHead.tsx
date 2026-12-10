import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { textDirection } from '../../lang'
import { color, font, text } from '../../styles/tokens'

const Glyph = styled.div<{ $size: number }>`
  display: grid;
  place-items: center;
  flex: none;
  width: ${p => p.$size}px;
  height: ${p => p.$size}px;
  border-radius: 16px;
  background: ${color.panel};
  font: 700 ${p => Math.round(p.$size * 0.46)}px / 1 ${font.script};
`

/** The deck's tile: one script sample (`한`, `あ`, `日`), or a word. Carries the deck's `lang`. */
export function DeckGlyph({
  glyph,
  lang,
  size = 56,
}: {
  glyph: string
  lang: string
  size?: number
}) {
  return (
    <Glyph $size={size} lang={lang} dir={textDirection(lang)}>
      {glyph}
    </Glyph>
  )
}

/**
 * The head is laid out by the width of its card, not of the screen: the same deck is wide on
 * its own and narrow beside another. Below this width the buttons drop to their own row.
 */
const ROW_BREAK = '440px'
/** Narrower still, even an icon-only button no longer fits beside the title and chips. */
const TIGHT_BREAK = '280px'

const Frame = styled.div`
  container-type: inline-size;
`

const Head = styled.div<{ $compact: boolean; $inlineActions: boolean }>`
  display: grid;
  grid-template-columns: ${p => (p.$compact ? '48px' : '56px')} 1fr auto;
  align-items: center;
  gap: ${p => (p.$compact ? '12px' : '14px')};

  h3 {
    margin: 0 0 4px;
    font: 800 21px/1.1 ${font.display};
  }
  @container (max-width: ${ROW_BREAK}) {
    grid-template-columns: ${p => (p.$inlineActions ? '48px 1fr auto' : '48px 1fr')};
  }
  @container (max-width: ${TIGHT_BREAK}) {
    grid-template-columns: 48px 1fr;
  }
`

const Sub = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: ${color.textSecondary};
  font-size: ${text.caption};
`

const Actions = styled.div<{ $inline: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;

  @container (max-width: ${ROW_BREAK}) {
    ${p =>
      !p.$inline &&
      css`
        grid-column: 1 / -1;
        margin-top: 4px;

        > :first-child {
          flex: 1;
        }
      `}
  }
  @container (max-width: ${TIGHT_BREAK}) {
    grid-column: 1 / -1;
    justify-self: end;
  }
`

export interface DeckHeadProps {
  glyph: string
  lang: string
  title: string
  /** Chips and the item count under the title. */
  meta?: ReactNode
  /** Buttons at the end: Practice, Deck settings. When the card is narrow they drop to a full-width row. */
  actions?: ReactNode
  /** The tighter version used for practice decks stacked in a list. */
  compact?: boolean
  /** Icon-only actions stay beside the title when narrow instead of dropping to their own row. */
  inlineActions?: boolean
}

export function DeckHead({
  glyph,
  lang,
  title,
  meta,
  actions,
  compact = false,
  inlineActions = false,
}: DeckHeadProps) {
  return (
    <Frame>
      <Head $compact={compact} $inlineActions={inlineActions}>
        <DeckGlyph glyph={glyph} lang={lang} size={compact ? 48 : 56} />
        <div>
          <h3>{title}</h3>
          <Sub data-testid="deck-meta">{meta}</Sub>
        </div>
        {actions && <Actions $inline={inlineActions}>{actions}</Actions>}
      </Head>
    </Frame>
  )
}

const Lang = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 12px;

  h2 {
    margin: 0;
    font: 800 24px/1 ${font.display};
  }
`

const Badge = styled.span`
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: ${color.inverse};
  color: ${color.textInverse};
  font: 700 19px/1 ${font.script};
`

const Count = styled.span`
  color: ${color.textSecondary};
  font: 700 ${text.overline} / 1 ${font.body};
`

export function LanguageHeader({
  lang,
  name,
  glyph,
  count,
  id,
}: {
  lang: string
  name: string
  glyph: string
  count: number
  id?: string
}) {
  return (
    <Lang>
      <Badge lang={lang}>{glyph}</Badge>
      <h2 id={id}>{name}</h2>
      <Count>
        {count} {count === 1 ? 'deck' : 'decks'}
      </Count>
    </Lang>
  )
}
