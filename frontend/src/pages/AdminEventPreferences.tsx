import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import AvailabilityBadge from '../components/menu/AvailabilityBadge'
import { useEvents } from '../hooks/useEvents'
import { useMenu } from '../hooks/useMenu'
import { usePreferences } from '../hooks/usePreferences'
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

interface ChoiceCountsProps {
  title: string
  counts: { choice: string; count: number }[]
  // The i18n key the choices' labels are under, such as "preference.tastes".
  labelKey: string
}

function ChoiceCounts({ title, counts, labelKey }: ChoiceCountsProps) {
  const { t } = useTranslation()
  if (counts.length === 0) return null
  return (
    <div>
      <h3 className="text-sm font-medium text-gray-400 mb-2">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {counts.map(({ choice, count }) => (
          <span key={choice} className="badge bg-bar-bg border border-bar-border text-gray-300">
            {t(labelKey + '.' + choice)} × {count}
          </span>
        ))}
      </div>
    </div>
  )
}

// What the guests of one party said they like: totals for planning the menu and the stock, what
// guests cannot have, and each guest's answer.
export default function AdminEventPreferences() {
  const { eventId } = useParams<{ eventId: string }>()
  const { t } = useTranslation()
  const { data: events = [] } = useEvents()
  const event = events.find((candidate) => candidate.id === Number(eventId))
  const { data: answers = [], isLoading } = usePreferences(event?.code)
  const { data: cocktails = [] } = useMenu()

  const guests = latestAnswerPerGuest(answers)
  const cocktailsById = new Map(cocktails.map((cocktail) => [cocktail.id, cocktail]))
  const wantedCocktails = countChoices(guests.flatMap((guest) => guest.wanted_recipes)).flatMap(
    ({ choice, count }) => {
      const cocktail = cocktailsById.get(choice)
      // A wanted cocktail can have left the menu since the guest answered.
      return cocktail ? [{ cocktail, count }] : []
    }
  )
  const guestsWithLimits = guests.filter((guest) => guest.cannot_have)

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
                      <span className="text-gray-400">{guest.nickname}:</span> {guest.cannot_have}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="card p-4 space-y-4">
              <ChoiceCounts
                title="Tastes they like"
                counts={countChoices(guests.flatMap((guest) => guest.tastes))}
                labelKey="preference.tastes"
              />
              <ChoiceCounts
                title="Strength"
                counts={countChoices(guests.flatMap((guest) => guest.strength ?? []))}
                labelKey="preference.strengths"
              />
              <ChoiceCounts
                title="Spirits to avoid"
                counts={countChoices(guests.flatMap((guest) => guest.avoid_spirits))}
                labelKey="preference.spirits"
              />
              {wantedCocktails.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-gray-400 mb-2">Cocktails they want</h3>
                  <ul className="divide-y divide-bar-border">
                    {wantedCocktails.map(({ cocktail, count }) => (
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
            </section>

            <section>
              <h2 className="section-title">Guests</h2>
              <div className="space-y-2">
                {guests.map((guest) => (
                  <div key={guest.id} className="card p-4 space-y-1 text-sm">
                    <p className="text-white font-medium">{guest.nickname}</p>
                    {guest.tastes.length > 0 && (
                      <p className="text-gray-300">
                        {guest.tastes.map((taste) => t('preference.tastes.' + taste)).join(', ')}
                      </p>
                    )}
                    {guest.strength && (
                      <p className="text-gray-400">Strength: {t('preference.strengths.' + guest.strength)}</p>
                    )}
                    {guest.avoid_spirits.length > 0 && (
                      <p className="text-gray-400">
                        Avoids: {guest.avoid_spirits.map((spirit) => t('preference.spirits.' + spirit)).join(', ')}
                      </p>
                    )}
                    {guest.wanted_recipes.length > 0 && (
                      <p className="text-gray-400">
                        Wants:{' '}
                        {guest.wanted_recipes
                          .map((id) => cocktailsById.get(id)?.name)
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    )}
                    {guest.cannot_have && <p className="text-amber-400">Cannot have: {guest.cannot_have}</p>}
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
