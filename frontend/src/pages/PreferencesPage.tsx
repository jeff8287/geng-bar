import { useTranslation } from 'react-i18next'
import Header from '../components/layout/Header'
import MobileNav from '../components/layout/MobileNav'
import PreferenceForm from '../components/preferences/PreferenceForm'
import { useBarEvent } from '../contexts/EventContext'

// Where an invited guest tells the host what they like, while the party is still being planned.
export default function PreferencesPage() {
  const { t } = useTranslation()
  const { invitationCode, event } = useBarEvent()

  return (
    <div className="min-h-screen bg-bar-bg flex flex-col">
      <Header showBack title={t('preference.title')} />
      <main className="flex-1 pb-24 p-4 max-w-2xl mx-auto w-full space-y-4">
        {invitationCode && event?.status === 'planned' ? (
          <>
            <div>
              <h1 className="text-xl font-bold text-white mb-1">{event.name}</h1>
              <p className="text-gray-400 text-sm">{t('preference.intro')}</p>
            </div>
            <PreferenceForm invitationCode={invitationCode} />
          </>
        ) : (
          <p className="text-center text-gray-500 text-sm py-12">{t('preference.noEvent')}</p>
        )}
      </main>
      <MobileNav />
    </div>
  )
}
