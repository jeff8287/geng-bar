import type { CocktailListItem, Preference } from '../types'
import type { CocktailFacts } from './cocktailFacts'

// The parts of a guest's answer the recommender reads.
export type GuestTaste = Pick<
  Preference,
  'level' | 'answers' | 'wanted_recipes' | 'liked_ingredients' | 'cannot_have_ingredients'
>

// One cocktail suggested for a guest, with why.
export interface Recommendation {
  cocktail: CocktailListItem
  score: number
  // The guest's picks this cocktail fits, strongest reason first, written "<question>:<choice>".
  matchedTags: string[]
  // The ingredients the guest said they like that are in this cocktail.
  likedIngredientIds: number[]
  // The cocktail the guest picked that this one resembles, when it resembles one.
  similarTo: CocktailListItem | null
}

// How much one matching pick counts, per question. A base spirit or a strength says more about what a
// guest will enjoy than one of many tastes.
const PICK_WEIGHTS: Record<string, number> = { fizz: 1, strength: 2, tastes: 1, bases: 2, styles: 1.5 }

// Questions where a cocktail fits exactly one choice. A guest who answered and did not pick the
// cocktail's choice loses as much as a match would have won.
const ONE_CHOICE_QUESTIONS = ['fizz', 'strength']

// What a pick suggests beyond itself. A guest new to cocktails says what they usually drink, and that
// hints at tastes they did not name; these are a bartender's guesses and count for less than a pick.
const HINTS: Record<string, string[]> = {
  'usual:beer': ['fizz:sparkling', 'tastes:refreshing', 'strength:light'],
  'usual:soju': ['tastes:dry', 'bases:vodka'],
  'usual:wine': ['bases:vermouth', 'styles:spritz', 'tastes:fruity'],
  'usual:highball': ['fizz:sparkling', 'styles:highball', 'bases:scotch'],
  'usual:makgeolli': ['tastes:creamy', 'tastes:sweet'],
  'usual:sake': ['tastes:dry'],
  'usual:whisky': ['bases:scotch', 'bases:bourbon'],
  'usual:coffee': ['tastes:coffee'],
  'usual:tea': ['tastes:tea'],
  'usual:juice': ['tastes:fruity', 'strength:light'],
  'usual:soda': ['fizz:sparkling', 'tastes:sweet'],
  'usual:rarely': ['strength:light'],
  // Few recipes call for peated whisky, so a guest who likes it also hears about scotch and smoky drinks.
  'bases:peated': ['bases:scotch', 'tastes:smoky'],
}
const HINT_WEIGHT = 0.5

const LIKED_INGREDIENT_WEIGHT = 3
const MAX_LIKED_INGREDIENTS_COUNTED = 2
const SIMILARITY_WEIGHT = 2
// Below this share of common tags, two cocktails are not called similar.
const MIN_SIMILARITY = 0.4
// How many suggestions may resemble the same picked cocktail, so one favorite does not fill the list
// with its variations.
const MAX_ALIKE_SUGGESTIONS = 2
// From this share of common tags up, two cocktails are nearly the same drink, such as a Gin Fizz and a
// Tom Collins. Only the better fit of the two is suggested.
const NEAR_DUPLICATE_SIMILARITY = 0.85
const STRONG_FOR_BEGINNER_PENALTY = 1

// The tags a guest would like a cocktail to have, with how much each counts.
function likedTags(guest: GuestTaste): Map<string, number> {
  const liked = new Map<string, number>()
  const picked = Object.entries(guest.answers).flatMap(([question, choices]) =>
    choices.map((choice) => question + ':' + choice)
  )
  for (const tag of picked.flatMap((pick) => HINTS[pick] ?? [])) liked.set(tag, HINT_WEIGHT)
  // A pick outweighs a hint at the same tag.
  for (const tag of picked) {
    const weight = PICK_WEIGHTS[tag.split(':')[0]]
    if (weight) liked.set(tag, weight)
  }
  return liked
}

// The tags that describe a cocktail's character, without the "avoid" markers.
function characterTags(facts: CocktailFacts): string[] {
  return [...facts.tags].filter((tag) => !tag.startsWith('avoid:'))
}

// The share of tags two cocktails have in common, from 0 (nothing) to 1 (the same tags).
function similarity(one: CocktailFacts, other: CocktailFacts): number {
  const tagsOfOne = characterTags(one)
  const tagsOfOther = new Set(characterTags(other))
  const common = tagsOfOne.filter((tag) => tagsOfOther.has(tag)).length
  const all = tagsOfOne.length + tagsOfOther.size - common
  return all === 0 ? 0 : common / all
}

