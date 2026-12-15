import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { canNotifyWhenClosed, notifyWhenReady, NotificationsBlockedError } from '../../api/orderPush'

interface NotifyWhenReadyProps {
  // The order the guest has just placed in this browser, and the cancel key it was placed with.
  orderId: string
  cancelKey: string
  recipeName: string
}

// Lets a guest who has just ordered ask for a notification when the drink is ready, so they can close
// the app and wait. Browsers that cannot show one with the app closed get a hint instead.
export default function NotifyWhenReady({ orderId, cancelKey, recipeName }: NotifyWhenReadyProps) {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(false)
  const [turnedOn, setTurnedOn] = useState(false)
  const [error, setError] = useState('')

  if (!canNotifyWhenClosed()) return <p className="text-gray-500 text-xs mb-3">{t('order.pushUnsupported')}</p>
  if (turnedOn) return <p className="text-gray-400 text-xs mb-3">{t('order.pushOn')}</p>

  async function handleClick() {
    setSaving(true)
    setError('')
    try {
      const saved = await notifyWhenReady(orderId, cancelKey, t('orders.ready', { name: recipeName }))
      setTurnedOn(saved)
      if (!saved) setError(t('order.pushTooLate'))
    } catch (pushError) {
      setError(t(pushError instanceof NotificationsBlockedError ? 'order.pushBlocked' : 'order.pushError'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mb-3">
      <button type="button" onClick={handleClick} disabled={saving} className="btn-gold py-2 px-4 text-sm">
        {saving ? t('order.pushSaving') : t('order.pushButton')}
      </button>
      {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
    </div>
  )
}
