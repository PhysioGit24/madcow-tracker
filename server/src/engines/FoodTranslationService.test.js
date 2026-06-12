import { test } from 'node:test'
import assert from 'node:assert/strict'
import { translateFood } from './FoodTranslationService.js'

function makeJsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })
}

const NUTRITIONIX_RESPONSE = {
  foods: [
    {
      food_name: 'beef burger',
      serving_qty: 250,
      serving_unit: 'g',
      nf_calories: 500,
      nf_protein: 40,
      nf_total_carbohydrate: 30,
      nf_total_fat: 20,
      nf_dietary_fiber: 2,
      nf_sugars: 6,
      nf_saturated_fat: 8,
      nf_sodium: 700,
      nf_cholesterol: 90,
      nf_potassium: 400,
    },
  ],
}

const EDAMAM_RESPONSE = {
  totalNutrients: {
    ENERC_KCAL: { quantity: 450 },
    PROCNT: { quantity: 35 },
    CHOCDF: { quantity: 25 },
    FAT: { quantity: 18 },
    FIBTG: { quantity: 3 },
    NA: { quantity: 500 },
  },
}

// --- Nutritionix primary path ---

test('translateFood: returns a per-item breakdown with macros + micros', async () => {
  const mockFetch = () => makeJsonResponse(NUTRITIONIX_RESPONSE)
  const items = await translateFood('250g beef burger', mockFetch)

  assert.equal(items.length, 1)
  const it = items[0]
  assert.equal(it.foodName, 'beef burger')
  assert.equal(it.quantity, 250)
  assert.equal(it.unit, 'g')
  assert.equal(it.calories, 500)
  assert.equal(it.protein, 40)
  assert.equal(it.fiber, 2)
  assert.equal(it.sodium, 700)
  assert.equal(it.potassium, 400)
})

test('translateFood: returns one item per parsed food (not aggregated)', async () => {
  const mockFetch = () =>
    makeJsonResponse({
      foods: [
        { food_name: 'chicken', nf_calories: 200, nf_protein: 10 },
        { food_name: 'rice', nf_calories: 150, nf_total_carbohydrate: 30 },
      ],
    })

  const items = await translateFood('chicken and rice', mockFetch)
  assert.equal(items.length, 2)
  assert.equal(items[0].foodName, 'chicken')
  assert.equal(items[1].carbs, 30)
})

test('translateFood: missing nutrient fields default to 0', async () => {
  const mockFetch = () => makeJsonResponse({ foods: [{ food_name: 'water' }] })
  const [it] = await translateFood('water', mockFetch)
  assert.equal(it.calories, 0)
  assert.equal(it.cholesterol, 0)
  assert.equal(it.quantity, null)
})

// --- Edamam fallback path ---

test('translateFood: falls back to Edamam (single aggregated item) on non-OK', async () => {
  let callCount = 0
  const mockFetch = (url) => {
    callCount++
    if (url.includes('nutritionix')) return makeJsonResponse({}, 500)
    return makeJsonResponse(EDAMAM_RESPONSE)
  }

  const items = await translateFood('2 eggs', mockFetch)
  assert.equal(callCount, 2)
  assert.equal(items.length, 1)
  assert.equal(items[0].calories, 450)
  assert.equal(items[0].fiber, 3)
  assert.equal(items[0].sodium, 500)
})

test('translateFood: falls back to Edamam when Nutritionix throws', async () => {
  const mockFetch = (url) => {
    if (url.includes('nutritionix')) return Promise.reject(new Error('network error'))
    return makeJsonResponse(EDAMAM_RESPONSE)
  }

  const [it] = await translateFood('banana', mockFetch)
  assert.equal(it.calories, 450)
  assert.equal(it.fats, 18)
})

// --- Error propagation ---

test('translateFood: throws when both APIs fail', async () => {
  const mockFetch = () => Promise.reject(new Error('all down'))
  await assert.rejects(() => translateFood('pizza', mockFetch), /all down/)
})
