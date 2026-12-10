import styled from 'styled-components'
import markCurl from '../../assets/brand/mark-curl.svg'
import { spinLoop } from '../../styles/motion'
import { color, font, text } from '../../styles/tokens'

const Root = styled.div`
  display: grid;
  place-items: center;
  gap: 12px;
  padding: 70px 20px;
  text-align: center;

  img {
    width: 64px;
    ${spinLoop}
  }
  p {
    margin: 0;
    font: 700 ${text.small} / 1.3 ${font.body};
    color: ${color.textSecondary};
  }
`

/** The curl mark turning slowly, with a short line. It stops when motion is reduced. */
export function Loading({ label }: { label: string }) {
  return (
    <Root role="status">
      <img src={markCurl} alt="" aria-hidden="true" />
      <p>{label}</p>
    </Root>
  )
}
