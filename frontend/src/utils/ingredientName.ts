// What guests call an ingredient: its Korean name while the app is in Korean, when it has one, and its
// name otherwise.
export function ingredientName(ingredient: { name: string; name_ko?: string | null }, language: string): string {
  return language.startsWith('ko') && ingredient.name_ko ? ingredient.name_ko : ingredient.name
}
