import type { Order } from '../../types'

// An order the bartender still has to make or is making now.
export function isUnfinished(order: Order): boolean {
  return order.status === 'pending' || order.status === 'making'
}

// The time of day the order came in, such as "21:05".
export function orderTime(order: Order): string {
  return new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
