import type { ReactNode } from 'react'
import styled, { css } from 'styled-components'
import { textDirection } from '../../lang'
import { font, paint, radius } from '../../styles/tokens'
import { IconMeaning, IconReading, IconRecall } from '../ui/icons'

/**
 * The study card: the one surface every question lives on (review, lesson, practice).
 * Its VARIANT is the question type and must be readable at a glance, with four cues that
 * stay identical in light and dark: surface, edge, icon and field.
 *
 *   meaning = paper (Shell) · straight edge · "Aa" bubble · white sans field
 *   reading = deep water (Ink) · wavy edge · sound wave · dark mono field
 *   recall  = water (Foam) · eye · no field (nothing to type)
 *
 * Results never repaint the card.
 */
export type StudyVariant = 'meaning' | 'reading' | 'recall'

interface VariantTheme {
  bg: string
  fg: string
  sub: string
  tagBg: string
  tagFg: string
  field: string
  fieldFg: string
  fieldLine: string
  panel: string
}

const THEMES: Record<StudyVariant, VariantTheme> = {
  meaning: {
    bg: paint.shell,
    fg: paint.ink,
    sub: paint.sea,
    tagBg: paint.ink,
    tagFg: paint.shell,
    field: 'var(--neutral-white)',
    fieldFg: paint.ink,
    fieldLine: 'var(--neutral-line)',
    panel: 'var(--neutral-white)',
  },
  reading: {
    bg: paint.ink,
    fg: paint.shell,
    sub: paint.foam,
    tagBg: paint.foam,
    tagFg: paint.ink,
    field: 'var(--neutral-abyss)',
    fieldFg: paint.foam,
    fieldLine: paint.sea,
    panel: 'var(--neutral-reef)',
  },
  recall: {
    bg: paint.foam,
    fg: paint.ink,
    sub: paint.sea,
    tagBg: paint.sea,
    tagFg: paint.shell,
    field: 'var(--neutral-white)',
    fieldFg: paint.ink,
    fieldLine: paint.sea,
    panel: 'var(--neutral-white)',
  },
}

/** Sets the variant's colors as CSS variables, so every part inside (`var(--c-*)`) follows. */
const themeVars = (variant: StudyVariant) => {
  const theme = THEMES[variant]
  return css`
    --c-bg: ${theme.bg};
    --c-fg: ${theme.fg};
    --c-sub: ${theme.sub};
    --c-tag-bg: ${theme.tagBg};
    --c-tag-fg: ${theme.tagFg};
    --c-field: ${theme.field};
    --c-field-fg: ${theme.fieldFg};
    --c-field-line: ${theme.fieldLine};
    --c-panel: ${theme.panel};
  `
}

const Root = styled.article<{ $variant: StudyVariant }>`
  ${p => themeVars(p.$variant)}
  position: relative;
  overflow: hidden;
  border-radius: 28px;
  background: var(--c-bg);
  color: var(--c-fg);
  min-width: 0;
`

const Face = styled.div<{ $variant: StudyVariant }>`
  position: relative;
  padding: 18px 20px 26px;
  text-align: center;

  /* the reading card's wavy edge: a sound wave between word and field */
  ${p =>
    p.$variant === 'reading' &&
    css`
      &::after {
        content: '';
        position: absolute;
        left: 0;
        right: 0;
        bottom: -1px;
        height: 14px;
        background: var(--neutral-abyss);
        -webkit-mask: var(--wave-shape) 0 0 / 70px 14px repeat-x;
        mask: var(--wave-shape) 0 0 / 70px 14px repeat-x;
      }
      html.dark &::after {
        background: var(--neutral-trench);
      }
    `}
`

const Body = styled.div<{ $variant: StudyVariant }>`
  padding: 16px 18px 18px;
  ${p =>
    p.$variant === 'reading'
      ? css`
          background: var(--neutral-abyss);
          html.dark & {
            background: var(--neutral-trench);
          }
        `
      : css`
          border-top: 3px solid var(--c-field-line);
        `}

  > * {
    min-width: 0;
  }
`

const Tag = styled.span`
  position: absolute;
  top: 16px;
  left: 16px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 8px 14px 8px 9px;
  border-radius: ${radius.pill};
  background: var(--c-tag-bg);
  color: var(--c-tag-fg);
  font: 800 14px/1 ${font.body};
  letter-spacing: 0.1em;
  text-transform: uppercase;

  svg {
    width: 22px;
    height: 22px;
  }
`

const AudioSlot = styled.div`
  position: absolute;
  top: 14px;
  right: 16px;
`

const WordText = styled.div`
  margin: 40px 0 6px;
  font: 700 clamp(64px, 11vw, 104px) / 1.15 ${font.script};
`

const Prompt = styled.div`
  font: 700 17px/1.3 ${font.body};
  color: var(--c-sub);
`

const ICONS = { meaning: IconMeaning, reading: IconReading, recall: IconRecall }
const TAG_LABEL: Record<StudyVariant, string> = {
  meaning: 'Meaning',
  reading: 'Reading',
  recall: 'Recall',
}

export interface StudyCardProps {
  variant: StudyVariant
  children: ReactNode
}

/** The card shell. Build it from `CardFace` and `CardBody`. */
export function StudyCard({ variant, children }: StudyCardProps) {
  return (
    <Root $variant={variant}>
      {children}
    </Root>
  )
}

export interface CardFaceProps {
  variant: StudyVariant
  word: string
  /** Language tag of the word (`ko`, `zh-Hant`, `ar`): picks the font and the reading direction. */
  lang: string
  /** "What does it mean?" / "How does it sound?" / "Do you know it?" */
  prompt?: string
  /** Top-right slot, normally a `ListenButton` (or the "No audio" note). */
  audio?: ReactNode
  /** Under the prompt: `WordPips`, a thinking hint, a "Learning" chip. */
  children?: ReactNode
}

export function CardFace({
  variant,
  word,
  lang,
  prompt,
  audio,
  children,
}: CardFaceProps) {
  const Icon = ICONS[variant]
  return (
    <Face $variant={variant}>
      <Tag>
        <Icon />
        {TAG_LABEL[variant]}
      </Tag>
      {audio && <AudioSlot>{audio}</AudioSlot>}
      <WordText lang={lang} dir={textDirection(lang)} data-testid="study-word">
        {word}
      </WordText>
      {prompt && <Prompt>{prompt}</Prompt>}
      {children}
    </Face>
  )
}

export function CardBody({ variant, children }: { variant: StudyVariant; children: ReactNode }) {
  return <Body $variant={variant}>{children}</Body>
}
