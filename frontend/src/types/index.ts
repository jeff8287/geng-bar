// A row of the cocktail_menu view, as the menu grid needs it
export interface CocktailListItem {
  id: number
  name: string
  category?: string
  alcohol_level?: number
  flavor_profile?: FlavorProfile
  image_url?: string
  image_local_path?: string
  avg_rating?: number
  is_available: boolean
}

// A row of the cocktail_menu view with the recipe's ingredients
export interface CocktailDetail {
  id: number
  name: string
  description?: string
  instructions?: string
  source_url?: string
  source_site?: string
  category?: string
  glass_type?: string
  garnish?: string
  difficulty?: string
  alcohol_level?: number
  flavor_profile?: FlavorProfile
  image_url?: string
  image_local_path?: string
  // A trial recipe is still being tested; its reviews also ask whether to keep it on the menu.
  is_trial?: boolean
  is_available: boolean
  created_at: string
  updated_at: string
  ingredients: CocktailIngredientResponse[]
  avg_rating?: number
}

export interface CocktailIngredientResponse {
  ingredient_id: number
  ingredient_name?: string
  ingredient_name_ko?: string | null
  amount?: string
  unit?: string
  is_optional: boolean
}

// One ingredient line of a recipe, a row of cocktail_recipe_ingredients
export interface RecipeIngredient {
  recipe_id: number
  ingredient_id: number
  amount: string | null
  unit: string | null
  // Whether the cocktail can be made without it, as with a garnish
  is_optional?: boolean
}

export interface FlavorProfile {
  sweet: number
  sour: number
  bitter: number
  boozy: number
  fruity: number
}

// How a guest would change the drink next time: -1 less, 0 just right, 1 more
export type Adjustment = -1 | 0 | 1

// What a guest thinks should happen to a trial recipe
export type Verdict = 'keep' | 'revise' | 'drop'

// A guest's rating of a cocktail, a row of cocktail_tastings
export interface Review {
  id: string
  recipe_id: number
  // The party during which the guest left the review, when there was one
  event_id: number | null
  tasted_on: string
  nickname: string
  rating: number
  sweetness: Adjustment | null
  sourness: Adjustment | null
  strength: Adjustment | null
  comment: string
  verdict: Verdict | null
  created_at: string
}

// A review with the name of the cocktail it is about, for lists that span cocktails
export interface EventReview extends Review {
  recipe_name: string
}

export interface Ingredient {
  id: number
  name: string
  // The name in Korean, which guests see while the app is in Korean
  name_ko?: string | null
  category: string
  subcategory?: string | null
  status: 'in_stock' | 'low' | 'out_of_stock'
  created_at: string
  updated_at: string
}

// A bottle on the shelf counting as a kind of ingredient that recipes name, such as Tanqueray as gin
export interface IngredientKind {
  bottle_id: number
  kind_id: number
}

export interface AppSettings {
  filter_mode: 'strict' | 'flexible'
  updated_at: string
}

// A party at the bar, as a guest with its invitation link sees it.
// planned: the party is coming. open: guests can order. closed: the party is over.
export interface BarEvent {
  id: number
  name: string
  held_on: string
  status: 'planned' | 'open' | 'closed'
}

// A party as the host sees it, with the code that goes into the invitation link
export interface HostBarEvent extends BarEvent {
  code: string
}

export type OrderStatus = 'pending' | 'making' | 'done' | 'cancelled'

// A drink ordered at a party, as every guest of the party may see it
export interface Order {
  id: string
  recipe_id: number
  recipe_name: string
  nickname: string
  status: OrderStatus
  created_at: string
}

// An order as the host sees it, with the guest's note to the bartender
export interface HostOrder extends Order {
  note: string
}

// What a guest tells the host before a party, a row of cocktail_preferences. Only hosts can read these.
export interface Preference {
  id: string
  nickname: string
  // How well the guest knows cocktails, which decides the questions the form asks
  level: 'beginner' | 'regular' | 'expert'
  // The guest's picks per question with fixed choices (components/preferences/questions.ts)
  answers: Record<string, string[]>
  // Ids of the cocktails the guest likes or wants to drink
  wanted_recipes: number[]
  // Ids of the bar's ingredients the guest likes
  liked_ingredients: number[]
  // Ids of the bar's ingredients the guest cannot have, such as allergies
  cannot_have_ingredients: number[]
  // Anything else the guest cannot have, in the guest's words
  cannot_have: string
  // Anything else the guest wants the bartender to know
  note: string
  created_at: string
}

export interface User {
  nickname?: string
  username?: string
  isAdmin: boolean
}

export interface AuthState {
  token: string | null
  user: User | null
}

export interface MenuFilters {
  category?: string
  search?: string
  available_only?: boolean
  favorites_only?: boolean
}
