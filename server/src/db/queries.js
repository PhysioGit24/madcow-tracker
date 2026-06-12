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

// How many sessions of a given day_type have been completed. Used to flip the
// Day C accessory week (Y-T-W vs Farmer's Walks) every Friday.
export function getCompletedSessionCount(db, dayType) {
  return db
    .prepare(
      "SELECT COUNT(*) AS n FROM workout_sessions WHERE day_type = ? AND completed_at IS NOT NULL"
    )
    .get(dayType).n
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
