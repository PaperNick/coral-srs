import { useEffect, useRef, useState } from 'react'
import type { DatasetSummary } from '@shared/types'
import { decksOf, languageOptions, sampleWords } from '../../welcome'
import { Button, Pippy } from '../ui'
import type { PippyPose } from '../ui'
import { LanguageStep } from './LanguageStep'
import { LessonsStep } from './LessonsStep'
import { ReviewsStep } from './ReviewsStep'
import { Body, Dots, Foot, Lead, Screen, Top } from './Welcome.styles'

type Step = 'languages' | 'lessons' | 'reviews'

const FIRST_VISIT_STEPS: readonly Step[] = ['languages', 'lessons', 'reviews']
const REPLAY_STEPS: readonly Step[] = ['lessons', 'reviews']

const COPY: Record<Step, { pose: PippyPose; title: string; lead: string }> = {
  languages: {
    pose: 'wave',
    title: 'Welcome to the shore.',
    lead: 'What are you learning? Pick one or more.',
  },
  lessons: {
    pose: 'study',
    title: 'Lessons bring new words.',
    lead: 'You meet a few at a time. Finish a lesson and they join your reviews.',
  },
  reviews: {
    pose: 'happy',
    title: 'Reviews make them stick.',
    lead: 'We bring each word back before it fades. The better you know it, the longer it waits.',
  },
}

/**
 * @property pickLanguages - False when replayed from Settings, which explains again without touching any deck.
 * @property onFinish - The picked language codes; none means every deck stays as it is.
 */
interface WelcomeProps {
  datasets: DatasetSummary[]
  pickLanguages: boolean
  onFinish: (picked: string[]) => void
}

function nextLabel(step: Step, pickedCount: number, firstVisit: boolean): string {
  if (step === 'languages') {
    return pickedCount > 0 ? 'Continue' : 'Pick a language'
  }
  if (step === 'lessons') {
    return 'Next'
  }
  return firstVisit ? 'Go to the shore' : 'Back to the shore'
}

/** The first visit: pick what you're learning, then what lessons and reviews do. */
export default function Welcome({ datasets, pickLanguages, onFinish }: WelcomeProps) {
  const steps = pickLanguages ? FIRST_VISIT_STEPS : REPLAY_STEPS
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const step = steps[index]
  const { pose, title, lead } = COPY[step]
  const choosing = step === 'languages'
  const decks = decksOf(datasets, picked)

  // Each step is a new screen: start at its heading, not on the button that was pressed.
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus()
  }, [step])

  const toggle = (code: string) =>
    setPicked(current =>
      current.includes(code) ? current.filter(entry => entry !== code) : [...current, code]
    )

  const next = () => {
    if (index < steps.length - 1) {
      setIndex(current => current + 1)
      return
    }
    onFinish(picked)
  }

  const back = () => setIndex(current => current - 1)

  const renderStep = () => {
    if (step === 'languages') {
      return <LanguageStep options={languageOptions(datasets)} picked={picked} onToggle={toggle} />
    }
    if (step === 'lessons') {
      return <LessonsStep sample={sampleWords(decks)} />
    }
    return <ReviewsStep hasPractice={decks.some(deck => deck.mode !== 'srs')} />
  }

  return (
    <Screen>
      <Top>
        {index > 0 && (
          <Button variant="quiet" onClick={back}>
            Back
          </Button>
        )}
        <Dots aria-hidden="true">
          {steps.map(entry => (
            <i key={entry} data-on={entry === step} />
          ))}
        </Dots>
        {!choosing && (
          <Button variant="quiet" onClick={() => onFinish(picked)}>
            Skip
          </Button>
        )}
      </Top>

      <Body key={step}>
        <Pippy pose={pose} />
        <h1 ref={headingRef} tabIndex={-1}>
          {title}
        </h1>
        <Lead>{lead}</Lead>
        {renderStep()}
      </Body>

      <Foot>
        <Button variant="primary" block disabled={choosing && !picked.length} onClick={next}>
          {nextLabel(step, picked.length, pickLanguages)}
        </Button>
        {choosing && (
          <Button variant="quiet" block onClick={() => onFinish([])}>
            Show me everything
          </Button>
        )}
      </Foot>
    </Screen>
  )
}
