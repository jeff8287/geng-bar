import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { useAuth } from '../../contexts/AuthContext'
import { useBarEvent } from '../../contexts/EventContext'
import { useCreateReview, useUpdateReview } from '../../hooks/useReviews'
import type { ReviewChanges } from '../../api/reviews'
import type { Adjustment, Review, Verdict } from '../../types'
import { gathersReviews } from '../../utils/eventReviews'
import { today } from '../../utils/today'
import { ADJUSTMENT_CHOICES, ADJUSTMENT_FIELDS, type AdjustmentField } from './adjustments'
import StarRating from './StarRating'
import ChoiceButtons from '../ui/ChoiceButtons'
import TurnstileCheck from '../ui/TurnstileCheck'

const VERDICTS: Verdict[] = ['keep', 'revise', 'drop']

// Picks the message for a review the Edge Function or the database turned down.
function submitErrorKey(error: unknown): string {
  const message = String(error)
  if (message.includes('human check')) return 'review.humanCheckFailed'
  if (message.includes('too many')) return 'review.tooMany'
  return 'review.submitError'
}

interface ReviewFormProps {
  cocktailId: number
  // Trial recipes also ask whether the drink should stay on the menu.
  isTrial: boolean
  // A review the guest left in this browser, to change instead of adding a new one, with the edit key it
  // was left with. onDone is called once the change is saved or the guest stops changing the review.
  editing?: { review: Review; editKey: string; onDone: () => void }
}

export default function ReviewForm({ cocktailId, isTrial, editing }: ReviewFormProps) {
  const { user } = useAuth()
  const { invitedEvent } = useBarEvent()
  const { t } = useTranslation()
  const createReview = useCreateReview(cocktailId)
  const updateReview = useUpdateReview(cocktailId)
  const review = editing?.review
  const [rating, setRating] = useState(review?.rating ?? 0)
  const [adjustments, setAdjustments] = useState<Record<AdjustmentField, Adjustment | null>>({
    sweetness: review?.sweetness ?? null,
    sourness: review?.sourness ?? null,
    strength: review?.strength ?? null,
  })
  const [verdict, setVerdict] = useState<Verdict | null>(review?.verdict ?? null)
  const [comment, setComment] = useState(review?.comment ?? '')
  const [turnstileToken, setTurnstileToken] = useState('')
  // Counts failed submissions. Each one needs a new human check, so the check is mounted again.
  const [failedSubmissions, setFailedSubmissions] = useState(0)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const nickname = review?.nickname ?? user?.nickname ?? user?.username ?? 'Guest'
  const saving = createReview.isPending || updateReview.isPending

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (rating === 0) {
      setError(t('review.selectRating'))
      return
    }
    const changes: ReviewChanges = {
      rating,
      ...adjustments,
      comment: comment.trim(),
      // Only a trial recipe asks for a verdict. A verdict left while the recipe was on trial goes away
      // when the review is changed after the trial.
      verdict: isTrial ? verdict : null,
    }
    if (editing) {
      setError('')
      try {
        await updateReview.mutateAsync({ reviewId: editing.review.id, editKey: editing.editKey, changes })
        toast.success(t('review.updated'))
        editing.onDone()
      } catch {
        setError(t('review.updateError'))
      }
      return
    }
    if (!turnstileToken) {
      setError(t('review.humanCheck'))
      return
    }
    setError('')
    try {
      await createReview.mutateAsync({
        review: {
          // Decided now, because a guest can keep the app open for days after the party.
          event_id: invitedEvent && gathersReviews(invitedEvent, today()) ? invitedEvent.id : null,
          nickname,
          ...changes,
        },
        turnstileToken,
      })
      setSubmitted(true)
    } catch (submitError) {
      setTurnstileToken('')
      setFailedSubmissions((count) => count + 1)
      setError(t(submitErrorKey(submitError)))
    }
  }

  if (submitted) {
    return (
      <div className="card p-4 text-center">
        <span className="text-2xl mb-2 block">🎉</span>
        <p className="text-emerald-400 font-medium">{t('review.thanks')}</p>
      </div>
    )
  }

  return (
    <div className="card p-4">
      <h3 className="font-semibold text-white mb-3">{t(editing ? 'review.editTitle' : 'review.leaveReview')}</h3>
      <p className="text-gray-400 text-xs mb-3">
        {t('review.reviewingAs')} <span className="text-bar-gold">{nickname}</span>
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-gray-400 mb-2">{t('review.rating')}</label>
          <StarRating value={rating} onChange={setRating} size="lg" />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-2">{t('review.adjust.title')}</label>
          <div className="space-y-2">
            {ADJUSTMENT_FIELDS.map((field) => (
              <div key={field} className="flex items-center gap-3">
                <span className="text-sm text-gray-400 w-12 shrink-0">{t('review.adjust.' + field)}</span>
                <ChoiceButtons
                  options={ADJUSTMENT_CHOICES.map((choice) => ({ value: choice.value, label: t(choice.labelKey) }))}
                  value={adjustments[field]}
                  onChange={(value) => setAdjustments({ ...adjustments, [field]: value })}
                />
              </div>
            ))}
          </div>
        </div>
        {isTrial && (
          <div>
            <label className="block text-sm text-gray-400 mb-2">{t('review.verdict.title')}</label>
            <ChoiceButtons
              options={VERDICTS.map((value) => ({ value, label: t('review.verdict.' + value) }))}
              value={verdict}
              onChange={setVerdict}
            />
          </div>
        )}
        <div>
          <label className="block text-sm text-gray-400 mb-2">{t('review.comment')}</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('review.commentPlaceholder')}
            rows={3}
            maxLength={500}
            className="input-field resize-none text-sm"
          />
        </div>
        {/* The edit key shows the review is the guest's own, so changing it needs no human check. */}
        {!editing && <TurnstileCheck key={failedSubmissions} action="cocktail-tasting" onToken={setTurnstileToken} />}
        <p className="text-gray-500 text-xs">{t('review.publicNote')}</p>
        {error && <p className="text-red-400 text-xs">{error}</p>}
        {editing ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={editing.onDone}
              className="flex-1 btn-ghost border border-bar-border py-2.5 text-sm"
            >
              {t('review.cancelEdit')}
            </button>
            <button type="submit" disabled={saving || rating === 0} className="flex-1 btn-gold py-2.5 text-sm">
              {saving ? t('review.saving') : t('review.save')}
            </button>
          </div>
        ) : (
          <button type="submit" disabled={saving || rating === 0} className="w-full btn-gold py-2.5 text-sm">
            {saving ? t('review.submitting') : t('review.submit')}
          </button>
        )}
      </form>
    </div>
  )
}
