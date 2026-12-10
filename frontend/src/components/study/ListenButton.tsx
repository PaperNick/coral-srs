import styled from 'styled-components'
import { SHORTCUTS, shortcutLabel } from '../../shortcuts'
import { focusRing } from '../../styles/mixins'
import { font } from '../../styles/tokens'
import { IconListen, IconMute } from '../ui/icons'
import { Kbd } from '../ui/Kbd'

const Root = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px 0 10px;
  border: 0;
  border-radius: 99px;
  background: var(--c-panel);
  color: var(--c-fg);
  font: 800 14px/1 ${font.body};
  cursor: pointer;
  --kbd-bg: var(--c-bg);
  --kbd-fg: var(--c-fg);

  svg {
    width: 20px;
    height: 20px;
  }
  ${focusRing}
`

const NoAudio = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px;
  color: var(--c-sub);
  font: 700 13px/1 ${font.body};

  svg {
    width: 18px;
    height: 18px;
  }
`

/**
 * `available` is false when the item has no audio; it shows a quiet note instead.
 */
export interface ListenButtonProps {
  available?: boolean
  onListen?: () => void
}

/** The Listen pill on a study card (`P` plays). Audio is optional per item; never show a dead button. */
export function ListenButton({ available = true, onListen }: ListenButtonProps) {
  if (!available) {
    return (
      <NoAudio>
        <IconMute />
        No audio
      </NoAudio>
    )
  }
  return (
    <Root type="button" onClick={onListen}>
      <IconListen />
      Listen <Kbd>{shortcutLabel(SHORTCUTS.playAudio)}</Kbd>
    </Root>
  )
}
