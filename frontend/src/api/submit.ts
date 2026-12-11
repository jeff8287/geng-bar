import { SUPABASE_URL } from './supabase'

// What guests send goes through this Edge Function, which checks the Cloudflare Turnstile token before
// saving (supabase/functions/cocktail-submit). Browsers cannot insert into the tables directly.
const SUBMIT_ENDPOINT = SUPABASE_URL + '/functions/v1/cocktail-submit'

// Saves one row of the given kind. Throws with the function's message when the human check or the
// database rejects it.
export async function submitAsGuest(
  kind: 'tasting' | 'order' | 'preference',
  row: Record<string, unknown>,
  turnstileToken: string,
): Promise<void> {
  const response = await fetch(SUBMIT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, ...row, turnstileToken }),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}))
    throw new Error(detail.error ?? 'Saving the ' + kind + ' failed: ' + response.status)
  }
}
