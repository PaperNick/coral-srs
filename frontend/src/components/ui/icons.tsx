import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Pencil,
  PenLine,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
  Undo2,
  Waves,
} from 'lucide-react'
import type { LucideIcon, LucideProps } from 'lucide-react'

/**
 * Semantic names: screens say what an icon means (IconLearn), so one idea always looks the
 * same and a glyph changes in one place. Stroke is 2.2.
 */
const STROKE = 2.2
const brand = (props: LucideProps) => ({ strokeWidth: STROKE, 'aria-hidden': true, ...props })

const wrap = (Glyph: LucideIcon) =>
  function Wrapped(props: LucideProps) {
    return <Glyph {...brand(props)} />
  }

export const IconSettings = wrap(Settings)
export const IconEdit = wrap(Pencil)
export const IconLearn = wrap(BookOpen)
export const IconReview = wrap(Waves)
export const IconPractice = wrap(PenLine)
export const IconNext = wrap(ChevronRight)
export const IconAdd = wrap(Plus)
export const IconDelete = wrap(Trash2)
export const IconUndo = wrap(Undo2)
export const IconDown = wrap(ChevronDown)
export const IconNotYet = wrap(RotateCcw)
