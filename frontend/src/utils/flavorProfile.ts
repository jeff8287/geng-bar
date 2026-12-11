import type { FlavorProfile, Ingredient } from '../types'

type Flavor = keyof FlavorProfile

// What marks an ingredient as adding a flavor: its category, its whole name, or a part of its name.
// These are the lists the menu's first import used (backend/app/services/cocktail_service.py), so new
// cocktails get profiles on the same scale as the existing ones.
const FLAVOR_SIGNS: Record<Flavor, { categories: string[]; names: string[]; nameParts: string[] }> = {
  boozy: {
    categories: ['spirit', 'spirits', 'whiskey', 'whisky', 'vodka', 'gin', 'rum', 'tequila', 'brandy'],
    // Whole names only: "gin" must not match "ginger ale".
    names: [
      'vodka', 'gin', 'rum', 'whisky', 'whiskey', 'tequila', 'brandy', 'bourbon', 'mezcal',
      'rye whiskey', 'rye', 'white rum', 'dark rum', 'gold rum', 'coconut rum', 'spiced rum',
      'islay whisky', 'earl grey infused gin', 'french black tea infused gin',
    ],
    nameParts: [],
  },
  sweet: {
    categories: ['syrup', 'syrups', 'liqueur', 'liqueurs', 'cordial'],
    names: [],
    nameParts: [
      'kahlua', 'baileys', 'disaronno', 'cointreau', 'simple syrup', 'honey syrup', 'grenadine', 'sugar',
      'cream', 'milk', 'coconut cream', 'creme de banana', 'creme de cacao', 'creme de menthe',
      'creme de noyaux', 'orgeat syrup', 'falernum', 'galliano', 'frangelico', 'drambuie',
      'maraschino liqueur', 'grand marnier', 'passion fruit syrup', 'raspberry syrup',
      'peach schnapps', 'blue curacao', 'orange curacao', 'sweet vermouth', 'st germain',
      'limoncello', 'benedictine',
    ],
  },
  sour: {
    categories: ['citrus', 'juice', 'juices', 'lemon', 'lime', 'orange'],
    names: [],
    nameParts: ['lemon juice', 'lime juice', 'grapefruit juice', 'orange juice', 'lemon', 'lime', 'cranberry juice'],
  },
  bitter: {
    categories: ['bitters', 'bitter', 'amaro'],
    names: [],
    nameParts: ['campari', 'fernet', 'angostura', 'peychaud', 'averna', 'amaro', 'chartreuse', 'punt e mes', 'aperol'],
  },
  fruity: {
    categories: ['fruit', 'fruits', 'berry', 'berries', 'tropical'],
    names: [],
    nameParts: [
      'pineapple juice', 'orange juice', 'cranberry juice', 'grapefruit juice', 'passion fruit',
      'strawberry', 'cassis', 'cherry heering', 'creme de banana', 'grenadine',
    ],
  },
}

function addsFlavor(ingredient: Pick<Ingredient, 'name' | 'category'>, flavor: Flavor): boolean {
  const signs = FLAVOR_SIGNS[flavor]
  const name = ingredient.name.toLowerCase()
  return (
    signs.categories.includes(ingredient.category.toLowerCase()) ||
    signs.names.includes(name) ||
    signs.nameParts.some((part) => name.includes(part))
  )
}

// Estimates a cocktail's flavor profile from its ingredients. Each ingredient that adds a flavor is
// worth half a point, and a flavor tops out at 1.
export function estimateFlavorProfile(ingredients: Pick<Ingredient, 'name' | 'category'>[]): FlavorProfile {
  const score = (flavor: Flavor) =>
    Math.min(1, 0.5 * ingredients.filter((ingredient) => addsFlavor(ingredient, flavor)).length)
  return {
    boozy: score('boozy'),
    sweet: score('sweet'),
    sour: score('sour'),
    bitter: score('bitter'),
    fruity: score('fruity'),
  }
}
