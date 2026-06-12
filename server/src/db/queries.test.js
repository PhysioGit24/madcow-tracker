import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryDb } from './init.js'
import * as q from './queries.js'

// --- Exercises ---

test('queries: the five Madcow barbell lifts are seeded as main lifts', () => {
  const db = createMemoryDb()
  const mains = q.getAllExercises(db).filter((e) => e.lift_type === 'main')
  assert.deepEqual(
    mains.map((e) => e.name),
    ['Squat', 'Bench Press', 'Barbell Row', 'Overhead Press', 'Deadlift']
  )
})

test('queries: accessory lifts are seeded for onboarding', () => {
  const db = createMemoryDb()
  const accessories = q.getAllExercises(db).filter((e) => e.lift_type === 'accessory')
  assert.equal(accessories.length, 9)
  assert.ok(accessories.some((e) => e.name === 'Pull-ups'))
})

test('queries: updateWorkingWeight persists new weight', () => {
  const db = createMemoryDb()
  const squat = q.getExerciseByName(db, 'Squat')
  q.updateWorkingWeight(db, squat.id, 105)
  assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 105)
})

test('queries: setAllWorkingWeights bulk-updates by name', () => {
  const db = createMemoryDb()
  q.setAllWorkingWeights(db, { Squat: 100, 'Bench Press': 80 })
  assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 100)
  assert.equal(q.getExerciseByName(db, 'Bench Press').current_working_weight, 80)
})

// --- Sessions & sets ---

test('queries: create + retrieve session, open vs completed', () => {
  const db = createMemoryDb()
  const id = q.createSession(db, '2026-06-09', 'A')
  assert.ok(id > 0)
  assert.equal(q.getOpenSession(db).id, id)
  assert.equal(q.getLastCompletedSession(db), undefined)

  q.markSessionComplete(db, id, '2026-06-09T10:00:00Z')
  assert.equal(q.getOpenSession(db), undefined)
  assert.equal(q.getLastCompletedSession(db).id, id)
})

test('queries: insertSets + getSetsForSession joins exercise name', () => {
  const db = createMemoryDb()
  const squat = q.getExerciseByName(db, 'Squat')
  const sessionId = q.createSession(db, '2026-06-09', 'A')
  q.insertSets(db, [
    { session_id: sessionId, exercise_id: squat.id, set_number: 1, set_type: 'warmup', target_weight: 40, target_reps: 5 },
    { session_id: sessionId, exercise_id: squat.id, set_number: 2, set_type: 'working', target_weight: 100, target_reps: 5 },
  ])
  const sets = q.getSetsForSession(db, sessionId)
  assert.equal(sets.length, 2)
  assert.equal(sets[0].exercise_name, 'Squat')
  assert.equal(sets[1].target_weight, 100)
})

test('queries: recordSetResult sets actual_reps and completed flag', () => {
  const db = createMemoryDb()
  const squat = q.getExerciseByName(db, 'Squat')
  const sessionId = q.createSession(db, '2026-06-09', 'A')
  q.insertSet(db, { session_id: sessionId, exercise_id: squat.id, set_number: 1, set_type: 'working', target_weight: 100, target_reps: 5 })
  const set = q.getSetsForSession(db, sessionId)[0]
  q.recordSetResult(db, set.id, 4)
  const updated = q.getSet(db, set.id)
  assert.equal(updated.actual_reps, 4)
  assert.equal(updated.completed, 1)
})

// --- Meals & food items ---

test('queries: createMeal + insertFoodItems persists items and sums totals', () => {
  const db = createMemoryDb()
  const date = new Date().toISOString().slice(0, 10)
  const mealId = q.createMeal(db, { meal_type: 'lunch', raw_input: 'burger and rice' })
  q.insertFoodItems(db, mealId, [
    { foodName: 'burger', quantity: 1, unit: 'each', calories: 500, protein: 40, carbs: 30, fats: 20, sodium: 700 },
    { foodName: 'rice', quantity: 200, unit: 'g', calories: 200, protein: 5, carbs: 45, fats: 1, sodium: 10 },
  ])

  const items = q.getItemsForMeal(db, mealId)
  assert.equal(items.length, 2)
  assert.equal(items[0].saturated_fat, 0) // missing micro defaulted

  const totals = q.getConsumedTotalsForDate(db, date)
  assert.equal(totals.calories, 700)
  assert.equal(totals.protein, 45)
  assert.equal(totals.sodium, 710) // micro summed, camelCase-aliased columns
})

test('queries: deleting a meal cascades to its food items', () => {
  const db = createMemoryDb()
  const mealId = q.createMeal(db, { meal_type: 'snack', raw_input: 'nuts' })
  q.insertFoodItems(db, mealId, [{ foodName: 'almonds', calories: 100 }])
  db.prepare('DELETE FROM meals WHERE id = ?').run(mealId)
  assert.equal(q.getItemsForMeal(db, mealId).length, 0)
})

test('queries: getConsumedTotalsForDate returns zeros when nothing logged', () => {
  const db = createMemoryDb()
  const totals = q.getConsumedTotalsForDate(db, '2020-01-01')
  assert.equal(totals.calories, 0)
  assert.equal(totals.potassium, 0)
})

// --- Daily targets (upsert) ---

test('queries: upsertDailyTarget inserts then updates same date', () => {
  const db = createMemoryDb()
  const target = { effective_date: '2026-06-09', calories: 2000, protein: 150, carbs: 200, fats: 60 }
  q.upsertDailyTarget(db, target)
  assert.equal(q.getDailyTarget(db, '2026-06-09').calories, 2000)

  q.upsertDailyTarget(db, { ...target, calories: 2500 })
  assert.equal(q.getDailyTarget(db, '2026-06-09').calories, 2500)
  // still only one row for that date
  const rows = db.prepare('SELECT COUNT(*) AS n FROM daily_targets WHERE effective_date = ?').get('2026-06-09')
  assert.equal(rows.n, 1)
})

// --- Body weight ---

test('queries: body weight history is ordered', () => {
  const db = createMemoryDb()
  q.insertBodyWeight(db, 80.5)
  q.insertBodyWeight(db, 80.2)
  const history = q.getBodyWeightHistory(db)
  assert.equal(history.length, 2)
  assert.equal(history[0].weight_kg, 80.5)
})
