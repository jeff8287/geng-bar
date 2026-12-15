import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../contexts/AuthContext'
import { useCocktailFacts } from '../../hooks/useCocktailFacts'
import { useIngredients } from '../../hooks/useIngredients'
import { useMenu } from '../../hooks/useMenu'
import { useCreatePreference } from '../../hooks/usePreferences'
import type { NewPreference } from '../../api/preferences'
import { recommendCocktails } from '../../utils/recommend'
import { ingredientName } from '../../utils/ingredientName'
import type { Ingredient } from '../../types'
import { sentPreferenceFor } from '../../utils/sentPreferences'
import { MultiChoiceButtons } from '../ui/ChoiceButtons'
import TurnstileCheck from '../ui/TurnstileCheck'
import NamePicker from './NamePicker'
import Suggestions from './Suggestions'
import {
  LEVELS, MAX_PICKED_NAMES, QUESTION_IDS, QUESTIONS, STEPS, isQuestion,
  type Level, type QuestionId, type Step,
} from './questions'

// Picks the message for an answer the Edge Function or the database turned down.
function preferenceErrorKey(error: unknown): string {
  const message = String(error)
  if (message.includes('human check')) return 'preference.humanCheckFailed'
  if (message.includes('not collecting preferences')) return 'preference.closed'
  if (message.includes('too many')) return 'preference.tooMany'
  return 'preference.submitError'
}

// Where the i18n files keep a step's title and hint.
function stepKey(step: Step): string {
  return (isQuestion(step) ? 'preference.questions.' : 'preference.steps.') + step
}

// How many cocktails the form suggests to a guest who has just answered.
const SUGGESTIONS_FOR_GUEST = 3

interface PreferenceFormProps {
  // The code of the planned party the guest was invited to.
  invitationCode: string
}

