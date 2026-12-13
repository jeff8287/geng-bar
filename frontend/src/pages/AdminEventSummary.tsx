import { useParams } from 'react-router-dom'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import EventOrderSummary from '../components/orders/EventOrderSummary'
import { useEvents } from '../hooks/useEvents'
import { useHostEventOrders } from '../hooks/useOrders'
import { useEventReviews } from '../hooks/useReviews'

// How one party went: the drinks made per cocktail and how guests rated them, for planning the next one.
export default function AdminEventSummary() {
  const { eventId } = useParams<{ eventId: string }>()
  const { data: events = [] } = useEvents()
  const event = events.find((candidate) => candidate.id === Number(eventId))
  const { data: orders = [], isLoading } = useHostEventOrders(event?.code)
  const { data: reviews = [] } = useEventReviews(event?.id)

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack backTo="/admin/events" title="Summary" />
      <main className="flex-1 pb-24 p-4 max-w-2xl mx-auto w-full space-y-4">
        {event && (
          <div>
            <h1 className="text-xl font-bold text-white mb-1">{event.name}</h1>
            <p className="text-gray-500 text-sm">{event.held_on}</p>
          </div>
        )}
        {isLoading && <div className="p-8 text-center text-gray-500 animate-pulse">Loading...</div>}
        {event && !isLoading && orders.length === 0 && (
          <p className="text-center text-gray-500 text-sm py-8">No orders yet.</p>
        )}
        {orders.length > 0 && <EventOrderSummary orders={orders} reviews={reviews} />}
      </main>
      <MobileNav />
    </div>
  )
}
