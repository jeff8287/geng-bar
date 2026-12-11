import { useNavigate } from 'react-router-dom'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import OrderStatusBadge from '../components/orders/OrderStatusBadge'
import { isUnfinished, orderTime } from '../components/orders/orderStatus'
import { useOpenEventOrders, useUpdateOrderStatus } from '../hooks/useOrders'
import type { HostOrder, OrderStatus } from '../types'

// The step that follows each unfinished status, with the label of the button that takes it.
const NEXT_STEP: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: 'making', label: 'Start' },
  making: { status: 'done', label: 'Done' },
}

function OrderCard({ order }: { order: HostOrder }) {
  const updateStatus = useUpdateOrderStatus()
  const nextStep = NEXT_STEP[order.status]

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-white font-medium truncate">{order.recipe_name}</p>
          <p className="text-gray-400 text-xs">
            {order.nickname} · {orderTime(order)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      {order.note && <p className="text-bar-gold text-sm mt-2">“{order.note}”</p>}
      {nextStep && (
        <div className="flex gap-2 mt-3">
          <button
            onClick={() => updateStatus.mutate({ id: order.id, status: nextStep.status })}
            disabled={updateStatus.isPending}
            className="flex-1 btn-gold py-2 text-sm"
          >
            {nextStep.label}
          </button>
          <button
            onClick={() => updateStatus.mutate({ id: order.id, status: 'cancelled' })}
            disabled={updateStatus.isPending}
            className="btn-ghost border border-bar-border py-2 text-sm"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}

// The bartender's queue for the party that is taking orders now.
export default function AdminOrders() {
  const navigate = useNavigate()
  const { data: queue, isLoading } = useOpenEventOrders()

  const orders = queue?.orders ?? []
  const unfinished = orders.filter(isUnfinished)
  // Finished orders come newest first.
  const finished = orders.filter((order) => !isUnfinished(order)).reverse()

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack backTo="/admin" title="Orders" />
      <main className="flex-1 pb-24 p-4 max-w-2xl mx-auto w-full space-y-6">
        {isLoading && <div className="p-8 text-center text-gray-500 animate-pulse">Loading...</div>}
        {queue === null && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-sm mb-4">No event is taking orders.</p>
            <button onClick={() => navigate('/admin/events')} className="btn-outline py-2 text-sm">
              Manage Events
            </button>
          </div>
        )}
        {queue && (
          <>
            <h1 className="text-xl font-bold text-white">{queue.event.name}</h1>
            <section>
              <h2 className="section-title">To make ({unfinished.length})</h2>
              {unfinished.length === 0 && <p className="text-gray-500 text-sm">Nothing waiting.</p>}
              <div className="space-y-2">
                {unfinished.map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </div>
            </section>
            {finished.length > 0 && (
              <section>
                <h2 className="section-title">Finished ({finished.length})</h2>
                <div className="space-y-2">
                  {finished.map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
      <MobileNav />
    </div>
  )
}
