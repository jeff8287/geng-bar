import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { EventReview } from '../../types'
import { ADJUSTMENT_CHOICES, ADJUSTMENT_FIELDS } from './adjustments'
import ReviewList from './ReviewList'

const VERDICTS = ['keep', 'revise', 'drop'] as const

// The reviews of one cocktail at the party.
interface CocktailReviews {
  recipeId: number
  name: string
  reviews: EventReview[]
  averageRating: number
}

function averageRating(reviews: EventReview[]): number {
  return reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
}

// Groups the reviews by cocktail. The most reviewed cocktail comes first, and among cocktails with as
// many reviews, the better rated one.
function groupByCocktail(reviews: EventReview[]): CocktailReviews[] {
  const reviewsByRecipe = new Map<number, EventReview[]>()
  for (const review of reviews) {
    reviewsByRecipe.set(review.recipe_id, [...(reviewsByRecipe.get(review.recipe_id) ?? []), review])
  }
  return [...reviewsByRecipe]
    .map(([recipeId, ofRecipe]) => ({
      recipeId,
      name: ofRecipe[0].recipe_name,
      reviews: ofRecipe,
      averageRating: averageRating(ofRecipe),
    }))
    .sort(
      (one, other) =>
        other.reviews.length - one.reviews.length ||
        other.averageRating - one.averageRating ||
        one.name.localeCompare(other.name)
    )
}

// One line of a cocktail's totals: a title and how many guests gave each answer. Answers nobody gave
// are left out, and so is the whole line when nobody answered.
function AnswerCounts({ title, counts }: { title: string; counts: { label: string; count: number }[] }) {
  const given = counts.filter(({ count }) => count > 0)
  if (given.length === 0) return null
  return (
    <p className="text-sm text-gray-300">
      <span className="text-gray-500">{title}:</span>{' '}
      {given.map(({ label, count }) => label + ' × ' + count).join(' · ')}
    </p>
  )
}

interface EventReviewSummaryProps {
  // The reviews guests left during one party. The list must not be empty.
  reviews: EventReview[]
}

// What the guests of one party thought of the drinks: the totals of the party, then each cocktail with
// its average rating, how guests would change it, and the reviews themselves.
export default function EventReviewSummary({ reviews }: EventReviewSummaryProps) {
  const { t } = useTranslation()
  const guestCount = new Set(reviews.map((review) => review.nickname)).size
  const cocktails = groupByCocktail(reviews)

  return (
    <div className="space-y-8">
      <p className="text-gray-400 text-sm">
        {reviews.length} review{reviews.length !== 1 ? 's' : ''} from {guestCount} guest{guestCount !== 1 ? 's' : ''} ·{' '}
        {cocktails.length} cocktail{cocktails.length !== 1 ? 's' : ''} ·{' '}
        <span className="text-bar-gold">★ {averageRating(reviews).toFixed(1)}</span>
      </p>
      {cocktails.map((cocktail) => (
        <section key={cocktail.recipeId} aria-label={cocktail.name} className="space-y-3">
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-white font-semibold">
                <Link to={'/menu/' + cocktail.recipeId} className="hover:text-bar-gold transition-colors">
                  {cocktail.name}
                </Link>
              </h2>
              <span className="text-sm text-gray-500 shrink-0">
                <span className="text-bar-gold">★ {cocktail.averageRating.toFixed(1)}</span> · {cocktail.reviews.length}{' '}
                review{cocktail.reviews.length !== 1 ? 's' : ''}
              </span>
            </div>
            {ADJUSTMENT_FIELDS.map((field) => (
              <AnswerCounts
                key={field}
                title={t('review.adjust.' + field)}
                counts={ADJUSTMENT_CHOICES.map((choice) => ({
                  label: t(choice.labelKey),
                  count: cocktail.reviews.filter((review) => review[field] === choice.value).length,
                }))}
              />
            ))}
            <AnswerCounts
              title={t('detail.trial')}
              counts={VERDICTS.map((verdict) => ({
                label: t('review.verdict.' + verdict),
                count: cocktail.reviews.filter((review) => review.verdict === verdict).length,
              }))}
            />
          </div>
          <ReviewList reviews={cocktail.reviews} />
        </section>
      ))}
    </div>
  )
}
