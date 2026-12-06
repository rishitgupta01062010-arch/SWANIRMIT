import { INGREDIENTS, type IngredientCategory } from './ingredient-library';

/** The ingredients the app can match. Labels and icons come from the library. */
export const KITCHEN_INGREDIENTS = INGREDIENTS.map((ingredient) => ({
  name: ingredient.id,
  label: ingredient.label,
  icon: ingredient.icon,
  category: ingredient.category,
}));

export const DEFAULT_INVENTORY = KITCHEN_INGREDIENTS.map((item) => item.name);

export type KitchenIngredientSummary = (typeof KITCHEN_INGREDIENTS)[number];

export function ingredientsByCategory(category: IngredientCategory) {
  return KITCHEN_INGREDIENTS.filter((item) => item.category === category);
}
