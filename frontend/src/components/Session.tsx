import type { RatingCount } from '../ratings'
import LessonSession from './LessonSession'
import ReviewSession from './ReviewSession'
import type { SessionMinutes } from '../timer'
import type { AnswerMode, SessionMode } from '@shared/types'

/**
 * `reviewLimit` undefined takes every due item; `retention` is the learner's own memory target
 * for the deck, if they set one; `onMore` offers another lesson or review.
 */
interface SessionProps {
  mode: SessionMode
  dataset: string
  language: string
  unit?: string
  answerMode: AnswerMode
  sessionMinutes: SessionMinutes
  reviewLimit: number | undefined
  retention: number | undefined
  autoplayLesson: boolean
  autoplayReview: boolean
  markCorrect: boolean
  ratingButtons: RatingCount
  onDone: () => void
  onReview: () => void
  onMore: () => void
}

/** Route a session to its lesson or review implementation. */
export default function Session({
  mode,
  dataset,
  language,
  unit,
  answerMode,
  sessionMinutes,
  reviewLimit,
  retention,
  autoplayLesson,
  autoplayReview,
  markCorrect,
  ratingButtons,
  onDone,
  onReview,
  onMore,
}: SessionProps) {
  if (mode === 'lesson') {
    return (
      <LessonSession
        dataset={dataset}
        language={language}
        unit={unit}
        autoplay={autoplayLesson}
        onDone={onDone}
        onReview={onReview}
        onMore={onMore}
      />
    )
  }

  return (
    <ReviewSession
      dataset={dataset}
      language={language}
      unit={unit}
      answerMode={answerMode}
      sessionMinutes={sessionMinutes}
      reviewLimit={reviewLimit}
      retention={retention}
      autoplay={autoplayReview}
      markCorrect={markCorrect}
      ratingButtons={ratingButtons}
      onDone={onDone}
      onMore={onMore}
    />
  )
}
