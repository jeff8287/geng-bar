import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PreferenceForm from '../PreferenceForm'

const sent: unknown[] = []
const MENU = [
  { id: 51, name: 'GIMLET', category: 'complex', is_available: true },
  { id: 56, name: 'NEGRONI', category: 'complex', is_available: true },
  { id: 60, name: 'GIN & TONIC', category: 'refreshing', is_available: true },
]
const INGREDIENTS = [
  { id: 7, name: 'Laphroaig 10', category: 'Spirits', status: 'in_stock' as const, created_at: '', updated_at: '' },
  { id: 8, name: 'Guam gin', category: 'Spirits', status: 'in_stock' as const, created_at: '', updated_at: '' },
  { id: 9, name: 'Tonic Water', category: 'Juices', status: 'in_stock' as const, created_at: '', updated_at: '' },
]
const RECIPE_INGREDIENTS = [
  { recipe_id: 60, ingredient_id: 8, amount: '2', unit: 'oz' },
  { recipe_id: 60, ingredient_id: 9, amount: '4', unit: 'oz' },
]
vi.mock('../../../hooks/usePreferences', () => ({
  useCreatePreference: () => ({ isPending: false, mutateAsync: async (args: unknown) => { sent.push(args) } }),
}))
vi.mock('../../../hooks/useMenu', () => ({ useMenu: () => ({ data: MENU }) }))
vi.mock('../../../hooks/useIngredients', () => ({ useIngredients: () => ({ data: INGREDIENTS }) }))
vi.mock('../../../hooks/useCocktailFacts', async () => {
  const { describeCocktails } = await import('../../../utils/cocktailFacts')
  return { useCocktailFacts: () => describeCocktails(MENU, INGREDIENTS, RECIPE_INGREDIENTS) }
})
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { nickname: 'tester', isAdmin: false } }) }))
vi.mock('../../ui/TurnstileCheck', () => ({
  default: ({ onToken }: { onToken: (token: string) => void }) => {
    onToken('token')
    return null
  },
}))

function title() {
  return screen.getByRole('heading').textContent
}
function walk(): string[] {
  const titles = [title()!]
  while (screen.queryByText('Next')) {
    fireEvent.click(screen.getByText('Next'))
    titles.push(title()!)
  }
  return titles
}

