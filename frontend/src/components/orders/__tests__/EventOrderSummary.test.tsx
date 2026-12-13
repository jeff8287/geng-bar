import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import EventOrderSummary from '../EventOrderSummary'
import type { EventReview, HostOrder } from '../../../types'

let nextId = 1
const order = (recipeId: number, recipeName: string, nickname: string, status: HostOrder['status']): HostOrder => ({
  id: String(nextId++), recipe_id: recipeId, recipe_name: recipeName, nickname, status, note: '', created_at: '2026-12-31T12:00:00Z',
})
const review = (recipeId: number, rating: number) => ({ recipe_id: recipeId, rating } as EventReview)

const ORDERS = [
  order(56, 'NEGRONI', 'ann', 'done'),
  order(56, 'NEGRONI', 'bob', 'done'),
  order(56, 'NEGRONI', 'bob', 'cancelled'),
  order(51, 'GIMLET', 'ann', 'done'),
  order(51, 'GIMLET', 'cat', 'pending'),
  order(52, 'DAIQUIRI', 'cat', 'cancelled'),
]

describe('EventOrderSummary', () => {
  it('counts the drinks made per cocktail, the most made first, with the party reviews', () => {
    render(<MemoryRouter><EventOrderSummary orders={ORDERS} reviews={[review(56, 5), review(56, 4)]} /></MemoryRouter>)

    // Three drinks were made for Ann and Bob; Cat is still waiting.
    expect(screen.getByText('drinks made').previousSibling).toHaveTextContent('3')
    expect(screen.getByText('guests served').previousSibling).toHaveTextContent('2')
    expect(screen.getByText('cocktails ordered').previousSibling).toHaveTextContent('3')
    expect(screen.getByText(/still to make/).parentElement).toHaveTextContent('1 still to make · 2 cancelled')

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['NEGRONI', 'GIMLET', 'DAIQUIRI'])
    const negroni = within(screen.getByRole('listitem', { name: 'NEGRONI' }))
    expect(negroni.getByText('× 2')).toBeInTheDocument()
    expect(negroni.getByText('1 cancelled · ★ 4.5 from 2 reviews')).toBeInTheDocument()
    expect(within(screen.getByRole('listitem', { name: 'GIMLET' })).getByText('1 to make · no reviews')).toBeInTheDocument()
    expect(within(screen.getByRole('listitem', { name: 'DAIQUIRI' })).getByText('× 0')).toBeInTheDocument()
  })
})
