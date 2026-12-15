import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import AvailabilityBadge from '../components/menu/AvailabilityBadge'
import { LEVELS, QUESTION_IDS, type QuestionId } from '../components/preferences/questions'
import Suggestions from '../components/preferences/Suggestions'
import { useCocktailFacts, useRecipeIngredients } from '../hooks/useCocktailFacts'
import { useEvents } from '../hooks/useEvents'
import { useIngredients } from '../hooks/useIngredients'
import { useMenu } from '../hooks/useMenu'
import { usePreferences } from '../hooks/usePreferences'
import { recommendCocktails } from '../utils/recommend'
import { shoppingList } from '../utils/shoppingList'
import type { Preference } from '../types'

// A guest who answers twice keeps only the newer answer. The answers come oldest first, so a later
// answer replaces the earlier one under the same nickname.
function latestAnswerPerGuest(answers: Preference[]): Preference[] {
  return [...new Map(answers.map((answer) => [answer.nickname, answer])).values()]
}

// How many times each choice was picked, most picked first.
function countChoices<T>(choices: T[]): { choice: T; count: number }[] {
  const counts = new Map<T, number>()
  for (const choice of choices) counts.set(choice, (counts.get(choice) ?? 0) + 1)
  return [...counts].map(([choice, count]) => ({ choice, count })).sort((a, b) => b.count - a.count)
}

// Pairs each picked id with the item it names and how many guests picked it. An item can have left
// the menu or the shelf since the guest answered, and then it is left out.
function countPickedItems<Item extends { id: number }>(pickedIds: number[], items: Item[]): { item: Item; count: number }[] {
  const itemsById = new Map(items.map((item) => [item.id, item]))
  return countChoices(pickedIds).flatMap(({ choice, count }) => {
    const item = itemsById.get(choice)
    return item ? [{ item, count }] : []
  })
}

interface ChoiceCountsProps {
  title: string
  counts: { choice: string; count: number }[]
  label: (choice: string) => string
}

function ChoiceCounts({ title, counts, label }: ChoiceCountsProps) {
  if (counts.length === 0) return null
  return (
    <div>
      <h3 className="text-sm font-medium text-gray-400 mb-2">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {counts.map(({ choice, count }) => (
          <span key={choice} className="badge bg-bar-bg border border-bar-border text-gray-300">
            {label(choice)} × {count}
          </span>
        ))}
      </div>
    </div>
  )
}

