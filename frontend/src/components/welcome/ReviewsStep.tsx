import type { CSSProperties } from 'react'
import { CoralBud } from '../ui'
import { Box, Note, Tide } from './Welcome.styles'

interface ReviewsStepProps {
  hasPractice: boolean
}

const WAITS = [
  { label: 'Soon', height: 24 },
  { label: 'Days later', height: 44 },
  { label: 'Weeks later', height: 68 },
] as const

const REEF_HEIGHT = 92

const barStyle = (height: number) => ({ '--bar': `${height}px` }) as CSSProperties

export function ReviewsStep({ hasPractice }: ReviewsStepProps) {
  return (
    <>
      <Box>
        <Tide>
          {WAITS.map(wait => (
            <li key={wait.label}>
              <i style={barStyle(wait.height)} />
              {wait.label}
            </li>
          ))}
          <li>
            <i style={barStyle(REEF_HEIGHT)}>
              <CoralBud size={30} />
            </i>
            On your reef
          </li>
        </Tide>
      </Box>
      {hasPractice && <Note>Alphabet decks are practice only. Drill them any time.</Note>}
    </>
  )
}
