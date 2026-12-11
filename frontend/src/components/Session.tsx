import LessonSession from './LessonSession'
import ReviewSession from './ReviewSession'
import type { SessionMinutes } from '../timer'
import type { AnswerMode, SessionMode } from '@shared/types'

/**
 * `reviewLimit` undefined takes every due item; `onMore` offers another review.
 */
interface SessionProps {
  mode: SessionMode
  dataset: string
  language: string
  answerMode: AnswerMode
  sessionMinutes: SessionMinutes
  reviewLimit: number | undefined
  autoplayLesson: boolean
  autoplayReview: boolean
  markCorrect: boolean
  onDone: () => void
  onReview: () => void
  onMore: () => void
}

/** Route a session to its lesson or review implementation. */
export default function Session({
  mode,
  dataset,
  language,
  answerMode,
  sessionMinutes,
  reviewLimit,
  autoplayLesson,
  autoplayReview,
  markCorrect,
  onDone,
  onReview,
  onMore,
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
      sessionMinutes={sessionMinutes}
      reviewLimit={reviewLimit}
      autoplay={autoplayReview}
      markCorrect={markCorrect}
      onDone={onDone}
      onMore={onMore}
    />
  )
}
