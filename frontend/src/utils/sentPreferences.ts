import type { NewPreference } from '../api/preferences'

const STORAGE_KEY = 'preference-answers'

// What this browser keeps about the guest's answer for one party.
interface KeptAnswer {
  // The secret the answer is sent with. An answer sent later with the same key replaces the earlier
  // one (supabase/cocktail_preferences.sql), which is how a guest who is not signed in changes it.
  editKey: string
  // The answer as it was last sent. Missing until one was sent. An answer kept before the form asked
  // for ingredients the guest cannot have has no cannot_have_ingredients.
  sent?: Omit<NewPreference, 'cannot_have_ingredients'> & { cannot_have_ingredients?: number[] }
}

// The kept answers by the party's invitation code.
function readKeptAnswers(): Record<string, KeptAnswer> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function keepAnswer(invitationCode: string, answer: KeptAnswer): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readKeptAnswers(), [invitationCode]: answer }))
}

// The edit key of this browser's answer for the party. It is made up and kept the first time it is
// asked for.
export function editKeyFor(invitationCode: string): string {
  const kept = readKeptAnswers()[invitationCode]
  if (kept) return kept.editKey
  const editKey = crypto.randomUUID()
  keepAnswer(invitationCode, { editKey })
  return editKey
}

export function rememberSentPreference(invitationCode: string, preference: NewPreference): void {
  keepAnswer(invitationCode, { editKey: editKeyFor(invitationCode), sent: preference })
}

// The answer this browser last sent for the party, or undefined when it sent none.
export function sentPreferenceFor(invitationCode: string): NewPreference | undefined {
  const sent = readKeptAnswers()[invitationCode]?.sent
  return sent && { ...sent, cannot_have_ingredients: sent.cannot_have_ingredients ?? [] }
}
