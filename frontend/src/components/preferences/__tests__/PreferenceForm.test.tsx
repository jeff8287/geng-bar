import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import PreferenceForm from '../PreferenceForm'

const sent: unknown[] = []
vi.mock('../../../hooks/usePreferences', () => ({
  useCreatePreference: () => ({ isPending: false, mutateAsync: async (args: unknown) => { sent.push(args) } }),
}))
vi.mock('../../../hooks/useMenu', () => ({
  useMenu: () => ({ data: [{ id: 51, name: 'GIMLET', is_available: true }, { id: 56, name: 'NEGRONI', is_available: true }] }),
}))
vi.mock('../../../hooks/useIngredients', () => ({
  useIngredients: () => ({ data: [{ id: 7, name: 'Laphroaig 10', category: 'Spirits', status: 'in_stock' }] }),
}))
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
  beforeEach(() => { sent.length = 0 })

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

  it('sends several picks per question and only what the guest was asked', async () => {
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
        cannot_have: 'nuts',
        note: '',
      },
    })
    expect(screen.getByText('Thank you! The host will plan with this.')).toBeTruthy()
  })
})

