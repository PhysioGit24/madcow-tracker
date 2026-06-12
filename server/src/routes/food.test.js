import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryDb } from '../db/init.js'
import { createApp } from '../app.js'
import * as q from '../db/queries.js'

function jsonResponse(body, status = 200) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) })
}

// Deterministic upstream: two-item breakdown with macros + micros.
const NUTRITIONIX_OK = () =>
  jsonResponse({
    foods: [
      { food_name: 'beef burger', serving_qty: 250, serving_unit: 'g', nf_calories: 500, nf_protein: 40, nf_total_carbohydrate: 30, nf_total_fat: 20, nf_dietary_fiber: 2, nf_sodium: 700 },
    ],
  })

async function withServer({ seed, fetchFn } = {}, run) {
  const db = createMemoryDb()
  if (seed) seed(db)
  const app = createApp(db, { fetchFn })
  const server = app.listen(0)
  await new Promise((r) => server.once('listening', r))
  const base = `http://localhost:${server.address().port}`
  try {
    await run({ db, base })
  } finally {
    server.close()
  }
}

const postJson = (base, path, body) =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

const burgerItem = { foodName: 'beef burger', quantity: 250, unit: 'g', calories: 500, protein: 40, carbs: 30, fats: 20, fiber: 2, sodium: 700 }

test('POST /parse returns a per-item breakdown without persisting', async () => {
  await withServer({ fetchFn: NUTRITIONIX_OK }, async ({ base, db }) => {
    const res = await postJson(base, '/api/food/parse', { rawInput: '250g beef burger' })
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.items.length, 1)
    assert.equal(body.items[0].foodName, 'beef burger')
    assert.equal(body.items[0].sodium, 700)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM meals').get().n, 0)
  })
})

test('POST /parse rejects empty input with 400', async () => {
  await withServer({ fetchFn: NUTRITIONIX_OK }, async ({ base }) => {
    const res = await postJson(base, '/api/food/parse', { rawInput: '   ' })
    assert.equal(res.status, 400)
  })
})

test('POST /parse surfaces 502 when both upstreams fail', async () => {
  const fetchFn = () => Promise.reject(new Error('all down'))
  await withServer({ fetchFn }, async ({ base }) => {
    const res = await postJson(base, '/api/food/parse', { rawInput: 'pizza' })
    assert.equal(res.status, 502)
  })
})

test('POST /log persists a meal with its food items', async () => {
  await withServer({}, async ({ base, db }) => {
    const res = await postJson(base, '/api/food/log', {
      mealType: 'lunch', rawInput: '250g beef burger', items: [burgerItem],
    })
    assert.equal(res.status, 201)
    const meal = db.prepare('SELECT * FROM meals').get()
    assert.equal(meal.meal_type, 'lunch')
    const item = db.prepare('SELECT * FROM food_items').get()
    assert.equal(item.food_name, 'beef burger')
    assert.equal(item.calories, 500)
    assert.equal(item.sodium, 700)
  })
})

test('POST /log rejects an unknown meal type', async () => {
  await withServer({}, async ({ base }) => {
    const res = await postJson(base, '/api/food/log', { mealType: 'brunch', rawInput: 'x', items: [burgerItem] })
    assert.equal(res.status, 400)
  })
})

test('POST /log rejects an empty items array', async () => {
  await withServer({}, async ({ base }) => {
    const res = await postJson(base, '/api/food/log', { mealType: 'dinner', rawInput: 'x', items: [] })
    assert.equal(res.status, 400)
  })
})

test('POST /log rejects an item with a negative nutrient', async () => {
  await withServer({}, async ({ base, db }) => {
    const res = await postJson(base, '/api/food/log', {
      mealType: 'dinner', rawInput: 'x', items: [{ foodName: 'bad', calories: -1 }],
    })
    assert.equal(res.status, 400)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM meals').get().n, 0)
  })
})

