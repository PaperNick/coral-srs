import { useState } from 'react'
import styled from 'styled-components'
import type { CardPreview, ChangedCardPreview, DroppedCardPreview, SrsState } from '@shared/types'
import {
  CHANGE_LABEL,
  changeValue,
  glyphSize,
  joinMeanings,
  joinReadings,
  matchesQuery,
} from '../../decks/cardList'
import type { GlyphSize } from '../../decks/cardList'
import { cards } from '../../decks/updateDeck'
import { formatCount } from '../../format'
import { bp, color, font, radius, text } from '../../styles/tokens'
import { Button, Chip, IconDelete, IconListen, Input, ModalFooter } from '../ui'

/** The cards behind one count of an update, one list per kind. */
export type UpdateCardListProps = { language: string } & (
  | { kind: 'added'; cards: CardPreview[]; practice: boolean; onBack: () => void }
  | { kind: 'changed'; cards: ChangedCardPreview[]; onBack: () => void }
  | { kind: 'dropped'; cards: DroppedCardPreview[]; onBack: () => void; onRemove: () => void }
)

/** Rows shown before "Show more": a deck can have thousands of new or dropped cards. */
const PAGE = 100

const Lead = styled.p`
  margin: 0 0 12px;
  color: ${color.textSecondary};
  font-size: ${text.caption};
  line-height: 1.4;

  b {
    color: ${color.text};
  }
`

const Search = styled.div`
  margin-bottom: 10px;
`

const List = styled.ul`
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
`

const Row = styled.li<{ $text: boolean }>`
  display: grid;
  grid-template-columns: ${p => (p.$text ? 'minmax(0, 1fr) auto' : 'auto minmax(0, 1fr) auto')};
  align-items: start;
  gap: 12px;
  padding: 10px 12px;
  border-radius: ${radius.lg};
  background: ${color.panel};

  /* Whatever sits on the right (a tag, a play button) keeps its size. */
  > :last-child {
    flex: none;
    align-self: start;
  }

  /* On a phone the words get the whole width: the status tag drops under them. */
  @media ${bp.sm} {
    > [data-status] {
      grid-column: ${p => (p.$text ? '1 / -1' : '2 / -1')};
      grid-row: 2;
      justify-self: start;
    }
  }
`

const SIZES: Record<Exclude<GlyphSize, 'text'>, string> = {
  g1: '28px',
  g2: '22px',
  g3: '18px',
  g5: '15px',
}

const Tile = styled.div<{ $size: Exclude<GlyphSize, 'text'> }>`
  display: grid;
  place-items: center;
  box-sizing: border-box;
  min-width: 52px;
  max-width: 124px;
  min-height: 52px;
  padding: 4px 8px;
  border-radius: ${radius.md};
  background: ${color.bg};
  font: 600 ${p => SIZES[p.$size]} / 1.1 ${font.script};
  text-align: center;
  overflow-wrap: anywhere;
`

/** The text of a row is the button that opens it: one tap shows every meaning and reading in full. */
const Body = styled.button<{ $open: boolean }>`
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: ${color.text};
  text-align: left;
  cursor: pointer;

  .chars {
    display: block;
    margin-bottom: 4px;
    font: 700 20px/1.25 ${font.script};
    overflow-wrap: anywhere;
  }
  .meaning {
    display: ${p => (p.$open ? 'block' : '-webkit-box')};
    -webkit-box-orient: vertical;
    -webkit-line-clamp: ${p => (p.$open ? 'unset' : 2)};
    overflow: hidden;
    overflow-wrap: break-word;
    font: 800 ${text.small} / 1.2 ${font.body};
  }
  .reading {
    display: block;
    margin-top: 3px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: ${p => (p.$open ? 'normal' : 'nowrap')};
    color: ${color.textSecondary};
    font: 600 ${text.caption} / 1.25 ${font.body};
  }
  .diff {
    display: block;
    margin-top: 3px;
    font: 600 ${text.caption} / 1.3 ${font.body};
    overflow-wrap: anywhere;
  }
  .diff em {
    margin-right: 6px;
    color: ${color.textSecondary};
    font: 800 ${text.overline} / 1 ${font.body};
    font-style: normal;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .diff i {
    color: ${color.textSecondary};
    font-style: normal;
    text-decoration: line-through;
  }
  .diff u {
    font-weight: 800;
    text-decoration: none;
  }
`

const Play = styled.button`
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: ${color.bg};
  color: ${color.text};
  cursor: pointer;
`

/** A card not started yet: an outline, since a filled quiet chip would vanish on the row's own panel. */
const NewTag = styled(Chip)`
  background: transparent;
  box-shadow: inset 0 0 0 2px ${color.border};
`

const Empty = styled.p`
  margin: 14px 0;
  color: ${color.textSecondary};
  text-align: center;
`

const More = styled.div`
  display: grid;
  margin-top: 10px;
`

const PROGRESS_LABEL: Record<SrsState, string> = { new: 'New', learning: 'Learning', reef: 'Reef' }

