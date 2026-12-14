import type { AskKind } from '@shared/types'
import { describeDefaultSteps, languageChoices, UNIT_PRESETS } from '../../decks/addDeck'
import type { DeckForm, FormProblems } from '../../decks/addDeck'
import type { LoadedDeck } from '../../decks/loadDeck'
import { formatCount } from '../../format'
import {
  Button,
  ChoiceCard,
  ChoiceList,
  IconEdit,
  IconMeaning,
  IconPractice,
  IconReading,
  IconRecall,
  IconReview,
  IconType,
  Input,
  ModalFooter,
  Notice,
  Overline,
  SegmentedControl,
  Select,
} from '../ui'
import { Block, Hint, Problem } from './AddDeckDialog.styles'

interface AddDeckStudyStepProps {
  loaded: LoadedDeck
  form: DeckForm
  possible: AskKind[]
  problems: FormProblems
  onUpdate: (patch: Partial<DeckForm>) => void
  onToggleAsk: (kind: AskKind) => void
  onBack: () => void
  onNext: () => void
}

export function AddDeckStudyStep({
  loaded,
  form,
  possible,
  problems,
  onUpdate,
  onToggleAsk,
  onBack,
  onNext,
}: AddDeckStudyStepProps) {
  const unitOptions = [
    ...UNIT_PRESETS,
    ...(UNIT_PRESETS.some(unit => unit === form.unit) ? [] : [form.unit]),
  ]

  return (
    <>
      <Block>
        <Overline as="label" htmlFor="deck-name">
          Name
        </Overline>
        <Input
          id="deck-name"
          value={form.name}
          onChange={event => onUpdate({ name: event.target.value })}
          invalid={Boolean(problems.name)}
        />
        {problems.name && <Problem $bad>{problems.name}</Problem>}
      </Block>
      <Block>
        <Overline as="label" htmlFor="deck-language">
          Language
        </Overline>
        <Select
          id="deck-language"
          value={form.language}
          onChange={event => onUpdate({ language: event.target.value })}
        >
          {languageChoices(loaded.declared.language).map(choice => (
            <option key={choice.code} value={choice.code}>
              {choice.name}
            </option>
          ))}
        </Select>
      </Block>
      <Block>
        <Overline>
          Items are called{' '}
          <Hint>shown after the count, like “{formatCount(loaded.stats.count)} words”</Hint>
        </Overline>
        <SegmentedControl
          variant="pill"
          label="Items are called"
          value={form.unit}
          options={unitOptions.map(unit => ({
            value: unit,
            label: unit[0].toUpperCase() + unit.slice(1),
          }))}
          onChange={unit => onUpdate({ unit })}
        />
      </Block>
      <Block>
        <Overline>Study as</Overline>
        <ChoiceList>
          <ChoiceCard
            selected={form.mode === 'srs'}
            label="Smart review"
            description="Lessons first, then reviews on a growing schedule."
            icon={<IconReview />}
            onClick={() => onUpdate({ mode: 'srs' })}
          />
          <ChoiceCard
            selected={form.mode === 'practice'}
            label="Practice"
            description="Rounds of cards, no schedule."
            icon={<IconPractice />}
            onClick={() => onUpdate({ mode: 'practice' })}
          />
        </ChoiceList>
      </Block>
      <Block>
        <Overline>
          Ask for <Hint>pick one or both</Hint>
        </Overline>
        <ChoiceList>
          <ChoiceCard
            selected={form.ask.includes('meaning')}
            disabled={!possible.includes('meaning')}
            label="Meaning"
            description={
              possible.includes('meaning')
                ? `All ${formatCount(loaded.stats.count)} cards have one.`
                : 'Not every card has one.'
            }
            icon={<IconMeaning />}
            onClick={() => onToggleAsk('meaning')}
          />
          <ChoiceCard
            selected={form.ask.includes('reading')}
            disabled={!possible.includes('reading')}
            label="Reading"
            description={
              possible.includes('reading')
                ? `All ${formatCount(loaded.stats.count)} cards have one.`
                : 'Not every card has one.'
            }
            icon={<IconReading />}
            onClick={() => onToggleAsk('reading')}
          />
        </ChoiceList>
        {problems.ask && <Problem $bad>{problems.ask}</Problem>}
      </Block>
      <Block>
        <Overline>Answer by</Overline>
        <ChoiceList>
          <ChoiceCard
            selected={form.answer === 'type'}
            label="Type it"
            description="Type the answer. Small typos are forgiven."
            icon={<IconType />}
            onClick={() => onUpdate({ answer: 'type' })}
          />
          <ChoiceCard
            selected={form.answer === 'check'}
            label="Check yourself"
            description="Recall it, show the answer, then say how you did."
            icon={<IconRecall />}
            onClick={() => onUpdate({ answer: 'check' })}
          />
        </ChoiceList>
      </Block>
      {form.mode === 'srs' && (
        <Block>
          <Overline>Review steps</Overline>
          <Notice tone="muted" icon={<IconEdit />}>
            {describeDefaultSteps()}
          </Notice>
        </Block>
      )}
      <ModalFooter>
        <Button variant="quiet" onClick={onBack}>
          Back
        </Button>
        <Button
          variant="primary"
          disabled={Boolean(problems.name || problems.ask)}
          onClick={onNext}
        >
          Next
        </Button>
      </ModalFooter>
    </>
  )
}
