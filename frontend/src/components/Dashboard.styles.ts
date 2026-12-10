import styled, { css } from 'styled-components'
import { riseIn } from '../styles/motion'
import { bp, color, font, text, tracking } from '../styles/tokens'

export const Dash = styled.div`
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 6px 24px 72px;

  @media ${bp.md} {
    padding: 6px 16px 56px;
  }
`

export const Greet = styled.header`
  ${riseIn}
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin: 8px 0 20px;

  h1 {
    margin: 0;
    font: 800 36px/1.05 ${font.display};
    letter-spacing: ${tracking.heading};
  }
  p {
    margin: 6px 0 0;
    color: ${color.textSecondary};
    font-size: ${text.caption};
  }
  @media ${bp.md} {
    margin-bottom: 16px;

    h1 {
      font-size: 30px;
    }
  }
  @media ${bp.sm} {
    h1 {
      font-size: 26px;
    }
  }
`

/** One language: its header and its decks. Rises in one after another (`--i`). */
export const LanguageSection = styled.section<{ $afterWave: boolean }>`
  ${riseIn}
  margin-top: ${p => (p.$afterWave ? '18px' : '26px')};
`

const twoColumns = css`
  grid-template-columns: 1.35fr 1fr;
`

/** A smart-review deck beside its practice decks. */
export const LangGrid = styled.div`
  display: grid;
  ${twoColumns}
  gap: 14px;
  align-items: start;

  @media ${bp.md} {
    grid-template-columns: 1fr;
  }
`

/** Several practice decks on their own. */
export const PracticeGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 14px;

  @media ${bp.md} {
    grid-template-columns: 1fr;
  }
`

export const Stack = styled.div`
  display: grid;
  gap: 14px;
`

export const PracticeList = styled.div`
  display: grid;
  gap: 10px;
`

/** A deck card's parts are spaced the same everywhere. */
export const Gap = styled.div`
  height: 12px;
`

/** Deck details: three tiles; on phones the "due now" tile takes a full row. */
export const Tiles = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 10px;

  @media ${bp.sm} {
    grid-template-columns: 1fr 1fr;

    > :last-child {
      grid-column: 1 / -1;
    }
  }
`

export const Spaced = styled.div`
  margin: 14px 0 8px;
`

export const Count = styled.span`
  font: 800 26px/1 ${font.display};
`
