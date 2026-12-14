import { describe, it, expect } from 'vitest'
import { describeCocktails } from '../cocktailFacts'
import { recommendCocktails, type GuestTaste } from '../recommend'
import type { CocktailListItem, Ingredient, RecipeIngredient } from '../../types'

const INGREDIENT_ROWS: [name: string, category: string][] = [
  ['Guam gin', 'Spirits'], ['bourbon', 'Spirits'], ['vodka', 'Spirits'], ['Campari', 'Liqueurs'],
  ['Sweet Vermouth', 'Liqueurs'], ['Kahlua', 'Liqueurs'], ['Lime Juice', 'Juices'], ['Tonic Water', 'Juices'],
  ['Ginger Beer', 'Juices'], ['Simple Syrup', 'Syrups'], ['Cream', 'Other'], ['Angostura Bitters', 'Bitters'],
]
const ingredients: Ingredient[] = INGREDIENT_ROWS.map(([name, category], index) => ({
  id: index + 1, name, category, status: 'in_stock', created_at: '', updated_at: '',
}))
const ingredientId = (name: string) => ingredients.find((ingredient) => ingredient.name === name)!.id

// Each recipe: name, menu category, and its ingredient lines as [ingredient, amount, unit].
const RECIPES: [name: string, category: string, lines: [string, string | null, string | null][]][] = [
  ['GIMLET', 'complex', [['Guam gin', '2', 'oz'], ['Lime Juice', '3/4', 'oz'], ['Simple Syrup', '3/4', 'oz']]],
  ['NEGRONI', 'complex', [['Guam gin', '1', 'oz'], ['Campari', '1', 'oz'], ['Sweet Vermouth', '1', 'oz']]],
  ['BOULEVARDIER', 'complex', [['bourbon', '1 1/2', 'oz'], ['Campari', '1', 'oz'], ['Sweet Vermouth', '1', 'oz']]],
  ['OLD PAL', 'complex', [['bourbon', '1', 'oz'], ['Campari', '1', 'oz'], ['Sweet Vermouth', '1', 'oz']]],
  ['ROSITA', 'complex', [['Guam gin', '1 1/2', 'oz'], ['Campari', '1/2', 'oz'], ['Sweet Vermouth', '1', 'oz']]],
  ['GIN & TONIC', 'refreshing', [['Guam gin', '2', 'oz'], ['Tonic Water', null, null]]],
  ['MOSCOW MULE', 'refreshing', [['vodka', '2', 'oz'], ['Lime Juice', '1/2', 'oz'], ['Ginger Beer', '4', 'oz']]],
  ['OLD FASHIONED', 'complex', [['bourbon', '2', 'oz'], ['Simple Syrup', '1/4', 'oz'], ['Angostura Bitters', '2', 'dashes']]],
  ['WHITE RUSSIAN', 'sweet', [['vodka', '2', 'oz'], ['Kahlua', '1', 'oz'], ['Cream', '1', 'oz']]],
  ['MYSTERY SHOT', 'shots', []],
]
const cocktails: CocktailListItem[] = RECIPES.map(([name, category], index) => ({
  id: index + 1, name, category, is_available: name !== 'OLD PAL',
}))
const recipeIngredients: RecipeIngredient[] = RECIPES.flatMap(([, , lines], index) =>
  lines.map(([name, amount, unit]) => ({ recipe_id: index + 1, ingredient_id: ingredientId(name), amount, unit }))
)
const cocktailId = (name: string) => cocktails.find((cocktail) => cocktail.name === name)!.id

const menu = describeCocktails(cocktails, ingredients, recipeIngredients)
const tagsOf = (name: string) => [...menu.find((facts) => facts.cocktail.name === name)!.tags]
const guest = (taste: Partial<GuestTaste>): GuestTaste => ({
  level: 'regular', answers: {}, wanted_recipes: [], liked_ingredients: [], cannot_have_ingredients: [], ...taste,
})
const suggested = (taste: Partial<GuestTaste>) => recommendCocktails(menu, guest(taste)).map((r) => r.cocktail.name)

