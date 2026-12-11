import { supabase } from './supabase'
import { submitAsGuest } from './submit'
import { today } from '../utils/today'
import type { Review } from '../types'

// What a guest fills in. The rest of a review is set when it is saved.
export type NewReview = Pick<
  Review,
  'event_id' | 'nickname' | 'rating' | 'sweetness' | 'sourness' | 'strength' | 'comment' | 'verdict'
>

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

// Saves a guest's review.
export async function createReview(cocktailId: number, review: NewReview, turnstileToken: string): Promise<void> {
  await submitAsGuest('tasting', { recipe_id: cocktailId, tasted_on: today(), ...review }, turnstileToken)
}
