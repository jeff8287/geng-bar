import { useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { createCocktail, deleteCocktail, updateCocktail, type CocktailInput } from '../api/cocktails'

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

export function useUpdateCocktail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, cocktail }: { id: number; cocktail: CocktailInput }) => updateCocktail(id, cocktail),
    onSuccess: (_, { id }) => {
      // The menu's availability, the cocktail's own page and the suggestions all read the ingredient lines.
      queryClient.invalidateQueries({ queryKey: ['menu'] })
      queryClient.invalidateQueries({ queryKey: ['cocktail', id] })
      queryClient.invalidateQueries({ queryKey: ['recipe-ingredients'] })
      toast.success('Cocktail updated')
    },
    onError: () => toast.error('Failed to update cocktail'),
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
