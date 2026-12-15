import type { Ingredient } from '../../types'
import { useUpdateIngredientStatus } from '../../hooks/useIngredients'

const STATUS_CONFIG = {
  in_stock: { label: 'In Stock', classes: 'bg-emerald-900/40 text-emerald-400 border-emerald-700' },
  low: { label: 'Low', classes: 'bg-amber-900/40 text-amber-400 border-amber-700' },
  out_of_stock: { label: 'Out of Stock', classes: 'bg-red-900/40 text-red-400 border-red-700' },
}

const STATUS_CYCLE: Record<string, 'in_stock' | 'low' | 'out_of_stock'> = {
  in_stock: 'low',
  low: 'out_of_stock',
  out_of_stock: 'in_stock',
}

interface InventoryTableProps {
  ingredients: Ingredient[]
  filterCategory?: string
  // The names of the kinds each bottle counts as, by bottle id
  kindNamesByBottle?: Map<number, string[]>
  // How many bottles each kind has, by kind id. A kind with bottles takes its status from them.
  bottleCountByKind?: Map<number, number>
  // Called when the host asks to change an ingredient. Without it the table has no edit buttons.
  onEdit?: (ingredient: Ingredient) => void
  // Called when the host asks to delete an ingredient. Without it the table has no delete buttons.
  onDelete?: (ingredient: Ingredient) => void
}

export default function InventoryTable({
  ingredients, filterCategory, kindNamesByBottle, bottleCountByKind, onEdit, onDelete,
}: InventoryTableProps) {
  const statusMutation = useUpdateIngredientStatus()
  const hasActions = onEdit || onDelete

  const filtered = filterCategory && filterCategory !== 'all'
    ? ingredients.filter((i) => i.category === filterCategory)
    : ingredients

  function handleStatusToggle(ingredient: Ingredient) {
    const nextStatus = STATUS_CYCLE[ingredient.status]
    statusMutation.mutate({ id: ingredient.id, status: nextStatus })
  }

  if (filtered.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <p>No ingredients found.</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-bar-border text-left">
            <th className="py-2 px-3 text-gray-400 font-medium">Name</th>
            <th className="py-2 px-3 text-gray-400 font-medium hidden sm:table-cell">Category</th>
            <th className="py-2 px-3 text-gray-400 font-medium hidden md:table-cell">Subcategory</th>
            <th className="py-2 px-3 text-gray-400 font-medium">Status</th>
            {hasActions && (
              <th className="py-2 px-3">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-bar-border">
          {filtered.map((ingredient) => {
            const config = STATUS_CONFIG[ingredient.status]
            const isUpdating = statusMutation.isPending && statusMutation.variables?.id === ingredient.id
            const kindNames = kindNamesByBottle?.get(ingredient.id) ?? []
            const bottleCount = bottleCountByKind?.get(ingredient.id) ?? 0
            return (
              <tr key={ingredient.id} className="hover:bg-bar-card/50 transition-colors">
                <td className="py-3 px-3 text-white font-medium">
                  {ingredient.name}
                  {ingredient.name_ko && <span className="block text-gray-500 text-xs font-normal">{ingredient.name_ko}</span>}
                  {kindNames.length > 0 && (
                    <span className="block text-gray-500 text-xs font-normal">counts as {kindNames.join(', ')}</span>
                  )}
                </td>
                <td className="py-3 px-3 text-gray-400 hidden sm:table-cell capitalize">
                  {ingredient.category}
                </td>
                <td className="py-3 px-3 text-gray-500 hidden md:table-cell">
                  {ingredient.subcategory ?? '—'}
                </td>
                <td className="py-3 px-3">
                  {bottleCount > 0 ? (
                    // The kind's status follows its bottles, so tapping it would change nothing.
                    <span
                      className={`badge border ${config.classes}`}
                      title={'Follows its ' + bottleCount + ' bottle' + (bottleCount === 1 ? '' : 's')}
                    >
                      {config.label} · auto
                    </span>
                  ) : (
                    <button
                      onClick={() => handleStatusToggle(ingredient)}
                      disabled={isUpdating}
                      className={`badge border cursor-pointer hover:opacity-80 transition-opacity ${config.classes} ${
                        isUpdating ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      title="Click to cycle status"
                    >
                      {isUpdating ? '...' : config.label}
                    </button>
                  )}
                </td>
                {hasActions && (
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {onEdit && (
                      <button
                        onClick={() => onEdit(ingredient)}
                        className="text-gray-500 hover:text-bar-gold transition-colors text-sm p-1"
                        aria-label={'Edit ' + ingredient.name}
                        title="Edit"
                      >
                        ✏️
                      </button>
                    )}
                    {onDelete && (
                      <button
                        onClick={() => onDelete(ingredient)}
                        className="text-gray-500 hover:text-red-400 transition-colors text-sm p-1"
                        aria-label={'Delete ' + ingredient.name}
                        title="Delete"
                      >
                        🗑
                      </button>
                    )}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
