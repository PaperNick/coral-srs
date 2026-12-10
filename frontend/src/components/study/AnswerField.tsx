import { forwardRef } from 'react'
import type { InputHTMLAttributes } from 'react'
import styled, { css } from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { font, paint } from '../../styles/tokens'
import { IconEnter, IconMeaning, IconNotYet, IconReading, IconRight } from '../ui/icons'

export type FieldState = 'idle' | 'ok' | 'no'

const Root = styled.div<{ $done: boolean }>`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 6px 6px 8px;
  border: 3px ${p => (p.$done ? 'dashed' : 'solid')} var(--c-field-line);
  border-radius: 18px;
  background: var(--c-field);

  &:focus-within {
    border-color: ${paint.coral};
  }
`

const Glyph = styled.span`
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--c-tag-bg);
  color: var(--c-tag-fg);

  svg {
    width: 24px;
    height: 24px;
  }
`

const Text = styled.input<{ $mono: boolean }>`
  flex: 1 1 0;
  width: 0;
  min-width: 0;
  height: 44px;
  border: 0;
  background: transparent;
  color: var(--c-field-fg);
  font: 600 20px/1 ${p => (p.$mono ? font.mono : font.body)};
  ${p => p.$mono && 'letter-spacing: 0.04em;'}

  &:focus {
    outline: none;
  }
  &::placeholder {
    color: var(--c-sub);
    opacity: 0.85;
  }
`

const Go = styled.button`
  display: grid;
  place-items: center;
  flex: none;
  height: 44px;
  min-width: 52px;
  border: 0;
  border-radius: 12px;
  background: var(--c-tag-bg);
  color: var(--c-tag-fg);
  cursor: pointer;

  svg {
    width: 22px;
    height: 22px;
  }
  ${focusRing}
`

const markTone = (state: 'ok' | 'no', reading: boolean) => {
  if (state === 'ok') {
    return css`
      background: ${reading ? paint.foam : paint.sea};
      color: ${reading ? paint.ink : paint.shell};
    `
  }
  return css`
    background: ${reading ? paint.peach : 'var(--paint-clay)'};
    color: ${reading ? paint.ink : paint.shell};
  `
}

const Mark = styled.span<{ $state: 'ok' | 'no'; $reading: boolean }>`
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  margin-right: 6px;
  border-radius: 50%;
  ${p => markTone(p.$state, p.$reading)}

  svg {
    width: 18px;
    height: 18px;
  }
`

/**
 * `state` keeps the typed answer visible after grading; `onSubmit` is the Enter button, not the Enter key.
 */
export interface AnswerFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onSubmit'> {
  kind: 'meaning' | 'reading'
  state?: FieldState
  onSubmit?: () => void
}

/** The typed-answer field. Same bones on both question types; the card's variant restyles it. */
export const AnswerField = forwardRef<HTMLInputElement, AnswerFieldProps>(function AnswerField(
  { kind, state = 'idle', onSubmit, disabled, ...rest },
  ref
) {
  const Icon = kind === 'meaning' ? IconMeaning : IconReading
  const done = state !== 'idle'
  return (
    <Root $done={done}>
      <Glyph>
        <Icon />
      </Glyph>
      <Text
        ref={ref}
        $mono={kind === 'reading'}
        disabled={disabled || done}
        aria-label={kind === 'meaning' ? 'Type the meaning' : 'Type the reading'}
        placeholder={kind === 'meaning' ? 'in English…' : 'in letters…'}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        {...rest}
      />
      {state === 'ok' || state === 'no' ? (
        <Mark $state={state} $reading={kind === 'reading'}>
          {state === 'ok' ? <IconRight /> : <IconNotYet />}
        </Mark>
      ) : (
        <Go type="button" aria-label="Check" onClick={onSubmit}>
          <IconEnter />
        </Go>
      )}
    </Root>
  )
})
