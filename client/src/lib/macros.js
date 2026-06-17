// Macro math + display constants for the Nutrition timeline. The canonical list of
// "what the four macros are" lives in nutrients.js (which mirrors the server), so
// everything here derives from it — one source of truth, no parallel macro arrays.
import { MACROS } from '../nutrients.js'

// The example plan is fixed, so the daily target is a hard constant.
export const TARGET = { calories: 2000, protein: 120, carbs: 240, fats: 60 }

// Ordered macro descriptors ({ key, label, unit }) and just their keys.
export const MACRO_BARS = MACROS
export const MACRO_KEYS = MACROS.map((m) => m.key)

const MACRO_FMT = {
  calories: (v) => `${v} kcal`,
  protein: (v) => `${v}g P`,
  carbs: (v) => `${v}g C`,
  fats: (v) => `${v}g F`,
}
export const MACRO_SUFFIX = { calories: 'kcal', protein: 'g P', carbs: 'g C', fats: 'g F' }

// A signed macro string for deltas, e.g. "+12g C" / "-5 kcal".
export const signed = (key, v) => `${v > 0 ? '+' : ''}${MACRO_FMT[key](v)}`

// Round + thousands-separate a macro value for display.
export const fmt = (n) => Math.round(n).toLocaleString()

export const emptyMacros = () => ({ calories: 0, protein: 0, carbs: 0, fats: 0 })

// A block's planned (base) macros.
export const baseMacros = (b) => ({ calories: b.calories, protein: b.protein, carbs: b.carbs, fats: b.fats })

// An ingredient's macros at the amount actually eaten — linear in quantity.
export function ingredientActual(ing) {
  const f = ing.baseQty ? ing.actualQty / ing.baseQty : 0
  return Object.fromEntries(MACRO_KEYS.map((m) => [m, ing[m] * f]))
}

// A meal's actual macros: summed from its ingredients (when structured), else its
// own block macros.
export function mealActual(b) {
  if (b.ingredients?.length) {
    return b.ingredients.reduce((acc, ing) => {
      const a = ingredientActual(ing)
      for (const m of MACRO_KEYS) acc[m] += a[m]
      return acc
    }, emptyMacros())
  }
  return baseMacros(b)
}

// Consumed = sum of every checked block's ACTUAL (ingredient-adjusted) macros.
export function sumConsumed(blocks) {
  return blocks.reduce((acc, b) => {
    if (b.completed) {
      const a = mealActual(b)
      for (const k of MACRO_KEYS) acc[k] += a[k]
    }
    return acc
  }, emptyMacros())
}
