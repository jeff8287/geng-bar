// The kinds of guest the form tells apart. A guest picks one first, and it decides what the form asks.
export type Level = 'beginner' | 'regular' | 'expert'
export const LEVELS: Level[] = ['beginner', 'regular', 'expert']

// The questions with fixed choices, and their choices in the order the form shows them. A guest can
// pick any number of choices for each. Titles and labels are under "preference.questions" in the i18n
// files. The database stores picks as { "<question>": ["<choice>", ...] } without knowing these lists,
// so new questions and choices need no database change.
export const QUESTIONS = {
  usual: [
    'beer', 'soju', 'wine', 'highball', 'makgeolli', 'sake', 'whisky', 'coffee', 'tea', 'juice', 'soda', 'rarely',
  ],
  fizz: ['sparkling', 'still'],
  strength: ['none', 'light', 'medium', 'strong'],
  tastes: [
    'sweet', 'sour', 'bitter', 'fruity', 'refreshing', 'creamy', 'herbal', 'spicy', 'coffee', 'nutty', 'smoky',
    'tea', 'dry', 'boozy',
  ],
  bases: [
    'gin', 'vodka', 'rum', 'tequila', 'mezcal', 'bourbon', 'scotch', 'peated', 'brandy', 'amaro', 'vermouth',
    'liqueur', 'korean',
  ],
  styles: ['sour', 'stirred', 'highball', 'bitter', 'tropical', 'creamy', 'spritz', 'hot', 'classic', 'twist'],
  avoid: [
    'gin', 'vodka', 'rum', 'tequila', 'whisky', 'brandy', 'sweet', 'sour', 'bitter', 'herbal', 'smoky', 'dairy',
    'egg', 'caffeine', 'fizz',
  ],
} satisfies Record<string, string[]>

export type QuestionId = keyof typeof QUESTIONS
export const QUESTION_IDS = Object.keys(QUESTIONS) as QuestionId[]

// One screen of the form: a question with fixed choices, a search of the menu's cocktails, a search of
// the bar's ingredients, or the closing screen with the free-text fields.
export type Step = QuestionId | 'cocktails' | 'ingredients' | 'finish'

export function isQuestion(step: Step): step is QuestionId {
  return step in QUESTIONS
}

// What the form asks each kind of guest, the way a bartender would. Someone new to cocktails gets
// everyday questions: what they usually drink, fizzy or not, how strong, which tastes. Someone who
// knows cocktails is asked straight away for the cocktails and ingredients they like.
export const STEPS: Record<Level, Step[]> = {
  beginner: ['usual', 'fizz', 'strength', 'tastes', 'avoid', 'cocktails', 'finish'],
  regular: ['fizz', 'strength', 'tastes', 'bases', 'avoid', 'cocktails', 'finish'],
  expert: ['cocktails', 'bases', 'ingredients', 'styles', 'avoid', 'finish'],
}

// How many cocktails, and how many ingredients, a guest can pick by name.
export const MAX_PICKED_NAMES = 10
