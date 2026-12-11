import { supabase } from './supabase'
import { submitAsGuest } from './submit'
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

// Orders a drink at the party. The database takes it only while the party is open.
export async function createOrder(invitationCode: string, order: NewOrder, turnstileToken: string): Promise<void> {
  await submitAsGuest('order', { event_code: invitationCode, ...order }, turnstileToken)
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

// The party that is taking orders now and its queue with the guests' notes, oldest first. Null when no
// party is open. The database allows one open party at a time.
export async function getOpenEventOrders(): Promise<{ event: HostBarEvent; orders: HostOrder[] } | null> {
  const openEvent = await supabase.from('cocktail_events').select(HOST_EVENT_COLUMNS).eq('status', 'open').maybeSingle()
  if (openEvent.error) throw openEvent.error
  if (!openEvent.data) return null
  const orders = await supabase
    .from('cocktail_orders')
    .select('id, recipe_id, nickname, note, status, created_at, recipe:cocktail_recipes(name)')
    .eq('event_code', openEvent.data.code)
    .order('created_at')
  if (orders.error) throw orders.error
  return {
    event: openEvent.data,
    orders: orders.data.map(({ recipe, ...order }) => ({
      ...order,
      // Each order points at one recipe, which Supabase returns as a nested object.
      recipe_name: (recipe as unknown as { name: string }).name,
    })),
  }
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const { error } = await supabase.from('cocktail_orders').update({ status }).eq('id', id).select('id').single()
  if (error) throw error
}