test('PUT /meals/:id replaces meal type and items', async () => {
  await withServer({}, async ({ base, db }) => {
    const { mealId } = await (await postJson(base, '/api/food/log', {
      mealType: 'lunch', rawInput: 'burger', items: [burgerItem],
    })).json()

    const res = await fetch(`${base}/api/food/meals/${mealId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mealType: 'dinner', items: [{ foodName: 'salad', calories: 120, protein: 4 }] }),
    })
    assert.equal(res.status, 200)

    assert.equal(db.prepare('SELECT meal_type FROM meals WHERE id = ?').get(mealId).meal_type, 'dinner')
    const items = db.prepare('SELECT * FROM food_items WHERE meal_id = ?').all(mealId)
    assert.equal(items.length, 1)
    assert.equal(items[0].food_name, 'salad')
    assert.equal(items[0].calories, 120)
  })
})

test('PUT /meals/:id on an unknown meal returns 404', async () => {
  await withServer({}, async ({ base }) => {
    const res = await fetch(`${base}/api/food/meals/9999`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mealType: 'dinner', items: [burgerItem] }),
    })
    assert.equal(res.status, 404)
  })
})

test('PUT /meals/:id rejects an empty items array', async () => {
  await withServer({}, async ({ base }) => {
    const { mealId } = await (await postJson(base, '/api/food/log', {
      mealType: 'lunch', rawInput: 'burger', items: [burgerItem],
    })).json()
    const res = await fetch(`${base}/api/food/meals/${mealId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mealType: 'lunch', items: [] }),
    })
    assert.equal(res.status, 400)
  })
})

test('DELETE /meals/:id removes the meal and cascades its items', async () => {
  await withServer({}, async ({ base, db }) => {
    const { mealId } = await (await postJson(base, '/api/food/log', {
      mealType: 'lunch', rawInput: 'burger', items: [burgerItem],
    })).json()

    const res = await fetch(`${base}/api/food/meals/${mealId}`, { method: 'DELETE' })
    assert.equal(res.status, 200)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM meals').get().n, 0)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM food_items').get().n, 0)
  })
})

test('DELETE /meals/:id on an unknown meal returns 404', async () => {
  await withServer({}, async ({ base }) => {
    const res = await fetch(`${base}/api/food/meals/9999`, { method: 'DELETE' })
    assert.equal(res.status, 404)
  })
})

test('GET /today returns null target when none set', async () => {
  await withServer({}, async ({ base }) => {
    const body = await (await fetch(`${base}/api/food/today`)).json()
    assert.equal(body.target, null)
    assert.deepEqual(body.alerts, [])
    assert.deepEqual(body.meals, [])
  })
})

test('GET /today groups meals, computes macro budget, and totals micros', async () => {
  const today = new Date().toISOString().slice(0, 10)
  const seed = (db) =>
    q.upsertDailyTarget(db, { effective_date: today, calories: 2000, protein: 150, carbs: 200, fats: 60 })

  await withServer({ seed }, async ({ base }) => {
    await postJson(base, '/api/food/log', { mealType: 'lunch', rawInput: 'burger', items: [burgerItem] })
    const body = await (await fetch(`${base}/api/food/today`)).json()

    assert.equal(body.consumed.calories, 500)
    assert.equal(body.remaining.calories, 1500)
    assert.equal(body.remaining.protein, 110)
    assert.equal(body.micros.sodium, 700) // micro tracked as a total
    assert.equal(body.meals.length, 1)
    assert.equal(body.meals[0].mealType, 'lunch')
    assert.equal(body.meals[0].items[0].foodName, 'beef burger')
    assert.equal(body.meals[0].totals.calories, 500)
    assert.deepEqual(body.alerts, [])
  })
})

test('GET /today raises an imbalance alert when a macro is blown', async () => {
  const today = new Date().toISOString().slice(0, 10)
  const seed = (db) =>
    q.upsertDailyTarget(db, { effective_date: today, calories: 2000, protein: 100, carbs: 200, fats: 60 })

  await withServer({ seed }, async ({ base }) => {
    await postJson(base, '/api/food/log', {
      mealType: 'snack', rawInput: 'shakes',
      items: [{ foodName: 'protein shake', calories: 600, protein: 130, carbs: 10, fats: 5 }],
    })
    const body = await (await fetch(`${base}/api/food/today`)).json()
    const proteinAlert = body.alerts.find((a) => a.macro === 'protein')
    assert.ok(proteinAlert, 'expected a protein imbalance alert')
    assert.equal(proteinAlert.consumed, 130)
  })
})
