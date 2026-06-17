// Thin prepared-statement helpers. Each function takes the db handle explicitly
// so routes and tests can inject either the file DB or an in-memory one.

// --- Exercises ---

export function getAllExercises(db) {
  return db.prepare('SELECT * FROM exercises ORDER BY id').all()
}

export function getExerciseByName(db, name) {
  return db.prepare('SELECT * FROM exercises WHERE name = ?').get(name)
}

export function updateWorkingWeight(db, exerciseId, newWeight) {
  return db
    .prepare('UPDATE exercises SET current_working_weight = ? WHERE id = ?')
    .run(newWeight, exerciseId)
}

// Set every lift's working weight in one go (used to bootstrap a fresh program).
export function setAllWorkingWeights(db, weightsByName) {
  const stmt = db.prepare('UPDATE exercises SET current_working_weight = ? WHERE name = ?')
  const tx = db.transaction((entries) => {
    for (const [name, weight] of entries) stmt.run(weight, name)
  })
  tx(Object.entries(weightsByName))
}

// --- Workout sessions ---

export function createSession(db, scheduledDate, dayType) {
  const info = db
    .prepare('INSERT INTO workout_sessions (scheduled_date, day_type) VALUES (?, ?)')
    .run(scheduledDate, dayType)
  return info.lastInsertRowid
}

export function getSession(db, id) {
  return db.prepare('SELECT * FROM workout_sessions WHERE id = ?').get(id)
}

// The most recent session that has not been completed, if any.
export function getOpenSession(db) {
  return db
    .prepare('SELECT * FROM workout_sessions WHERE completed_at IS NULL ORDER BY id DESC LIMIT 1')
    .get()
}

// The most recently completed session, used to derive the next day_type.
export function getLastCompletedSession(db) {
  return db
    .prepare('SELECT * FROM workout_sessions WHERE completed_at IS NOT NULL ORDER BY id DESC LIMIT 1')
    .get()
}

export function markSessionComplete(db, id, completedAt) {
  return db
    .prepare('UPDATE workout_sessions SET completed_at = ? WHERE id = ?')
    .run(completedAt, id)
}

// --- Accessories ---

// The accessories scheduled for a training day, in display order.
export function getAccessoriesForDay(db, dayType) {
  return db.prepare('SELECT * FROM accessories WHERE day_type = ? ORDER BY sort_order').all(dayType)
}

export function getAllAccessories(db) {
  return db.prepare('SELECT * FROM accessories ORDER BY day_type, sort_order').all()
}

export function getAccessory(db, id) {
  return db.prepare('SELECT * FROM accessories WHERE id = ?').get(id)
}

// Update an accessory's editable load (kg).
export function updateAccessoryWeight(db, id, weight) {
  return db.prepare('UPDATE accessories SET weight = ? WHERE id = ?').run(weight, id)
}

// Update an accessory's editable target (reps/time string), for BW_* movements.
export function updateAccessoryTarget(db, id, target) {
  return db.prepare('UPDATE accessories SET target = ? WHERE id = ?').run(target, id)
}

// --- Workout sets ---

export function insertSet(db, set) {
  return db
    .prepare(
      `INSERT INTO workout_sets
        (session_id, exercise_id, set_number, set_type, target_weight, target_reps)
       VALUES (@session_id, @exercise_id, @set_number, @set_type, @target_weight, @target_reps)`
    )
    .run(set)
}

// Bulk-insert all generated sets for a session in one transaction.
export function insertSets(db, sets) {
  const stmt = db.prepare(
    `INSERT INTO workout_sets
      (session_id, exercise_id, set_number, set_type, target_weight, target_reps)
     VALUES (@session_id, @exercise_id, @set_number, @set_type, @target_weight, @target_reps)`
  )
  const tx = db.transaction((rows) => {
    for (const row of rows) stmt.run(row)
  })
  tx(sets)
}

export function getSetsForSession(db, sessionId) {
  return db
    .prepare(
      `SELECT ws.*, e.name AS exercise_name, e.category AS exercise_category
       FROM workout_sets ws
       JOIN exercises e ON e.id = ws.exercise_id
       WHERE ws.session_id = ?
       ORDER BY ws.exercise_id, ws.set_number`
    )
    .all(sessionId)
}

