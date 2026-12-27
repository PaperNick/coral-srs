import { css, keyframes } from 'styled-components'
import { dur, ease, play, rise } from './tokens'

/**
 * Flat only (transform, opacity, width, color). Durations are tokens, so reduced motion
 * calms all of it. Stagger siblings by setting `--i` on the element.
 */

const fade = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`
export const fadeOut = keyframes`
  to { opacity: 0; }
`
const riseKf = keyframes`
  from { opacity: 0; transform: translateY(${rise}) scale(0.985); }
  to { opacity: 1; transform: none; }
`
export const dropKf = keyframes`
  to { opacity: 0; transform: translateY(calc(${rise} * 0.6)) scale(0.99); }
`
const growKf = keyframes`
  from { transform: scale(0); }
  to { transform: scale(1); }
`
const popKf = keyframes`
  from { opacity: 0; transform: scale(0.9); }
  to { opacity: 1; transform: none; }
`
/** Needs `--wave-len` on the element. */
const driftKf = keyframes`
  to { transform: translateX(calc(var(--wave-len, 160px) * -1)); }
`
const spinKf = keyframes`
  to { transform: rotate(-360deg); }
`

const countdownKf = keyframes`
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
`

const stagger = css`
  animation-delay: calc(var(--i, 0) * ${dur.stagger});
`

export const fadeIn = css`
  animation: ${fade} ${dur.base} ${ease.out} both;
  ${stagger}
`
export const viewFade = css`
  animation: ${fade} ${dur.slow} ${ease.out} both;
`
export const riseIn = css`
  animation: ${riseKf} ${dur.base} ${ease.out} both;
  ${stagger}
`
export const popIn = css`
  animation: ${popKf} ${dur.base} ${ease.spring} both;
  ${stagger}
`
export const growIn = css`
  transform-origin: 50% 100%;
  animation: ${growKf} ${dur.celebration} ${ease.spring} both;
  ${stagger}
`
export const spinLoop = css`
  animation: ${spinKf} 1.2s linear infinite;
  animation-play-state: ${play};
`
export const driftLoop = css`
  animation: ${driftKf} ${dur.drift} linear infinite;
  animation-play-state: ${play};
`

/** Fills left to right over `ms`; calm motion holds it empty, so show seconds as text too. */
export const countdown = (ms: number) => css`
  transform-origin: left;
  transform: scaleX(0);
  animation: ${countdownKf} ${ms}ms linear forwards;
  animation-play-state: ${play};
`
