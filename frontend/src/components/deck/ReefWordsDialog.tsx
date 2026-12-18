import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import styled from 'styled-components'
import type { MemoryInfo, QuestionType, ReefWord } from '@shared/types'
import { DAY_MS } from '@shared/fsrs7'
import { joinMeanings, joinReadings, matchesQuery } from '../../decks/cardList'
import { errorMessage } from '../../errors'
import { formatCount } from '../../format'
import { store } from '../../store'
import { color, font, radius, text } from '../../styles/tokens'
import { Button, Chip, IconNext, Input, Loading, Modal, ModalFooter, UndoToast } from '../ui'

const Lead = styled.p`
  margin: 0 0 12px;
  color: ${color.textSecondary};
  font-size: ${text.caption};
  line-height: 1.4;

  b {
    color: ${color.text};
  }
`

const Search = styled.div`
  margin-bottom: 10px;
`

const List = styled.ul`
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
`

const Row = styled.button`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  border-radius: ${radius.lg};
  background: ${color.panel};
  color: ${color.text};
  text-align: left;
  cursor: pointer;

  .chars {
    display: block;
    margin-bottom: 4px;
    font: 700 20px/1.25 ${font.script};
    overflow-wrap: anywhere;
  }
  .meaning {
    display: block;
    font: 800 ${text.small} / 1.2 ${font.body};
  }
  .reading {
    display: block;
    margin-top: 3px;
    color: ${color.textSecondary};
    font: 600 ${text.caption} / 1.25 ${font.body};
  }
`

const Empty = styled.p`
  margin: 14px 0;
  color: ${color.textSecondary};
  text-align: center;
`

const Word = styled.div`
  display: grid;
  gap: 6px;
  justify-items: center;
  margin-bottom: 14px;
  text-align: center;

  .chars {
    font: 700 44px/1.1 ${font.script};
  }
  .reading {
    color: ${color.textSecondary};
    font: 600 ${text.small} / 1 ${font.mono};
  }
`

const Memories = styled.ul`
  display: grid;
  gap: 8px;
  margin: 0 0 12px;
  padding: 0;
  list-style: none;

  li {
    padding: 10px 12px;
    border-radius: ${radius.lg};
    background: ${color.panel};
    font: 600 ${text.caption} / 1.35 ${font.body};
  }
  b {
    font-weight: 800;
  }
`

const Refresher = styled.div`
  margin-top: 12px;
  padding: 12px;
  border-radius: ${radius.lg};
  background: ${color.water};
  font: 600 ${text.caption} / 1.4 ${font.body};

  b {
    display: block;
    margin-bottom: 4px;
    font-weight: 800;
  }
`

const KIND_LABEL: Record<QuestionType, string> = {
  meaning: 'Meaning',
  reading: 'Reading',
  'self-grade': 'The word',
}

const shortDate = (ms: number): string =>
  new Date(ms).toLocaleDateString('en', { day: 'numeric', month: 'short' })

/** "83-day gap": how far ahead the memory was last scheduled. */
function gapLabel(memory: MemoryInfo): string {
  if (memory.intervalMs === null) {
    return 'not reviewed yet'
  }
  const days = Math.max(1, Math.round(memory.intervalMs / DAY_MS))
  return `${days}-day gap`
}

/** What a word's memories add up to: how often it was reviewed and missed, and when it joined the reef. */
export function reefSummary(word: ReefWord): {
  reviewed: number
  missed: number
  since: number | null
} {
  const reviewedAt = word.memories.flatMap(memory =>
    memory.reviewedAt === null ? [] : [memory.reviewedAt]
  )
  return {
    reviewed: word.memories.reduce((sum, memory) => sum + memory.reps, 0),
    missed: word.memories.reduce((sum, memory) => sum + memory.lapses, 0),
    since: reviewedAt.length > 0 ? Math.max(...reviewedAt) : null,
  }
}

interface WordDetailsProps {
  word: ReefWord
  queued: boolean
}

function WordDetails({ word, queued }: WordDetailsProps) {
  const summary = reefSummary(word)
  return (
    <>
      <Word>
        <span className="chars" lang="und">
          {word.characters}
        </span>
        {word.readings.length > 0 && <span className="reading">{joinReadings(word.readings)}</span>}
        <Chip tone={queued ? 'hot' : 'reef'}>{queued ? 'In your queue' : 'Reef word'}</Chip>
      </Word>
      <Lead>
        <b>{word.memories.length === 1 ? 'One memory' : 'Two memories'}</b>
      </Lead>
      <Memories>
        {word.memories.map(memory => (
          <li key={memory.kind}>
            <b>{KIND_LABEL[memory.kind]}</b>
            {memory.reviewedAt !== null && <> · last seen {shortDate(memory.reviewedAt)}</>} ·{' '}
            {gapLabel(memory)}
          </li>
        ))}
      </Memories>
      <Lead>
        Reviewed <b>{summary.reviewed === 1 ? '1 time' : `${summary.reviewed} times`}</b>, missed{' '}
        <b>{summary.missed}</b>.
        {summary.since !== null && (
          <>
            {' '}
            In your reef since <b>{shortDate(summary.since)}</b>.
          </>
        )}
      </Lead>
      {!queued && (
        <Refresher>
          <b>Forgotten it, or want a refresher?</b>
          {word.memories.length === 1
            ? 'It comes due right away.'
            : 'Both memories come due right away.'}{' '}
          Nothing is erased: what you remember is kept, and your next answers adjust it.
        </Refresher>
      )}
    </>
  )
}

