import { createClient } from '@supabase/supabase-js'

// The Supabase project shared with jeff8287's other projects (bjcp-app, beer and others). The publishable
// key is meant to ship to browsers; row level security on each table decides what it may do. Tables of
// this app are prefixed with "cocktail_" (see supabase/ at the repository root).
export const SUPABASE_URL = 'https://vhpblcsonyygiyinjbzy.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_XFqu6zsvlAeEjkPvJlXiHw_vkA5Inel'

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
