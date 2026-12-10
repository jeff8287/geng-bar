import { supabase, SUPABASE_URL } from './supabase'
import type { Review } from '../types'

// What a guest fills in. The rest of a review is set when it is saved.
export type NewReview = Pick<
  Review,
  'nickname' | 'rating' | 'sweetness' | 'sourness' | 'strength' | 'comment' | 'verdict'
>

// New reviews go through this Edge Function, which checks the Cloudflare Turnstile token before saving
// (supabase/functions/cocktail-submit). Browsers cannot insert into cocktail_tastings directly.
const SUBMIT_ENDPOINT = SUPABASE_URL + '/functions/v1/cocktail-submit'

// Today's date where the guest is, as YYYY-MM-DD.
function today(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

// Reviews of one cocktail, newest first.
export async function getReviews(cocktailId: number): Promise<Review[]> {
  const { data, error } = await supabase
    .from('cocktail_tastings')
    .select('*')
    .eq('recipe_id', cocktailId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

// Saves a guest's review. Throws with the function's message when the human check or the database
// rejects it.
export async function createReview(cocktailId: number, review: NewReview, turnstileToken: string): Promise<void> {
  const response = await fetch(SUBMIT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'tasting', recipe_id: cocktailId, tasted_on: today(), ...review, turnstileToken }),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}))
    throw new Error(detail.error ?? 'Saving the review failed: ' + response.status)
  }
}
