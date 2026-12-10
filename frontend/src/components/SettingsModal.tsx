import type { CSSProperties } from 'react'
import styled from 'styled-components'
import type { Theme } from '@shared/types'
import { SESSION_MINUTES } from '../timer'
import type { SessionMinutes } from '../timer'
import { color, font, paint, radius, text } from '../styles/tokens'
import { ChoiceCard, ChoiceList, Modal, ModalSection, SegmentedControl, SwitchRow } from './ui'
import type { SegmentOption } from './ui'

interface SettingsModalProps {
  open: boolean
  theme: Theme
  autoplayLesson: boolean
  autoplayReview: boolean
  markCorrect: boolean
  reduceMotion: boolean
  sessionMinutes: SessionMinutes
  onSelectTheme: (theme: Theme) => void
  onSetAutoplayLesson: (autoplay: boolean) => void
  onSetAutoplayReview: (autoplay: boolean) => void
  onSetMarkCorrect: (markCorrect: boolean) => void
  onSetReduceMotion: (reduced: boolean) => void
  onSelectSessionMinutes: (minutes: SessionMinutes) => void
  onClose: () => void
}

const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const SESSION_OPTIONS: SegmentOption<SessionMinutes>[] = SESSION_MINUTES.map(minutes => ({
  value: minutes,
  label: minutes === 0 ? 'Off' : minutes,
  sub: minutes === 0 ? undefined : 'min',
}))

/** Flat swatch pairs [left, right]: Paper and Abyss, split with a hard edge, never a gradient. */
const SWATCHES: Record<Theme, [string, string]> = {
  light: ['var(--neutral-paper)', 'var(--neutral-paper)'],
  dark: ['var(--neutral-abyss)', 'var(--neutral-abyss)'],
  system: ['var(--neutral-paper)', 'var(--neutral-abyss)'],
}

const Swatch = styled.span`
  position: relative;
  flex: none;
  width: 72px;
  height: 40px;
  border-radius: ${radius.sm};
  overflow: hidden;

  i {
    position: absolute;
    top: 0;
    bottom: 0;
  }
  i:first-child {
    left: 0;
    right: 50%;
    background: var(--left);
  }
  i:last-child {
    left: 50%;
    right: 0;
    background: var(--right);
  }
  &::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 8px;
    width: 22px;
    height: 8px;
    margin-left: -11px;
    border-radius: 4px;
    background: ${paint.coral};
  }
`

const Hint = styled.p`
  margin: -6px 0 12px;
  color: ${color.textSecondary};
  font-size: ${text.caption};
`

const Intro = styled.p`
  margin: 0 0 12px;
  font: 800 ${text.small} / 1.2 ${font.body};
`

function ThemeSwatch({ theme }: { theme: Theme }) {
  const [left, right] = SWATCHES[theme]
  return (
    <Swatch style={{ '--left': left, '--right': right } as CSSProperties} aria-hidden="true">
      <i />
      <i />
    </Swatch>
  )
}

/**
 * Global app settings in the kit's modal. Themes are pick-one cards; audio and
 * motion are switches.
 */
export default function SettingsModal({
  open,
  theme,
  autoplayLesson,
  autoplayReview,
  markCorrect,
  reduceMotion,
  sessionMinutes,
  onSelectTheme,
  onSetAutoplayLesson,
  onSetAutoplayReview,
  onSetMarkCorrect,
  onSetReduceMotion,
  onSelectSessionMinutes,
  onClose,
}: SettingsModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="Settings">
      <ModalSection>
        <Intro>Theme</Intro>
        <ChoiceList>
          {THEME_OPTIONS.map(option => (
            <ChoiceCard
              key={option.value}
              selected={theme === option.value}
              label={option.label}
              preview={<ThemeSwatch theme={option.value} />}
              onClick={() => onSelectTheme(option.value)}
            />
          ))}
        </ChoiceList>
      </ModalSection>

      <ModalSection>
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
        <SwitchRow
          label="Mark Correct"
          description="Show a button to mark a mistyped answer correct after grading."
          checked={markCorrect}
          onChange={onSetMarkCorrect}
        />
      </ModalSection>

      <ModalSection>
        <Intro>End reviews and practice after…</Intro>
        <Hint>
          When time’s up you finish the card you’re on, then see your summary. Lessons aren’t timed.
        </Hint>
        <SegmentedControl
          label="Session timer"
          value={sessionMinutes}
          options={SESSION_OPTIONS}
          onChange={onSelectSessionMinutes}
        />
      </ModalSection>

      <ModalSection>
        <SwitchRow
          label="Calm motion"
          description="Fewer animations: things appear without moving. Follows your device’s setting until you choose."
          checked={reduceMotion}
          onChange={onSetReduceMotion}
        />
      </ModalSection>
    </Modal>
  )
}
