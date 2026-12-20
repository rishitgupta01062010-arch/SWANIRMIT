import { RECIPES, ingredientLabel, recipeAvailability, type Recipe } from './wellness-engine';

/**
 * Display helpers for the preparation library.
 *
 * Categories are derived from the existing recipe data, so no safety rule
 * changes. Search is local and deterministic, and favourites live only in
 * this browser or device.
 */

export const PREPARATION_CATEGORIES = [
  'All',
  'Sore throat',
  'Cough',
  'Cold & congestion',
  'Digestion',
  'Sleep & wind-down',
  'Body comfort',
  'Everyday hydration',
] as const;

export type PreparationCategory = (typeof PREPARATION_CATEGORIES)[number];

export function categoryForRecipe(recipe: Recipe): Exclude<PreparationCategory, 'All'> {
  if (recipe.id === 'hydration-comfort' || recipe.supports.includes('*')) return 'Everyday hydration';
  if (recipe.id === 'warm-foot-soak' || recipe.id === 'plain-warm-milk' || recipe.id === 'honey-warm-milk') return 'Sleep & wind-down';
  if (recipe.id === 'warm-compress-comfort') return 'Body comfort';
  const supports = recipe.supports;
  if (supports.includes('Sore throat')) return 'Sore throat';
  if (supports.includes('Cough')) return 'Cough';
  if (supports.some((item) => ['Sneezing', 'Mild cold symptoms', 'Nasal discomfort'].includes(item))) return 'Cold & congestion';
  if (supports.some((item) => ['Mild digestive discomfort', 'Bloating', 'Indigestion', 'Mild nausea', 'Appetite-related discomfort'].includes(item))) return 'Digestion';
  if (supports.some((item) => ['Sleep difficulty', 'Fatigue'].includes(item))) return 'Sleep & wind-down';
  if (supports.some((item) => ['Muscle cramps', 'Back pain', 'General body discomfort'].includes(item))) return 'Body comfort';
  return 'Body comfort';
}

export function preparationSearchText(recipe: Recipe) {
  return [
    recipe.title,
    recipe.mayHelp,
    recipe.traditional,
    categoryForRecipe(recipe),
    ...recipe.supports,
    ...recipe.ingredients.map((item) => ingredientLabel(item)),
  ]
    .join(' ')
    .toLowerCase();
}

export function filterPreparations(options: {
  query: string;
  category: PreparationCategory;
  favouritesOnly: boolean;
  favourites: string[];
}) {
  const query = options.query.trim().toLowerCase();
  return RECIPES.filter((recipe) => {
    if (options.category !== 'All' && categoryForRecipe(recipe) !== options.category) return false;
    if (options.favouritesOnly && !options.favourites.includes(recipe.id)) return false;
    if (query && !preparationSearchText(recipe).includes(query)) return false;
    return true;
  });
}

export function preparationAvailability(recipe: Recipe, inventory: string[]) {
  return recipeAvailability(recipe, inventory);
}