interface ReefListProps {
  words: ReefWord[]
  shown: ReefWord[]
  query: string
  onQueryChange: (query: string) => void
  onSelect: (word: ReefWord) => void
}

function ReefList({ words, shown, query, onQueryChange, onSelect }: ReefListProps) {
  return (
    <>
      <Lead>
        <b>
          {formatCount(words.length)} {words.length === 1 ? 'word is' : 'words are'}
        </b>{' '}
        out of your queue. Tap one to see it, or to bring it back.
      </Lead>
      <Search>
        <Input
          type="search"
          placeholder="Search reef words"
          aria-label="Search reef words"
          value={query}
          onChange={event => onQueryChange(event.target.value)}
        />
      </Search>
      {shown.length === 0 ? (
        <Empty>{words.length === 0 ? 'No reef words yet.' : 'Nothing matches that.'}</Empty>
      ) : (
        <List>
          {shown.map(word => (
            <li key={word.id}>
              <Row type="button" onClick={() => onSelect(word)}>
                <span>
                  <span className="chars">{word.characters}</span>
                  {word.meanings.length > 0 && (
                    <span className="meaning">{joinMeanings(word.meanings)}</span>
                  )}
                  {word.readings.length > 0 && (
                    <span className="reading">{joinReadings(word.readings)}</span>
                  )}
                </span>
                <IconNext size={18} />
              </Row>
            </li>
          ))}
        </List>
      )}
    </>
  )
}

/**
 * `onChanged` runs once a word is really back in the queue, so the numbers on the shore catch up.
 */
export interface ReefWordsDialogProps {
  deck: { id: string; name: string } | null
  open: boolean
  onClose: () => void
  onChanged: () => void
}

/**
 * The words that left the queue: a searchable list, and each word's details with the one action,
 * Back to the queue. Nothing is erased, so there is no confirmation; Undo holds the change back
 * for a few seconds, and it is sent when the toast goes, or when the dialog closes.
 */
export function ReefWordsDialog({ deck, open, onClose, onChanged }: ReefWordsDialogProps) {
  const [words, setWords] = useState<ReefWord[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<ReefWord | null>(null)
  /** The word the person brought back, not yet sent. */
  const [pending, setPendingState] = useState<ReefWord | null>(null)
  const pendingRef = useRef<ReefWord | null>(null)

  const setPending = useCallback((word: ReefWord | null) => {
    pendingRef.current = word
    setPendingState(word)
  }, [])

  const commit = useCallback(async () => {
    const word = pendingRef.current
    if (!word) {
      return
    }
    setPending(null)
    try {
      await store.requeueWord(word.id)
      setWords(current => current?.filter(entry => entry.id !== word.id) ?? null)
      setSelected(current => (current?.id === word.id ? null : current))
      onChanged()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }, [onChanged, setPending])
  const commitRef = useRef(commit)
  useEffect(() => {
    commitRef.current = commit
  }, [commit])

  const dismissPending = useCallback(() => void commit(), [commit])
  const undoPending = useCallback(() => setPending(null), [setPending])

  const deckId = deck?.id
  useEffect(() => {
    if (!open || !deckId) {
      return
    }
    let cancelled = false
    setWords(null)
    setError('')
    setQuery('')
    setSelected(null)
    store
      .getReefWords(deckId)
      .then(({ words: loaded }) => {
        if (!cancelled) {
          setWords(loaded)
        }
      })
      .catch(cause => {
        if (!cancelled) {
          setError(errorMessage(cause))
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, deckId])

  // A word brought back is sent as soon as the dialog closes or goes away.
  useEffect(() => {
    if (!open) {
      void commitRef.current()
    }
  }, [open])
  useEffect(() => () => void commitRef.current(), [])

  const shown = useMemo(
    () => (words ?? []).filter(word => matchesQuery(word, query)),
    [words, query]
  )
  const queued = selected !== null && pending?.id === selected.id

  const content = error ? (
    <Empty>{error}</Empty>
  ) : !words ? (
    <Loading label="Opening the reef…" />
  ) : selected ? (
    <WordDetails word={selected} queued={queued} />
  ) : (
    <ReefList
      words={words}
      shown={shown}
      query={query}
      onQueryChange={setQuery}
      onSelect={setSelected}
    />
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={selected ? joinMeanings(selected.meanings) || selected.characters : 'Reef words'}
      onBack={selected ? () => setSelected(null) : undefined}
      backLabel="Back to the reef words"
    >
      {content}
      {words && (
        <ModalFooter>
          {selected ? (
            <>
              <Button variant="quiet" onClick={() => setSelected(null)}>
                Close
              </Button>
              {!queued && (
                <Button variant="primary" onClick={() => setPending(selected)}>
                  Back to the queue
                </Button>
              )}
            </>
          ) : (
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          )}
        </ModalFooter>
      )}
      {/* Inside the dialog: a modal dialog leaves everything outside it unclickable, Undo included. */}
      {pending && (
        <UndoToast onUndo={undoPending} onDismiss={dismissPending}>
          Back in your queue. It will come up in your next review.
        </UndoToast>
      )}
    </Modal>
  )
}
