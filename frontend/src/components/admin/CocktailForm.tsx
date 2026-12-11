import { useState } from 'react'
import { motion } from 'framer-motion'
import type { CocktailInput } from '../../api/cocktails'
import type { CocktailDetail, Ingredient } from '../../types'
import { estimateFlavorProfile } from '../../utils/flavorProfile'

const CATEGORIES = ['refreshing', 'sweet', 'complex', 'tropical', 'seasonal', 'shots']

// The text fields as the inputs hold them. A field the host leaves empty is saved as no value.
interface TextFields {
  name: string
  category: string
  description: string
  instructions: string
  garnish: string
  glass_type: string
}

// One ingredient line as the inputs hold it.
interface IngredientEntry {
  ingredient_id: number
  amount: string
  unit: string
  optional: boolean
}

interface CocktailFormProps {
  // The cocktail to change. Without one, the form adds a new cocktail.
  cocktail?: CocktailDetail
  // Every ingredient of the bar, to choose from.
  ingredients: Ingredient[]
  saving: boolean
  onSave: (cocktail: CocktailInput) => Promise<unknown>
  onClose: () => void
}

function filled(text: string): string | undefined {
  return text.trim() || undefined
}

// The host's form for a cocktail and its ingredient lines, shown over the page.
export default function CocktailForm({ cocktail, ingredients, saving, onSave, onClose }: CocktailFormProps) {
  const [fields, setFields] = useState<TextFields>({
    name: cocktail?.name ?? '',
    category: cocktail?.category ?? CATEGORIES[0],
    description: cocktail?.description ?? '',
    instructions: cocktail?.instructions ?? '',
    garnish: cocktail?.garnish ?? '',
    glass_type: cocktail?.glass_type ?? '',
  })
  const [entries, setEntries] = useState<IngredientEntry[]>(
    (cocktail?.ingredients ?? []).map((line) => ({
      ingredient_id: line.ingredient_id,
      amount: line.amount ?? '',
      unit: line.unit ?? '',
      optional: line.is_optional,
    }))
  )
  const [isTrial, setIsTrial] = useState(cocktail?.is_trial ?? false)
  const [error, setError] = useState('')

  function addEntry() {
    // A recipe holds each ingredient once, so a new line starts at one the recipe does not have yet.
    const unused = ingredients.find((ingredient) => !entries.some((entry) => entry.ingredient_id === ingredient.id))
    if (!unused) return
    setEntries([...entries, { ingredient_id: unused.id, amount: '1', unit: 'oz', optional: false }])
  }

  function updateEntry(index: number, patch: Partial<IngredientEntry>) {
    setEntries(entries.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)))
  }

  function removeEntry(index: number) {
    setEntries(entries.filter((_, i) => i !== index))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!fields.name.trim()) return
    const ingredientIds = entries.map((entry) => entry.ingredient_id)
    if (new Set(ingredientIds).size < ingredientIds.length) {
      setError('The same ingredient is listed twice.')
      return
    }
    setError('')
    const chosenIngredients = ingredients.filter((ingredient) => ingredientIds.includes(ingredient.id))
    try {
      await onSave({
        name: fields.name.trim(),
        category: fields.category,
        description: filled(fields.description),
        instructions: filled(fields.instructions),
        garnish: filled(fields.garnish),
        glass_type: filled(fields.glass_type),
        is_trial: isTrial,
        flavor_profile: chosenIngredients.length > 0 ? estimateFlavorProfile(chosenIngredients) : null,
        ingredients: entries.map((entry) => {
          const amount = entry.amount.trim() || null
          // A line without an amount, such as a garnish, has no unit either.
          return { ingredient_id: entry.ingredient_id, amount, unit: amount ? entry.unit.trim() || null : null, optional: entry.optional }
        }),
      })
      onClose()
    } catch {
      setError('Could not save cocktail.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center overflow-y-auto">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="relative w-full max-w-lg bg-bar-card border border-bar-border rounded-t-2xl sm:rounded-2xl p-6 z-10 my-auto mx-4 max-h-[90vh] overflow-y-auto"
      >
        <h3 className="font-semibold text-white mb-4">{cocktail ? 'Edit Cocktail' : 'Add Cocktail'}</h3>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="cocktail-name" className="block text-xs text-gray-400 mb-1">Name *</label>
            <input
              id="cocktail-name"
              type="text"
              value={fields.name}
              onChange={(e) => setFields({ ...fields, name: e.target.value })}
              className="input-field text-sm"
              required
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cocktail-category" className="block text-xs text-gray-400 mb-1">Category</label>
              <select
                id="cocktail-category"
                value={fields.category}
                onChange={(e) => setFields({ ...fields, category: e.target.value })}
                className="input-field text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cocktail-glass" className="block text-xs text-gray-400 mb-1">Glass Type</label>
              <input
                id="cocktail-glass"
                type="text"
                value={fields.glass_type}
                onChange={(e) => setFields({ ...fields, glass_type: e.target.value })}
                className="input-field text-sm"
                placeholder="Rocks, Coupe, etc."
              />
            </div>
          </div>
          <div>
            <label htmlFor="cocktail-description" className="block text-xs text-gray-400 mb-1">Description</label>
            <textarea
              id="cocktail-description"
              value={fields.description}
              onChange={(e) => setFields({ ...fields, description: e.target.value })}
              className="input-field text-sm resize-none"
              rows={2}
            />
          </div>
          <div>
            {/* The recipes of the first menu import have no instructions, so only a new cocktail must have them. */}
            <label htmlFor="cocktail-instructions" className="block text-xs text-gray-400 mb-1">
              Instructions{cocktail ? '' : ' *'}
            </label>
            <textarea
              id="cocktail-instructions"
              value={fields.instructions}
              onChange={(e) => setFields({ ...fields, instructions: e.target.value })}
              className="input-field text-sm resize-none"
              rows={3}
              required={!cocktail}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cocktail-garnish" className="block text-xs text-gray-400 mb-1">Garnish</label>
              <input
                id="cocktail-garnish"
                type="text"
                value={fields.garnish}
                onChange={(e) => setFields({ ...fields, garnish: e.target.value })}
                className="input-field text-sm"
                placeholder="Lime wedge"
              />
            </div>
          </div>
          <label className="flex items-start gap-2 text-xs text-gray-400">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={isTrial}
              onChange={(e) => setIsTrial(e.target.checked)}
            />
            <span>
              Trial recipe
              <span className="block text-gray-500">Its reviews also ask guests whether it should join the menu.</span>
            </span>
          </label>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-400">Ingredients</span>
              <button type="button" onClick={addEntry} className="text-xs text-bar-gold hover:text-bar-gold-light">
                + Add
              </button>
            </div>
            <p className="text-gray-500 text-xs mb-2">
              A cocktail stays on the menu when an optional ingredient is out of stock.
            </p>
            <div className="space-y-3 sm:space-y-2">
              {entries.map((entry, i) => (
                // On a phone the ingredient takes a line of its own, above its amount and unit.
                <div key={i} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <select
                    aria-label="Ingredient"
                    value={entry.ingredient_id}
                    onChange={(e) => updateEntry(i, { ingredient_id: Number(e.target.value) })}
                    className="input-field text-xs min-w-0 py-1.5 sm:flex-1"
                  >
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>{ing.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    aria-label="Amount"
                    value={entry.amount}
                    onChange={(e) => updateEntry(i, { amount: e.target.value })}
                    placeholder="1"
                    className="input-field text-xs w-16 px-2 py-1.5"
                  />
                  <input
                    type="text"
                    aria-label="Unit"
                    value={entry.unit}
                    onChange={(e) => updateEntry(i, { unit: e.target.value })}
                    placeholder="oz"
                    className="input-field text-xs w-20 px-2 py-1.5"
                  />
                  <label className="flex items-center gap-1 text-xs text-gray-400 shrink-0">
                    <input
                      type="checkbox"
                      checked={entry.optional}
                      onChange={(e) => updateEntry(i, { optional: e.target.checked })}
                    />
                    optional
                  </label>
                  <button
                    type="button"
                    aria-label="Remove ingredient"
                    onClick={() => removeEntry(i)}
                    className="text-gray-600 hover:text-red-400 text-sm shrink-0"
                  >
                    ×
                  </button>
                </div>
              ))}
              {entries.length === 0 && (
                <p className="text-gray-600 text-xs text-center py-2">No ingredients added yet</p>
              )}
            </div>
          </div>

          {error && <p className="text-red-400 text-xs">{error}</p>}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 btn-ghost border border-bar-border">
              Cancel
            </button>
            <button type="submit" disabled={saving || !fields.name.trim()} className="flex-1 btn-gold">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
