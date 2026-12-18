import styled from 'styled-components'
import { BAND_EDGES, formatDuration, MEMORY_BANDS } from '@shared/domain'
import { DAY_MS } from '@shared/fsrs7'
import type { MemoryBand, MemoryCounts } from '@shared/types'
import { formatCount } from '../../format'
import { focusRing } from '../../styles/mixins'
import { bp, color, font, paint, text } from '../../styles/tokens'
import { CoralBud } from '../ui/CoralBud'
import { Overline } from '../ui/Overline'

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
`

const Row = styled.div`
  display: grid;
  grid-template-columns: repeat(4, 1fr) 1.35fr;
  gap: 5px;

  @media ${bp.md} {
    grid-template-columns: repeat(5, 1fr);
    gap: 4px;
  }
`

/** Band dots are brand paints; Ink flips to Shell in the dark theme so it never vanishes. */
const DOTS: Record<MemoryBand, { light: string; dark: string }> = {
  fresh: { light: paint.ink, dark: paint.shell },
  growing: { light: paint.sea, dark: paint.foam },
  strong: { light: paint.foam, dark: paint.sea },
  rooted: { light: paint.coral, dark: paint.coral },
}

const Band = styled.div<{ $zero: boolean; $band: MemoryBand }>`
  --dot: ${p => DOTS[p.$band].light};
  min-width: 0;
  padding: 14px 6px 12px;
  border-radius: 16px;
  background: ${color.panel};
  color: ${color.text};
  text-align: center;
  container-type: inline-size;

  html.dark & {
    --dot: ${p => DOTS[p.$band].dark};
  }
  b {
    display: block;
    margin-bottom: 4px;
    font: ${p => (p.$zero ? 700 : 800)} 26px/1 ${font.display};
    ${p => p.$zero && `color: ${color.textSecondary};`}
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font: 700 13px/1 ${font.body};
    color: ${color.textSecondary};
  }
  span::before {
    content: '';
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--dot);
  }
  em {
    display: block;
    margin-top: 4px;
    color: ${color.textSecondary};
    font: 600 11px/1 ${font.mono};
    font-style: normal;
  }
  /* a 320px phone cell shrinks its number so "169k" keeps room on both sides */
  @container (max-width: 31px) {
    b {
      font-size: 13px;
    }
  }
  @media ${bp.md} {
    padding: 7px 0 6px;
    border-radius: 9px;

    b {
      font-size: 15px;
    }
    span {
      gap: 3px;
      font-size: 10px;
    }
    span::before {
      width: 5px;
      height: 5px;
    }
    em {
      display: none;
    }
  }
`

const Reef = styled.div`
  min-width: 0;
  padding: 14px 6px 12px;
  border-radius: 16px;
  background: ${paint.sun};
  color: ${paint.ink};
  text-align: center;

  &:is(button) {
    border: 0;
    font: inherit;
    cursor: pointer;
    ${focusRing}
  }
  b {
    display: block;
    margin-bottom: 4px;
    font: 800 26px/1 ${font.display};
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font: 800 ${text.overline} / 1 ${font.body};
  }
  @media ${bp.md} {
    padding: 7px 0 6px;
    border-radius: 9px;

    b {
      margin-bottom: 0;
      font-size: 15px;
    }
  }
`

const NAMES: Record<MemoryBand, string> = {
  fresh: 'Fresh',
  growing: 'Growing',
  strong: 'Strong',
  rooted: 'Rooted',
}

/** "30d": whole days when the span is at least a day, so a week reads "7d" like the others. */
const inDays = (ms: number): string =>
  ms >= DAY_MS ? `${Math.round(ms / DAY_MS)}d` : formatDuration(ms)

/** The band's span of next reviews, e.g. "1–7d"; Rooted runs up to where the reef starts. */
function rangeOf(band: MemoryBand, reefAfter: number): { short: string; long: string } {
  const edges = BAND_EDGES.map(([, edge]) => inDays(edge))
  const reef = inDays(reefAfter)
  switch (band) {
    case 'fresh':
      return { short: `<${edges[0]}`, long: `under ${edges[0]}` }
    case 'growing':
      return { short: `${edges[0]}–${edges[1]}`, long: `${edges[0]} to ${edges[1]}` }
    case 'strong':
      return { short: `${edges[1]}–${edges[2]}`, long: `${edges[1]} to ${edges[2]}` }
    case 'rooted':
      return { short: `${edges[2]}–${reef}`, long: `${edges[2]} to ${reef}` }
  }
}

/**
 * `reefAfter` is where the reef starts, in milliseconds; `onOpenReef` makes the reef cell a button
 * that opens the list of reef words.
 */
export interface MemoryRowProps {
  memory: MemoryCounts
  reef: number
  reefAfter: number
  onOpenReef?: () => void
  deckName: string
}

/** The learning words by how far away their weakest memory's next review is, then the reef. */
export function MemoryRow({ memory, reef, reefAfter, onOpenReef, deckName }: MemoryRowProps) {
  const reefContent = (
    <>
      <b>{formatCount(reef)}</b>
      <span>
        <CoralBud size={15} />
        reef
      </span>
    </>
  )
  return (
    <div>
      <Head>
        <Overline>Memory</Overline>
      </Head>
      <Row>
        {MEMORY_BANDS.map(band => {
          const range = rangeOf(band, reefAfter)
          return (
            <Band
              key={band}
              $band={band}
              $zero={memory[band] === 0}
              title={range.long}
              aria-label={`${NAMES[band]}, next review in ${range.long}: ${memory[band]} ${memory[band] === 1 ? 'word' : 'words'}`}
            >
              <b>{formatCount(memory[band], true)}</b>
              <span>{NAMES[band]}</span>
              <em>{range.short}</em>
            </Band>
          )
        })}
        {onOpenReef ? (
          <Reef
            as="button"
            type="button"
            onClick={onOpenReef}
            aria-label={`${formatCount(reef)} reef words in ${deckName}. Show the list`}
          >
            {reefContent}
          </Reef>
        ) : (
          <Reef>{reefContent}</Reef>
        )}
      </Row>
    </div>
  )
}
