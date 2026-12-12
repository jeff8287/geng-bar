import type { BarEvent } from '../types'

// The day after a date. Both are written YYYY-MM-DD.
function dayAfter(date: string): string {
  const next = new Date(date + 'T00:00:00Z')
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

// Whether a review that a guest of the party leaves on the given date (YYYY-MM-DD) belongs to the
// party. It does while the party takes orders, and after the party has closed until the end of the
// day after the party, so guests can still review on the way home or the next morning. The guest's
// browser remembers the invitation for good, and a review left later is about another visit.
export function gathersReviews(party: BarEvent, date: string): boolean {
  if (party.status === 'open') return true
  return party.status === 'closed' && date <= dayAfter(party.held_on)
}
