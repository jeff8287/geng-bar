import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AdminInventory from '../AdminInventory'
import type { Ingredient } from '../../types'

const ingredient = (id: number, name: string): Ingredient => ({
  id, name, category: 'Spirits', status: 'in_stock', created_at: '', updated_at: '',
})
const INGREDIENTS = [ingredient(1, 'gin'), ingredient(2, 'Laphroaig 10')]
const deleted: Ingredient[] = []

vi.mock('../../hooks/useIngredients', () => ({
  useIngredients: () => ({ data: INGREDIENTS, isLoading: false, dataUpdatedAt: 0 }),
  useCreateIngredient: () => ({ isPending: false }),
  useUpdateIngredient: () => ({ isPending: false }),
  useUpdateIngredientStatus: () => ({ isPending: false, mutate: vi.fn() }),
  useDeleteIngredient: () => ({ isPending: false, mutate: (deletedIngredient: Ingredient) => deleted.push(deletedIngredient) }),
}))
// Gin is in two recipes. The bottle of Laphroaig 10 is in none.
vi.mock('../../hooks/useCocktailFacts', () => ({
  useCocktailFacts: () => [
    { cocktail: { id: 51, name: 'GIMLET' }, ingredientIds: [1, 3] },
    { cocktail: { id: 56, name: 'NEGRONI' }, ingredientIds: [1, 4, 5] },
    { cocktail: { id: 52, name: 'DAIQUIRI' }, ingredientIds: [6] },
  ],
}))
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { username: 'host', isAdmin: true }, isAdmin: true }) }))
vi.mock('../../contexts/EventContext', () => ({ useBarEvent: () => ({ event: null }) }))
vi.mock('../../contexts/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark', toggle: () => undefined }) }))

describe('AdminInventory', () => {
  beforeEach(() => {
    deleted.length = 0
  })

  it('tells the host which cocktails use an ingredient instead of deleting it', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined)
    const confirm = vi.spyOn(window, 'confirm')
    render(<MemoryRouter><AdminInventory /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: 'Delete gin' }))
    expect(alert).toHaveBeenCalledWith(
      '"gin" cannot be deleted while recipes use it: GIMLET, NEGRONI. Take it out of those cocktails in Cocktails first.'
    )
    expect(confirm).not.toHaveBeenCalled()
    expect(deleted).toEqual([])
  })

  it('deletes an ingredient that no recipe uses once the host confirms', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<MemoryRouter><AdminInventory /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: 'Delete Laphroaig 10' }))
    expect(window.confirm).toHaveBeenCalledWith('Delete "Laphroaig 10"? No recipe uses it.')
    expect(deleted.map((deletedIngredient) => deletedIngredient.name)).toEqual(['Laphroaig 10'])
  })
})
