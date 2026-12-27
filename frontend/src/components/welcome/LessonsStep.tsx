import type { WordSample } from '../../welcome'
import { IconNext } from '../ui'
import { Box, Down, Into, Words } from './Welcome.styles'

interface LessonsStepProps {
  sample: WordSample | null
}

export function LessonsStep({ sample }: LessonsStepProps) {
  if (!sample) {
    return <Into>Your reviews</Into>
  }
  return (
    <>
      <Box>
        <Words lang={sample.language}>
          {sample.words.map(word => (
            <span key={word}>{word}</span>
          ))}
        </Words>
      </Box>
      <Down>
        <IconNext size={20} />
      </Down>
      <Into>Your reviews</Into>
    </>
  )
}
