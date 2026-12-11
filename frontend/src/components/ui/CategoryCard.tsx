import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import styled from 'styled-components'
import { focusRing } from '../../styles/mixins'
import { color, dur, ease, font, radius, text } from '../../styles/tokens'

/**
 * `tag` is a small label before the summary ("Custom"); `summary` is the current choice.
 */
export interface CategoryCardProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'> {
  icon: ReactNode
  title: string
  tag?: ReactNode
  summary: string
}

const Root = styled.button`
  display: grid;
  grid-template-columns: 48px 1fr auto;
  gap: 14px;
  align-items: center;
  width: 100%;
  padding: 12px 14px;
  border: 0;
  border-radius: 18px;
  background: ${color.panel};
  color: ${color.text};
  text-align: left;
  cursor: pointer;
  transition: background-color ${dur.fast} ${ease.out};

  @media (hover: hover) {
    &:hover {
      background: ${color.water};
    }
  }
  ${focusRing}

  & + & {
    margin-top: 8px;
  }
  b {
    display: block;
    font: 800 17px/1.2 ${font.display};
  }
  .summary [data-testid='chip'] {
    margin-right: 6px;
    vertical-align: 1px;
  }
  /* A quiet label would vanish on the card's own color. */
  .summary [data-tone='quiet'] {
    background: ${color.surface};
  }
  .summary {
    display: block;
    margin-top: 2px;
    font: 600 ${text.caption} / 1.3 ${font.body};
    color: ${color.textSecondary};
  }
`

const Badge = styled.span`
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: ${radius.pill};
  background: ${color.surface};

  svg {
    width: 24px;
    height: 24px;
  }
`

/** A row that opens a category: an icon, its name, and the current choice, with a chevron. */
export const CategoryCard = forwardRef<HTMLButtonElement, CategoryCardProps>(function CategoryCard(
  { icon, title, tag, summary, ...rest },
  ref
) {
  return (
    <Root ref={ref} type="button" {...rest}>
      <Badge aria-hidden="true">{icon}</Badge>
      <span>
        <b>{title}</b>
        <span className="summary">
          {tag}
          {summary}
        </span>
      </span>
      <ChevronRight size={22} color="var(--color-text-secondary)" aria-hidden="true" />
    </Root>
  )
})
