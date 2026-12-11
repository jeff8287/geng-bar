import { supabase } from './supabase'
import type { User } from '../types'

// Signs the host in with their Supabase account. The project's accounts are shared with other apps, so
// an account must also be listed in cocktail_admins (supabase/cocktail_admin.sql) to manage the bar.
export async function adminLogin(email: string, password: string): Promise<User> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  const { data: isAdmin, error: adminCheckError } = await supabase.rpc('cocktail_is_admin')
  if (adminCheckError || !isAdmin) {
    await supabase.auth.signOut()
    throw new Error('This account cannot manage the bar.')
  }
  // The app shows this name in the header and on the host's reviews, which are public, so it is not the
  // account's email address.
  return { nickname: 'Host', isAdmin: true }
}
