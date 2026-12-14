import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  getReviews, getEventReviews, createReview, updateReview, deleteReview, type NewReview, type ReviewChanges,
} from '../api/reviews'

export function useReviews(cocktailId: number | undefined) {
  return useQuery({
    queryKey: ['reviews', cocktailId],
    queryFn: () => getReviews(cocktailId!),
    enabled: !!cocktailId,
  })
}

// The reviews of the host's party. Pass undefined until the party is known.
export function useEventReviews(eventId: number | undefined) {
  return useQuery({
    queryKey: ['event-reviews', eventId],
    queryFn: () => getEventReviews(eventId!),
    enabled: !!eventId,
  })
}

// Everything that shows a cocktail's reviews or its average rating.
function invalidateReviewsOf(queryClient: QueryClient, cocktailId: number) {
  queryClient.invalidateQueries({ queryKey: ['reviews', cocktailId] })
  queryClient.invalidateQueries({ queryKey: ['cocktail', cocktailId] })
  queryClient.invalidateQueries({ queryKey: ['menu'] })
  queryClient.invalidateQueries({ queryKey: ['event-reviews'] })
}

export function useCreateReview(cocktailId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ review, turnstileToken }: { review: NewReview; turnstileToken: string }) =>
      createReview(cocktailId, review, turnstileToken),
    onSuccess: () => invalidateReviewsOf(queryClient, cocktailId),
  })
}

// Changes a review the guest left in this browser.
export function useUpdateReview(cocktailId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ reviewId, editKey, changes }: { reviewId: string; editKey: string; changes: ReviewChanges }) =>
      updateReview(reviewId, editKey, changes),
    // Also after a failure: the review may have been deleted since the list was read.
    onSettled: () => invalidateReviewsOf(queryClient, cocktailId),
  })
}

// Deletes a review the guest left in this browser.
export function useDeleteReview(cocktailId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ reviewId, editKey }: { reviewId: string; editKey: string }) => deleteReview(reviewId, editKey),
    onSettled: () => invalidateReviewsOf(queryClient, cocktailId),
  })
}
