import { render } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import OrderReadyNotice from '../OrderReadyNotice'
import type { Order } from '../../../types'

const shown = vi.hoisted(() => [] as string[])
const queue = vi.hoisted(() => ({ orders: [] as Order[] }))
vi.mock('react-hot-toast', () => ({ default: { success: (message: string) => shown.push(message) } }))
vi.mock('../../../hooks/useOrders', () => ({ useEventOrders: () => ({ data: queue.orders }) }))
vi.mock('../../../contexts/EventContext', () => ({
  useBarEvent: () => ({ invitationCode: 'invitation', event: { id: 7, name: 'Party', held_on: '2026-12-31', status: 'open' } }),
}))

const order = (id: string, recipeName: string, status: Order['status']): Order => ({
  id, recipe_id: 1, recipe_name: recipeName, nickname: 'ann', status, created_at: '2026-12-31T12:00:00Z',
})

describe('OrderReadyNotice', () => {
  beforeEach(() => {
    shown.length = 0
    // This browser placed the Gimlet and the Negroni. The Mojito is someone else's.
    localStorage.setItem('order-cancel-keys', JSON.stringify({ 1: 'key-of-1', 2: 'key-of-2' }))
  })

  it("speaks up when one of this browser's orders turns done, and only then", () => {
    queue.orders = [order('1', 'GIMLET', 'pending'), order('2', 'NEGRONI', 'done'), order('3', 'MOJITO', 'making')]
    const view = render(<OrderReadyNotice />)
    // The Negroni was already done when the app opened.
    expect(shown).toEqual([])

    queue.orders = [order('1', 'GIMLET', 'making'), order('2', 'NEGRONI', 'done'), order('3', 'MOJITO', 'done')]
    view.rerender(<OrderReadyNotice />)
    expect(shown).toEqual([])

    queue.orders = [order('1', 'GIMLET', 'done'), order('2', 'NEGRONI', 'done'), order('3', 'MOJITO', 'done')]
    view.rerender(<OrderReadyNotice />)
    expect(shown).toEqual(['Your GIMLET is ready! Pick it up at the bar.'])
  })
})
