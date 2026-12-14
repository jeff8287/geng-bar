import { supabase } from './supabase'
import { submitAsGuest } from './submit'
import { today } from '../utils/today'
import { forgetReviewEditKey, rememberReviewEditKey } from '../utils/reviewEditKeys'
import type { EventReview, Review } from '../types'

// The columns of a review that browsers can read: all but its edit key (supabase/cocktail_tastings.sql).
const REVIEW_COLUMNS =
  'id, recipe_id, event_id, tasted_on, nickname, rating, sweetness, sourness, strength, comment, verdict, created_at'

// What a guest fills in. The rest of a review is set when it is saved.
export type NewReview = Pick<
  Review,
  'event_id' | 'nickname' | 'rating' | 'sweetness' | 'sourness' | 'strength' | 'comment' | 'verdict'
>

// What a guest can change in a review they left.
export type ReviewChanges = Omit<NewReview, 'event_id' | 'nickname'>

// Reviews of one cocktail, newest first.
export async function getReviews(cocktailId: number): Promise<Review[]> {
  const { data, error } = await supabase
    .from('cocktail_tastings')
    .select(REVIEW_COLUMNS)
    .eq('recipe_id', cocktailId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

// The reviews of one party, oldest first. Which reviews belong to a party is in utils/eventReviews.ts.
export async function getEventReviews(eventId: number): Promise<EventReview[]> {
  const { data, error } = await supabase
    .from('cocktail_tastings')
    .select(`${REVIEW_COLUMNS}, recipe:cocktail_recipes(name)` as const)
    .eq('event_id', eventId)
    .order('created_at')
  if (error) throw error
  return data.map(({ recipe, ...review }) => ({
    ...review,
    // Each review points at one recipe, which Supabase returns as a nested object.
    recipe_name: (recipe as unknown as { name: string }).name,
  }))
}

// Saves a guest's review. The browser picks the review's id and a secret edit key, because the saving
// function sends neither back, and keeps them so the guest can change or delete the review later.
export async function createReview(cocktailId: number, review: NewReview, turnstileToken: string): Promise<void> {
  const id = crypto.randomUUID()
  const editKey = crypto.randomUUID()
  // Kept before the review is sent, so the guest can change it even when the reply gets lost.
  rememberReviewEditKey(id, editKey)
  await submitAsGuest(
    'tasting',
    { id, recipe_id: cocktailId, tasted_on: today(), ...review, edit_key: editKey },
    turnstileToken,
  )
}

// Changes a review left in this browser. The edit key the review was left with proves it is the guest's
// own. Throws when the review is gone.
export async function updateReview(reviewId: string, editKey: string, changes: ReviewChanges): Promise<void> {
  const { data: updated, error } = await supabase.rpc('cocktail_update_tasting', {
    tasting_id: reviewId,
    tasting_edit_key: editKey,
    new_rating: changes.rating,
    new_sweetness: changes.sweetness,
    new_sourness: changes.sourness,
    new_strength: changes.strength,
    new_comment: changes.comment,
    new_verdict: changes.verdict,
  })
  if (error) throw error
  if (!updated) throw new Error('The review was not changed')
}

// Deletes a review left in this browser, which then forgets the review's edit key. Throws when the review
// is gone already.
export async function deleteReview(reviewId: string, editKey: string): Promise<void> {
  const { data: deleted, error } = await supabase.rpc('cocktail_delete_tasting', {
    tasting_id: reviewId,
    tasting_edit_key: editKey,
  })
  if (error) throw error
  if (!deleted) throw new Error('The review was not deleted')
  forgetReviewEditKey(reviewId)
}
