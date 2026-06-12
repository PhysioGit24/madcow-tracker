// Mirrors server/src/nutrients.js — the nutrients the UI displays.

export const MACROS = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fats', label: 'Fats', unit: 'g' },
]

export const MICROS = [
  { key: 'fiber', label: 'Fiber', unit: 'g' },
  { key: 'sugars', label: 'Sugars', unit: 'g' },
  { key: 'saturatedFat', label: 'Saturated fat', unit: 'g' },
  { key: 'sodium', label: 'Sodium', unit: 'mg' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg' },
  { key: 'potassium', label: 'Potassium', unit: 'mg' },
]

export const MEAL_TYPES = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snack' },
]

export const round = (n) => Math.round((n ?? 0) * 10) / 10

// Sum a list of food items across every nutrient key.
export function sumItems(items) {
  const keys = [...MACROS, ...MICROS].map((n) => n.key)
  return items.reduce((acc, it) => {
    for (const k of keys) acc[k] = (acc[k] ?? 0) + (it[k] ?? 0)
    return acc
  }, Object.fromEntries(keys.map((k) => [k, 0])))
}

// Default meal based on time of day, so the picker starts somewhere sensible.
export function defaultMealType(date = new Date()) {
  const h = date.getHours()
  if (h < 11) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snack'
}
