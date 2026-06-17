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

test('queries: the exercises table holds only the five main lifts now', () => {
  const db = createMemoryDb()
  const all = q.getAllExercises(db)
  assert.equal(all.length, 5)
  assert.ok(all.every((e) => e.lift_type === 'main'))
})

test('queries: accessories are seeded in their own table, assigned per day', () => {
  const db = createMemoryDb()
  const all = q.getAllAccessories(db)
  assert.equal(all.length, 9)
  // Pull-ups are strictly on Day B.
  const pullups = all.find((a) => a.name === 'Bodyweight Pull-ups')
  assert.equal(pullups.day_type, 'B')
  assert.equal(pullups.tracking_type, 'BW_Reps')
  assert.equal(pullups.target, 'Max')

  const dayA = q.getAccessoriesForDay(db, 'A')
  assert.deepEqual(dayA.map((a) => a.name), ['Weighted Dips', 'Barbell Curls', 'DB Lateral Raises'])
  const dayC = q.getAccessoriesForDay(db, 'C')
  assert.deepEqual(dayC.map((a) => a.name), ['Weighted Hyperextensions', 'Weighted Sit-ups', 'Plank'])
  assert.equal(dayC.find((a) => a.name === 'Plank').tracking_type, 'BW_Time')
})

test('queries: accessory weight and target updates persist', () => {
  const db = createMemoryDb()
  const dips = q.getAccessoriesForDay(db, 'A')[0]
  q.updateAccessoryWeight(db, dips.id, 22.5)
  assert.equal(q.getAccessory(db, dips.id).weight, 22.5)

  const plank = q.getAccessoriesForDay(db, 'C').find((a) => a.name === 'Plank')
  q.updateAccessoryTarget(db, plank.id, '90s')
  assert.equal(q.getAccessory(db, plank.id).target, '90s')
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

// --- Nutrition timeline ---

test('queries: the daily timeline is seeded with six ordered blocks', () => {
  const db = createMemoryDb()
  const blocks = q.getTimelineBlocks(db)
  assert.equal(blocks.length, 6)
  assert.deepEqual(
    blocks.map((b) => b.time_block),
    ['08:00', '12:30', '16:00', '18:00', '20:00', '22:00']
  )
  // The workout slot has no push reminder.
  assert.equal(blocks.find((b) => b.event_type === 'Workout').push_trigger, null)
  // Hard macro numbers are seeded per block.
  const breakfast = blocks.find((b) => b.time_block === '08:00')
  assert.deepEqual(
    [breakfast.calories, breakfast.protein_g, breakfast.carbs_g, breakfast.fats_g],
    [480, 28, 72, 9]
  )
  assert.equal(breakfast.key_micros, 'Calcium & Potassium')
  assert.equal(breakfast.meal_prep_ingredients, '60g Muesli, 200g Greek Yoghurt, 1 Banana, 150ml Water')
})

test('queries: structured ingredients are seeded per macro-bearing block', () => {
  const db = createMemoryDb()
  const breakfast = q.getTimelineBlocks(db).find((b) => b.time_block === '08:00')
  const ings = q.getIngredientsForDate(db, breakfast.id, '2026-06-16')
  assert.deepEqual(ings.map((i) => i.name), ['Muesli', 'Greek Yoghurt', 'Banana', 'Water'])
  // Each defaults to its planned base amount, and macros sum to the meal total.
  assert.equal(ings[0].actual_qty, ings[0].base_qty)
  assert.ok(Math.abs(ings.reduce((s, i) => s + i.protein_g, 0) - 28) < 1e-9)
})

test('queries: setIngredientActualQty upserts and clears at the base amount', () => {
  const db = createMemoryDb()
  const breakfast = q.getTimelineBlocks(db).find((b) => b.time_block === '08:00')
  const muesli = q.getIngredientsForDate(db, breakfast.id, '2026-06-16').find((i) => i.name === 'Muesli')

  q.setIngredientActualQty(db, muesli.id, '2026-06-16', 45)
  let row = q.getIngredientsForDate(db, breakfast.id, '2026-06-16').find((i) => i.id === muesli.id)
  assert.equal(row.actual_qty, 45)

  // A different day is unaffected (resets at midnight).
  const other = q.getIngredientsForDate(db, breakfast.id, '2026-06-17').find((i) => i.id === muesli.id)
  assert.equal(other.actual_qty, muesli.base_qty)

  // Back to the planned amount → override row removed.
  q.setIngredientActualQty(db, muesli.id, '2026-06-16', muesli.base_qty)
  row = q.getIngredientsForDate(db, breakfast.id, '2026-06-16').find((i) => i.id === muesli.id)
  assert.equal(row.actual_qty, muesli.base_qty)
})

test('queries: setTimelineMultiplier upserts and logs the block', () => {
  const db = createMemoryDb()
  const lunch = q.getTimelineBlocks(db).find((b) => b.time_block === '12:30')

  // No completion yet → defaults to multiplier 1, not completed.
  let row = q.getTimelineForDate(db, '2026-06-16').find((r) => r.id === lunch.id)
  assert.equal(row.completed, 0)
  assert.equal(row.multiplier, 1)

  // Setting a portion creates the completion row with that multiplier.
  q.setTimelineMultiplier(db, lunch.id, '2026-06-16', 0.6)
  row = q.getTimelineForDate(db, '2026-06-16').find((r) => r.id === lunch.id)
  assert.equal(row.completed, 1)
  assert.equal(row.multiplier, 0.6)

  // Updating again overwrites in place (no duplicate row).
  q.setTimelineMultiplier(db, lunch.id, '2026-06-16', 1.25)
  assert.equal(q.getTimelineForDate(db, '2026-06-16').find((r) => r.id === lunch.id).multiplier, 1.25)
})

test('queries: setTimelineCompletion ticks and unticks a block for a date', () => {
  const db = createMemoryDb()
  const block = q.getTimelineBlocks(db)[0]

  q.setTimelineCompletion(db, block.id, '2026-06-16', true)
  let rows = q.getTimelineForDate(db, '2026-06-16')
  assert.equal(rows.find((r) => r.id === block.id).completed, 1)

  // Idempotent re-tick (UNIQUE → INSERT OR IGNORE) leaves it completed.
  q.setTimelineCompletion(db, block.id, '2026-06-16', true)
  assert.equal(q.getTimelineForDate(db, '2026-06-16').find((r) => r.id === block.id).completed, 1)

  q.setTimelineCompletion(db, block.id, '2026-06-16', false)
  rows = q.getTimelineForDate(db, '2026-06-16')
  assert.equal(rows.find((r) => r.id === block.id).completed, 0)
})

test('queries: timeline completion is isolated per date (resets each day)', () => {
  const db = createMemoryDb()
  const block = q.getTimelineBlocks(db)[0]
  q.setTimelineCompletion(db, block.id, '2026-06-16', true)

  // Ticked yesterday, but a different day starts fresh.
  assert.equal(q.getTimelineForDate(db, '2026-06-16').find((r) => r.id === block.id).completed, 1)
  assert.equal(q.getTimelineForDate(db, '2026-06-17').find((r) => r.id === block.id).completed, 0)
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
