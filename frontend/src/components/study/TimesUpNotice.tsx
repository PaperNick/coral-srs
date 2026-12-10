import styled from 'styled-components'
import { Notice } from '../ui/Notice'
import { IconTime } from '../ui/icons'

const Spacer = styled.div`
  margin-bottom: 12px;
`

/** The strip over the card when the session timer ends: a card is never cut in half. */
export function TimesUpNotice() {
  return (
    <Spacer>
      <Notice live icon={<IconTime />}>
        Time’s up. Finish this card and we’ll wrap up.
      </Notice>
    </Spacer>
  )
}
