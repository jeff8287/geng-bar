import type { Adjustment } from '../../types'

// The parts of a drink a guest can ask to change, and the three answers with their i18n keys.
export const ADJUSTMENT_FIELDS = ['sweetness', 'sourness', 'strength'] as const
export type AdjustmentField = (typeof ADJUSTMENT_FIELDS)[number]

export const ADJUSTMENT_CHOICES: { value: Adjustment; labelKey: string }[] = [
  { value: -1, labelKey: 'review.adjust.less' },
  { value: 0, labelKey: 'review.adjust.right' },
  { value: 1, labelKey: 'review.adjust.more' },
]