describe('PreferenceForm', () => {
  beforeEach(() => {
    sent.length = 0
    localStorage.clear()
  })

  it('asks each kind of guest its own questions', () => {
    for (const [level, expected] of [
      ["I'm new to them", ['What do you usually drink?', 'Fizzy or not?', 'How strong do you like it?', 'Which tastes appeal to you?', 'Anything you would rather avoid?', 'Any cocktails you like or want to try?', 'One last thing']],
      ['I have one now and then', ['Fizzy or not?', 'How strong do you like it?', 'Which tastes appeal to you?', 'Any spirits you like?', 'Anything you would rather avoid?', 'Any cocktails you like or want to try?', 'One last thing']],
      ['I drink them often', ['Any cocktails you like or want to try?', 'Any spirits you like?', "Any of the bar's ingredients you like?", 'Which styles do you enjoy?', 'Anything you would rather avoid?', 'One last thing']],
    ] as const) {
      const view = render(<MemoryRouter><PreferenceForm invitationCode="code" /></MemoryRouter>)
      fireEvent.click(screen.getByText(level))
      expect(walk()).toEqual(expected)
      view.unmount()
    }
  })

  it('sends several picks per question and only what the guest was asked, then suggests cocktails', async () => {
    render(<MemoryRouter><PreferenceForm invitationCode="code" /></MemoryRouter>)
    // Answer one expert-only question, then go back and answer as a beginner.
    fireEvent.click(screen.getByText('I drink them often'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Gin'))
    fireEvent.click(screen.getByText('Back'))
    fireEvent.click(screen.getByText('Back'))
    fireEvent.click(screen.getByText("I'm new to them"))
    fireEvent.click(screen.getByText('Beer'))
    fireEvent.click(screen.getByText('Wine'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Fizzy'))
    fireEvent.click(screen.getByText('Not fizzy'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Light'))
    fireEvent.click(screen.getByText('Medium'))
    fireEvent.click(screen.getByText('Medium'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.change(screen.getByPlaceholderText('Search cocktail names'), { target: { value: 'gim' } })
    fireEvent.click(screen.getByText('GIMLET'))
    fireEvent.click(screen.getByText('Next'))
    fireEvent.change(screen.getByPlaceholderText('e.g. nuts, milk'), { target: { value: ' nuts ' } })
    fireEvent.click(screen.getByText('Send'))
    await waitFor(() => expect(sent.length).toBe(1))
    expect(sent[0]).toEqual({
      turnstileToken: 'token',
      preference: {
        nickname: 'tester',
        level: 'beginner',
        answers: { usual: ['beer', 'wine'], fizz: ['sparkling', 'still'], strength: ['light'], tastes: [], avoid: [] },
        wanted_recipes: [51],
        liked_ingredients: [],
        cannot_have_ingredients: [],
        cannot_have: 'nuts',
        note: '',
      },
    })
    expect(screen.getByText('Thank you! The host will plan with this.')).toBeTruthy()
    // A beer drinker who likes light drinks is offered the light, fizzy cocktail, with the reasons, and
    // is told that what they wrote they cannot have was not taken into account. The cocktail they
    // picked is not offered again.
    expect(screen.getByText('These might suit you')).toBeTruthy()
    expect(screen.getByText('GIN & TONIC')).toBeTruthy()
    expect(screen.getByText('Light · Fizzy · Refreshing')).toBeTruthy()
    expect(screen.queryByText('GIMLET')).toBeNull()
    expect(screen.getByText(/do not take what you wrote you cannot have into account/)).toBeTruthy()
  })

  it('lets a guest change the answer this browser sent earlier, starting from that answer', async () => {
    const earlier = {
      nickname: 'tester',
      level: 'beginner',
      answers: { usual: ['beer'], fizz: ['sparkling'], strength: [], tastes: [], avoid: [] },
      wanted_recipes: [51],
      liked_ingredients: [],
      cannot_have: 'nuts',
      note: '',
    }
    // Kept before the form asked for ingredients the guest cannot have.
    localStorage.setItem('preference-answers', JSON.stringify({ code: { editKey: 'edit-key-of-this-browser', sent: earlier } }))
    render(<MemoryRouter><PreferenceForm invitationCode="code" /></MemoryRouter>)

    // The guest comes back to what was suggested for the earlier answer.
    expect(screen.getByText('GIN & TONIC')).toBeTruthy()
    fireEvent.click(screen.getByText('Change my answer'))

    expect(title()).toBe('What do you usually drink?')
    expect(screen.getByText('Beer')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByText('Wine'))
    // Through the other questions to the closing screen, leaving the earlier picks as they are.
    walk()
    expect(screen.getByPlaceholderText('e.g. nuts, milk')).toHaveValue('nuts')
    // The guest now picks Tonic Water as something they cannot have. Only ingredients the recipes use
    // are offered, so the bottle of Laphroaig 10 is not.
    fireEvent.change(screen.getByPlaceholderText('Search ingredient names'), { target: { value: 'laph' } })
    expect(screen.queryByText('Laphroaig 10')).toBeNull()
    fireEvent.change(screen.getByPlaceholderText('Search ingredient names'), { target: { value: 'ton' } })
    fireEvent.click(screen.getByText('Tonic Water'))
    fireEvent.click(screen.getByText('Send'))

    await waitFor(() => expect(sent.length).toBe(1))
    expect(sent[0]).toEqual({
      turnstileToken: 'token',
      preference: {
        ...earlier,
        answers: { ...earlier.answers, usual: ['beer', 'wine'] },
        cannot_have_ingredients: [9],
      },
    })
    expect(screen.getByText('Change my answer')).toBeTruthy()
    // The gin and tonic is no longer suggested.
    expect(screen.queryByText('GIN & TONIC')).toBeNull()
  })
})

