import { useEffect, useState } from 'react'
import styled, { css } from 'styled-components'
import { AUTO_FINISH_MS } from '../../session'
import { countdown } from '../../styles/motion'
import { color } from '../../styles/tokens'
import { Button } from '../ui/Button'

const SECONDS = Math.ceil(AUTO_FINISH_MS / 1000)

const Wrap = styled.span`
  display: flex;
`

/* The pill is as wide counting as resting (16 + 8 gap + 24 for the seconds + 16 = 32 + 32), so it
   never moves, and the label and seconds sit centered in it. The text is the main color while
   counting: the secondary one is too faint over the fill. */
const Root = styled(Button)<{ $counting: boolean }>`
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 0 32px;
  ${p =>
    p.$counting &&
    css`
      padding: 0 16px;
      color: ${color.text};
    `}
`

const Track = styled.span`
  position: absolute;
  inset: 0;
  z-index: -1;
  background: ${color.panel};
`

const Fill = styled.span`
  position: absolute;
  inset: 0;
  background: ${color.water};
  ${countdown(AUTO_FINISH_MS)}
`

const Seconds = styled.span`
  width: 24px;
  font-variant-numeric: tabular-nums;
`

/** Says once that the review is about to finish; it is on the page before it has anything to say. */
const Announcement = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`

function SecondsLeft() {
  const [seconds, setSeconds] = useState(SECONDS)
  useEffect(() => {
    const id = window.setInterval(() => setSeconds(value => Math.max(1, value - 1)), 1000)
    return () => window.clearInterval(id)
  }, [])
  return <Seconds aria-hidden="true">· {seconds}</Seconds>
}

interface FinishButtonProps {
  counting: boolean
  onClick: () => void
}

/** Finish review. While `counting`, it fills up and shows the seconds until it finishes by itself. */
export function FinishButton({ counting, onClick }: FinishButtonProps) {
  return (
    <Wrap>
      <Root variant="quiet" $counting={counting} onClick={onClick}>
        {counting && (
          <Track aria-hidden="true" data-testid="auto-finish">
            <Fill />
          </Track>
        )}
        Finish review
        {counting && <SecondsLeft />}
      </Root>
      <Announcement aria-live="polite">
        {counting && `Finishing the review in ${SECONDS} seconds. Press Escape to stay.`}
      </Announcement>
    </Wrap>
  )
}
