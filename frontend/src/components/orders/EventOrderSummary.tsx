import { Link } from 'react-router-dom'
import { isUnfinished } from './orderStatus'
import type { EventReview, HostOrder } from '../../types'

// What happened to one cocktail at the party.
interface CocktailTally {
  recipeId: number
  name: string
  made: number
  // Orders still waiting or being made, while the party runs.
  unfinished: number
  cancelled: number
  // The party's reviews of this cocktail.
  reviewCount: number
  averageRating: number | null
}

function average(numbers: number[]): number | null {
  return numbers.length === 0 ? null : numbers.reduce((total, number) => total + number, 0) / numbers.length
}

// Counts the party's orders per cocktail, the most made first. Among cocktails made as often, the one
// with more orders still to make comes first.
function tallyByCocktail(orders: HostOrder[], reviews: EventReview[]): CocktailTally[] {
  const ordersByRecipe = new Map<number, HostOrder[]>()
  for (const order of orders) {
    ordersByRecipe.set(order.recipe_id, [...(ordersByRecipe.get(order.recipe_id) ?? []), order])
  }
  return [...ordersByRecipe]
    .map(([recipeId, ofRecipe]) => {
      const ratings = reviews.filter((review) => review.recipe_id === recipeId).map((review) => review.rating)
      return {
        recipeId,
        name: ofRecipe[0].recipe_name,
        made: ofRecipe.filter((order) => order.status === 'done').length,
        unfinished: ofRecipe.filter(isUnfinished).length,
        cancelled: ofRecipe.filter((order) => order.status === 'cancelled').length,
        reviewCount: ratings.length,
        averageRating: average(ratings),
      }
    })
    .sort(
      (one, other) => other.made - one.made || other.unfinished - one.unfinished || one.name.localeCompare(other.name)
    )
}

interface EventOrderSummaryProps {
  // Every order of the party. The list must not be empty.
  orders: HostOrder[]
  // The party's reviews, for each cocktail's rating.
  reviews: EventReview[]
}

// How a party went at the bar: how many drinks were made for how many guests, then each ordered
// cocktail with how often it was made, cancelled or is still to make, and how the guests rated it.
export default function EventOrderSummary({ orders, reviews }: EventOrderSummaryProps) {
  const tallies = tallyByCocktail(orders, reviews)
  const made = orders.filter((order) => order.status === 'done').length
  const unfinished = orders.filter(isUnfinished).length
  const cancelled = orders.filter((order) => order.status === 'cancelled').length
  const guests = new Set(orders.filter((order) => order.status === 'done').map((order) => order.nickname)).size

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="card p-3">
          <p className="text-2xl font-bold text-white">{made}</p>
          <p className="text-gray-500 text-xs">drinks made</p>
        </div>
        <div className="card p-3">
          <p className="text-2xl font-bold text-white">{guests}</p>
          <p className="text-gray-500 text-xs">guests served</p>
        </div>
        <div className="card p-3">
          <p className="text-2xl font-bold text-white">{tallies.length}</p>
          <p className="text-gray-500 text-xs">cocktails ordered</p>
        </div>
      </div>
      {(unfinished > 0 || cancelled > 0) && (
        <p className="text-gray-400 text-sm">
          {unfinished > 0 && <span className="text-amber-400">{unfinished} still to make · </span>}
          {cancelled} cancelled
        </p>
      )}
      <ul className="divide-y divide-bar-border">
        {tallies.map((tally) => (
          <li key={tally.recipeId} aria-label={tally.name} className="py-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link to={'/menu/' + tally.recipeId} className="text-white font-medium hover:text-bar-gold transition-colors">
                {tally.name}
              </Link>
              <p className="text-gray-500 text-xs mt-0.5">
                {[
                  tally.unfinished > 0 ? tally.unfinished + ' to make' : null,
                  tally.cancelled > 0 ? tally.cancelled + ' cancelled' : null,
                  tally.averageRating !== null
                    ? '★ ' + tally.averageRating.toFixed(1) + ' from ' + tally.reviewCount + ' review' +
                      (tally.reviewCount !== 1 ? 's' : '')
                    : 'no reviews',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <span className="text-bar-gold font-semibold shrink-0">× {tally.made}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
