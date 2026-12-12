import { useParams } from 'react-router-dom'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import EventReviewSummary from '../components/reviews/EventReviewSummary'
import { useEvents } from '../hooks/useEvents'
import { useEventReviews } from '../hooks/useReviews'

// The reviews guests of one party left during it and after it, gathered per cocktail.
export default function AdminEventReviews() {
  const { eventId } = useParams<{ eventId: string }>()
  const { data: events = [] } = useEvents()
  const event = events.find((candidate) => candidate.id === Number(eventId))
  const { data: reviews = [], isLoading } = useEventReviews(event?.id)

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack backTo="/admin/events" title="Reviews" />
      <main className="flex-1 pb-24 p-4 max-w-2xl mx-auto w-full space-y-4">
        {event && (
          <div>
            <h1 className="text-xl font-bold text-white mb-1">{event.name}</h1>
            <p className="text-gray-500 text-sm">{event.held_on}</p>
          </div>
        )}
        {isLoading && <div className="p-8 text-center text-gray-500 animate-pulse">Loading...</div>}
        {event && !isLoading && reviews.length === 0 && (
          <p className="text-center text-gray-500 text-sm py-8">
            No reviews yet. A review belongs to the event when a guest with its invitation link leaves it while the
            event is taking orders, or after it has closed until the day after the event.
          </p>
        )}
        {reviews.length > 0 && <EventReviewSummary reviews={reviews} />}
      </main>
      <MobileNav />
    </div>
  )
}
