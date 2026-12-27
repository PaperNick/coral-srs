import type { WordSample } from '../../welcome'
import { IconNext } from '../ui'
import { Box, Caption, Down, Into, Words } from './Welcome.styles'

interface LessonsStepProps {
  sample: WordSample | null
}

export function LessonsStep({ sample }: LessonsStepProps) {
  const words = sample && (
    <Words lang={sample.language}>
      {sample.words.map(word => (
        <span key={word}>{word}</span>
      ))}
    </Words>
  )
  return (
    <>
      {words && (
        <>
          <Box>
            <Caption>A lesson</Caption>
            {words}
          </Box>
          <Down>
            <IconNext size={20} />
          </Down>
        </>
      )}
      <Into>
        <Caption>Your reviews</Caption>
        {words}
      </Into>
    </>
  )
}
