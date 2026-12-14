import { useTranslation } from 'react-i18next'
import type { Review } from '../../types'
import { reviewEditKeyOf } from '../../utils/reviewEditKeys'
import OwnReview from './OwnReview'
import ReviewCard from './ReviewCard'

interface ReviewListProps {
  reviews: Review[]
  // The cocktail the reviews are about. Given where guests can change or delete the reviews they left in
  // this browser.
  cocktail?: { id: number; isTrial: boolean }
}

export default function ReviewList({ reviews, cocktail }: ReviewListProps) {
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
      {sorted.map((review) => {
        const editKey = cocktail ? reviewEditKeyOf(review.id) : undefined
        return cocktail && editKey ? (
          <OwnReview key={review.id} review={review} editKey={editKey} cocktail={cocktail} />
        ) : (
          <ReviewCard key={review.id} review={review} />
        )
      })}
    </div>
  )
}