function recommendationFor(facts: CocktailFacts, guest: GuestTaste, liked: Map<string, number>, picked: CocktailFacts[]): Recommendation {
  const matchedTags = [...liked.keys()]
    .filter((tag) => facts.tags.has(tag))
    .sort((one, other) => liked.get(other)! - liked.get(one)!)
  let score = matchedTags.reduce((total, tag) => total + liked.get(tag)!, 0)

  for (const question of ONE_CHOICE_QUESTIONS) {
    const guestPicks = guest.answers[question] ?? []
    const ownChoice = [...facts.tags].find((tag) => tag.startsWith(question + ':'))?.slice(question.length + 1)
    if (guestPicks.length > 0 && ownChoice && !guestPicks.includes(ownChoice)) score -= PICK_WEIGHTS[question]
  }
  // Someone new to cocktails who did not ask for strong drinks is better off without them.
  if (guest.level === 'beginner' && !guest.answers.strength?.length && facts.tags.has('strength:strong')) {
    score -= STRONG_FOR_BEGINNER_PENALTY
  }

  const likedIngredientIds = facts.ingredientIds.filter((id) => guest.liked_ingredients.includes(id))
  score += LIKED_INGREDIENT_WEIGHT * Math.min(likedIngredientIds.length, MAX_LIKED_INGREDIENTS_COUNTED)

  // The picked cocktail this one is most like.
  const closest = picked
    .map((pickedCocktail) => ({ pickedCocktail, share: similarity(facts, pickedCocktail) }))
    .sort((one, other) => other.share - one.share)[0]
  const resembles = closest !== undefined && closest.share >= MIN_SIMILARITY
  if (resembles) score += SIMILARITY_WEIGHT * closest.share

  return {
    cocktail: facts.cocktail,
    score,
    matchedTags,
    likedIngredientIds,
    similarTo: resembles ? closest.pickedCocktail.cocktail : null,
  }
}

// A cocktail that fits a guest, with what is known about it.
interface Fit {
  facts: CocktailFacts
  recommendation: Recommendation
}

// Takes the best fits while keeping the list varied: no cocktail that is nearly the same drink as one
// already taken, and only a few that resemble the same picked cocktail. The fits must be in order,
// best first.
function pickVaried(fits: Fit[], limit: number): Recommendation[] {
  const taken: Fit[] = []
  for (const fit of fits) {
    if (taken.length === limit) break
    const favorite = fit.recommendation.similarTo
    const alikeTaken = taken.filter((other) => favorite !== null && other.recommendation.similarTo === favorite).length
    const nearDuplicate = taken.some((other) => similarity(other.facts, fit.facts) >= NEAR_DUPLICATE_SIMILARITY)
    if (alikeTaken < MAX_ALIKE_SUGGESTIONS && !nearDuplicate) taken.push(fit)
  }
  return taken.map((fit) => fit.recommendation)
}

// Suggests cocktails for one guest from their preference answer, best fit first.
// - A cocktail with anything the guest avoids is never suggested.
// - Nor is a cocktail with an ingredient the guest cannot have, garnishes included.
// - Cocktails the guest picked themselves are left out: the guest already asked for those.
// - Of cocktails that are nearly the same drink, only the best fit is suggested.
// - A guest who picked "no alcohol" as the only strength gets no suggestions, because every cocktail
//   on the menu has alcohol.
// What the guest wrote they cannot have is not read. The host checks it against the suggestions.
export function recommendCocktails(menu: CocktailFacts[], guest: GuestTaste, limit = 5): Recommendation[] {
  const strengthPicks = guest.answers.strength ?? []
  if (strengthPicks.length === 1 && strengthPicks[0] === 'none') return []

  const avoidedTags = (guest.answers.avoid ?? []).map((choice) => 'avoid:' + choice)
  const cannotHave = (facts: CocktailFacts) =>
    facts.ingredientIds.some((id) => guest.cannot_have_ingredients.includes(id))
  const liked = likedTags(guest)
  const picked = menu.filter((facts) => guest.wanted_recipes.includes(facts.cocktail.id))

  const fits = menu
    .filter((facts) => !picked.includes(facts) && !avoidedTags.some((tag) => facts.tags.has(tag)) && !cannotHave(facts))
    .map((facts) => ({ facts, recommendation: recommendationFor(facts, guest, liked, picked) }))
    .filter(({ recommendation }) => recommendation.score > 0)
    .sort(
      ({ recommendation: one }, { recommendation: other }) =>
        other.score - one.score ||
        // Among equal fits, what the bar can make now comes first.
        Number(other.cocktail.is_available) - Number(one.cocktail.is_available) ||
        one.cocktail.name.localeCompare(other.cocktail.name)
    )
  return pickVaried(fits, limit)
}
