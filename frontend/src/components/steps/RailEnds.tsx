import styled from 'styled-components'
import { color, font, radius } from '../../styles/tokens'
import { focusRing } from '../../styles/mixins'
import {
  Count,
  CardHead,
  RailRow,
  StepCard,
  StepName,
  StepNode,
  StepWhen,
  wordsLabel,
} from './StepRail'

const AddButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 46px;
  padding: 0 14px;
  border: 2px dashed ${color.border};
  border-radius: ${radius.lg};
  background: transparent;
  color: ${color.text};
  font: 800 15px/1 ${font.body};
  cursor: pointer;

  span {
    color: ${color.textSecondary};
    font-size: 13.5px;
    font-weight: 600;
  }
  &:disabled {
    cursor: default;
    opacity: 0.55;
  }
  ${focusRing}
`

export function AddStepRow({ disabled, onAdd }: { disabled: boolean; onAdd: () => void }) {
  return (
    <RailRow>
      <StepNode tone="add" />
      <AddButton type="button" disabled={disabled} onClick={onAdd}>
        Add a step <span>at the end</span>
      </AddButton>
    </RailRow>
  )
}

/** The end of the rail: after the last step, a word is learned for good. */
export function ReefWordRow({ words }: { words: number }) {
  return (
    <RailRow>
      <StepNode tone="reef" />
      <StepCard $tone="reef">
        <CardHead>
          <div>
            <StepName>Reef word</StepName>
            <StepWhen>After the last step, a word is learned for good</StepWhen>
          </div>
          <Count $has={words > 0}>{wordsLabel(words)}</Count>
          <span />
        </CardHead>
      </StepCard>
    </RailRow>
  )
}
