import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import AdminInventory from '../AdminInventory'
import type { Ingredient } from '../../types'

const ingredient = (id: number, name: string, rest: Partial<Ingredient> = {}): Ingredient => ({
  id, name, category: 'Spirits', status: 'in_stock', created_at: '', updated_at: '', ...rest,
})
const INGREDIENTS = [
  ingredient(1, 'gin'),
  ingredient(2, 'Laphroaig 10', { subcategory: 'Single Malt' }),
  ingredient(3, 'Beer', { category: 'Beers' }),
  // Spices is not one of the form's categories.
  ingredient(4, 'Smoked Salt', { category: 'Spices' }),
  // A bottle of gin. Gin, which recipes name, takes its status from it.
  ingredient(7, 'Tanqueray'),
]
const KIND_LINKS = [{ bottle_id: 7, kind_id: 1 }]
const deleted: Ingredient[] = []
const updated: unknown[] = []
const kindsSet: unknown[] = []
// What saving an ingredient does: succeed, or fail as the database does for a name that is taken.
const savedAsAsked = async (args: { id: number }) => {
  updated.push(args)
  return { id: args.id }
}
let saveIngredient: (args: { id: number }) => Promise<{ id: number }> = savedAsAsked

vi.mock('../../hooks/useIngredients', () => ({
  useIngredients: () => ({ data: INGREDIENTS, isLoading: false, dataUpdatedAt: 0 }),
  useCreateIngredient: () => ({ isPending: false }),
  useUpdateIngredient: () => ({ isPending: false, mutateAsync: (args: { id: number }) => saveIngredient(args) }),
  useIngredientKinds: () => ({ data: KIND_LINKS }),
  useSetIngredientKinds: () => ({ isPending: false, mutateAsync: async (args: unknown) => { kindsSet.push(args) } }),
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
    updated.length = 0
    kindsSet.length = 0
    saveIngredient = savedAsAsked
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

  it('lists the beers under their own category', () => {
    render(<MemoryRouter><AdminInventory /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: 'Beers' }))
    expect(screen.getByText('Beer')).toBeInTheDocument()
    expect(screen.queryByText('gin')).not.toBeInTheDocument()
  })

  it('opens an ingredient filled in and saves what the host changed', async () => {
    render(<MemoryRouter><AdminInventory /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: 'Edit Smoked Salt' }))
    expect(screen.getByText('Edit Ingredient')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Smoked Salt')).toBeInTheDocument()
    // The category the list does not have is still chosen, so saving keeps it.
    expect(screen.getByDisplayValue('Spices')).toBeInTheDocument()
    // One subcategory field.
    expect(screen.getAllByPlaceholderText('e.g. London Dry, Single Malt')).toHaveLength(1)
    fireEvent.change(screen.getByDisplayValue('Smoked Salt'), { target: { value: ' Flaky Salt ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(updated).toEqual([
      { id: 4, payload: { name: 'Flaky Salt', name_ko: null, category: 'Spices', subcategory: null, status: 'in_stock' } },
    ]))
    expect(kindsSet).toEqual([{ bottleId: 4, kindIds: [] }])
    await waitFor(() => expect(screen.queryByText('Edit Ingredient')).not.toBeInTheDocument())
  })

  it('says so when the new name is taken', async () => {
    saveIngredient = async () => { throw { code: '23505' } }
    render(<MemoryRouter><AdminInventory /></MemoryRouter>)

    fireEvent.click(screen.getByRole('button', { name: 'Edit Laphroaig 10' }))
    expect(screen.getByDisplayValue('Single Malt')).toBeInTheDocument()
    fireEvent.change(screen.getByDisplayValue('Laphroaig 10'), { target: { value: 'gin' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Another ingredient is already called "gin".')).toBeInTheDocument()
  })

  it('shows which kind a bottle counts as and that the kind follows its bottles', async () => {
    render(<MemoryRouter><AdminInventory /></MemoryRouter>)

    expect(screen.getByText('counts as gin')).toBeInTheDocument()
    // The kind's status cannot be tapped: it follows the bottle.
    expect(screen.getByText('In Stock · auto')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Edit gin' }))
    expect(screen.getByText(/The status follows its bottles: Tanqueray/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    // The bottle opens with gin picked, and saving keeps it.
    fireEvent.click(screen.getByRole('button', { name: 'Edit Tanqueray' }))
    expect(screen.getByRole('button', { name: 'Remove gin' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(kindsSet).toEqual([{ bottleId: 7, kindIds: [1] }]))
  })
})
