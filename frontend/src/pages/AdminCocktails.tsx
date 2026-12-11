import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import AvailabilityBadge from '../components/menu/AvailabilityBadge'
import CocktailForm from '../components/admin/CocktailForm'
import { useMenu } from '../hooks/useMenu'
import { useIngredients } from '../hooks/useIngredients'
import { useCreateCocktail, useDeleteCocktail, useUpdateCocktail } from '../hooks/useCocktailAdmin'
import { getCocktailDetail } from '../api/cocktails'
import type { CocktailDetail } from '../types'

export default function AdminCocktails() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: cocktails = [], isLoading: loading } = useMenu()
  const { data: allIngredients = [] } = useIngredients()
  const createMutation = useCreateCocktail()
  const updateMutation = useUpdateCocktail()
  const deleteMutation = useDeleteCocktail()
  // What the form is open for: a new cocktail, or the cocktail being changed.
  const [form, setForm] = useState<CocktailDetail | 'new' | null>(null)
  const [search, setSearch] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null)

  // The form starts from the recipe as the database has it now, because saving replaces the recipe's
  // ingredient lines with the form's.
  async function openEditForm(id: number) {
    try {
      setForm(await queryClient.fetchQuery({ queryKey: ['cocktail', id], queryFn: () => getCocktailDetail(id), staleTime: 0 }))
    } catch {
      toast.error('Could not load cocktail')
    }
  }

  async function handleDelete(id: number) {
    try {
      await deleteMutation.mutateAsync(id)
      setDeleteConfirm(null)
    } catch {
      // useDeleteCocktail shows the failure, and the dialog stays open.
    }
  }

  const displayed = cocktails.filter((c) =>
    !search || c.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack backTo="/admin" title="Cocktails" />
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
              placeholder="Search cocktails..."
              className="input-field flex-1 py-2 text-sm"
            />
            <button onClick={() => setForm('new')} className="btn-gold py-2 text-sm shrink-0">
              + Add
            </button>
          </div>

          <div className="px-4 pb-2 text-xs text-gray-500">
            {displayed.length} cocktail{displayed.length !== 1 ? 's' : ''}
            {' '}· {displayed.filter((c) => c.is_available).length} available
          </div>

          {/* Cocktail list */}
          <div className="px-4 space-y-2">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="card p-4 animate-pulse">
                  <div className="h-4 bg-bar-border rounded w-2/3 mb-2" />
                  <div className="h-3 bg-bar-border rounded w-1/3" />
                </div>
              ))
            ) : displayed.length === 0 ? (
              <div className="text-center py-12 text-gray-500">No cocktails found.</div>
            ) : (
              displayed.map((cocktail) => (
                <div
                  key={cocktail.id}
                  className="card p-4 flex items-center gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="text-white font-medium text-sm cursor-pointer hover:text-bar-gold transition-colors truncate"
                        onClick={() => navigate(`/menu/${cocktail.id}`)}
                      >
                        {cocktail.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="badge bg-bar-bg text-gray-400 capitalize text-xs">
                        {cocktail.category}
                      </span>
                      <AvailabilityBadge available={cocktail.is_available} size="sm" />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => navigate(`/menu/${cocktail.id}`)}
                      className="text-gray-500 hover:text-bar-gold transition-colors text-sm p-1"
                      title="View"
                    >
                      👁
                    </button>
                    <button
                      onClick={() => openEditForm(cocktail.id)}
                      className="text-gray-500 hover:text-bar-gold transition-colors text-sm p-1"
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => setDeleteConfirm(cocktail.id)}
                      className="text-gray-500 hover:text-red-400 transition-colors text-sm p-1"
                      title="Delete"
                    >
                      🗑
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Delete confirm dialog */}
          {deleteConfirm !== null && (
            <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
              <div className="absolute inset-0 bg-black/70" onClick={() => setDeleteConfirm(null)} />
              <div className="relative card p-6 max-w-sm w-full z-10">
                <h3 className="font-semibold text-white mb-2">Delete cocktail?</h3>
                <p className="text-gray-400 text-sm mb-4">This action cannot be undone.</p>
                <div className="flex gap-3">
                  <button onClick={() => setDeleteConfirm(null)} className="flex-1 btn-ghost border border-bar-border">
                    Cancel
                  </button>
                  <button
                    onClick={() => handleDelete(deleteConfirm)}
                    className="flex-1 bg-red-600 hover:bg-red-500 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          )}

          {form !== null && (
            <CocktailForm
              cocktail={form === 'new' ? undefined : form}
              ingredients={allIngredients}
              saving={createMutation.isPending || updateMutation.isPending}
              onSave={(cocktail) =>
                form === 'new'
                  ? createMutation.mutateAsync(cocktail)
                  : updateMutation.mutateAsync({ id: form.id, cocktail })
              }
              onClose={() => setForm(null)}
            />
          )}
        </motion.div>
      </main>
      <MobileNav />
    </div>
  )
}
