import { useTranslation } from 'react-i18next'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import OrderStatusBadge from '../components/orders/OrderStatusBadge'
import { isUnfinished, orderTime } from '../components/orders/orderStatus'
import { useAuth } from '../contexts/AuthContext'
import { useBarEvent } from '../contexts/EventContext'
import { useEventOrders } from '../hooks/useOrders'
import type { Order } from '../types'

interface OrderListProps {
  title: string
  orders: Order[]
  // Orders under this nickname are marked as the guest's own.
  ownNickname?: string
}

function OrderList({ title, orders, ownNickname }: OrderListProps) {
  const { t } = useTranslation()
  if (orders.length === 0) return null
  return (
    <section>
      <h2 className="text-bar-gold font-semibold text-sm uppercase tracking-wider mb-3">
        {title} ({orders.length})
      </h2>
      <div className="space-y-2">
        {orders.map((order) => (
          <div key={order.id} className="card p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-white text-sm font-medium truncate">{order.recipe_name}</p>
              <p className="text-gray-400 text-xs truncate">
                {order.nickname}
                {order.nickname === ownNickname && <span className="text-bar-gold"> · {t('orders.mine')}</span>}
                <span className="text-gray-600"> · {orderTime(order)}</span>
              </p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>
        ))}
      </div>
    </section>
  )
}

// The order queue of the guest's party: what the bartender still has to make, then what is finished.
export default function OrdersPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { invitationCode, event } = useBarEvent()
  const partyIsOpen = event?.status === 'open'
  const { data: orders = [] } = useEventOrders(partyIsOpen ? invitationCode : null)

  const unfinished = orders.filter(isUnfinished)
  // Finished orders come newest first, so the drink that was just made is on top.
  const finished = orders.filter((order) => !isUnfinished(order)).reverse()

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack title={t('orders.title')} />
      <main className="flex-1 pb-24 p-4 max-w-2xl mx-auto w-full space-y-6">
        {!event && <p className="text-center text-gray-500 text-sm py-12">{t('orders.noEvent')}</p>}
        {event?.status === 'planned' && (
          <p className="text-center text-gray-500 text-sm py-12">{t('orders.notOpen')}</p>
        )}
        {partyIsOpen && (
          <>
            <h1 className="text-xl font-bold text-white">{event.name}</h1>
            {orders.length === 0 && <p className="text-center text-gray-500 text-sm py-8">{t('orders.empty')}</p>}
            <OrderList title={t('orders.inProgress')} orders={unfinished} ownNickname={user?.nickname} />
            <OrderList title={t('orders.finished')} orders={finished} ownNickname={user?.nickname} />
          </>
        )}
      </main>
      <MobileNav />
    </div>
  )
}
