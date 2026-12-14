import styled from 'styled-components'
import { color, font, paint, radius, text } from '../../styles/tokens'

export const Bars = styled.div`
  display: flex;
  gap: 6px;
  margin: -4px 0 14px;

  i {
    flex: 1;
    height: 6px;
    border-radius: 6px;
    background: ${color.progressTrack};
  }
  i[data-on='true'] {
    background: ${paint.coral};
  }
`

export const Lead = styled.p`
  margin: 0 0 14px;
  color: ${color.textSecondary};
  font-size: ${text.small};
  line-height: 1.45;

  code,
  b {
    color: ${color.text};
  }
`

export const Block = styled.div`
  display: grid;
  gap: 8px;
  margin-top: 18px;

  &:first-of-type {
    margin-top: 0;
  }
`

/** A quiet aside inside an `Overline` label: sentence case, not the label's capitals. */
export const Hint = styled.span`
  margin-left: 6px;
  letter-spacing: 0;
  text-transform: none;
  color: ${color.textSecondary};
  font: 600 ${text.caption} / 1.3 ${font.body};
`

export const Problem = styled.p<{ $bad?: boolean }>`
  margin: 0;
  color: ${p => (p.$bad ? color.notYet : color.textSecondary)};
  font: 600 ${text.caption} / 1.4 ${font.body};
`

export const Checks = styled.ul`
  display: grid;
  gap: 8px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: ${text.small};
    line-height: 1.35;
  }
  b {
    font-weight: 800;
  }
  code {
    padding: 1px 6px;
    border-radius: ${radius.sm};
    background: ${color.panel};
    font: 600 ${text.caption} / 1.4 ${font.mono};
  }
`

export const Tick = styled.span<{ $warn?: boolean }>`
  display: grid;
  place-items: center;
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: ${p => (p.$warn ? paint.sun : color.link)};
  color: ${p => (p.$warn ? paint.ink : color.textInverse)};
  font: 800 13px/1 ${font.body};

  svg {
    width: 14px;
    height: 14px;
  }
`

export const Recap = styled.div`
  display: grid;
  grid-template-columns: 64px 1fr;
  align-items: center;
  gap: 14px;
  margin-bottom: 12px;

  h3 {
    margin: 0 0 6px;
    font: 800 24px/1.1 ${font.display};
  }
  div > div {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
`

export const IdRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: ${radius.lg};
  background: ${color.panel};

  > div {
    display: grid;
    gap: 5px;
    min-width: 0;
  }
  code {
    overflow-wrap: anywhere;
    font: 600 ${text.small} / 1.3 ${font.mono};
  }
  button {
    margin-left: auto;
  }
`

export const Done = styled.div`
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: 4px 0;
  text-align: center;

  h3 {
    margin: 0;
    font: 800 28px/1.1 ${font.display};
  }
  p {
    max-width: 34ch;
    margin: 0 0 8px;
    color: ${color.textSecondary};
  }
`

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
`
