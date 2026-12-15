import type { Ingredient, RecipeIngredient } from '../types'

// An ingredient to get before a party: one the bar is out of or running low on, that a cocktail the
// guests picked uses.
export interface ShoppingItem {
  ingredient: Ingredient
  // The picked cocktails that use it, with how many guests picked each
  cocktails: { name: string; guests: number }[]
  // Whether those cocktails can all be made without it, as with a garnish
  optional: boolean
}

// What to get for the cocktails the guests picked: what the bar is out of first, then what is running
// low, and within each what the most guests' picks need first. picked holds each picked cocktail with how
// many guests picked it.
export function shoppingList(
  picked: { item: { id: number; name: string }; count: number }[],
  ingredients: Ingredient[],
  recipeIngredients: RecipeIngredient[],
): ShoppingItem[] {
  const ingredientsById = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]))
  const items = new Map<number, ShoppingItem>()
  for (const { item: cocktail, count } of picked) {
    for (const line of recipeIngredients.filter((candidate) => candidate.recipe_id === cocktail.id)) {
      const ingredient = ingredientsById.get(line.ingredient_id)
      if (!ingredient || ingredient.status === 'in_stock') continue
      const item = items.get(ingredient.id) ?? { ingredient, cocktails: [], optional: true }
      item.cocktails.push({ name: cocktail.name, guests: count })
      item.optional = item.optional && line.is_optional === true
      items.set(ingredient.id, item)
    }
  }
  const picksNeeding = (item: ShoppingItem) => item.cocktails.reduce((sum, cocktail) => sum + cocktail.guests, 0)
  const isOut = (item: ShoppingItem) => Number(item.ingredient.status === 'out_of_stock')
  return [...items.values()].sort(
    (a, b) => isOut(b) - isOut(a) || picksNeeding(b) - picksNeeding(a) || a.ingredient.name.localeCompare(b.ingredient.name)
  )
}

