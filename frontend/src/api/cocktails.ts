import { supabase } from './supabase'
import type {
  CocktailListItem, CocktailDetail, FlavorProfile, Ingredient, MenuFilters, RecipeIngredient,
} from '../types'

// Guests read the menu straight from Supabase. cocktail_menu is every recipe with its availability and
// average rating worked out (supabase/cocktail_menu_view.sql).
export async function getMenu(filters?: MenuFilters): Promise<CocktailListItem[]> {
  let query = supabase
    .from('cocktail_menu')
    .select('id, name, category, alcohol_level, flavor_profile, image_url, avg_rating, is_available')
    .order('name')
  if (filters?.category && filters.category !== 'all') query = query.eq('category', filters.category)
  if (filters?.search) query = query.ilike('name', '%' + filters.search + '%')
  if (filters?.available_only) query = query.eq('is_available', true)
  const { data, error } = await query
  if (error) throw error
  return data
}

export async function getCocktailDetail(id: number): Promise<CocktailDetail> {
  const [recipe, links] = await Promise.all([
    supabase.from('cocktail_menu').select('*').eq('id', id).single(),
    supabase
      .from('cocktail_recipe_ingredients')
      .select('ingredient_id, amount, unit, is_optional, ingredient:cocktail_ingredients(name)')
      .eq('recipe_id', id)
      .order('ingredient_id'),
  ])
  if (recipe.error) throw recipe.error
  if (links.error) throw links.error
  const ingredients = links.data.map((link) => ({
    ingredient_id: link.ingredient_id,
    // Each link points at one ingredient, which Supabase returns as a nested object.
    ingredient_name: (link.ingredient as unknown as { name: string }).name,
    amount: link.amount,
    unit: link.unit,
    is_optional: link.is_optional,
  }))
  return { ...recipe.data, ingredients }
}

// Ingredients that are in stock or running low.
export async function getAvailableIngredients(): Promise<Ingredient[]> {
  const { data, error } = await supabase
    .from('cocktail_ingredients')
    .select('*')
    .neq('status', 'out_of_stock')
    .order('category')
    .order('name')
  if (error) throw error
  return data
}

// The ingredient lines of every recipe, for working out what each cocktail is like. Supabase returns
// at most 1000 rows per request, which is more than twice what the menu holds now.
export async function getRecipeIngredients(): Promise<RecipeIngredient[]> {
  const { data, error } = await supabase
    .from('cocktail_recipe_ingredients')
    .select('recipe_id, ingredient_id, amount, unit')
  if (error) throw error
  return data
}

// One ingredient line of a new cocktail, as the host's form holds it.
export interface NewCocktailIngredient {
  ingredient_id: number
  amount: string
  unit: string
  optional: boolean
}

// What the host fills in for a new cocktail, with the flavor profile worked out from its ingredients.
export interface NewCocktail {
  name: string
  category: string
  description?: string
  instructions?: string
  garnish?: string
  glass_type?: string
  flavor_profile: FlavorProfile | null
  ingredients: NewCocktailIngredient[]
}

// The writes below succeed only for a signed-in host (supabase/cocktail_admin.sql).

// Saves the cocktail and its ingredients together through the cocktail_add_recipe database function.
export async function createCocktail(cocktail: NewCocktail): Promise<void> {
  const { ingredients, ...recipe } = cocktail
  const { error } = await supabase.rpc('cocktail_add_recipe', {
    recipe,
    ingredients: ingredients.map(({ optional, ...ingredient }) => ({ ...ingredient, is_optional: optional })),
  })
  if (error) throw error
}

// Deletes the cocktail with its ingredient links and reviews. Asking for the deleted row back makes a
// delete that the database's policies skip fail instead of passing silently.
export async function deleteCocktail(id: number): Promise<void> {
  const { error } = await supabase.from('cocktail_recipes').delete().eq('id', id).select('id').single()
  if (error) throw error
}
