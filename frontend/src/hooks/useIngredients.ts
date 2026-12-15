import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  getIngredients,
  createIngredient,
  updateIngredient,
  deleteIngredient,
  getIngredientKinds,
  setIngredientKinds,
  type IngredientFields,
} from '../api/ingredients'
import type { Ingredient } from '../types'

// Postgres reports a row that other rows still point at with this code. For an ingredient, the other rows
// are the lines of the recipes that use it.
const FOREIGN_KEY_VIOLATION = '23503'

export function useIngredients(options?: { refetchInterval?: number; enabled?: boolean }) {
  return useQuery({
    queryKey: ['ingredients'],
    queryFn: getIngredients,
    refetchInterval: options?.refetchInterval,
    enabled: options?.enabled ?? true,
  })
}

export function useCreateIngredient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: IngredientFields) => createIngredient(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      toast.success('Ingredient added')
    },
    onError: () => toast.error('Failed to add ingredient'),
  })
}

// Which kinds each bottle counts as.
export function useIngredientKinds() {
  return useQuery({ queryKey: ['ingredient-kinds'], queryFn: getIngredientKinds })
}

// Sets the kinds a bottle counts as. The kinds' statuses follow, and with them what the bar can make.
export function useSetIngredientKinds() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ bottleId, kindIds }: { bottleId: number; kindIds: number[] }) => setIngredientKinds(bottleId, kindIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ingredient-kinds'] })
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      queryClient.invalidateQueries({ queryKey: ['menu'] })
    },
  })
}

export function useUpdateIngredient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<IngredientFields> }) =>
      updateIngredient(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      // A new status changes what the bar can make, and a new name shows on the cocktails that use it.
      queryClient.invalidateQueries({ queryKey: ['menu'] })
      queryClient.invalidateQueries({ queryKey: ['cocktail'] })
      toast.success('Ingredient updated')
    },
    onError: () => toast.error('Failed to update ingredient'),
  })
}

export function useUpdateIngredientStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'in_stock' | 'low' | 'out_of_stock' }) =>
      updateIngredient(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      queryClient.invalidateQueries({ queryKey: ['menu'] })
    },
    onError: () => toast.error('Failed to update status'),
  })
}

// Deletes an ingredient that no recipe uses.
export function useDeleteIngredient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ingredient: Ingredient) => deleteIngredient(ingredient.id),
    onSuccess: (_deleted, ingredient) => {
      queryClient.invalidateQueries({ queryKey: ['ingredients'] })
      toast.success('Deleted ' + ingredient.name)
    },
    onError: (error: { code?: string }, ingredient) => {
      // A recipe may have taken the ingredient since the screen read the recipes.
      queryClient.invalidateQueries({ queryKey: ['recipe-ingredients'] })
      toast.error(
        error.code === FOREIGN_KEY_VIOLATION
          ? ingredient.name + ' is in a recipe, so it was not deleted.'
          : 'Failed to delete ingredient'
      )
    },
  })
}
