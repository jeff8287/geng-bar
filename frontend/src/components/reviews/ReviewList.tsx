import { useTranslation } from 'react-i18next'
import type { Review } from '../../types'
import { ADJUSTMENT_CHOICES, ADJUSTMENT_FIELDS } from './adjustments'
import StarRating from './StarRating'

interface ReviewListProps {
  reviews: Review[]
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function ReviewList({ reviews }: ReviewListProps) {
  const { t } = useTranslation()
  const sorted = [...reviews].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  if (sorted.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500 text-sm">{t('review.noReviews')}</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {sorted.map((review) => (
        <div key={review.id} className="card p-4">
          <div className="flex items-start justify-between mb-2">
            <div>
              <p className="font-medium text-white text-sm">{review.nickname}</p>
              <StarRating value={review.rating} readOnly size="sm" />
            </div>
            <span className="text-gray-600 text-xs">{formatDate(review.created_at)}</span>
          </div>
          {review.comment && (
            <p className="text-gray-300 text-sm mt-2 leading-relaxed">{review.comment}</p>
          )}
          <div className="flex flex-wrap gap-1.5 mt-2 empty:hidden">
            {ADJUSTMENT_FIELDS.map((field) => {
              const choice = ADJUSTMENT_CHOICES.find((candidate) => candidate.value === review[field])
              if (!choice) return null
              return (
                <span key={field} className="badge bg-bar-bg border border-bar-border text-gray-400">
                  {t('review.adjust.' + field)} · {t(choice.labelKey)}
                </span>
              )
            })}
            {review.verdict && (
              <span className="badge bg-bar-gold/10 border border-bar-gold/40 text-bar-gold">
                {t('review.verdict.' + review.verdict)}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
