import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import ReviewList from '../ReviewList'
import type { Review } from '../../../types'

const updated: unknown[] = []
const deleted: unknown[] = []
vi.mock('../../../hooks/useReviews', () => ({
  useCreateReview: () => ({ isPending: false, mutateAsync: async () => undefined }),
  useUpdateReview: () => ({ isPending: false, mutateAsync: async (args: unknown) => { updated.push(args) } }),
  useDeleteReview: () => ({ isPending: false, mutateAsync: async (args: unknown) => { deleted.push(args) } }),
}))
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { nickname: 'ann', isAdmin: false } }) }))
vi.mock('../../../contexts/EventContext', () => ({ useBarEvent: () => ({ invitedEvent: null }) }))

function review(id: string, rest: Partial<Review>): Review {
  return {
    id, recipe_id: 51, event_id: null, tasted_on: '2026-12-12', nickname: 'ann', rating: 5, sweetness: null,
    sourness: null, strength: null, comment: '', verdict: null, created_at: '2026-12-12T12:00:00Z', ...rest,
  }
}

// Ann left the first review in this browser and the second on another phone, with the same nickname.
const REVIEWS = [
  review('left-here', { rating: 4, sweetness: -1, comment: 'Lovely' }),
  review('left-elsewhere', { comment: 'From my other phone' }),
]
const GIMLET = { id: 51, isTrial: false }

describe('ReviewList', () => {
  beforeEach(() => {
    updated.length = 0
    deleted.length = 0
    localStorage.setItem('review-edit-keys', JSON.stringify({ 'left-here': 'key-of-left-here' }))
  })

  it('lets a guest delete only the reviews left in this browser', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<ReviewList reviews={REVIEWS} cocktail={GIMLET} />)

    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1)
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' })
    expect(deleteButtons).toHaveLength(1)
    expect(within(deleteButtons[0].closest('.card') as HTMLElement).getByText('Lovely')).toBeInTheDocument()

    fireEvent.click(deleteButtons[0])
    expect(confirm).toHaveBeenCalledWith('Delete your review?')
    await waitFor(() => expect(deleted).toEqual([{ reviewId: 'left-here', editKey: 'key-of-left-here' }]))
  })

  it('opens the review filled in and sends what the guest changed', async () => {
    render(<ReviewList reviews={REVIEWS} cocktail={GIMLET} />)

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByText('Edit your review')).toBeInTheDocument()
    fireEvent.change(screen.getByDisplayValue('Lovely'), { target: { value: ' Lovely, a little sweet ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(updated).toEqual([{
      reviewId: 'left-here',
      editKey: 'key-of-left-here',
      changes: { rating: 4, sweetness: -1, sourness: null, strength: null, comment: 'Lovely, a little sweet', verdict: null },
    }]))
    // The form closes once the change is saved.
    await waitFor(() => expect(screen.queryByText('Edit your review')).not.toBeInTheDocument())
  })

  it('shows no buttons where reviews cannot be changed, such as the host summary of a party', () => {
    render(<ReviewList reviews={REVIEWS} />)

    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })
})