describe('describeCocktails', () => {
  it('tells a light highball, a sour and a stirred drink apart', () => {
    expect(tagsOf('GIN & TONIC')).toEqual(expect.arrayContaining(
      ['fizz:sparkling', 'strength:light', 'tastes:refreshing', 'bases:gin', 'styles:highball', 'avoid:fizz']))
    expect(tagsOf('GIMLET')).toEqual(expect.arrayContaining(
      ['fizz:still', 'strength:medium', 'tastes:sour', 'styles:sour', 'avoid:sour']))
    expect(tagsOf('NEGRONI')).toEqual(expect.arrayContaining(
      ['strength:strong', 'tastes:bitter', 'bases:amaro', 'bases:vermouth', 'styles:stirred', 'avoid:bitter']))
  })

  it('does not call a drink sweet for a dash of syrup, or dry when vermouth sweetens it', () => {
    expect(tagsOf('OLD FASHIONED')).not.toContain('tastes:sweet')
    expect(tagsOf('NEGRONI')).not.toContain('tastes:dry')
    expect(tagsOf('WHITE RUSSIAN')).toEqual(expect.arrayContaining(['tastes:sweet', 'tastes:creamy', 'avoid:dairy', 'avoid:caffeine']))
  })

  it('knows nothing about a recipe without ingredients', () => {
    expect(tagsOf('MYSTERY SHOT')).toEqual([])
  })

  it('tells bourbon, scotch and peated whisky apart, and lets plain whisky stand for bourbon or scotch', () => {
    const whiskies: Ingredient[] = ['bourbon', 'Rye Whiskey', 'scotch whisky', 'peated whisky', 'whisky'].map(
      (name, index) => ({ id: index + 1, name, category: 'Spirits', status: 'in_stock', created_at: '', updated_at: '' })
    )
    // One cocktail per whisky, each a single pour of it.
    const pours = describeCocktails(
      whiskies.map((whisky) => ({ id: whisky.id, name: whisky.name, category: 'complex', is_available: true })),
      whiskies,
      whiskies.map((whisky) => ({ recipe_id: whisky.id, ingredient_id: whisky.id, amount: '2', unit: 'oz' })),
    )
    const whiskyBases = (name: string) =>
      [...pours.find((facts) => facts.cocktail.name === name)!.tags].filter((tag) => tag.startsWith('bases:')).sort()

    expect(whiskyBases('bourbon')).toEqual(['bases:bourbon'])
    expect(whiskyBases('Rye Whiskey')).toEqual(['bases:bourbon'])
    expect(whiskyBases('scotch whisky')).toEqual(['bases:scotch'])
    expect(whiskyBases('peated whisky')).toEqual(['bases:peated', 'bases:scotch'])
    expect(whiskyBases('whisky')).toEqual(['bases:bourbon', 'bases:scotch'])
    expect(pours.every((facts) => facts.tags.has('avoid:whisky'))).toBe(true)
  })
})

describe('recommendCocktails', () => {
  it('suggests what fits the picks, best fit first, with the reasons', () => {
    const [first, second] = recommendCocktails(menu, guest({
      answers: { fizz: ['sparkling'], strength: ['light'], bases: ['gin'] },
    }))
    expect(first.cocktail.name).toBe('GIN & TONIC')
    expect(first.matchedTags).toEqual(['strength:light', 'bases:gin', 'fizz:sparkling'])
    expect(second.cocktail.name).toBe('MOSCOW MULE')
  })

  it('never suggests what the guest avoids, and leaves out what the guest picked', () => {
    expect(suggested({ answers: { bases: ['gin'], avoid: ['bitter'] } })).toEqual(['GIMLET', 'GIN & TONIC'])
    expect(suggested({ answers: { bases: ['gin'] }, wanted_recipes: [cocktailId('GIMLET')] })).not.toContain('GIMLET')
  })

  it('never suggests a cocktail with an ingredient the guest cannot have', () => {
    expect(suggested({ answers: { bases: ['gin'] }, cannot_have_ingredients: [ingredientId('Lime Juice')] }))
      .not.toContain('GIMLET')
    expect(suggested({ answers: { bases: ['vodka'] }, cannot_have_ingredients: [ingredientId('Cream')] }))
      .toEqual(['MOSCOW MULE'])
  })

  it('suggests nothing to a guest who wants no alcohol, or who said nothing', () => {
    expect(suggested({ answers: { strength: ['none'], tastes: ['sweet'] } })).toEqual([])
    expect(suggested({})).toEqual([])
  })

  it('reads what a newcomer usually drinks as a hint, and keeps strong drinks away from them', () => {
    expect(suggested({ level: 'beginner', answers: { usual: ['beer'] } })).toEqual(['GIN & TONIC', 'MOSCOW MULE'])
    expect(recommendCocktails(menu, guest({ level: 'beginner', answers: { bases: ['bourbon'] } }))[0].score).toBe(1)
  })

  it('suggests only one of two cocktails that are nearly the same drink', () => {
    // The Boulevardier and the Old Pal are both bourbon, Campari and sweet vermouth here.
    expect(suggested({ answers: { bases: ['bourbon'] } })).toEqual(['BOULEVARDIER', 'OLD FASHIONED'])
  })

  it('favors cocktails with a liked ingredient and ones like a picked cocktail, a few per favorite', () => {
    const recommendations = recommendCocktails(menu, guest({
      level: 'expert', wanted_recipes: [cocktailId('NEGRONI')], liked_ingredients: [ingredientId('Campari')],
    }))
    // Three cocktails resemble the Negroni; only the two closest are kept, the makeable one first.
    expect(recommendations.map((r) => r.cocktail.name)).toEqual(['ROSITA', 'BOULEVARDIER'])
    expect(recommendations[0].similarTo?.name).toBe('NEGRONI')
    expect(recommendations[0].likedIngredientIds).toEqual([ingredientId('Campari')])
  })
})
