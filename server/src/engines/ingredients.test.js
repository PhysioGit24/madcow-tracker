import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeMeal, timelineIngredients, actualMacros } from './ingredients.js'

const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fats']

test('normalizeMeal: ingredient macros sum exactly to the meal totals', () => {
  const ingredients = [
    { name: 'A', baseQty: 100, unit: 'g', est: { calories: 300, protein: 10, carbs: 50, fats: 5 } },
    { name: 'B', baseQty: 2.5, unit: 'cups', est: { calories: 200, protein: 15, carbs: 20, fats: 6.5 } },
  ]
  const totals = { calories: 520, protein: 24, carbs: 72, fats: 12 }
  const rows = normalizeMeal(ingredients, totals)
  for (const m of MACRO_KEYS) {
    const sum = rows.reduce((s, r) => s + r[m], 0)
    assert.ok(Math.abs(sum - totals[m]) < 1e-9, `${m} sums to ${sum}, expected ${totals[m]}`)
  }
})

test('normalizeMeal: a zero-sum macro stays zero on every ingredient', () => {
  const rows = normalizeMeal(
    [{ name: 'X', baseQty: 2, unit: '', est: { calories: 100, protein: 0.5, carbs: 24, fats: 0 } }],
    { calories: 95, protein: 1, carbs: 25, fats: 0 }
  )
  assert.equal(rows[0].fats, 0)
  // A single-ingredient meal receives exactly the meal totals for non-zero macros.
  assert.ok(Math.abs(rows[0].carbs - 25) < 1e-9)
})

test('timelineIngredients: every seeded meal sums to its known totals', () => {
  const expected = {
    '08:00': { calories: 480, protein: 28, carbs: 72, fats: 9 },
    '12:30': { calories: 560, protein: 32, carbs: 70, fats: 16 },
    '16:00': { calories: 95, protein: 0, carbs: 25, fats: 0 },
    '20:00': { calories: 640, protein: 40, carbs: 52, fats: 28 },
  }
  const meals = timelineIngredients()
  for (const [tb, totals] of Object.entries(expected)) {
    for (const m of MACRO_KEYS) {
      const sum = meals[tb].reduce((s, r) => s + r[m], 0)
      assert.ok(Math.abs(sum - totals[m]) < 1e-9, `${tb} ${m} sums to ${sum}`)
    }
  }
})

test('actualMacros: scales linearly with quantity (×0.75 of the base amount)', () => {
  const muesli = timelineIngredients()['08:00'].find((r) => r.name === 'Muesli')
  const at75pct = actualMacros(muesli, muesli.baseQty * 0.75)
  for (const m of MACRO_KEYS) {
    assert.ok(Math.abs(at75pct[m] - muesli[m] * 0.75) < 1e-9)
  }
  // Base amount returns the unchanged row macros.
  const atBase = actualMacros(muesli, muesli.baseQty)
  for (const m of MACRO_KEYS) assert.ok(Math.abs(atBase[m] - muesli[m]) < 1e-9)
})
