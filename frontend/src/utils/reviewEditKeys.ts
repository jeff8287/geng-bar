const STORAGE_KEY = 'review-edit-keys'

// The edit keys of the reviews left in this browser, by review id. An edit key is the secret that lets
// its holder change or delete the review (supabase/cocktail_tastings.sql), so only the browser that left
// a review can change it.
function readEditKeys(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function keepEditKeys(editKeys: Record<string, string>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(editKeys))
}

export function rememberReviewEditKey(reviewId: string, editKey: string): void {
  keepEditKeys({ ...readEditKeys(), [reviewId]: editKey })
}

export function forgetReviewEditKey(reviewId: string): void {
  const editKeys = readEditKeys()
  delete editKeys[reviewId]
  keepEditKeys(editKeys)
}

// The edit key of a review, or undefined when the review was not left in this browser.
export function reviewEditKeyOf(reviewId: string): string | undefined {
  return readEditKeys()[reviewId]
}
