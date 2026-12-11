import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { useBarEvent } from '../../contexts/EventContext'
import { useCreateReview } from '../../hooks/useReviews'
import type { Adjustment, Verdict } from '../../types'
import { ADJUSTMENT_CHOICES, ADJUSTMENT_FIELDS, type AdjustmentField } from './adjustments'
import StarRating from './StarRating'
import TurnstileCheck from '../ui/TurnstileCheck'

const VERDICTS: Verdict[] = ['keep', 'revise', 'drop']

interface ChoiceButtonsProps<T> {
  options: { value: T; label: string }[]
  value: T | null
  onChange: (value: T | null) => void
}

// One row of options. Tapping the chosen option again clears the answer.
function ChoiceButtons<T extends string | number>({ options, value, onChange }: ChoiceButtonsProps<T>) {
  return (
    <div className="flex flex-1 gap-2">
      {options.map((option) => {
        const chosen = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            onClick={() => onChange(chosen ? null : option.value)}
            className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              chosen
                ? 'bg-bar-gold text-bar-bg border-bar-gold'
                : 'border-bar-border text-gray-400 hover:text-bar-gold'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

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
}

export default function ReviewForm({ cocktailId, isTrial }: ReviewFormProps) {
  const { user } = useAuth()
  const { event } = useBarEvent()
  const { t } = useTranslation()
  const createReview = useCreateReview(cocktailId)
  const [rating, setRating] = useState(0)
  const [adjustments, setAdjustments] = useState<Record<AdjustmentField, Adjustment | null>>({
    sweetness: null,
    sourness: null,
    strength: null,
  })
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [comment, setComment] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  // Counts failed submissions. Each one needs a new human check, so the check is mounted again.
  const [failedSubmissions, setFailedSubmissions] = useState(0)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const nickname = user?.nickname ?? user?.username ?? 'Guest'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (rating === 0) {
      setError(t('review.selectRating'))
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
          // A review left while a party takes orders belongs to that party.
          event_id: event?.status === 'open' ? event.id : null,
          nickname,
          rating,
          ...adjustments,
          comment: comment.trim(),
          verdict,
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
      <h3 className="font-semibold text-white mb-3">{t('review.leaveReview')}</h3>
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
        <TurnstileCheck key={failedSubmissions} action="cocktail-tasting" onToken={setTurnstileToken} />
        <p className="text-gray-500 text-xs">{t('review.publicNote')}</p>
        {error && <p className="text-red-400 text-xs">{error}</p>}
        <button
          type="submit"
          disabled={createReview.isPending || rating === 0}
          className="w-full btn-gold py-2.5 text-sm"
        >
          {createReview.isPending ? t('review.submitting') : t('review.submit')}
        </button>
      </form>
    </div>
  )
}
