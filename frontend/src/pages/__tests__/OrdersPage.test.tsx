import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import OrdersPage from '../OrdersPage'
import type { Order } from '../../types'

const order = (id: string, recipeName: string, nickname: string, status: Order['status']): Order => ({
  id, recipe_id: 1, recipe_name: recipeName, nickname, status, created_at: '2026-12-20T12:00:00Z',
})
const ORDERS = [
  order('1', 'GIMLET', 'ann', 'pending'),
  order('2', 'NEGRONI', 'ann', 'making'),
  order('3', 'MOJITO', 'bob', 'pending'),
  order('4', 'DAIQUIRI', 'ann', 'done'),
  order('5', 'PALOMA', 'ann', 'pending'),
]
const cancelled: unknown[] = []

vi.mock('../../hooks/useOrders', () => ({
  useEventOrders: () => ({ data: ORDERS }),
  useCancelOrder: () => ({ isPending: false, mutateAsync: async (args: unknown) => { cancelled.push(args) } }),
}))
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { nickname: 'ann', isAdmin: false } }) }))
vi.mock('../../contexts/EventContext', () => ({
  useBarEvent: () => ({
    invitationCode: 'invitation',
    event: { id: 7, name: 'Year-end party', held_on: '2026-12-20', status: 'open' },
  }),
}))
vi.mock('../../contexts/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark', toggle: () => undefined }) }))

describe('OrdersPage', () => {
  beforeEach(() => {
    cancelled.length = 0
    // This browser placed the Gimlet, the Negroni and the Daiquiri. Ann ordered the Paloma on another phone.
    localStorage.setItem('order-cancel-keys', JSON.stringify({ 1: 'key-of-1', 2: 'key-of-2', 4: 'key-of-4' }))
  })

  it('lets a guest cancel only the orders placed in this browser that are still waiting', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<MemoryRouter><OrdersPage /></MemoryRouter>)

    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel' })
    expect(cancelButtons).toHaveLength(1)
    expect(within(cancelButtons[0].closest('.card') as HTMLElement).getByText('GIMLET')).toBeInTheDocument()

    fireEvent.click(cancelButtons[0])
    expect(confirm).toHaveBeenCalledWith('Cancel your GIMLET order?')
    await waitFor(() => expect(cancelled).toEqual([{ orderId: '1', cancelKey: 'key-of-1' }]))
  })

  it('keeps the order when the guest does not confirm', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<MemoryRouter><OrdersPage /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(cancelled).toEqual([])
  })
})