// Asks an invited guest what they like to drink, one question per screen, so the host can plan the
// party's menu and stock. The guest first says how well they know cocktails, and the questions that
// follow depend on that (see STEPS). Every question can be skipped. A guest who has sent an answer from
// this browser sees what was suggested for it and can change the answer.
export default function PreferenceForm({ invitationCode }: PreferenceFormProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { t, i18n } = useTranslation()
  const { data: cocktails = [] } = useMenu()
  const { data: ingredients = [] } = useIngredients()
  const cocktailFacts = useCocktailFacts()
  const createPreference = useCreatePreference(invitationCode)
  // The answer as it was last sent from this browser. Null until the guest has sent one.
  const [sentPreference, setSentPreference] = useState<NewPreference | null>(
    () => sentPreferenceFor(invitationCode) ?? null
  )
  // Whether the guest is changing an answer that was already sent.
  const [editing, setEditing] = useState(false)
  // The form starts from the answer sent earlier, so changing it does not mean filling it in again.
  const [level, setLevel] = useState<Level | null>(sentPreference?.level ?? null)
  const [stepIndex, setStepIndex] = useState(0)
  const [answers, setAnswers] = useState<Partial<Record<QuestionId, string[]>>>(sentPreference?.answers ?? {})
  const [wantedRecipes, setWantedRecipes] = useState<number[]>(sentPreference?.wanted_recipes ?? [])
  const [likedIngredients, setLikedIngredients] = useState<number[]>(sentPreference?.liked_ingredients ?? [])
  const [cannotHaveIngredients, setCannotHaveIngredients] = useState<number[]>(
    sentPreference?.cannot_have_ingredients ?? []
  )
  const [cannotHave, setCannotHave] = useState(sentPreference?.cannot_have ?? '')
  const [note, setNote] = useState(sentPreference?.note ?? '')
  const [turnstileToken, setTurnstileToken] = useState('')
  // Counts failed submissions. Each one needs a new human check, so the check is mounted again.
  const [failedSubmissions, setFailedSubmissions] = useState(0)
  const [error, setError] = useState('')

  const nickname = user?.nickname ?? user?.username ?? 'Guest'
  // A guest picks what they cannot have from the ingredients the recipes use. A bottle on the shelf that
  // no recipe names, such as one brand of gin, would leave every cocktail in the suggestions.
  const recipeIngredientIds = new Set(cocktailFacts.flatMap((facts) => facts.ingredientIds))
  const recipeIngredients = ingredients.filter((ingredient) => recipeIngredientIds.has(ingredient.id))
  // Guests see an ingredient's Korean name while the app is in Korean, and find it by either name.
  const pickable = (choices: Ingredient[]) =>
    choices.map((ingredient) => {
      const shown = ingredientName(ingredient, i18n.language)
      return { id: ingredient.id, name: shown, otherName: shown === ingredient.name ? undefined : ingredient.name }
    })

  function startEditing() {
    setStepIndex(0)
    setEditing(true)
  }

  if (sentPreference && !editing) {
    const recommendations = recommendCocktails(cocktailFacts, sentPreference, SUGGESTIONS_FOR_GUEST)
    return (
      <div className="card p-6 space-y-4">
        <div className="text-center">
          <span className="text-2xl mb-2 block">🎉</span>
          <p className="text-emerald-400 font-medium">{t('preference.sent')}</p>
        </div>
        {recommendations.length > 0 && (
          <div>
            <h2 className="text-white font-semibold mb-2">{t('preference.suggestions.title')}</h2>
            <Suggestions recommendations={recommendations} ingredients={ingredients} />
            {sentPreference.cannot_have && (
              <p className="text-amber-400 text-xs mt-2">{t('preference.suggestions.cannotHaveNote')}</p>
            )}
          </div>
        )}
        <p className="text-gray-500 text-xs text-center">{t('preference.editHint')}</p>
        <div className="flex justify-center gap-3">
          <button onClick={startEditing} className="btn-ghost border border-bar-border py-2 text-sm">
            {t('preference.edit')}
          </button>
          <button onClick={() => navigate('/menu')} className="btn-outline py-2 text-sm">
            {t('preference.backToMenu')}
          </button>
        </div>
      </div>
    )
  }

  if (!level) {
    return (
      <div className="card p-4 space-y-3">
        <h2 className="text-white font-semibold">{t('preference.levelQuestion')}</h2>
        {LEVELS.map((choice) => (
          <button
            key={choice}
            type="button"
            onClick={() => {
              setLevel(choice)
              setStepIndex(0)
            }}
            className="w-full text-left rounded-lg border border-bar-border px-4 py-3 hover:border-bar-gold transition-colors"
          >
            <span className="block text-white font-medium">{t('preference.levels.' + choice + '.title')}</span>
            <span className="block text-gray-400 text-xs mt-0.5">{t('preference.levels.' + choice + '.hint')}</span>
          </button>
        ))}
      </div>
    )
  }

  const steps = STEPS[level]
  const step = steps[stepIndex]

  function goBack() {
    setError('')
    if (stepIndex === 0) {
      setLevel(null)
    } else {
      setStepIndex(stepIndex - 1)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!level) return
    if (!turnstileToken) {
      setError(t('preference.humanCheck'))
      return
    }
    setError('')
    // A guest can go back and answer as another kind of guest. Only what this kind was asked goes out.
    const asked = (candidate: Step) => steps.includes(candidate)
    const preference: NewPreference = {
      nickname,
      level,
      answers: Object.fromEntries(QUESTION_IDS.filter(asked).map((id) => [id, answers[id] ?? []])),
      wanted_recipes: wantedRecipes,
      liked_ingredients: asked('ingredients') ? likedIngredients : [],
      cannot_have_ingredients: cannotHaveIngredients,
      cannot_have: cannotHave.trim(),
      note: note.trim(),
    }
    try {
      await createPreference.mutateAsync({ preference, turnstileToken })
      setSentPreference(preference)
      setEditing(false)
      // The human check is used up. Changing the answer again takes a new one.
      setTurnstileToken('')
    } catch (submitError) {
      setTurnstileToken('')
      setFailedSubmissions((count) => count + 1)
      setError(t(preferenceErrorKey(submitError)))
    }
  }

  const header = (
    <div>
      <p className="text-gray-500 text-xs mb-2">
        {stepIndex + 1} / {steps.length} · {t('preference.answeringAs')}{' '}
        <span className="text-bar-gold">{nickname}</span>
      </p>
      <h2 className="text-white font-semibold">{t(stepKey(step) + '.title')}</h2>
    </div>
  )

  const backButton = (
    <button type="button" onClick={goBack} className="flex-1 btn-ghost border border-bar-border py-2.5 text-sm">
      {t('preference.back')}
    </button>
  )

  // The closing screen is the only one with a form to submit: free-text fields and the human check.
  if (step === 'finish') {
    return (
      <form onSubmit={handleSubmit} className="card p-4 space-y-4">
        {header}
        <div>
          <p className="text-sm text-gray-400">{t('preference.cannotHaveLabel')}</p>
          <p className="text-gray-500 text-xs mb-2">{t('preference.cannotHaveHint')}</p>
          <NamePicker
            items={pickable(recipeIngredients)}
            chosenIds={cannotHaveIngredients}
            onChange={setCannotHaveIngredients}
            max={MAX_PICKED_NAMES}
            searchPlaceholder={t('preference.steps.ingredients.search')}
            fullMessage={t('preference.pickedAll')}
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-2">{t('preference.cannotHaveOtherLabel')}</label>
          <input
            type="text"
            value={cannotHave}
            onChange={(e) => setCannotHave(e.target.value)}
            placeholder={t('preference.cannotHavePlaceholder')}
            maxLength={200}
            className="input-field text-sm"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-2">{t('preference.noteLabel')}</label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('preference.notePlaceholder')}
            rows={3}
            maxLength={300}
            className="input-field resize-none text-sm"
          />
        </div>
        <TurnstileCheck key={failedSubmissions} action="cocktail-preference" onToken={setTurnstileToken} />
        {error && <p className="text-red-400 text-xs">{error}</p>}
        <div className="flex gap-3">
          {backButton}
          <button type="submit" disabled={createPreference.isPending} className="flex-1 btn-gold py-2.5 text-sm">
            {createPreference.isPending ? t('preference.sending') : t('preference.submit')}
          </button>
        </div>
      </form>
    )
  }

  return (
    <div className="card p-4 space-y-4">
      {header}
      {isQuestion(step) && (
        <>
          <p className="text-gray-400 text-xs">{t('preference.multiHint')}</p>
          <MultiChoiceButtons
            options={QUESTIONS[step].map((choice) => ({
              value: choice,
              label: t(stepKey(step) + '.options.' + choice),
            }))}
            values={answers[step] ?? []}
            onChange={(picked) => setAnswers({ ...answers, [step]: picked })}
          />
        </>
      )}
      {step === 'cocktails' && (
        <>
          <p className="text-gray-400 text-xs">{t('preference.steps.cocktails.hint')}</p>
          <NamePicker
            items={cocktails}
            chosenIds={wantedRecipes}
            onChange={setWantedRecipes}
            max={MAX_PICKED_NAMES}
            searchPlaceholder={t('preference.steps.cocktails.search')}
            fullMessage={t('preference.pickedAll')}
          />
        </>
      )}
      {step === 'ingredients' && (
        <>
          <p className="text-gray-400 text-xs">{t('preference.steps.ingredients.hint')}</p>
          <NamePicker
            items={pickable(ingredients)}
            chosenIds={likedIngredients}
            onChange={setLikedIngredients}
            max={MAX_PICKED_NAMES}
            searchPlaceholder={t('preference.steps.ingredients.search')}
            fullMessage={t('preference.pickedAll')}
          />
        </>
      )}
      <div className="flex gap-3">
        {backButton}
        <button type="button" onClick={() => setStepIndex(stepIndex + 1)} className="flex-1 btn-gold py-2.5 text-sm">
          {t('preference.next')}
        </button>
      </div>
    </div>
  )
}
