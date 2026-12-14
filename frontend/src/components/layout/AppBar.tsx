import styled from 'styled-components'
import lockup from '../../assets/brand/lockup.svg'
import lockupDark from '../../assets/brand/lockup-dark.svg'
import { focusRing } from '../../styles/mixins'
import { color, dur, ease, radius } from '../../styles/tokens'
import { IconButton } from '../ui/IconButton'
import { IconDecks, IconSettings } from '../ui/icons'

const Bar = styled.header<{ $stuck: boolean }>`
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px max(16px, calc((100vw - 1080px) / 2 + 24px));
  border-bottom: 2px solid ${p => (p.$stuck ? color.border : 'transparent')};
  background: ${p => (p.$stuck ? color.bg : 'transparent')};
  transition:
    background-color ${dur.base} ${ease.out},
    border-color ${dur.base} ${ease.out};
`

const Tools = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`

const Brand = styled.button`
  display: inline-flex;
  align-items: center;
  padding: 4px;
  border: 0;
  border-radius: ${radius.sm};
  background: none;
  cursor: pointer;
  transition: transform ${dur.fast} ${ease.out};

  img {
    display: block;
    height: 30px;
    width: auto;
  }
  .on-dark {
    display: none;
  }
  html.dark & .on-light {
    display: none;
  }
  html.dark & .on-dark {
    display: block;
  }
  @media (hover: hover) {
    &:hover {
      transform: translateY(-1px);
    }
  }
  &:active {
    transform: translateY(0);
  }
  ${focusRing}
`

/**
 * `stuck` is true once the page has scrolled and the bar gains its frame.
 */
export interface AppBarProps {
  stuck: boolean
  onHome: () => void
  onDecks: () => void
  decksActive: boolean
  onSettings: () => void
}

export function AppBar({ stuck, onHome, onDecks, decksActive, onSettings }: AppBarProps) {
  return (
    <Bar $stuck={stuck}>
      <Brand
        type="button"
        onClick={onHome}
        aria-label="Coral SRS: go to the shore"
        title="The Shore"
      >
        <img className="on-light" src={lockup} alt="Coral SRS" />
        <img className="on-dark" src={lockupDark} alt="" aria-hidden="true" />
      </Brand>
      <Tools>
        <IconButton label="Decks" aria-current={decksActive ? 'page' : undefined} onClick={onDecks}>
          <IconDecks size={20} />
        </IconButton>
        <IconButton label="Open settings" turn onClick={onSettings}>
          <IconSettings size={20} />
        </IconButton>
      </Tools>
    </Bar>
  )
}
