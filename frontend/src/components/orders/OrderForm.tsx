import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { useCreateOrder } from '../../hooks/useOrders'
import type { PlacedOrder } from '../../api/events'
import TurnstileCheck from '../ui/TurnstileCheck'
import NotifyWhenReady from './NotifyWhenReady'

// Picks the message for an order the Edge Function or the database turned down.
function orderErrorKey(error: unknown): string {
  const message = String(error)
  if (message.includes('human check')) return 'order.humanCheckFailed'
  if (message.includes('not taking orders')) return 'order.closed'
  if (message.includes('out of stock')) return 'order.outOfStock'
  if (message.includes('too many')) return 'order.tooMany'
  return 'order.submitError'
}

interface OrderFormProps {
  // The code of the open party the guest was invited to.
  invitationCode: string
  cocktailId: number
  cocktailName: string
}

// Lets a guest order the cocktail at the open party. The note and the human check appear once the guest
// starts an order, so the page does not run a check for everyone who only reads the recipe.
export default function OrderForm({ invitationCode, cocktailId, cocktailName }: OrderFormProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t } = useTranslation()
  const createOrder = useCreateOrder(invitationCode)
  const [started, setStarted] = useState(false)
  const [note, setNote] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  // Counts failed submissions. Each one needs a new human check, so the check is mounted again.
  const [failedSubmissions, setFailedSubmissions] = useState(0)
  const [error, setError] = useState('')
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null)

  const nickname = user?.nickname ?? user?.username ?? 'Guest'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!turnstileToken) {
      setError(t('order.humanCheck'))
      return
    }
    setError('')
    try {
      const placed = await createOrder.mutateAsync({
        order: { recipe_id: cocktailId, nickname, note: note.trim() },
        turnstileToken,
      })
      setPlacedOrder(placed)
    } catch (submitError) {
      setTurnstileToken('')
      setFailedSubmissions((count) => count + 1)
      setError(t(orderErrorKey(submitError)))
    }
  }

  if (placedOrder) {
    return (
      <div className="card p-4 text-center">
        <p className="text-emerald-400 font-medium mb-3">{t('order.sent')}</p>
        <NotifyWhenReady orderId={placedOrder.id} cancelKey={placedOrder.cancelKey} recipeName={cocktailName} />
        <button onClick={() => navigate('/orders')} className="btn-outline py-2 text-sm">
          {t('order.viewQueue')}
        </button>
      </div>
    )
  }

  if (!started) {
    return (
      <button onClick={() => setStarted(true)} className="w-full btn-gold py-3">
        {t('order.button')}
      </button>
    )
  }

  return (
    <div className="card p-4">
      <p className="text-gray-400 text-xs mb-3">
        {t('order.orderingAs')} <span className="text-bar-gold">{nickname}</span>
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-gray-400 mb-2">{t('order.note')}</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('order.notePlaceholder')}
            maxLength={200}
            className="input-field text-sm"
          />
        </div>
        <TurnstileCheck key={failedSubmissions} action="cocktail-order" onToken={setTurnstileToken} />
        {error && <p className="text-red-400 text-xs">{error}</p>}
        <button type="submit" disabled={createOrder.isPending} className="w-full btn-gold py-2.5 text-sm">
          {createOrder.isPending ? t('order.sending') : t('order.confirm')}
        </button>
      </form>
    </div>
  )
}
