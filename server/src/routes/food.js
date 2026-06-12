import { Router } from 'express'
import { translateFood } from '../engines/FoodTranslationService.js'
import { MACROS, MICROS, NUTRIENTS } from '../nutrients.js'
import * as q from '../db/queries.js'

const today = () => new Date().toISOString().slice(0, 10)

// A macro is flagged as severely imbalanced once consumption overshoots its
// target by more than this fraction (e.g. 1.2 = 20% over budget).
const IMBALANCE_OVERSHOOT = 1.2
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack']
const MAX_RAW_INPUT = 500

const isNonNegativeNumber = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0

// Coerce an incoming item's nutrients to safe numbers (missing → 0), preserving
// the food name + quantity/unit. Rejects (returns null) on a bad nutrient value.
function sanitiseItem(raw) {
  if (!raw || typeof raw !== 'object') return null
  if (typeof raw.foodName !== 'string' || raw.foodName.trim() === '') return null

  const item = {
    foodName: raw.foodName.trim(),
    quantity: isNonNegativeNumber(raw.quantity) ? raw.quantity : null,
    unit: typeof raw.unit === 'string' ? raw.unit : null,
  }
  for (const n of NUTRIENTS) {
    const v = raw[n]
    if (v == null) {
      item[n] = 0
    } else if (isNonNegativeNumber(v)) {
      item[n] = v
    } else {
      return null
    }
  }
  return item
}

// Reshape a food_items DB row (snake_case) into the API item shape (camelCase).
function shapeItem(row) {
  return {
    id: row.id,
    foodName: row.food_name,
    quantity: row.quantity,
    unit: row.unit,
    calories: row.calories,
    protein: row.protein,
    carbs: row.carbs,
    fats: row.fats,
    fiber: row.fiber,
    sugars: row.sugars,
    saturatedFat: row.saturated_fat,
    sodium: row.sodium,
    cholesterol: row.cholesterol,
    potassium: row.potassium,
  }
}

const sumItems = (items) =>
  items.reduce((acc, it) => {
    for (const n of NUTRIENTS) acc[n] = (acc[n] ?? 0) + (it[n] ?? 0)
    return acc
  }, Object.fromEntries(NUTRIENTS.map((n) => [n, 0])))

export function createFoodRouter(db, fetchFn) {
  const router = Router()

  // Parse natural language into a per-item breakdown for confirmation. No persist.
  router.post('/parse', async (req, res) => {
    const { rawInput } = req.body ?? {}
    if (typeof rawInput !== 'string' || rawInput.trim() === '') {
      return res.status(400).json({ error: 'rawInput is required' })
    }
    if (rawInput.length > MAX_RAW_INPUT) {
      return res.status(400).json({ error: `rawInput must be ${MAX_RAW_INPUT} characters or fewer` })
    }
    try {
      const items = await translateFood(rawInput, fetchFn)
      res.json({ rawInput, items })
    } catch (err) {
      console.warn('[food/parse] translateFood failed:', err.message)
      res.status(502).json({ error: 'Food parsing failed' })
    }
  })

  // Persist a confirmed meal: { mealType, rawInput, items: [...] }.
  router.post('/log', (req, res) => {
    const { mealType, rawInput, items } = req.body ?? {}

    if (!MEAL_TYPES.includes(mealType)) {
      return res.status(400).json({ error: `mealType must be one of ${MEAL_TYPES.join(', ')}` })
    }
    if (typeof rawInput !== 'string' || rawInput.trim() === '') {
      return res.status(400).json({ error: 'rawInput is required' })
    }
    if (rawInput.length > MAX_RAW_INPUT) {
      return res.status(400).json({ error: `rawInput must be ${MAX_RAW_INPUT} characters or fewer` })
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items must be a non-empty array' })
    }

    const clean = []
    for (const raw of items) {
      const item = sanitiseItem(raw)
      if (!item) return res.status(400).json({ error: 'each item needs a foodName and non-negative nutrients' })
      clean.push(item)
    }

    const mealId = q.createMeal(db, { meal_type: mealType, raw_input: rawInput })
    q.insertFoodItems(db, mealId, clean)
    res.status(201).json({ mealId })
  })

  // Edit a logged meal: replace its type + items. Body: { mealType, items: [...] }.
  router.put('/meals/:id', (req, res) => {
    const meal = q.getMeal(db, Number(req.params.id))
    if (!meal) return res.status(404).json({ error: 'Meal not found' })

    const { mealType, items } = req.body ?? {}
    if (!MEAL_TYPES.includes(mealType)) {
      return res.status(400).json({ error: `mealType must be one of ${MEAL_TYPES.join(', ')}` })
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items must be a non-empty array' })
    }

    const clean = []
    for (const raw of items) {
      const item = sanitiseItem(raw)
      if (!item) return res.status(400).json({ error: 'each item needs a foodName and non-negative nutrients' })
      clean.push(item)
    }

    q.replaceMeal(db, meal.id, { meal_type: mealType, items: clean })
    res.json({ ok: true })
  })

  // Delete a logged meal (its food items cascade away).
  router.delete('/meals/:id', (req, res) => {
    const meal = q.getMeal(db, Number(req.params.id))
    if (!meal) return res.status(404).json({ error: 'Meal not found' })
    q.deleteMeal(db, meal.id)
    res.json({ ok: true })
  })

  // Today's meals + totals vs the macro budget, with micro totals and alerts.
  router.get('/today', (_req, res) => {
    const date = today()
    const consumed = q.getConsumedTotalsForDate(db, date)
    const target = q.getDailyTarget(db, date)

    const meals = q.getMealsForDate(db, date).map((m) => {
      const items = q.getItemsForMeal(db, m.id).map(shapeItem)
      return { id: m.id, mealType: m.meal_type, loggedAt: m.logged_at, rawInput: m.raw_input, items, totals: sumItems(items) }
    })

    // Micros are tracked as totals only (no budget).
    const micros = Object.fromEntries(MICROS.map((m) => [m, consumed[m]]))

    if (!target) {
      return res.json({ date, consumed, micros, target: null, remaining: null, alerts: [], meals })
    }

    const remaining = {}
    const alerts = []
    for (const m of MACROS) {
      remaining[m] = Math.round((target[m] - consumed[m]) * 10) / 10
      if (target[m] > 0 && consumed[m] > target[m] * IMBALANCE_OVERSHOOT) {
        alerts.push({ macro: m, consumed: consumed[m], target: target[m] })
      }
    }

    res.json({ date, consumed, micros, target, remaining, alerts, meals })
  })

  return router
}
