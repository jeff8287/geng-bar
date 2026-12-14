import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { useDeleteReview } from '../../hooks/useReviews'
import type { Review } from '../../types'
import ReviewCard from './ReviewCard'
import ReviewForm from './ReviewForm'

interface OwnReviewProps {
  review: Review
  // The secret this browser left the review with
  editKey: string
  // The cocktail the review is about
  cocktail: { id: number; isTrial: boolean }
}

// A review the guest left in this browser, with buttons to change or delete it. Changing it opens the
// review form with the review filled in.
export default function OwnReview({ review, editKey, cocktail }: OwnReviewProps) {
  const { t } = useTranslation()
  const deleteReview = useDeleteReview(cocktail.id)
  const [editing, setEditing] = useState(false)

  async function handleDelete() {
    if (!window.confirm(t('review.deleteConfirm'))) return
    try {
      await deleteReview.mutateAsync({ reviewId: review.id, editKey })
      toast.success(t('review.deleted'))
    } catch {
      toast.error(t('review.deleteError'))
    }
  }

  if (editing) {
    return (
      <ReviewForm
        cocktailId={cocktail.id}
        isTrial={cocktail.isTrial}
        editing={{ review, editKey, onDone: () => setEditing(false) }}
      />
    )
  }

  return (
    <ReviewCard
      review={review}
      actions={
        <>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="btn-ghost border border-bar-border py-1 px-2 text-xs"
          >
            {t('review.edit')}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleteReview.isPending}
            className="btn-ghost border border-bar-border py-1 px-2 text-xs"
          >
            {t('review.delete')}
          </button>
        </>
      }
    />
  )
}
