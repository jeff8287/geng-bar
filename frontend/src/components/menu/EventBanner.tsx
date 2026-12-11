import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useBarEvent } from '../../contexts/EventContext'

// Tells a guest with an invitation which party they are at and whether it takes orders yet.
export default function EventBanner() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { event } = useBarEvent()

  if (!event) return null

  if (event.status === 'planned') {
    return (
      <div className="mx-4 mt-3 card p-3 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-white text-sm font-medium truncate">{event.name}</p>
          <p className="text-gray-400 text-xs">{t('event.planned', { date: event.held_on })}</p>
        </div>
        <button onClick={() => navigate('/preferences')} className="btn-outline py-1.5 text-xs shrink-0">
          {t('preference.bannerButton')}
        </button>
      </div>
    )
  }

  return (
    <div className="mx-4 mt-3 card p-3 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-white text-sm font-medium truncate">{event.name}</p>
        <p className="text-emerald-400 text-xs">{t('event.open')}</p>
      </div>
      <button onClick={() => navigate('/orders')} className="btn-outline py-1.5 text-xs shrink-0">
        {t('event.viewOrders')}
      </button>
    </div>
  )
}
