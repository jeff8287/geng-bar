import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CocktailListItem } from '../../types'
import { MAX_WANTED_COCKTAILS } from './options'

// How many search matches the picker lists at once.
const MAX_MATCHES = 6

interface CocktailPickerProps {
  cocktails: CocktailListItem[]
  chosenIds: number[]
  onChange: (chosenIds: number[]) => void
}

// Lets a guest pick a few cocktails from the menu by searching their names. Chosen cocktails show as
// tags that a tap removes.
export default function CocktailPicker({ cocktails, chosenIds, onChange }: CocktailPickerProps) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')

  const chosen = cocktails.filter((cocktail) => chosenIds.includes(cocktail.id))
  const full = chosenIds.length >= MAX_WANTED_COCKTAILS
  const searchedName = search.trim().toLowerCase()
  const matches = searchedName
    ? cocktails
        .filter((cocktail) => !chosenIds.includes(cocktail.id) && cocktail.name.toLowerCase().includes(searchedName))
        .slice(0, MAX_MATCHES)
    : []

  function add(id: number) {
    onChange([...chosenIds, id])
    setSearch('')
  }

  return (
    <div className="space-y-2">
      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chosen.map((cocktail) => (
            <button
              key={cocktail.id}
              type="button"
              onClick={() => onChange(chosenIds.filter((id) => id !== cocktail.id))}
              aria-label={t('preference.removeCocktail', { name: cocktail.name })}
              className="badge bg-bar-gold/10 border border-bar-gold/40 text-bar-gold py-1"
            >
              {cocktail.name} ×
            </button>
          ))}
        </div>
      )}
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        disabled={full}
        placeholder={full ? t('preference.wantedFull') : t('preference.wantedSearch')}
        className="input-field text-sm disabled:opacity-50"
      />
      {matches.map((cocktail) => (
        <button
          key={cocktail.id}
          type="button"
          onClick={() => add(cocktail.id)}
          className="w-full text-left card px-3 py-2 text-sm text-white hover:border-bar-gold/40 transition-colors"
        >
          {cocktail.name}
        </button>
      ))}
    </div>
  )
}
