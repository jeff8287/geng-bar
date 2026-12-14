import { supabase } from './supabase'
import { submitAsGuest } from './submit'
import { editKeyFor, rememberSentPreference } from '../utils/sentPreferences'
import type { Preference } from '../types'

// What a guest fills in before a party. The rest of an answer is set when it is saved.
export type NewPreference = Omit<Preference, 'id' | 'created_at'>

// Sends a guest's answer for the party. The database takes it only while the party is still planned.
// The answer goes with this browser's edit key for the party, so it replaces the answer the browser
// sent before, and the browser keeps what it sent so the guest can change it later.
export async function createPreference(
  invitationCode: string,
  preference: NewPreference,
  turnstileToken: string,
): Promise<void> {
  const row = { event_code: invitationCode, ...preference, edit_key: editKeyFor(invitationCode) }
  await submitAsGuest('preference', row, turnstileToken)
  rememberSentPreference(invitationCode, preference)
}

// Every answer for a party, oldest first. Only a signed-in host can read them
// (supabase/cocktail_preferences.sql).
export async function getPreferences(eventCode: string): Promise<Preference[]> {
  const { data, error } = await supabase
    .from('cocktail_preferences')
    .select(
      'id, nickname, level, answers, wanted_recipes, liked_ingredients, cannot_have_ingredients, cannot_have, note, created_at'
    )
    .eq('event_code', eventCode)
    .order('created_at')
  if (error) throw error
  return data
}
