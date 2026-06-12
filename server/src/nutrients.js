// Single source of truth for the nutrients the app tracks.
// Macros drive the daily budget/alerts; micros are tracked as totals only.

export const MACROS = ['calories', 'protein', 'carbs', 'fats']
export const MICROS = ['fiber', 'sugars', 'saturatedFat', 'sodium', 'cholesterol', 'potassium']
export const NUTRIENTS = [...MACROS, ...MICROS]

// JS (camelCase) field → food_items column (snake_case). Most are identical.
export const NUTRIENT_COLUMNS = {
  calories: 'calories',
  protein: 'protein',
  carbs: 'carbs',
  fats: 'fats',
  fiber: 'fiber',
  sugars: 'sugars',
  saturatedFat: 'saturated_fat',
  sodium: 'sodium',
  cholesterol: 'cholesterol',
  potassium: 'potassium',
}

// Units shown in the UI for each nutrient.
export const NUTRIENT_UNITS = {
  calories: 'kcal',
  protein: 'g',
  carbs: 'g',
  fats: 'g',
  fiber: 'g',
  sugars: 'g',
  saturatedFat: 'g',
  sodium: 'mg',
  cholesterol: 'mg',
  potassium: 'mg',
}
