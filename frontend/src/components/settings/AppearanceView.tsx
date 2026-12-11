import type { CSSProperties } from 'react'
import styled from 'styled-components'
import type { Theme } from '@shared/types'
import { paint, radius } from '../../styles/tokens'
import { ChoiceCard, ChoiceList, SwitchRow } from '../ui'

const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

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

function ThemeSwatch({ theme }: { theme: Theme }) {
  const [left, right] = SWATCHES[theme]
  return (
    <Swatch style={{ '--left': left, '--right': right } as CSSProperties} aria-hidden="true">
      <i />
      <i />
    </Swatch>
  )
}

export interface AppearanceViewProps {
  theme: Theme
  reduceMotion: boolean
  onSelectTheme: (theme: Theme) => void
  onSetReduceMotion: (reduced: boolean) => void
}

export function AppearanceView({
  theme,
  reduceMotion,
  onSelectTheme,
  onSetReduceMotion,
}: AppearanceViewProps) {
  return (
    <>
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
      <SwitchRow
        label="Calm motion"
        description="Fewer animations: things appear without moving. Follows your device’s setting until you choose."
        checked={reduceMotion}
        onChange={onSetReduceMotion}
      />
    </>
  )
}