export function getSet(db, id) {
  return db.prepare('SELECT * FROM workout_sets WHERE id = ?').get(id)
}

export function recordSetResult(db, setId, actualReps) {
  return db
    .prepare('UPDATE workout_sets SET actual_reps = ?, completed = 1 WHERE id = ?')
    .run(actualReps, setId)
}

// --- Meals & food items ---

export function createMeal(db, { meal_type, raw_input }) {
  const info = db
    .prepare('INSERT INTO meals (meal_type, raw_input) VALUES (?, ?)')
    .run(meal_type, raw_input)
  return info.lastInsertRowid
}

// Bulk-insert a meal's food items (camelCase in → snake_case columns).
export function insertFoodItems(db, mealId, items) {
  const stmt = db.prepare(
    `INSERT INTO food_items
      (meal_id, food_name, quantity, unit, calories, protein, carbs, fats,
       fiber, sugars, saturated_fat, sodium, cholesterol, potassium)
     VALUES
      (@meal_id, @food_name, @quantity, @unit, @calories, @protein, @carbs, @fats,
       @fiber, @sugars, @saturated_fat, @sodium, @cholesterol, @potassium)`
  )
  const tx = db.transaction((rows) => {
    for (const r of rows) stmt.run(r)
  })
  tx(
    items.map((it) => ({
      meal_id: mealId,
      food_name: it.foodName,
      quantity: it.quantity ?? null,
      unit: it.unit ?? null,
      calories: it.calories ?? 0,
      protein: it.protein ?? 0,
      carbs: it.carbs ?? 0,
      fats: it.fats ?? 0,
      fiber: it.fiber ?? 0,
      sugars: it.sugars ?? 0,
      saturated_fat: it.saturatedFat ?? 0,
      sodium: it.sodium ?? 0,
      cholesterol: it.cholesterol ?? 0,
      potassium: it.potassium ?? 0,
    }))
  )
}

export function getMeal(db, id) {
  return db.prepare('SELECT * FROM meals WHERE id = ?').get(id)
}

export function getMealsForDate(db, date) {
  return db
    .prepare('SELECT * FROM meals WHERE date(logged_at) = ? ORDER BY logged_at')
    .all(date)
}

export function deleteMeal(db, id) {
  return db.prepare('DELETE FROM meals WHERE id = ?').run(id)
}

// Atomically update a meal's type and replace all of its items.
export function replaceMeal(db, id, { meal_type, items }) {
  const tx = db.transaction(() => {
    db.prepare('UPDATE meals SET meal_type = ? WHERE id = ?').run(meal_type, id)
    db.prepare('DELETE FROM food_items WHERE meal_id = ?').run(id)
    insertFoodItems(db, id, items)
  })
  tx()
}

export function getItemsForMeal(db, mealId) {
  return db.prepare('SELECT * FROM food_items WHERE meal_id = ? ORDER BY id').all(mealId)
}

// Sum of every nutrient consumed on a given date (YYYY-MM-DD), aliased to camelCase.
export function getConsumedTotalsForDate(db, date) {
  return db
    .prepare(
      `SELECT
         COALESCE(SUM(fi.calories), 0)      AS calories,
         COALESCE(SUM(fi.protein), 0)       AS protein,
         COALESCE(SUM(fi.carbs), 0)         AS carbs,
         COALESCE(SUM(fi.fats), 0)          AS fats,
         COALESCE(SUM(fi.fiber), 0)         AS fiber,
         COALESCE(SUM(fi.sugars), 0)        AS sugars,
         COALESCE(SUM(fi.saturated_fat), 0) AS saturatedFat,
         COALESCE(SUM(fi.sodium), 0)        AS sodium,
         COALESCE(SUM(fi.cholesterol), 0)   AS cholesterol,
         COALESCE(SUM(fi.potassium), 0)     AS potassium
       FROM food_items fi
       JOIN meals m ON m.id = fi.meal_id
       WHERE date(m.logged_at) = ?`
    )
    .get(date)
}

// --- Daily targets ---

export function upsertDailyTarget(db, target) {
  return db
    .prepare(
      `INSERT INTO daily_targets (effective_date, calories, protein, carbs, fats)
       VALUES (@effective_date, @calories, @protein, @carbs, @fats)
       ON CONFLICT(effective_date) DO UPDATE SET
         calories = excluded.calories,
         protein  = excluded.protein,
         carbs    = excluded.carbs,
         fats     = excluded.fats`
    )
    .run(target)
}

