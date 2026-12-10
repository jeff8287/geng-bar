import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getReviews, createReview, type NewReview } from '../api/reviews'

export function useReviews(cocktailId: number | undefined) {
  return useQuery({
    queryKey: ['reviews', cocktailId],
    queryFn: () => getReviews(cocktailId!),
    enabled: !!cocktailId,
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
