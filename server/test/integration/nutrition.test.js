import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer, getJson, sendJson } from './helpers.js'

const jsonResponse = (body, status = 200) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) })

// Deterministic upstream: a fixed 500kcal burger with some micros.
const stubFetch = () =>
  jsonResponse({
    foods: [
      { food_name: 'beef burger', serving_qty: 250, serving_unit: 'g', nf_calories: 500, nf_protein: 40, nf_total_carbohydrate: 30, nf_total_fat: 20, nf_dietary_fiber: 2, nf_sodium: 700 },
    ],
  })

test('nutrition lifecycle: parse → log meal → today budget + micro totals', async () => {
  const { base, close } = await startTestServer({ fetchFn: stubFetch })
  try {
    await sendJson(base, 'PUT', '/api/health/targets', { calories: 2000, protein: 150, carbs: 200, fats: 60 })

    // Parse (no persistence) → per-item breakdown
    const parsed = await sendJson(base, 'POST', '/api/food/parse', { rawInput: '250g beef burger' })
    assert.equal(parsed.status, 200)
    assert.equal(parsed.body.items[0].foodName, 'beef burger')
    assert.equal(parsed.body.items[0].calories, 500)

    // today still shows nothing consumed
    let today = await getJson(base, '/api/food/today')
    assert.equal(today.body.consumed.calories, 0)
    assert.deepEqual(today.body.meals, [])

    // Confirm + log as lunch
    const logged = await sendJson(base, 'POST', '/api/food/log', {
      mealType: 'lunch', rawInput: '250g beef burger', items: parsed.body.items,
    })
    assert.equal(logged.status, 201)

    // today reflects the meal, remaining macro budget, and micro totals
    today = await getJson(base, '/api/food/today')
    assert.equal(today.body.consumed.calories, 500)
    assert.equal(today.body.remaining.calories, 1500)
    assert.equal(today.body.remaining.protein, 110)
    assert.equal(today.body.micros.sodium, 700)
    assert.equal(today.body.meals.length, 1)
    assert.equal(today.body.meals[0].mealType, 'lunch')
    assert.equal(today.body.meals[0].items[0].foodName, 'beef burger')
    assert.deepEqual(today.body.alerts, [])
  } finally {
    await close()
  }
})

test('nutrition lifecycle: overshooting a macro raises an imbalance alert', async () => {
  const { base, close } = await startTestServer({ fetchFn: stubFetch })
  try {
    await sendJson(base, 'PUT', '/api/health/targets', { calories: 2000, protein: 100, carbs: 200, fats: 60 })
    await sendJson(base, 'POST', '/api/food/log', {
      mealType: 'dinner', rawInput: 'protein binge',
      items: [{ foodName: 'shakes', calories: 700, protein: 130, carbs: 10, fats: 5 }],
    })

    const today = await getJson(base, '/api/food/today')
    const alert = today.body.alerts.find((a) => a.macro === 'protein')
    assert.ok(alert, 'expected protein imbalance alert')
    assert.equal(today.body.remaining.protein, -30)
  } finally {
    await close()
  }
})

test('nutrition edge: malformed parse body returns 400', async () => {
  const { base, close } = await startTestServer({ fetchFn: stubFetch })
  try {
    const res = await sendJson(base, 'POST', '/api/food/parse', { notRawInput: 'oops' })
    assert.equal(res.status, 400)
  } finally {
    await close()
  }
})
