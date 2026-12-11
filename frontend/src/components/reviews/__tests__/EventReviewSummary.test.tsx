import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import EventReviewSummary from '../EventReviewSummary'
import type { EventReview } from '../../../types'

let nextId = 1
function review(recipeName: string, recipeId: number, nickname: string, rating: number, rest: Partial<EventReview> = {}): EventReview {
  return {
    id: String(nextId++), recipe_id: recipeId, recipe_name: recipeName, event_id: 7, tasted_on: '2026-12-12', nickname, rating,
    sweetness: null, sourness: null, strength: null, comment: '', verdict: null, created_at: '2026-12-12T12:00:00Z', ...rest,
  }
}

const REVIEWS = [
  review('GIMLET', 51, 'ann', 5),
  review('NEGRONI', 56, 'ann', 5, { sweetness: -1, strength: 0, comment: 'A little too sweet' }),
  review('NEGRONI', 56, 'bob', 4, { sweetness: -1 }),
  review('YUZU SOUR', 140, 'bob', 3, { verdict: 'revise', sourness: 1 }),
  review('YUZU SOUR', 140, 'cat', 3, { verdict: 'keep' }),
  review('DAIQUIRI', 52, 'cat', 4),
]

describe('EventReviewSummary', () => {
  it('gathers the reviews per cocktail, the most reviewed and then the better rated first', () => {
    render(<MemoryRouter><EventReviewSummary reviews={REVIEWS} /></MemoryRouter>)

    expect(screen.getByText(/6 reviews from 3 guests · 4 cocktails ·/)).toHaveTextContent('★ 4.0')
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(
      ['NEGRONI', 'YUZU SOUR', 'GIMLET', 'DAIQUIRI'])

    const negroni = within(screen.getByRole('region', { name: 'NEGRONI' }))
    expect(negroni.getByText(/2 reviews/)).toHaveTextContent('★ 4.5 · 2 reviews')
    expect(negroni.getByText('Sweet:').parentElement).toHaveTextContent('Sweet: Less × 2')
    expect(negroni.getByText('Strong:').parentElement).toHaveTextContent('Strong: Just right × 1')
    // Nobody said anything about how sour it was.
    expect(negroni.queryByText('Sour:')).not.toBeInTheDocument()
    expect(negroni.getByText('A little too sweet')).toBeInTheDocument()
    expect(negroni.getByRole('link', { name: 'NEGRONI' })).toHaveAttribute('href', '/menu/56')
  })

  it('counts what guests want done with a trial recipe', () => {
    render(<MemoryRouter><EventReviewSummary reviews={REVIEWS} /></MemoryRouter>)

    const trial = within(screen.getByRole('region', { name: 'YUZU SOUR' }))
    expect(trial.getByText('Trial recipe:').parentElement).toHaveTextContent('Trial recipe: Keep it × 1 · Needs a tweak × 1')
    expect(within(screen.getByRole('region', { name: 'GIMLET' })).queryByText('Trial recipe:')).not.toBeInTheDocument()
  })
})
