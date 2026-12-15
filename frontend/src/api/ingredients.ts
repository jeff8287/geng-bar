import { supabase } from './supabase'
import type { Ingredient } from '../types'

// What the host can set on an ingredient.
export type IngredientFields = Pick<Ingredient, 'name' | 'name_ko' | 'category' | 'subcategory' | 'status'>

// Every ingredient the bar knows, in stock or not.
export async function getIngredients(): Promise<Ingredient[]> {
  const { data, error } = await supabase.from('cocktail_ingredients').select('*').order('category').order('name')
  if (error) throw error
  return data
}

// The writes below succeed only for a signed-in host (supabase/cocktail_admin.sql). Each asks for the
// changed row back, so a write that the database's policies skip fails instead of passing silently.

export async function createIngredient(fields: IngredientFields): Promise<Ingredient> {
  const { data, error } = await supabase.from('cocktail_ingredients').insert(fields).select().single()
  if (error) throw error
  return data
}

export async function updateIngredient(id: number, fields: Partial<IngredientFields>): Promise<Ingredient> {
  const { data, error } = await supabase.from('cocktail_ingredients').update(fields).eq('id', id).select().single()
  if (error) throw error
  return data
}

// Deletes an ingredient. The database refuses while a recipe uses it (supabase/cocktail_menu.sql).
export async function deleteIngredient(id: number): Promise<void> {
  const { error } = await supabase.from('cocktail_ingredients').delete().eq('id', id).select().single()
  if (error) throw error
}
