import type { Spirit, Strength, Taste } from '../../types'

// The choices of the preference form, in the order the form shows them. The database accepts exactly
// these values (supabase/cocktail_preferences.sql). Their labels are under "preference" in the i18n files.
export const TASTES: Taste[] = ['refreshing', 'sweet', 'sour', 'bitter', 'fruity', 'creamy', 'boozy']
export const STRENGTHS: Strength[] = ['light', 'medium', 'strong']
export const SPIRITS: Spirit[] = ['gin', 'vodka', 'rum', 'tequila', 'whisky', 'brandy']

// How many cocktails a guest can ask for.
export const MAX_WANTED_COCKTAILS = 5
