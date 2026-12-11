import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { useMenu } from '../../hooks/useMenu'
import { useCreatePreference } from '../../hooks/usePreferences'
import type { Spirit, Strength, Taste } from '../../types'
import ChoiceButtons, { MultiChoiceButtons } from '../ui/ChoiceButtons'
import TurnstileCheck from '../ui/TurnstileCheck'
import CocktailPicker from './CocktailPicker'
import { SPIRITS, STRENGTHS, TASTES } from './options'

// Picks the message for an answer the Edge Function or the database turned down.
function preferenceErrorKey(error: unknown): string {
  const message = String(error)
  if (message.includes('human check')) return 'preference.humanCheckFailed'
  if (message.includes('not collecting preferences')) return 'preference.closed'
  if (message.includes('too many')) return 'preference.tooMany'
  return 'preference.submitError'
}

interface PreferenceFormProps {
  // The code of the planned party the guest was invited to.
  invitationCode: string
}

// Asks an invited guest what they like to drink, so the host can plan the party's menu and stock.
export default function PreferenceForm({ invitationCode }: PreferenceFormProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t } = useTranslation()
  const { data: cocktails = [] } = useMenu()
  const createPreference = useCreatePreference(invitationCode)
  const [tastes, setTastes] = useState<Taste[]>([])
  const [strength, setStrength] = useState<Strength | null>(null)
  const [avoidSpirits, setAvoidSpirits] = useState<Spirit[]>([])
  const [wantedRecipes, setWantedRecipes] = useState<number[]>([])
  const [cannotHave, setCannotHave] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  // Counts failed submissions. Each one needs a new human check, so the check is mounted again.
  const [failedSubmissions, setFailedSubmissions] = useState(0)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const nickname = user?.nickname ?? user?.username ?? 'Guest'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!turnstileToken) {
      setError(t('preference.humanCheck'))
      return
    }
    setError('')
    try {
      await createPreference.mutateAsync({
        preference: {
          nickname,
          tastes,
          strength,
          avoid_spirits: avoidSpirits,
          wanted_recipes: wantedRecipes,
          cannot_have: cannotHave.trim(),
        },
        turnstileToken,
      })
      setSent(true)
    } catch (submitError) {
      setTurnstileToken('')
      setFailedSubmissions((count) => count + 1)
      setError(t(preferenceErrorKey(submitError)))
    }
  }

  if (sent) {
    return (
      <div className="card p-6 text-center">
        <span className="text-2xl mb-2 block">🎉</span>
        <p className="text-emerald-400 font-medium mb-4">{t('preference.sent')}</p>
        <button onClick={() => navigate('/menu')} className="btn-outline py-2 text-sm">
          {t('preference.backToMenu')}
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="card p-4 space-y-5">
      <p className="text-gray-400 text-xs">
        {t('preference.answeringAs')} <span className="text-bar-gold">{nickname}</span>
      </p>
      <div>
        <label className="block text-sm text-gray-400 mb-2">{t('preference.tastesLabel')}</label>
        <MultiChoiceButtons
          options={TASTES.map((taste) => ({ value: taste, label: t('preference.tastes.' + taste) }))}
          values={tastes}
          onChange={setTastes}
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-2">{t('preference.strengthLabel')}</label>
        <ChoiceButtons
          options={STRENGTHS.map((choice) => ({ value: choice, label: t('preference.strengths.' + choice) }))}
          value={strength}
          onChange={setStrength}
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-2">{t('preference.avoidLabel')}</label>
        <MultiChoiceButtons
          options={SPIRITS.map((spirit) => ({ value: spirit, label: t('preference.spirits.' + spirit) }))}
          values={avoidSpirits}
          onChange={setAvoidSpirits}
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-2">{t('preference.wantedLabel')}</label>
        <CocktailPicker cocktails={cocktails} chosenIds={wantedRecipes} onChange={setWantedRecipes} />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-2">{t('preference.cannotHaveLabel')}</label>
        <input
          type="text"
          value={cannotHave}
          onChange={(e) => setCannotHave(e.target.value)}
          placeholder={t('preference.cannotHavePlaceholder')}
          maxLength={200}
          className="input-field text-sm"
        />
      </div>
      <TurnstileCheck key={failedSubmissions} action="cocktail-preference" onToken={setTurnstileToken} />
      {error && <p className="text-red-400 text-xs">{error}</p>}
      <button type="submit" disabled={createPreference.isPending} className="w-full btn-gold py-2.5 text-sm">
        {createPreference.isPending ? t('preference.sending') : t('preference.submit')}
      </button>
    </form>
  )
}
