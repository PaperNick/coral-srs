import {
  AudioLines,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  CornerDownLeft,
  Download,
  Eye,
  EyeOff,
  Flag,
  Keyboard,
  Layers,
  Link2,
  Pause,
  Pencil,
  PenLine,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react'
import type { LucideIcon, LucideProps } from 'lucide-react'

/**
 * Semantic names: screens say what an icon means (IconNotYet), so one idea always looks the
 * same and a glyph changes in one place. All lucide, except the Aa bubble, the wave crest
 * and the two sliders. Stroke is 2.2.
 */
const STROKE = 2.2
const brand = (props: LucideProps) => ({ strokeWidth: STROKE, 'aria-hidden': true, ...props })

/** Meaning: a speech bubble with "Aa" (a word in your own language). */
export function IconMeaning(props: LucideProps) {
  const { size = 24, color = 'currentColor', ...rest } = brand(props)
  return (
    <svg
      {...rest}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={rest.strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17.5H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5Z" />
      <path d="M6.5 14.5 8.6 9l2.1 5.5M7.2 12.8h2.8" />
      <path d="M16.8 11.2v3.3M16.8 12.9a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0Z" />
    </svg>
  )
}

/** Run: a wave breaking (answers in a row). */
export function IconRun(props: LucideProps) {
  const { size = 24, color = 'currentColor', ...rest } = brand(props)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={rest.strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.5 18.5c3 0 4.5-2.2 6-5.5S12 6 15.5 6c2.6 0 4.5 1.8 4.5 4.1 0 1.9-1.4 3.2-3.1 3.2-1.4 0-2.4-1-2.4-2.2" />
      <path d="M2.5 21.5h19" />
    </svg>
  )
}

/** Deck settings: two sliders, as in the mockups (a lighter mark than Lucide's three). */
export function IconDeckSettings(props: LucideProps) {
  const { size = 24, color = 'currentColor', ...rest } = brand(props)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={rest.strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  )
}

const wrap = (Glyph: LucideIcon) =>
  function Wrapped(props: LucideProps) {
    return <Glyph {...brand(props)} />
  }

export const IconReading = wrap(AudioLines)
export const IconRecall = wrap(Eye)
export const IconHidden = wrap(EyeOff)
export const IconDecks = wrap(Layers)
export const IconInstall = wrap(Download)
export const IconRefresh = wrap(RefreshCw)
export const IconLink = wrap(Link2)
export const IconRight = wrap(Check)
export const IconNotYet = wrap(RotateCcw)
export const IconListen = wrap(Volume2)
export const IconMute = wrap(VolumeX)
export const IconEnter = wrap(CornerDownLeft)
export const IconEdit = wrap(Pencil)
export const IconMemory = wrap(Brain)
export const IconSettings = wrap(Settings)
export const IconLearn = wrap(BookOpen)
export const IconReview = wrap(Waves)
export const IconPractice = wrap(PenLine)
export const IconType = wrap(Keyboard)
export const IconAdd = wrap(Plus)
export const IconDelete = wrap(Trash2)
export const IconUndo = wrap(Undo2)
export const IconNext = wrap(ChevronRight)
export const IconDown = wrap(ChevronDown)
export const IconTime = wrap(Clock)
export const IconPause = wrap(Pause)
export const IconRound = wrap(Flag)
