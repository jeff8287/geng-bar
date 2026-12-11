import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createCocktail, deleteCocktail } from '../api/cocktails'

export function useCreateCocktail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createCocktail,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu'] })
      toast.success('Cocktail created')
    },
    onError: () => toast.error('Failed to create cocktail'),
  })
}

export function useDeleteCocktail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteCocktail(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['menu'] })
      toast.success('Cocktail deleted')
    },
    onError: () => toast.error('Failed to delete cocktail'),
  })
}
