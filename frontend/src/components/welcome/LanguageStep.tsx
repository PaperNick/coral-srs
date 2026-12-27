import type { LanguageOption } from '../../welcome'
import { ChoiceCard, ChoiceList, IconDecks } from '../ui'
import { Glyph, Languages, Later } from './Welcome.styles'

interface LanguageStepProps {
  options: readonly LanguageOption[]
  picked: readonly string[]
  onToggle: (code: string) => void
}

export function LanguageStep({ options, picked, onToggle }: LanguageStepProps) {
  return (
    <>
      <Languages>
        <ChoiceList>
          {options.map(option => (
            <ChoiceCard
              key={option.code}
              selected={picked.includes(option.code)}
              icon={<Glyph lang={option.code}>{option.glyph}</Glyph>}
              label={option.name}
              description={option.about}
              onClick={() => onToggle(option.code)}
            />
          ))}
        </ChoiceList>
      </Languages>
      <Later>
        <IconDecks size={18} />
        <span>
          Add or hide languages later in <b>Decks</b>.
        </span>
      </Later>
    </>
  )
}
