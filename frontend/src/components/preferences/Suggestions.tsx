import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import AvailabilityBadge from '../menu/AvailabilityBadge'
import type { Ingredient } from '../../types'
import type { Recommendation } from '../../utils/recommend'
import { ingredientName } from '../../utils/ingredientName'

// How many reasons one suggestion shows.
const MAX_REASONS = 4

interface SuggestionsProps {
  recommendations: Recommendation[]
  // The bar's ingredients, to name the liked ones a suggestion contains.
  ingredients: Ingredient[]
  // Whether to show if the bar can make each cocktail now.
  showAvailability?: boolean
}

// Lists cocktails suggested for a guest, each with why it fits. A tap opens the cocktail's page.
export default function Suggestions({ recommendations, ingredients, showAvailability = false }: SuggestionsProps) {
  const navigate = useNavigate()
  const { t, i18n } = useTranslation()

  // The reasons in the order a bartender would give them: an ingredient the guest named, a cocktail
  // the guest picked, then the picks the cocktail fits.
  function reasons(recommendation: Recommendation): string[] {
    const likedIngredients = ingredients
      .filter((ingredient) => recommendation.likedIngredientIds.includes(ingredient.id))
      .map((ingredient) => t('preference.suggestions.withIngredient', { name: ingredientName(ingredient, i18n.language) }))
    const alike = recommendation.similarTo
      ? [t('preference.suggestions.similarTo', { name: recommendation.similarTo.name })]
      : []
    const picks = recommendation.matchedTags.map((tag) => {
      const [question, choice] = tag.split(':')
      return t('preference.questions.' + question + '.options.' + choice)
    })
    return [...likedIngredients, ...alike, ...picks].slice(0, MAX_REASONS)
  }

  return (
    <ul className="space-y-2">
      {recommendations.map((recommendation) => (
        <li key={recommendation.cocktail.id}>
          <button
            type="button"
            onClick={() => navigate('/menu/' + recommendation.cocktail.id)}
            className="w-full text-left rounded-lg border border-bar-border px-3 py-2 hover:border-bar-gold/40 transition-colors"
          >
            <span className="flex items-center justify-between gap-3">
              <span className="text-white text-sm font-medium truncate">{recommendation.cocktail.name}</span>
              {showAvailability && <AvailabilityBadge available={recommendation.cocktail.is_available} size="sm" />}
            </span>
            <span className="block text-gray-400 text-xs mt-0.5">{reasons(recommendation).join(' · ')}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
