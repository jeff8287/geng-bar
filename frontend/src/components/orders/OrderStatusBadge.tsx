import { useTranslation } from 'react-i18next'
import Badge from '../ui/Badge'
import type { OrderStatus } from '../../types'

const STATUS_VARIANTS: Record<OrderStatus, 'default' | 'warning' | 'success' | 'danger'> = {
  pending: 'default',
  making: 'warning',
  done: 'success',
  cancelled: 'danger',
}

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation()
  return <Badge variant={STATUS_VARIANTS[status]}>{t('orders.status.' + status)}</Badge>
}
