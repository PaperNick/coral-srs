import LessonSession from './LessonSession'
import ReviewSession from './ReviewSession'
import type { AnswerMode, SessionMode } from '@shared/types'

interface SessionProps {
  mode: SessionMode
  dataset: string
  language: string
  answerMode: AnswerMode
  autoplayLesson: boolean
  autoplayReview: boolean
  markCorrect: boolean
  onDone: () => void
  onReview: () => void
}

/** Route a session to its lesson or review implementation. */
export default function Session({
  mode,
  dataset,
  language,
  answerMode,
  autoplayLesson,
  autoplayReview,
  markCorrect,
  onDone,
  onReview,
}: SessionProps) {
  if (mode === 'lesson') {
    return (
      <LessonSession
        dataset={dataset}
        language={language}
        autoplay={autoplayLesson}
        onDone={onDone}
        onReview={onReview}
      />
    )
  }

  return (
    <ReviewSession
      dataset={dataset}
      language={language}
      answerMode={answerMode}
      autoplay={autoplayReview}
      markCorrect={markCorrect}
      onDone={onDone}
    />
  )
}
