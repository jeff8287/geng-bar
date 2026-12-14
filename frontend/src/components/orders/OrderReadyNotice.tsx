import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { useBarEvent } from '../../contexts/EventContext'
import { useEventOrders } from '../../hooks/useOrders'
import { cancelKeyOf } from '../../utils/orderCancelKeys'
import type { OrderStatus } from '../../types'

// How long the notice stays, long enough to see after putting the phone down for a moment.
const NOTICE_DURATION_MS = 15_000

// Tells a guest, on whatever page they are, that a drink they ordered in this browser is ready. It
// reads the party's queue while the party takes orders, and speaks up when one of the guest's orders
// turns done. Orders that were already done when the app opened stay quiet.
export default function OrderReadyNotice() {
  const { t } = useTranslation()
  const { invitationCode, event } = useBarEvent()
  const { data: orders } = useEventOrders(event?.status === 'open' ? invitationCode : null)
  // The status each of the guest's orders had at the previous read.
  const lastStatuses = useRef(new Map<string, OrderStatus>())

  useEffect(() => {
    for (const order of orders ?? []) {
      if (!cancelKeyOf(order.id)) continue
      const lastStatus = lastStatuses.current.get(order.id)
      if (lastStatus && lastStatus !== 'done' && order.status === 'done') {
        toast.success(t('orders.ready', { name: order.recipe_name }), {
          id: 'order-ready-' + order.id,
          icon: '🍸',
          duration: NOTICE_DURATION_MS,
          // The menu bar sits at the bottom of the screen.
          position: 'top-center',
        })
      }
      lastStatuses.current.set(order.id, order.status)
    }
  }, [orders, t])

  return null
}
