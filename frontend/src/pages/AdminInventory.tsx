import { useState } from 'react'
import { motion } from 'framer-motion'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import InventoryTable from '../components/admin/InventoryTable'
import Modal from '../components/ui/Modal'
import Button from '../components/ui/Button'
import NamePicker from '../components/preferences/NamePicker'
import { useCocktailFacts } from '../hooks/useCocktailFacts'
import {
  useIngredients, useCreateIngredient, useUpdateIngredient, useDeleteIngredient, useIngredientKinds,
  useSetIngredientKinds,
} from '../hooks/useIngredients'
import type { Ingredient } from '../types'

// What the form holds. An empty Korean name or subcategory is saved as none. kindIds are the kinds the
// ingredient counts as when it is a bottle on the shelf, such as gin for Tanqueray.
interface IngredientForm {
  name: string
  name_ko: string
  category: string
  subcategory: string
  status: 'in_stock' | 'low' | 'out_of_stock'
  kindIds: number[]
}

const CATEGORIES = ['all', 'Spirits', 'Liqueurs', 'Juices', 'Bitters', 'Herbs', 'Fruits', 'Syrups', 'Beers', 'Other']

// How many cocktails the message about an ingredient that recipes use names.
const MAX_NAMED_COCKTAILS = 10

// How many kinds a bottle can count as, and how many bottles the form names for a kind.
const MAX_KINDS = 5
const MAX_NAMED_BOTTLES = 5

// Postgres reports a broken unique rule with this code. For ingredients the rule is "one name, one row".
const UNIQUE_VIOLATION = '23505'

const EMPTY_FORM: IngredientForm = {
  name: '',
  name_ko: '',
  category: 'Spirits',
  subcategory: '',
  status: 'in_stock',
  kindIds: [],
}