// What the guests of one party said they like: what they cannot have, totals for planning the menu
// and the stock, and each guest's answer with the cocktails suggested for them.
export default function AdminEventPreferences() {
  const { eventId } = useParams<{ eventId: string }>()
  const { t } = useTranslation()
  const { data: events = [] } = useEvents()
  const event = events.find((candidate) => candidate.id === Number(eventId))
  const { data: answers = [], isLoading } = usePreferences(event?.code)
  const { data: cocktails = [] } = useMenu()
  const { data: ingredients = [] } = useIngredients()
  const { data: recipeIngredients = [] } = useRecipeIngredients()
  const cocktailFacts = useCocktailFacts()

  const guests = latestAnswerPerGuest(answers)
  const suggestionsByGuest = new Map(guests.map((guest) => [guest.id, recommendCocktails(cocktailFacts, guest)]))
  // The cocktails suggested to the most guests, for deciding what the party's menu needs.
  const suggestedCocktails = countPickedItems(
    [...suggestionsByGuest.values()].flatMap((suggestions) => suggestions.map(({ cocktail }) => cocktail.id)),
    cocktails
  ).slice(0, 10)
  const wantedCocktails = countPickedItems(guests.flatMap((guest) => guest.wanted_recipes), cocktails)
  const toGet = shoppingList(wantedCocktails, ingredients, recipeIngredients)
  const likedIngredients = countPickedItems(guests.flatMap((guest) => guest.liked_ingredients), ingredients)
  const guestsWithLimits = guests.filter((guest) => guest.cannot_have_ingredients.length > 0 || guest.cannot_have)
  const cocktailNames = new Map(cocktails.map((cocktail) => [cocktail.id, cocktail.name]))
  const ingredientNames = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient.name]))

  // A choice removed from the form since a guest picked it has no label, and then its id shows.
  const choiceLabel = (question: QuestionId) => (choice: string) =>
    t('preference.questions.' + question + '.options.' + choice, { defaultValue: choice })
  const levelLabel = (level: string) => t('preference.levels.' + level + '.title')
  const pickedNames = (ids: number[], names: Map<number, string>) =>
    ids.flatMap((id) => names.get(id) ?? []).join(', ')
  // The ingredients a guest picked as what they cannot have, then what they wrote.
  const cannotHaveOf = (guest: Preference) =>
    [pickedNames(guest.cannot_have_ingredients, ingredientNames), guest.cannot_have].filter(Boolean).join(', ')

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack backTo="/admin/events" title="Preferences" />
      <main className="flex-1 pb-24 p-4 max-w-2xl mx-auto w-full space-y-6">
        {event && (
          <div>
            <h1 className="text-xl font-bold text-white mb-1">{event.name}</h1>
            <p className="text-gray-500 text-sm">
              {event.held_on} · {guests.length} guest{guests.length !== 1 ? 's' : ''} answered
            </p>
          </div>
        )}
        {isLoading && <div className="p-8 text-center text-gray-500 animate-pulse">Loading...</div>}
        {event && !isLoading && guests.length === 0 && (
          <p className="text-center text-gray-500 text-sm py-8">
            No answers yet. Guests can answer from the invitation link while the event is planned.
          </p>
        )}

        {guests.length > 0 && (
          <>
            {guestsWithLimits.length > 0 && (
              <section className="card p-4 border-amber-700">
                <h2 className="font-semibold text-amber-400 text-sm mb-2">Cannot have</h2>
                <ul className="space-y-1">
                  {guestsWithLimits.map((guest) => (
                    <li key={guest.id} className="text-sm text-white">
                      <span className="text-gray-400">{guest.nickname}:</span> {cannotHaveOf(guest)}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {wantedCocktails.length > 0 && (
              <section className="card p-4">
                <h2 className="font-semibold text-white text-sm">To buy</h2>
                <p className="text-gray-500 text-xs mb-2">
                  What the cocktails guests picked need and the bar is out of or running low on.
                </p>
                {toGet.length === 0 ? (
                  <p className="text-emerald-400 text-sm">Nothing. The bar has every ingredient they need.</p>
                ) : (
                  <ul className="divide-y divide-bar-border">
                    {toGet.map(({ ingredient, cocktails: neededFor, optional }) => (
                      <li key={ingredient.id} className="flex items-start justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="text-white text-sm">
                            {ingredient.name}
                            {optional && <span className="text-gray-500 text-xs"> (optional)</span>}
                          </p>
                          <p className="text-gray-500 text-xs">
                            {neededFor.map((cocktail) => cocktail.name + ' × ' + cocktail.guests).join(', ')}
                          </p>
                        </div>
                        <AvailabilityBadge
                          available={ingredient.status !== 'out_of_stock'}
                          size="sm"
                          label={ingredient.status === 'low' ? 'Low' : undefined}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            <section className="card p-4 space-y-4">
              <ChoiceCounts
                title="Guests"
                counts={LEVELS.flatMap((level) => {
                  const count = guests.filter((guest) => guest.level === level).length
                  return count > 0 ? [{ choice: level, count }] : []
                })}
                label={levelLabel}
              />
              {QUESTION_IDS.map((question) => (
                <ChoiceCounts
                  key={question}
                  title={t('preference.questions.' + question + '.short')}
                  counts={countChoices(guests.flatMap((guest) => guest.answers[question] ?? []))}
                  label={choiceLabel(question)}
                />
              ))}
              {wantedCocktails.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-2">Cocktails they like or want</h3>
                  <ul className="divide-y divide-bar-border">
                    {wantedCocktails.map(({ item: cocktail, count }) => (
                      <li key={cocktail.id} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-white text-sm truncate">
                          {cocktail.name} <span className="text-gray-500">× {count}</span>
                        </span>
                        <AvailabilityBadge available={cocktail.is_available} size="sm" />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {suggestedCocktails.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-2">Cocktails suggested for these guests</h3>
                  <ul className="divide-y divide-bar-border">
                    {suggestedCocktails.map(({ item: cocktail, count }) => (
                      <li key={cocktail.id} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-white text-sm truncate">
                          {cocktail.name} <span className="text-gray-500">× {count}</span>
                        </span>
                        <AvailabilityBadge available={cocktail.is_available} size="sm" />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {likedIngredients.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-2">Ingredients they like</h3>
                  <ul className="divide-y divide-bar-border">
                    {likedIngredients.map(({ item: ingredient, count }) => (
                      <li key={ingredient.id} className="flex items-center justify-between gap-3 py-2">
                        <span className="text-white text-sm truncate">
                          {ingredient.name} <span className="text-gray-500">× {count}</span>
                        </span>
                        <AvailabilityBadge
                          available={ingredient.status !== 'out_of_stock'}
                          size="sm"
                          label={ingredient.status === 'low' ? 'Low' : undefined}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section>
              <h2 className="section-title">Each guest</h2>
              <div className="space-y-2">
                {guests.map((guest) => (
                  <div key={guest.id} className="card p-4 space-y-1 text-sm">
                    <p className="text-white font-medium">
                      {guest.nickname} <span className="text-gray-500 font-normal">· {levelLabel(guest.level)}</span>
                    </p>
                    {QUESTION_IDS.filter((question) => guest.answers[question]?.length).map((question) => (
                      <p key={question} className="text-gray-300">
                        <span className="text-gray-500">{t('preference.questions.' + question + '.short')}:</span>{' '}
                        {guest.answers[question]!.map(choiceLabel(question)).join(', ')}
                      </p>
                    ))}
                    {guest.wanted_recipes.length > 0 && (
                      <p className="text-gray-300">
                        <span className="text-gray-500">Cocktails:</span> {pickedNames(guest.wanted_recipes, cocktailNames)}
                      </p>
                    )}
                    {guest.liked_ingredients.length > 0 && (
                      <p className="text-gray-300">
                        <span className="text-gray-500">Ingredients:</span>{' '}
                        {pickedNames(guest.liked_ingredients, ingredientNames)}
                      </p>
                    )}
                    {guestsWithLimits.includes(guest) && <p className="text-amber-400">Cannot have: {cannotHaveOf(guest)}</p>}
                    {guest.note && <p className="text-bar-gold">“{guest.note}”</p>}
                    {suggestionsByGuest.get(guest.id)!.length > 0 && (
                      <div className="pt-2">
                        <p className="text-gray-500 mb-1">Suggested</p>
                        <Suggestions
                          recommendations={suggestionsByGuest.get(guest.id)!}
                          ingredients={ingredients}
                          showAvailability
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
      <MobileNav />
    </div>
  )
}
