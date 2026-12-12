import { describe, it, expect } from 'vitest'
import { gathersReviews } from '../eventReviews'
import type { BarEvent } from '../../types'

const partyWhen = (status: BarEvent['status']): BarEvent => ({ id: 7, name: 'Year-end party', held_on: '2026-12-31', status })

describe('gathersReviews', () => {
  it('gathers reviews while the party takes orders, however long it runs', () => {
    expect(gathersReviews(partyWhen('open'), '2026-12-31')).toBe(true)
    expect(gathersReviews(partyWhen('open'), '2027-01-05')).toBe(true)
  })

  it('gathers reviews for a closed party until the end of the day after it', () => {
    expect(gathersReviews(partyWhen('closed'), '2026-12-31')).toBe(true)
    // The day after a party on the last day of the year is in the next year.
    expect(gathersReviews(partyWhen('closed'), '2027-01-01')).toBe(true)
    expect(gathersReviews(partyWhen('closed'), '2027-01-02')).toBe(false)
  })

  it('gathers no reviews for a party that has not started', () => {
    expect(gathersReviews(partyWhen('planned'), '2026-12-31')).toBe(false)
  })
})
