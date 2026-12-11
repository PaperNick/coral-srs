import { SwitchRow } from '../ui'

export interface SoundViewProps {
  autoplayLesson: boolean
  autoplayReview: boolean
  onSetAutoplayLesson: (autoplay: boolean) => void
  onSetAutoplayReview: (autoplay: boolean) => void
}

export function SoundView({
  autoplayLesson,
  autoplayReview,
  onSetAutoplayLesson,
  onSetAutoplayReview,
}: SoundViewProps) {
  return (
    <>
      <SwitchRow
        label="Auto-play audio · Lesson"
        description="Play each card’s audio as soon as you reveal it."
        checked={autoplayLesson}
        onChange={onSetAutoplayLesson}
      />
      <SwitchRow
        label="Auto-play audio · Review"
        description="Play a Review card’s audio after you answer it. Only on Reading cards that have audio."
        checked={autoplayReview}
        onChange={onSetAutoplayReview}
      />
    </>
  )
}
