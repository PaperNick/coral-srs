import { useState } from 'react'
import styled from 'styled-components'
import type { SrsStageRemoval } from '@shared/types'
import { border, color, font, radius } from '../../styles/tokens'
import { focusRing } from '../../styles/mixins'
import { Button } from '../ui/Button'
import { ChoiceCard, ChoiceList } from '../ui/ChoiceCard'
import { IconDelete } from '../ui/icons'
import { CardBody } from './StepRail'

type Choice = SrsStageRemoval['action']

/**
 * `label` reads like "3 · Apprentice III · 8 hours".
 */
export interface MoveTarget {
  id: number
  number: number
  label: string
}

/**
 * `defaultTarget` is the preselected step after the deleted one, or before it;
 * `lapseResetStep` is where missed words restart.
 */
interface DeleteStepPanelProps {
  targets: MoveTarget[]
  defaultTargetId: number | undefined
  restartsMissed: boolean
  onKeep: () => void
  onDelete: (removal: SrsStageRemoval) => void
}

const Pick = styled.select`
  width: 100%;
  height: 46px;
  padding: 0 12px;
  border: ${border.width} solid ${color.border};
  border-radius: ${radius.sm};
  background: ${color.bg};
  color: ${color.text};
  font: 700 15px/1 ${font.body};
  ${focusRing}
`

const Note = styled.p`
  margin: 0;
  font: 600 14px/1.35 ${font.body};
`

const Foot = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
`

const KeepAction = styled.span`
  margin-right: auto;
`

/** The question inside the row being deleted: where should its words go? */
export function DeleteStepPanel({
  targets,
  defaultTargetId,
  restartsMissed,
  onKeep,
  onDelete,
}: DeleteStepPanelProps) {
  const canMove = targets.length > 0
  const [choice, setChoice] = useState<Choice>(canMove ? 'move' : 'burn')
  const [targetId, setTargetId] = useState(defaultTargetId ?? targets[0]?.id ?? 0)

  const confirm = () => {
    if (choice === 'move') {
      onDelete({ action: 'move', targetStageId: targetId })
      return
    }
    onDelete({ action: choice })
  }

  return (
    <CardBody>
      <ChoiceList role="group" aria-label="What happens to the words">
        <ChoiceCard
          selected={choice === 'move'}
          disabled={!canMove}
          label="Move them to another step"
          description="They keep going from there."
          onClick={() => setChoice('move')}
        />
        {choice === 'move' && canMove && (
          <Pick
            aria-label="Move the words to"
            value={targetId}
            onChange={event => setTargetId(Number(event.target.value))}
          >
            {targets.map(target => (
              <option key={target.id} value={target.id}>
                {target.label}
              </option>
            ))}
          </Pick>
        )}
        <ChoiceCard
          selected={choice === 'burn'}
          label="Make them reef words"
          description="Learned for good; no more reviews."
          onClick={() => setChoice('burn')}
        />
        <ChoiceCard
          selected={choice === 'reset-new'}
          label="Start them over"
          description="Back to new; they'll show up in lessons again."
          onClick={() => setChoice('reset-new')}
        />
      </ChoiceList>
      {restartsMissed && <Note>Missed words will restart at the first step that is left.</Note>}
      <Foot>
        <KeepAction>
          <Button variant="quiet" onClick={onKeep}>
            Keep step
          </Button>
        </KeepAction>
        <Button variant="primary" icon={<IconDelete size={18} />} onClick={confirm}>
          Delete step
        </Button>
      </Foot>
    </CardBody>
  )
}
