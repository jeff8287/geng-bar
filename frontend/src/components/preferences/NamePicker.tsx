import { useState } from 'react'
import { useTranslation } from 'react-i18next'

// How many search matches the picker lists at once.
const MAX_MATCHES = 6

interface NamePickerProps {
  // What the guest can pick from, such as the menu's cocktails. An item with another name, such as an
  // ingredient shown in Korean, is also found by that name, which the matches show in small type.
  items: { id: number; name: string; otherName?: string }[]
  chosenIds: number[]
  onChange: (chosenIds: number[]) => void
  // How many items the guest can pick.
  max: number
  searchPlaceholder: string
  // Shown in the search field once the guest has picked as many as allowed.
  fullMessage: string
}

// Lets a guest pick a few items by searching their names. Picked items show as tags that a tap removes.
export default function NamePicker({ items, chosenIds, onChange, max, searchPlaceholder, fullMessage }: NamePickerProps) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')

  const chosen = items.filter((item) => chosenIds.includes(item.id))
  const full = chosenIds.length >= max
  const searchedName = search.trim().toLowerCase()
  const isMatch = (item: NamePickerProps['items'][number]) =>
    [item.name, item.otherName ?? ''].some((name) => name.toLowerCase().includes(searchedName))
  const matches = searchedName
    ? items
        .filter((item) => !chosenIds.includes(item.id) && isMatch(item))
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
          {chosen.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(chosenIds.filter((id) => id !== item.id))}
              aria-label={t('preference.remove', { name: item.name })}
              className="badge bg-bar-gold/10 border border-bar-gold/40 text-bar-gold py-1"
            >
              {item.name} ×
            </button>
          ))}
        </div>
      )}
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        disabled={full}
        placeholder={full ? fullMessage : searchPlaceholder}
        className="input-field text-sm disabled:opacity-50"
      />
      {matches.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => add(item.id)}
          className="w-full text-left card px-3 py-2 text-sm text-white hover:border-bar-gold/40 transition-colors"
        >
          {item.name}
          {item.otherName && <span className="text-gray-500 text-xs ml-2">{item.otherName}</span>}
        </button>
      ))}
    </div>
  )
}
