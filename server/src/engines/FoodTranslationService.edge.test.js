import { test } from 'node:test'
import assert from 'node:assert/strict'
import { translateFood } from './FoodTranslationService.js'
import { NUTRIENTS } from '../nutrients.js'

const jsonResponse = (body, status = 200) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) })

test('translateFood: missing nutrient fields default to 0 (no NaN)', async () => {
  const fetchFn = () => jsonResponse({ foods: [{ food_name: 'mystery', nf_calories: 200 }] })
  const [it] = await translateFood('mystery food', fetchFn)
  assert.equal(it.calories, 200)
  assert.equal(it.protein, 0)
  assert.ok(NUTRIENTS.every((n) => Number.isFinite(it[n])))
})

test('translateFood: empty foods array returns an empty item list', async () => {
  const fetchFn = () => jsonResponse({ foods: [] })
  const items = await translateFood('', fetchFn)
  assert.deepEqual(items, [])
})

test('translateFood: Edamam fallback handles missing totalNutrients', async () => {
  const fetchFn = (url) => {
    if (url.includes('nutritionix')) return Promise.reject(new Error('down'))
    return jsonResponse({}) // no totalNutrients key
  }
  const [it] = await translateFood('banana', fetchFn)
  assert.equal(it.foodName, 'banana')
  assert.ok(NUTRIENTS.every((n) => it[n] === 0))
})

test('translateFood: AbortError on Nutritionix routes to Edamam', async () => {
  const fetchFn = (url) => {
    if (url.includes('nutritionix')) {
      const err = new Error('aborted')
      err.name = 'AbortError'
      return Promise.reject(err)
    }
    return jsonResponse({
      totalNutrients: {
        ENERC_KCAL: { quantity: 100 },
        PROCNT: { quantity: 5 },
        CHOCDF: { quantity: 20 },
        FAT: { quantity: 2 },
      },
    })
  }
  const [it] = await translateFood('apple', fetchFn)
  assert.equal(it.calories, 100)
  assert.equal(it.carbs, 20)
})
