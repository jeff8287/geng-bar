import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import NamePicker from '../NamePicker'

// Ingredients as a guest sees them while the app is in Korean.
const ITEMS = [
  { id: 114, name: '라임 주스', otherName: 'Lime Juice' },
  { id: 113, name: '레몬 주스', otherName: 'Lemon Juice' },
]

describe('NamePicker', () => {
  it('finds an item by either of its names and picks it', () => {
    const onChange = vi.fn()
    render(
      <NamePicker items={ITEMS} chosenIds={[]} onChange={onChange} max={10} searchPlaceholder="Search" fullMessage="Full" />
    )

    fireEvent.change(screen.getByPlaceholderText('Search'), { target: { value: '라임' } })
    expect(screen.getByRole('button', { name: /^라임 주스/ })).toHaveTextContent('Lime Juice')
    expect(screen.queryByText('레몬 주스')).not.toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Search'), { target: { value: 'lemon' } })
    fireEvent.click(screen.getByRole('button', { name: /^레몬 주스/ }))
    expect(onChange).toHaveBeenCalledWith([113])
  })
})
