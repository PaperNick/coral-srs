import styled from 'styled-components'
import { viewFade } from '../../styles/motion'
import { bp, color, font, paint, radius, text } from '../../styles/tokens'

export const Screen = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  min-height: 100dvh;

  /* Desktop: fixed-height centered column, so controls stay put between steps. */
  @media (min-width: 481px) {
    box-sizing: border-box;
    width: 100%;
    max-width: 440px;
    margin: 0 auto;
    padding-block: max(0px, (100dvh - 760px) / 2);
  }
`

export const Top = styled.div`
  display: grid;
  grid-template-columns: 90px 1fr 90px;
  align-items: center;
  min-height: 68px;
  padding: 14px 20px;

  > button:first-child {
    justify-self: start;
  }
  > button:last-child {
    grid-column: 3;
    justify-self: end;
  }
`

export const Dots = styled.div`
  grid-column: 2;
  display: flex;
  justify-content: center;
  gap: 6px;

  i {
    width: 8px;
    height: 8px;
    border-radius: ${radius.pill};
    background: ${color.progressTrack};
  }
  i[data-on='true'] {
    width: 24px;
    background: ${paint.coral};
  }
`

export const Body = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  max-width: 440px;
  margin: 0 auto;
  padding: 8px 20px 20px;
  text-align: center;
  ${viewFade}

  > img {
    width: 140px;
    margin: 0 auto 12px;
  }
  h1 {
    margin: 0 0 8px;
    font: 800 34px/1.08 ${font.display};
    outline: none;
  }
  @media ${bp.sm} {
    h1 {
      font-size: 29px;
    }
  }
`

export const Lead = styled.p`
  max-width: 420px;
  margin: 0 auto 20px;
  color: ${color.textSecondary};
  font: 600 ${text.small} / 1.45 ${font.body};
`

export const Languages = styled.div`
  text-align: left;
`

export const Glyph = styled.span`
  font: 700 24px/1 ${font.script};
`

export const Later = styled.p`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 14px 0 0;
  color: ${color.textSecondary};
  font: 600 ${text.overline} / 1.4 ${font.body};

  b {
    color: ${color.text};
  }
`

export const Box = styled.div`
  padding: 16px;
  border-radius: 22px;
  background: ${color.surface};
`

export const Words = styled.div`
  display: flex;
  justify-content: center;
  gap: 8px;

  span {
    flex: 1;
    max-width: 120px;
    padding: 14px 4px;
    border-radius: 14px;
    background: ${color.panel};
    font: 700 19px/1.2 ${font.script};
  }
`

export const Down = styled.div`
  margin: 8px auto;
  color: ${color.textSecondary};
  transform: rotate(90deg);
`

/** Where the lesson's words end up: tinted to show the next stage, with no solid fill to press. */
export const Into = styled(Box)`
  background: color-mix(in srgb, ${color.water} 35%, ${color.surface});

  ${Words} span {
    background: ${color.surface};
  }
`

export const Caption = styled.p`
  margin: 0 0 10px;
  color: ${color.textSecondary};
  font: 800 12px/1.25 ${font.body};
  letter-spacing: 0.08em;
  text-transform: uppercase;
`

/** Bars that grow with the wait, ending on the reef. */
export const Tide = styled.ul`
  display: grid;
  grid-template-columns: 1fr 1.3fr 1.7fr 1.5fr;
  align-items: end;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: grid;
    gap: 6px;
    color: ${color.textSecondary};
    font: 700 12px/1.25 ${font.body};
  }
  i {
    display: grid;
    place-items: center;
    height: var(--bar);
    border-radius: 10px;
    background: ${paint.coral};
  }
  li:last-child i {
    background: ${paint.sun};
  }
`

export const Note = styled.p`
  margin: 14px 0 0;
  color: ${color.textSecondary};
  font: 600 ${text.overline} / 1.4 ${font.body};
`

export const Foot = styled.div`
  display: grid;
  gap: 6px;
  width: 100%;
  max-width: 440px;
  margin: 0 auto;
  padding: 0 20px 24px;
`
