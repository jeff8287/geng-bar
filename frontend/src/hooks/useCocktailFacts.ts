import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getRecipeIngredients } from '../api/cocktails'
import { describeCocktails, type CocktailFacts } from '../utils/cocktailFacts'
import { useIngredients } from './useIngredients'
import { useMenu } from './useMenu'

// The ingredient lines of every recipe.
export function useRecipeIngredients() {
  return useQuery({ queryKey: ['recipe-ingredients'], queryFn: getRecipeIngredients })
}

// What the recommender knows about every cocktail on the menu. Empty until the menu, the ingredients
// and the recipes' ingredient lines have all loaded.
export function useCocktailFacts(): CocktailFacts[] {
  const { data: cocktails } = useMenu()
  const { data: ingredients } = useIngredients()
  const { data: recipeIngredients } = useRecipeIngredients()

  return useMemo(
    () => (cocktails && ingredients && recipeIngredients ? describeCocktails(cocktails, ingredients, recipeIngredients) : []),
    [cocktails, ingredients, recipeIngredients]
  )
}