export function getDailyTarget(db, date) {
  return db.prepare('SELECT * FROM daily_targets WHERE effective_date = ?').get(date)
}

// --- Nutrition timeline ---

// Every timeline block, ordered by time of day.
export function getTimelineBlocks(db) {
  return db.prepare('SELECT * FROM nutrition_timeline ORDER BY time_block').all()
}

export function getTimelineBlock(db, id) {
  return db.prepare('SELECT * FROM nutrition_timeline WHERE id = ?').get(id)
}

// Timeline blocks for one date, each annotated with whether it's been ticked
// that day (1/0) and the portion multiplier logged (defaults to 1 when absent).
export function getTimelineForDate(db, date) {
  return db
    .prepare(
      `SELECT t.*,
              (c.id IS NOT NULL)        AS completed,
              COALESCE(c.multiplier, 1) AS multiplier
       FROM nutrition_timeline t
       LEFT JOIN timeline_completions c
         ON c.block_id = t.id AND c.completed_date = ?
       ORDER BY t.time_block`
    )
    .all(date)
}

// Tick (or untick) a block for a date. Idempotent in both directions: ticking an
// already-ticked block is a no-op, unticking an absent one is a no-op.
export function setTimelineCompletion(db, blockId, date, completed) {
  if (completed) {
    return db
      .prepare('INSERT OR IGNORE INTO timeline_completions (block_id, completed_date) VALUES (?, ?)')
      .run(blockId, date)
  }
  return db
    .prepare('DELETE FROM timeline_completions WHERE block_id = ? AND completed_date = ?')
    .run(blockId, date)
}

// --- Timeline ingredients ---

// A block's ingredients for a date, each with the actual amount eaten that day
// (falls back to the planned base_qty when not overridden).
export function getIngredientsForDate(db, blockId, date) {
  return db
    .prepare(
      `SELECT i.*, COALESCE(l.actual_qty, i.base_qty) AS actual_qty
       FROM timeline_ingredients i
       LEFT JOIN timeline_ingredient_logs l
         ON l.ingredient_id = i.id AND l.log_date = ?
       WHERE i.block_id = ?
       ORDER BY i.sort_order`
    )
    .all(date, blockId)
}

export function getIngredient(db, id) {
  return db.prepare('SELECT * FROM timeline_ingredients WHERE id = ?').get(id)
}

// Set the actual amount eaten of an ingredient for a date. Back at the planned
// amount → delete the override row (clean); otherwise upsert it.
export function setIngredientActualQty(db, ingredientId, date, qty) {
  const ing = db.prepare('SELECT base_qty FROM timeline_ingredients WHERE id = ?').get(ingredientId)
  if (ing && Math.abs(qty - ing.base_qty) < 1e-9) {
    return db
      .prepare('DELETE FROM timeline_ingredient_logs WHERE ingredient_id = ? AND log_date = ?')
      .run(ingredientId, date)
  }
  return db
    .prepare(
      `INSERT INTO timeline_ingredient_logs (ingredient_id, log_date, actual_qty)
       VALUES (?, ?, ?)
       ON CONFLICT (ingredient_id, log_date) DO UPDATE SET actual_qty = excluded.actual_qty`
    )
    .run(ingredientId, date, qty)
}

// Set the portion multiplier for a block on a date. Adjusting a portion implies
// the meal is logged, so this upserts a completion row (creating it if needed).
export function setTimelineMultiplier(db, blockId, date, multiplier) {
  return db
    .prepare(
      `INSERT INTO timeline_completions (block_id, completed_date, multiplier)
       VALUES (?, ?, ?)
       ON CONFLICT (block_id, completed_date) DO UPDATE SET multiplier = excluded.multiplier`
    )
    .run(blockId, date, multiplier)
}

// --- Body weight ---

export function insertBodyWeight(db, weightKg) {
  const info = db
    .prepare('INSERT INTO body_weight_logs (weight_kg) VALUES (?)')
    .run(weightKg)
  return info.lastInsertRowid
}

export function getBodyWeightHistory(db) {
  return db.prepare('SELECT * FROM body_weight_logs ORDER BY logged_at').all()
}
