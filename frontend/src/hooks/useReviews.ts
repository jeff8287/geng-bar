import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getReviews, getEventReviews, createReview, type NewReview } from '../api/reviews'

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

export function useCreateReview(cocktailId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ review, turnstileToken }: { review: NewReview; turnstileToken: string }) =>
      createReview(cocktailId, review, turnstileToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reviews', cocktailId] })
      queryClient.invalidateQueries({ queryKey: ['cocktail', cocktailId] })
      queryClient.invalidateQueries({ queryKey: ['menu'] })
    },
  })
}
