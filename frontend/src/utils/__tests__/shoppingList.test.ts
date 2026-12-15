import { describe, it, expect } from 'vitest'
import { shoppingList } from '../shoppingList'
import type { Ingredient } from '../../types'

const ingredient = (id: number, name: string, status: Ingredient['status']): Ingredient => ({
  id, name, category: 'Spirits', status, created_at: '', updated_at: '',
})
const INGREDIENTS = [
  ingredient(1, 'gin', 'in_stock'),
  ingredient(2, 'Campari', 'out_of_stock'),
  ingredient(3, 'Sweet Vermouth', 'low'),
  ingredient(4, 'Lime Juice', 'low'),
  ingredient(5, 'Lemon', 'out_of_stock'),
]
const LINES = [
  { recipe_id: 56, ingredient_id: 1, amount: '1', unit: 'oz' },
  { recipe_id: 56, ingredient_id: 2, amount: '1', unit: 'oz' },
  { recipe_id: 56, ingredient_id: 3, amount: '1', unit: 'oz' },
  { recipe_id: 51, ingredient_id: 1, amount: '2', unit: 'oz' },
  { recipe_id: 51, ingredient_id: 4, amount: '3/4', unit: 'oz' },
  { recipe_id: 53, ingredient_id: 5, amount: null, unit: null, is_optional: true },
  // Nobody picked the Americano.
  { recipe_id: 13, ingredient_id: 3, amount: '1 1/2', unit: 'oz' },
]

describe('shoppingList', () => {
  it('lists what the picked cocktails need that the bar is out of, then what is running low', () => {
    const list = shoppingList(
      [{ item: { id: 51, name: 'GIMLET' }, count: 3 }, { item: { id: 56, name: 'NEGRONI' }, count: 2 }, { item: { id: 53, name: "BEE'S KNEES" }, count: 1 }],
      INGREDIENTS,
      LINES,
    )
    expect(list.map((item) => [item.ingredient.name, item.cocktails, item.optional])).toEqual([
      ['Campari', [{ name: 'NEGRONI', guests: 2 }], false],
      ['Lemon', [{ name: "BEE'S KNEES", guests: 1 }], true],
      ['Lime Juice', [{ name: 'GIMLET', guests: 3 }], false],
      ['Sweet Vermouth', [{ name: 'NEGRONI', guests: 2 }], false],
    ])
  })

  it('has nothing to get when the bar has everything', () => {
    expect(shoppingList([{ item: { id: 51, name: 'GIMLET' }, count: 1 }], INGREDIENTS.map((i) => ({ ...i, status: 'in_stock' as const })), LINES)).toEqual([])
  })
})

