import { supabase } from './supabase'
import { submitAsGuest } from './submit'
import { rememberCancelKey } from '../utils/orderCancelKeys'
import type { BarEvent, HostBarEvent, HostOrder, Order, OrderStatus } from '../types'

// Guests cannot read the party and order tables. They reach their party through database functions
// that ask for the code from the invitation link (supabase/cocktail_events.sql).

// The party an invitation code belongs to, or null for an unknown code.
export async function getEvent(invitationCode: string): Promise<BarEvent | null> {
  const { data, error } = await supabase.rpc('cocktail_event', { invitation_code: invitationCode })
  if (error) throw error
  return data[0] ?? null
}

// The party's order queue as every guest may see it, oldest first.
export async function getEventOrders(invitationCode: string): Promise<Order[]> {
  const { data, error } = await supabase.rpc('cocktail_event_orders', { invitation_code: invitationCode })
  if (error) throw error
  return data
}

// What a guest sends to order a drink.
export interface NewOrder {
  recipe_id: number
  nickname: string
  note: string
}

// An order placed in this browser, with the secret cancel key that proves it is the guest's own.
export interface PlacedOrder {
  id: string
  cancelKey: string
}

// Orders a drink at the party. The database takes it only while the party is open. The browser picks
// the order's id and a secret cancel key, because the saving function sends neither back.
export async function createOrder(
  invitationCode: string,
  order: NewOrder,
  turnstileToken: string,
): Promise<PlacedOrder> {
  const id = crypto.randomUUID()
  const cancelKey = crypto.randomUUID()
  // Kept before the order is sent, so the guest can cancel it even when the reply gets lost.
  rememberCancelKey(id, cancelKey)
  await submitAsGuest('order', { id, event_code: invitationCode, ...order, cancel_key: cancelKey }, turnstileToken)
  return { id, cancelKey }
}

// Thrown when a guest cancels an order that is not waiting any more: the bartender has started it, or
// it was cancelled already.
export class OrderNotWaitingError extends Error {}

// Cancels an order placed in this browser while it still waits for the bartender. The cancel key the
// order was placed with proves it is the guest's own (supabase/cocktail_events.sql).
export async function cancelOrder(orderId: string, cancelKey: string): Promise<void> {
  const { data: cancelled, error } = await supabase.rpc('cocktail_cancel_order', {
    order_id: orderId,
    order_cancel_key: cancelKey,
  })
  if (error) throw error
  if (!cancelled) throw new OrderNotWaitingError('The order is not waiting any more')
}

// The functions below read and write the tables directly, which works only for a signed-in host
// (supabase/cocktail_events.sql). Writes ask for the changed row back, so a write that the database's
// policies skip fails instead of passing silently.

const HOST_EVENT_COLUMNS = 'id, code, name, held_on, status'

// Every party, newest first.
export async function getEvents(): Promise<HostBarEvent[]> {
  const { data, error } = await supabase
    .from('cocktail_events')
    .select(HOST_EVENT_COLUMNS)
    .order('held_on', { ascending: false })
    .order('id', { ascending: false })
  if (error) throw error
  return data
}

// Adds a party. The database gives it a new invitation code and the status "planned".
export async function createEvent(fields: Pick<BarEvent, 'name' | 'held_on'>): Promise<HostBarEvent> {
  const { data, error } = await supabase.from('cocktail_events').insert(fields).select(HOST_EVENT_COLUMNS).single()
  if (error) throw error
  return data
}

export async function updateEventStatus(id: number, status: BarEvent['status']): Promise<HostBarEvent> {
  const { data, error } = await supabase
    .from('cocktail_events')
    .update({ status })
    .eq('id', id)
    .select(HOST_EVENT_COLUMNS)
    .single()
  if (error) throw error
  return data
}

// Changes a party's name and date. The invitation code stays, so links already sent keep working.
export async function updateEventDetails(
  id: number,
  fields: Pick<BarEvent, 'name' | 'held_on'>,
): Promise<HostBarEvent> {
  const { data, error } = await supabase
    .from('cocktail_events')
    .update(fields)
    .eq('id', id)
    .select(HOST_EVENT_COLUMNS)
    .single()
  if (error) throw error
  return data
}

// Deletes a party. Its orders and preference answers go with it, and its reviews stay on the menu
// without the party (supabase/cocktail_events.sql).
export async function deleteEvent(id: number): Promise<void> {
  const { error } = await supabase.from('cocktail_events').delete().eq('id', id).select('id').single()
  if (error) throw error
}

// Every order of a party with the guests' notes, oldest first.
export async function getHostEventOrders(eventCode: string): Promise<HostOrder[]> {
  const { data, error } = await supabase
    .from('cocktail_orders')
    .select('id, recipe_id, nickname, note, status, created_at, recipe:cocktail_recipes(name)')
    .eq('event_code', eventCode)
    .order('created_at')
  if (error) throw error
  return data.map(({ recipe, ...order }) => ({
    ...order,
    // Each order points at one recipe, which Supabase returns as a nested object.
    recipe_name: (recipe as unknown as { name: string }).name,
  }))
}

// The party that is taking orders now and its queue with the guests' notes, oldest first. Null when no
// party is open. The database allows one open party at a time.
export async function getOpenEventOrders(): Promise<{ event: HostBarEvent; orders: HostOrder[] } | null> {
  const openEvent = await supabase.from('cocktail_events').select(HOST_EVENT_COLUMNS).eq('status', 'open').maybeSingle()
  if (openEvent.error) throw openEvent.error
  if (!openEvent.data) return null
  return { event: openEvent.data, orders: await getHostEventOrders(openEvent.data.code) }
}

// Moves an order the bartender still has to make or is making. An order that is finished stays as it
// is, so a tap on a card that is out of date cannot bring back an order its guest has just cancelled.
export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const { error } = await supabase
    .from('cocktail_orders')
    .update({ status })
    .eq('id', id)
    .in('status', ['pending', 'making'])
    .select('id')
    .single()
  if (error) throw error
}
