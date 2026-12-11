import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import CocktailForm from '../CocktailForm'
import type { CocktailDetail, Ingredient } from '../../../types'

const INGREDIENTS: Ingredient[] = [
  { id: 1, name: 'vodka', category: 'Spirits', status: 'in_stock', created_at: '', updated_at: '' },
  { id: 2, name: 'Milk', category: 'Other', status: 'in_stock', created_at: '', updated_at: '' },
  { id: 3, name: 'Nutmeg', category: 'Other', status: 'in_stock', created_at: '', updated_at: '' },
]
// A recipe of the first menu import: no instructions, and a garnish line without an amount.
const ALEXANDER = {
  id: 38,
  name: 'ALEXANDER',
  category: 'sweet',
  garnish: 'nutmeg',
  is_available: true,
  created_at: '',
  updated_at: '',
  ingredients: [
    { ingredient_id: 1, amount: '1 1/2', unit: 'oz', is_optional: false },
    { ingredient_id: 3, amount: null, unit: null, is_optional: false },
  ],
} as unknown as CocktailDetail

function renderForm(cocktail?: CocktailDetail) {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const onClose = vi.fn()
  render(<CocktailForm cocktail={cocktail} ingredients={INGREDIENTS} saving={false} onSave={onSave} onClose={onClose} />)
  return { onSave, onClose }
}

describe('CocktailForm', () => {
  it('starts from the cocktail and saves its changed ingredient lines', async () => {
    const { onSave, onClose } = renderForm(ALEXANDER)
    expect(screen.getByRole('heading')).toHaveTextContent('Edit Cocktail')
    expect(screen.getAllByLabelText('Amount').map((input) => (input as HTMLInputElement).value)).toEqual(['1 1/2', ''])

    fireEvent.change(screen.getAllByLabelText('Amount')[0], { target: { value: '2' } })
    fireEvent.click(screen.getAllByLabelText('optional')[1])
    fireEvent.click(screen.getByText('+ Add'))
    fireEvent.click(screen.getByText('Save'))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onSave).toHaveBeenCalledWith({
      name: 'ALEXANDER',
      category: 'sweet',
      description: undefined,
      instructions: undefined,
      garnish: 'nutmeg',
      glass_type: undefined,
      is_trial: false,
      flavor_profile: { boozy: 0.5, sweet: 0.5, sour: 0, bitter: 0, fruity: 0 },
      ingredients: [
        { ingredient_id: 1, amount: '2', unit: 'oz', optional: false },
        { ingredient_id: 3, amount: null, unit: null, optional: true },
        // A new line starts at an ingredient the recipe does not have yet.
        { ingredient_id: 2, amount: '1', unit: 'oz', optional: false },
      ],
    })
  })

  it('does not save a recipe that lists the same ingredient twice', () => {
    const { onSave } = renderForm(ALEXANDER)
    fireEvent.change(screen.getAllByLabelText('Ingredient')[1], { target: { value: '1' } })
    fireEvent.click(screen.getByText('Save'))

    expect(screen.getByText('The same ingredient is listed twice.')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('shows whether the cocktail is a trial recipe and saves the changed mark', async () => {
    const { onSave } = renderForm({ ...ALEXANDER, is_trial: true })
    const trial = screen.getByLabelText(/^Trial recipe/)
    expect(trial).toBeChecked()

    fireEvent.click(trial)
    fireEvent.click(screen.getByText('Save'))

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ is_trial: false })))
  })

  it('asks for instructions only when the cocktail is new', () => {
    renderForm()
    expect(screen.getByRole('heading')).toHaveTextContent('Add Cocktail')
    expect(screen.getByLabelText('Instructions *')).toBeRequired()
    expect(screen.getByLabelText(/^Trial recipe/)).not.toBeChecked()
  })
})