export default function AdminInventory() {
  const { data: ingredients = [], isLoading: loading, dataUpdatedAt } = useIngredients({ refetchInterval: 30_000 })
  const createMutation = useCreateIngredient()
  const updateMutation = useUpdateIngredient()
  const deleteMutation = useDeleteIngredient()
  const { data: kindLinks = [] } = useIngredientKinds()
  const setKindsMutation = useSetIngredientKinds()
  const cocktailFacts = useCocktailFacts()
  const [filterCategory, setFilterCategory] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<IngredientForm>(EMPTY_FORM)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const saving = createMutation.isPending || updateMutation.isPending || setKindsMutation.isPending
  // An ingredient saved with a category the list does not have keeps it when changed.
  const categoryChoices = [...new Set([...CATEGORIES.filter((c) => c !== 'all'), form.category])]

  const ingredientNames = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient.name]))
  const kindIdsOf = (bottleId: number) => kindLinks.filter((link) => link.bottle_id === bottleId).map((link) => link.kind_id)
  const bottleIdsOf = (kindId: number) => kindLinks.filter((link) => link.kind_id === kindId).map((link) => link.bottle_id)
  const kindNamesByBottle = new Map(
    ingredients.map((ingredient) => [ingredient.id, kindIdsOf(ingredient.id).flatMap((id) => ingredientNames.get(id) ?? [])])
  )
  const bottleCountByKind = new Map(ingredients.map((ingredient) => [ingredient.id, bottleIdsOf(ingredient.id).length]))
  // A bottle counts as a kind that recipes name, never as itself.
  const recipeIngredientIds = new Set(cocktailFacts.flatMap((facts) => facts.ingredientIds))
  const kindChoices = ingredients.filter((ingredient) => recipeIngredientIds.has(ingredient.id) && ingredient.id !== editingId)
  // The bottles whose status the ingredient being edited takes, when it is a kind with bottles.
  const editedKindBottles = editingId === null ? [] : bottleIdsOf(editingId).flatMap((id) => ingredientNames.get(id) ?? [])

  function openAddForm() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
    setError('')
  }

  function openEditForm(ingredient: Ingredient) {
    setEditingId(ingredient.id)
    setForm({
      name: ingredient.name,
      name_ko: ingredient.name_ko ?? '',
      category: ingredient.category,
      subcategory: ingredient.subcategory ?? '',
      status: ingredient.status,
      kindIds: kindIdsOf(ingredient.id),
    })
    setShowForm(true)
    setError('')
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    setError('')
    const fields = {
      name: form.name.trim(),
      name_ko: form.name_ko.trim() || null,
      category: form.category,
      subcategory: form.subcategory.trim() || null,
      status: form.status,
    }
    try {
      const saved =
        editingId !== null
          ? await updateMutation.mutateAsync({ id: editingId, payload: fields })
          : await createMutation.mutateAsync(fields)
      await setKindsMutation.mutateAsync({ bottleId: saved.id, kindIds: form.kindIds })
      setShowForm(false)
    } catch (saveError) {
      setError(
        (saveError as { code?: string }).code === UNIQUE_VIOLATION
          ? 'Another ingredient is already called "' + fields.name + '".'
          : 'Could not save ingredient.'
      )
    }
  }

  // An ingredient that a recipe uses cannot be deleted (supabase/cocktail_menu.sql). The host is told
  // which cocktails use it, to take it out of their recipes first.
  function handleDelete(ingredient: Ingredient) {
    const usedIn = cocktailFacts
      .filter((facts) => facts.ingredientIds.includes(ingredient.id))
      .map((facts) => facts.cocktail.name)
    if (usedIn.length > 0) {
      const named = usedIn.slice(0, MAX_NAMED_COCKTAILS).join(', ')
      const more = usedIn.length > MAX_NAMED_COCKTAILS ? ' and ' + (usedIn.length - MAX_NAMED_COCKTAILS) + ' more' : ''
      window.alert(
        '"' + ingredient.name + '" cannot be deleted while recipes use it: ' + named + more + '. ' +
          'Take it out of those cocktails in Cocktails first.'
      )
      return
    }
    if (window.confirm('Delete "' + ingredient.name + '"? No recipe uses it.')) deleteMutation.mutate(ingredient)
  }

  const displayed = ingredients.filter((i) => {
    const matchCat = filterCategory === 'all' || i.category === filterCategory
    const matchSearch =
      !search || [i.name, i.name_ko ?? ''].some((name) => name.toLowerCase().includes(search.toLowerCase()))
    return matchCat && matchSearch
  })

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack backTo="/admin" title="Inventory" />
      <main className="flex-1 pb-24 max-w-4xl mx-auto w-full">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {/* Toolbar */}
          <div className="p-4 flex items-center gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ingredients..."
              className="input-field flex-1 py-2 text-sm"
            />
            <button onClick={openAddForm} className="btn-gold py-2 text-sm shrink-0">
              + Add
            </button>
          </div>

          {/* Category filter */}
          <div className="flex gap-2 px-4 pb-3 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setFilterCategory(cat)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors capitalize ${
                  filterCategory === cat
                    ? 'bg-bar-gold text-bar-bg'
                    : 'bg-bar-card text-gray-400 border border-bar-border hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Summary */}
          <div className="px-4 pb-2 flex items-center justify-between text-xs text-gray-500">
            <span>
              {displayed.length} ingredient{displayed.length !== 1 ? 's' : ''}
              {' '}· {displayed.filter((i) => i.status === 'in_stock').length} in stock
              {' '}· {displayed.filter((i) => i.status === 'low').length} low
              {' '}· {displayed.filter((i) => i.status === 'out_of_stock').length} out
            </span>
            {dataUpdatedAt > 0 && (
              <span className="text-gray-600">
                Updated {new Date(dataUpdatedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          {/* Table */}
          <div className="card mx-4">
            {loading ? (
              <div className="p-8 text-center text-gray-500 animate-pulse">Loading...</div>
            ) : (
              <InventoryTable
                ingredients={displayed}
                kindNamesByBottle={kindNamesByBottle}
                bottleCountByKind={bottleCountByKind}
                onEdit={openEditForm}
                onDelete={handleDelete}
              />
            )}
          </div>

          {/* Add/Edit Form Modal */}
          <Modal
            open={showForm}
            onClose={() => setShowForm(false)}
            title={editingId !== null ? 'Edit Ingredient' : 'Add Ingredient'}
          >
                <form onSubmit={handleSave} className="space-y-3">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Name *</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="input-field text-sm"
                      placeholder="e.g. Gin"
                      required
                      autoFocus
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Korean name</label>
                    <input
                      type="text"
                      value={form.name_ko}
                      onChange={(e) => setForm({ ...form, name_ko: e.target.value })}
                      className="input-field text-sm"
                      placeholder="e.g. 진"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Category *</label>
                      <select
                        value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                        className="input-field text-sm"
                      >
                        {categoryChoices.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">Status</label>
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm({ ...form, status: e.target.value as IngredientForm['status'] })
                        }
                        disabled={editedKindBottles.length > 0}
                        className="input-field text-sm disabled:opacity-50"
                      >
                        <option value="in_stock">In Stock</option>
                        <option value="low">Low</option>
                        <option value="out_of_stock">Out of Stock</option>
                      </select>
                    </div>
                  </div>
                  {editedKindBottles.length > 0 && (
                    <p className="text-gray-500 text-xs">
                      The status follows its bottles: {editedKindBottles.slice(0, MAX_NAMED_BOTTLES).join(', ')}
                      {editedKindBottles.length > MAX_NAMED_BOTTLES && ' and ' + (editedKindBottles.length - MAX_NAMED_BOTTLES) + ' more'}
                      . It is in stock while any of them is.
                    </p>
                  )}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Subcategory</label>
                    <input
                      type="text"
                      value={form.subcategory}
                      onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
                      className="input-field text-sm"
                      placeholder="e.g. London Dry, Single Malt"
                    />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Counts as</p>
                    <p className="text-gray-500 text-xs mb-1">
                      For a bottle: the kinds recipes name that it can stand in for, such as gin for Tanqueray.
                    </p>
                    <NamePicker
                      items={kindChoices}
                      chosenIds={form.kindIds}
                      onChange={(kindIds) => setForm({ ...form, kindIds })}
                      max={MAX_KINDS}
                      searchPlaceholder="Search kinds, e.g. gin"
                      fullMessage={'Up to ' + MAX_KINDS + ' kinds'}
                    />
                  </div>
                  {error && <p className="text-red-400 text-xs">{error}</p>}
                  <div className="flex gap-3 pt-2">
                    <Button type="button" variant="ghost" onClick={() => setShowForm(false)} className="flex-1 border border-bar-border">
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saving || !form.name.trim()} className="flex-1">
                      {saving ? 'Saving...' : 'Save'}
                    </Button>
                  </div>
                </form>
          </Modal>
        </motion.div>
      </main>
      <MobileNav />
    </div>
  )
}
