import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../api/supabase'
import type { AppSettings } from '../types'

// cocktail_settings holds one row (supabase/cocktail_menu.sql).
export function useAdminSettings() {
  return useQuery({
    queryKey: ['admin-settings'],
    queryFn: async (): Promise<AppSettings> => {
      const { data, error } = await supabase.from('cocktail_settings').select('filter_mode, updated_at').single()
      if (error) throw error
      return data
    },
  })
}

export function useUpdateFilterMode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (mode: 'strict' | 'flexible'): Promise<AppSettings> => {
      const { data, error } = await supabase
        .from('cocktail_settings')
        .update({ filter_mode: mode })
        .eq('id', true)
        .select('filter_mode, updated_at')
        .single()
      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['admin-settings'], data)
      // The mode decides which cocktails count as available.
      queryClient.invalidateQueries({ queryKey: ['menu'] })
    },
  })
}
