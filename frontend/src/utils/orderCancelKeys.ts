const STORAGE_KEY = 'order-cancel-keys'

// The cancel keys of the orders placed in this browser, by order id. A cancel key is the secret that
// lets its holder cancel the order (supabase/cocktail_events.sql), so only the browser that placed an
// order can cancel it.
function readCancelKeys(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function rememberCancelKey(orderId: string, cancelKey: string): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readCancelKeys(), [orderId]: cancelKey }))
}

// The cancel key of an order, or undefined when the order was not placed in this browser.
export function cancelKeyOf(orderId: string): string | undefined {
  return readCancelKeys()[orderId]
}
