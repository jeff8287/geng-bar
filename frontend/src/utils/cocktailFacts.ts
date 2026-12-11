import type { CocktailListItem, Ingredient, RecipeIngredient } from '../types'

// What the recommender knows about one cocktail.
export interface CocktailFacts {
  cocktail: CocktailListItem
  ingredientIds: number[]
  // The preference-form choices this cocktail fits, written "<question>:<choice>" with the questions
  // and choices of components/preferences/questions.ts. An "avoid:<choice>" tag marks a cocktail that a
  // guest avoiding that choice should not get.
  tags: Set<string>
}

// Words in an ingredient's name that tell what it brings to a drink. Names are compared in lower case.
const NAME_SIGNS = {
  gin: /\bgin\b/,
  vodka: /vodka/,
  rum: /\brum\b/,
  tequila: /tequila/,
  mezcal: /mezcal/,
  bourbon: /bourbon|\brye\b/,
  whisky: /whisky|whiskey|scotch/,
  scotch: /scotch|peated|islay/,
  peated: /peated|islay/,
  brandy: /brandy|cognac/,
  amaro: /campari|aperol|fernet|averna|amaro|punt e mes|cynar/,
  vermouth: /vermouth|lillet/,
  sweetVermouth: /sweet vermouth/,
  fizzy: /club soda|soda water|tonic|coke|cola|ginger beer|ginger ale|prosecco|champagne|lemonade|\bbeer\b|energy drink/,
  softDrink: /tonic|coke|cola|ginger beer|ginger ale|lemonade|energy drink/,
  sparklingWine: /prosecco|champagne/,
  beer: /^beer$/,
  citrus: /lemon juice|lime juice|grapefruit juice/,
  fruit: /orange juice|pineapple juice|cranberry juice|grapefruit juice|cassis|cherry heering|creme de banana|peach schnapps|limoncello|curacao|grenadine|raspberry|passion fruit/,
  dairy: /^cream$|^milk$|baileys/,
  coconutCream: /coconut cream/,
  egg: /\begg\b/,
  caffeine: /espresso|coffee|cold brew|coke|cola|\btea\b|earl grey|kahlua|energy drink/,
  herbal: /mint|basil|chartreuse|absinthe|benedictine|fernet|menthe/,
  spicy: /ginger|tabasco|hot sauce|pepper|spiced|falernum/,
  coffee: /espresso|coffee|cold brew|kahlua|cacao|chocolate/,
  nutty: /disaronno|amaretto|frangelico|orgeat|noyaux/,
  smoky: /mezcal|peated|islay/,
  tea: /\btea\b|earl grey/,
  hotCoffee: /^coffee$/,
  // Liqueurs well below the usual liqueur strength.
  lowProof: /vermouth|lillet|aperol|baileys/,
} satisfies Record<string, RegExp>

type Sign = keyof typeof NAME_SIGNS

// One ingredient of a recipe with the amount that goes into the glass.
interface Part {
  name: string
  category: string
  ounces: number
}

// Amounts the recipes leave out: a spirit with no amount is a standard pour, and a fizzy mixer with no
// amount tops the glass up.
const STANDARD_POUR_OUNCES = 2
const TOP_UP_OUNCES = 4

// Reads a recipe amount such as "2", "3/4" or "1 1/2". An amount that is not a number counts as nothing.
function parseAmount(amount: string): number {
  const total = amount
    .trim()
    .split(/\s+/)
    .reduce((sum, piece) => {
      const [top, bottom] = piece.split('/').map(Number)
      return sum + (bottom ? top / bottom : top)
    }, 0)
  return Number.isFinite(total) ? total : 0
}

function ouncesOf(link: RecipeIngredient, name: string, category: string): number {
  if (link.amount && link.unit === 'oz') return parseAmount(link.amount)
  // Dashes, leaves and teaspoons are too little to change how strong or sweet a drink is.
  if (link.amount) return 0
  if (category === 'Spirits') return STANDARD_POUR_OUNCES
  if (NAME_SIGNS.fizzy.test(name)) return TOP_UP_OUNCES
  return 0
}

// The share of an ingredient that is alcohol, by typical strength of its kind.
function alcoholShare(part: Part): number {
  if (part.category === 'Spirits') return 0.4
  if (part.category === 'Liqueurs') return NAME_SIGNS.lowProof.test(part.name) ? 0.15 : 0.22
  if (NAME_SIGNS.sparklingWine.test(part.name)) return 0.12
  if (NAME_SIGNS.beer.test(part.name)) return 0.05
  return 0
}

function sum(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0)
}

// How strong the drink is in the glass, before ice melts into it. Null when the recipe has no amounts.
//   strong: mostly spirit, such as a Negroni or an Old Fashioned.
//   light: a single pour lengthened with a mixer, such as a Gin & Tonic.
//   medium: everything between, such as a sour.
function strengthOf(parts: Part[]): 'light' | 'medium' | 'strong' | null {
  const totalOunces = sum(parts.map((part) => part.ounces))
  if (totalOunces === 0) return null
  const alcoholOunces = sum(parts.map((part) => part.ounces * alcoholShare(part)))
  const alcoholFreeOunces = sum(parts.filter((part) => alcoholShare(part) === 0).map((part) => part.ounces))
  const proof = alcoholOunces / totalOunces
  if (proof >= 0.3 || (proof >= 0.25 && alcoholFreeOunces < 0.5)) return 'strong'
  if (proof < 0.15 && alcoholOunces <= 0.9) return 'light'
  return 'medium'
}

