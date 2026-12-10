import styled from 'styled-components'
import { viewFade } from '../../styles/motion'

export const Shell = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
`

export const Main = styled.main`
  flex: 1;
`

/** Wraps a whole screen; keyed by route, so a screen change is a soft fade, never a snap. */
export const ViewFade = styled.div`
  ${viewFade}
`
