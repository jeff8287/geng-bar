import client from './client'
import { supabase } from './supabase'
import type { CocktailListItem, CocktailDetail, Ingredient, MenuFilters } from '../types'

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

// Admin endpoints. These still call the local FastAPI backend.
export async function getAllCocktailsAdmin(): Promise<CocktailDetail[]> {
  const response = await client.get<CocktailDetail[]>('/cocktails/')
  return response.data
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function createCocktail(payload: any): Promise<CocktailDetail> {
  const response = await client.post<CocktailDetail>('/cocktails/', payload)
  return response.data
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function updateCocktail(id: number, payload: any): Promise<CocktailDetail> {
  const response = await client.put<CocktailDetail>(`/cocktails/${id}`, payload)
  return response.data
}

export async function deleteCocktail(id: number): Promise<void> {
  await client.delete(`/cocktails/${id}`)
}