// Works out the tags of one cocktail from its category and its ingredients. A recipe without
// ingredients gets only what its category tells.
function tagsOf(cocktail: CocktailListItem, parts: Part[]): Set<string> {
  const has = (sign: Sign) => parts.some((part) => NAME_SIGNS[sign].test(part.name))
  const ouncesWhere = (matches: (part: Part) => boolean) => sum(parts.filter(matches).map((part) => part.ounces))
  const isSweetLiqueur = (part: Part) =>
    part.category === 'Liqueurs' && !NAME_SIGNS.amaro.test(part.name) && !NAME_SIGNS.vermouth.test(part.name)
  const isSweetener = (part: Part) => part.category === 'Syrups' || isSweetLiqueur(part)

  const strength = strengthOf(parts)
  const fizzy = has('fizzy')
  const sour = has('citrus')
  const bitter = has('amaro')
  const creamy = has('dairy') || has('coconutCream')
  const tropical = cocktail.category === 'tropical'
  // Sweet when the host filed it under sweet or tropical drinks, or when it has a real measure of syrup
  // or sweet liqueur and no citrus to balance it.
  const sweet =
    cocktail.category === 'sweet' || tropical || (ouncesWhere(isSweetener) >= 0.5 && !sour)
  const fruity = tropical || has('fruit')
  // Dry when nothing in the glass sweetens it. Sweet vermouth and amari are sweetened too.
  const dry =
    parts.length > 0 &&
    !parts.some(isSweetener) &&
    !has('sweetVermouth') &&
    !bitter &&
    !has('softDrink') &&
    !fruity &&
    !creamy
  const spritz = has('sparklingWine') && (has('amaro') || /spritz/i.test(cocktail.name))
  const whisky = has('bourbon') || has('whisky')
  // A recipe that says only "whisky" is made with whichever whisky the guest likes, so it fits bourbon
  // and scotch drinkers alike.
  const anyWhisky = parts.some(
    (part) =>
      NAME_SIGNS.whisky.test(part.name) && !NAME_SIGNS.bourbon.test(part.name) && !NAME_SIGNS.scotch.test(part.name)
  )
  const hasLiqueur = parts.some(isSweetLiqueur)

  // Each line is one tag and whether this cocktail has it.
  const tags: [string, boolean][] = [
    ['fizz:sparkling', fizzy],
    ['fizz:still', parts.length > 0 && !fizzy],
    ['strength:light', strength === 'light'],
    ['strength:medium', strength === 'medium'],
    ['strength:strong', strength === 'strong'],

    ['tastes:sweet', sweet],
    ['tastes:sour', sour],
    ['tastes:bitter', bitter],
    ['tastes:fruity', fruity],
    ['tastes:refreshing', cocktail.category === 'refreshing' || fizzy],
    ['tastes:creamy', creamy],
    ['tastes:herbal', has('herbal')],
    ['tastes:spicy', has('spicy')],
    ['tastes:coffee', has('coffee')],
    ['tastes:nutty', has('nutty')],
    ['tastes:smoky', has('smoky')],
    ['tastes:tea', has('tea')],
    ['tastes:dry', dry],
    ['tastes:boozy', strength === 'strong'],

    ['bases:gin', has('gin')],
    ['bases:vodka', has('vodka')],
    ['bases:rum', has('rum')],
    ['bases:tequila', has('tequila')],
    ['bases:mezcal', has('mezcal')],
    ['bases:bourbon', has('bourbon') || anyWhisky],
    ['bases:scotch', has('scotch') || anyWhisky],
    ['bases:peated', has('peated')],
    ['bases:brandy', has('brandy')],
    ['bases:amaro', bitter],
    ['bases:vermouth', has('vermouth')],
    ['bases:liqueur', hasLiqueur],

    ['styles:sour', sour && !fizzy && !creamy && !tropical],
    ['styles:stirred', strength === 'strong'],
    ['styles:highball', fizzy && !spritz],
    ['styles:bitter', bitter],
    ['styles:tropical', tropical],
    ['styles:creamy', creamy],
    ['styles:spritz', spritz],
    ['styles:hot', has('hotCoffee')],

    ['avoid:gin', has('gin')],
    ['avoid:vodka', has('vodka')],
    ['avoid:rum', has('rum')],
    ['avoid:tequila', has('tequila') || has('mezcal')],
    ['avoid:whisky', whisky],
    ['avoid:brandy', has('brandy')],
    ['avoid:sweet', sweet],
    ['avoid:sour', sour],
    ['avoid:bitter', bitter],
    ['avoid:herbal', has('herbal')],
    ['avoid:smoky', has('smoky')],
    ['avoid:dairy', has('dairy')],
    ['avoid:egg', has('egg')],
    ['avoid:caffeine', has('caffeine')],
    ['avoid:fizz', fizzy],
  ]
  return new Set(tags.filter(([, fits]) => fits).map(([tag]) => tag))
}

// Describes every cocktail of the menu for the recommender. A link whose ingredient is not in the
// list (deleted since the link was read) is left out.
export function describeCocktails(
  cocktails: CocktailListItem[],
  ingredients: Ingredient[],
  recipeIngredients: RecipeIngredient[],
): CocktailFacts[] {
  const ingredientsById = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient]))
  return cocktails.map((cocktail) => {
    const links = recipeIngredients.filter(
      (link) => link.recipe_id === cocktail.id && ingredientsById.has(link.ingredient_id)
    )
    const parts = links.map((link) => {
      const ingredient = ingredientsById.get(link.ingredient_id)!
      const name = ingredient.name.toLowerCase()
      return { name, category: ingredient.category, ounces: ouncesOf(link, name, ingredient.category) }
    })
    return { cocktail, ingredientIds: links.map((link) => link.ingredient_id), tags: tagsOf(cocktail, parts) }
  })
}