function play(url: string): void {
  void new Audio(url).play().catch(() => undefined)
}

/** A card's meanings, then its readings. */
function Words({ card }: { card: CardPreview }) {
  return (
    <>
      {card.meanings.length > 0 && <span className="meaning">{joinMeanings(card.meanings)}</span>}
      {card.readings.length > 0 && <span className="reading">{joinReadings(card.readings)}</span>}
    </>
  )
}

interface CardRowProps {
  card: CardPreview
  language?: string
  changes?: ChangedCardPreview['changes']
  progress?: SrsState
}

function CardRow({ card, language, changes, progress }: CardRowProps) {
  const [open, setOpen] = useState(false)
  const size = glyphSize(card.characters)
  return (
    <Row $text={size === 'text'}>
      {size !== 'text' && (
        <Tile $size={size} lang={language}>
          {card.characters}
        </Tile>
      )}
      <Body type="button" $open={open} aria-expanded={open} onClick={() => setOpen(!open)}>
        {size === 'text' && (
          <span className="chars" lang={language}>
            {card.characters}
          </span>
        )}
        {changes ? (
          <>
            {card.meanings.length > 0 && (
              <span className="meaning">{joinMeanings(card.meanings)}</span>
            )}
            {changes.map(change => (
              <span className="diff" key={change.field}>
                <em>{CHANGE_LABEL[change.field]}</em>
                <i>{changeValue(change, 'before')}</i> <u>{changeValue(change, 'after')}</u>
              </span>
            ))}
          </>
        ) : (
          <Words card={card} />
        )}
      </Body>
      {progress ? (
        progress === 'new' ? (
          <NewTag tone="quiet" data-status>
            {PROGRESS_LABEL[progress]}
          </NewTag>
        ) : (
          <Chip tone={progress === 'reef' ? 'reef' : 'default'} data-status>
            {PROGRESS_LABEL[progress]}
          </Chip>
        )
      ) : card.audio ? (
        <Play
          type="button"
          aria-label={`Play ${card.characters}`}
          onClick={() => play(card.audio!)}
        >
          <IconListen size={18} />
        </Play>
      ) : (
        <span />
      )}
    </Row>
  )
}

function lead(props: UpdateCardListProps): JSX.Element {
  const count = props.cards.length
  if (props.kind === 'added') {
    return (
      <>
        <b>{cards(count)}</b> {count === 1 ? 'is' : 'are'} new.{' '}
        {props.practice ? 'They are ready to practice.' : 'They will wait in your next lesson.'}
      </>
    )
  }
  if (props.kind === 'changed') {
    return (
      <>
        <b>{cards(count)}</b> {count === 1 ? 'was' : 'were'} corrected in the file. They keep your
        progress; only the words change.
      </>
    )
  }
  return (
    <>
      <b>{cards(count)}</b> {count === 1 ? 'is' : 'are'} in your deck but not in the new file.{' '}
      {count === 1 ? 'It stays' : 'They stay'} unless you choose <i>Remove them</i>.
    </>
  )
}

/**
 * Every card behind one count of an update, with search. Long text never reaches the tag or play
 * button on the right: meanings stop at two lines and readings at one until the row is opened.
 */
export function UpdateCardList(props: UpdateCardListProps) {
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const matching = (props.cards as CardPreview[]).filter(card => matchesQuery(card, query))
  const visible = matching.slice(0, shown)

  return (
    <>
      <Lead>{lead(props)}</Lead>
      {props.cards.length > 8 && (
        <Search>
          <Input
            type="search"
            aria-label="Search these cards"
            placeholder="Search these cards"
            value={query}
            onChange={event => {
              setQuery(event.target.value)
              setShown(PAGE)
            }}
            autoComplete="off"
            spellCheck={false}
          />
        </Search>
      )}
      {visible.length === 0 ? (
        <Empty>No cards match.</Empty>
      ) : (
        <List aria-label="Cards">
          {visible.map((card, index) => (
            <CardRow
              key={`${card.characters}-${index}`}
              card={card}
              language={props.language}
              changes={props.kind === 'changed' ? (card as ChangedCardPreview).changes : undefined}
              progress={
                props.kind === 'dropped' ? (card as DroppedCardPreview).progress : undefined
              }
            />
          ))}
        </List>
      )}
      {matching.length > visible.length && (
        <More>
          <Button variant="secondary" onClick={() => setShown(shown + PAGE)}>
            Show {formatCount(Math.min(PAGE, matching.length - visible.length))} more
          </Button>
        </More>
      )}
      <ModalFooter>
        <Button variant="quiet" onClick={props.onBack}>
          Back to the update
        </Button>
        {props.kind === 'dropped' && (
          <Button variant="secondary" icon={<IconDelete size={18} />} onClick={props.onRemove}>
            {props.cards.length === 1
              ? 'Remove this card'
              : `Remove these ${formatCount(props.cards.length)}`}
          </Button>
        )}
      </ModalFooter>
    </>
  )
}
