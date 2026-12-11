import { SwitchRow } from '../ui'

export interface GradingViewProps {
  markCorrect: boolean
  onSetMarkCorrect: (markCorrect: boolean) => void
}

export function GradingView({ markCorrect, onSetMarkCorrect }: GradingViewProps) {
  return (
    <SwitchRow
      label="Mark Correct"
      description="Show a button to mark a mistyped answer correct after grading."
      checked={markCorrect}
      onChange={onSetMarkCorrect}
    />
  )
}
