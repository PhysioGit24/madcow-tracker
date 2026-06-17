// Per-ingredient breakdown of the macro-bearing timeline meals. Each ingredient's
// macros are ESTIMATED from standard food values, then NORMALIZED so the rows sum
// exactly to the meal's pre-calculated totals (the source of truth seeded in
// nutrition_timeline). Editing an ingredient's actual amount scales its macros
// linearly — that's what drives the meal Delta and the daily Remaining figures.

const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fats']

// est = standard-estimate macros at the listed base quantity (NOT normalized).
// Only the relative proportions matter; normalizeMeal pins the sums to `totals`.
const MEALS = {
  '08:00': {
    totals: { calories: 480, protein: 28, carbs: 72, fats: 9 },
    ingredients: [
      { name: 'Muesli', baseQty: 60, unit: 'g', est: { calories: 220, protein: 6, carbs: 40, fats: 4 } },
      { name: 'Greek Yoghurt', baseQty: 200, unit: 'g', est: { calories: 150, protein: 20, carbs: 8, fats: 4 } },
      { name: 'Banana', baseQty: 1, unit: '', est: { calories: 105, protein: 1.3, carbs: 27, fats: 0.4 } },
      { name: 'Water', baseQty: 150, unit: 'ml', est: { calories: 0, protein: 0, carbs: 0, fats: 0 } },
    ],
  },
  '12:30': {
    totals: { calories: 560, protein: 32, carbs: 70, fats: 16 },
    ingredients: [
      { name: 'Tofu', baseQty: 150, unit: 'g', est: { calories: 215, protein: 23, carbs: 4, fats: 13 } },
      { name: 'Cooked Noodles', baseQty: 200, unit: 'g', est: { calories: 275, protein: 9, carbs: 54, fats: 4 } },
      { name: 'Broccoli', baseQty: 100, unit: 'g', est: { calories: 35, protein: 2.8, carbs: 7, fats: 0.4 } },
    ],
  },
  '16:00': {
    totals: { calories: 95, protein: 0, carbs: 25, fats: 0 },
    ingredients: [
      { name: 'Apple', baseQty: 1, unit: '', est: { calories: 95, protein: 0.5, carbs: 25, fats: 0 } },
    ],
  },
  '20:00': {
    totals: { calories: 640, protein: 40, carbs: 52, fats: 28 },
    ingredients: [
      { name: 'Salmon', baseQty: 150, unit: 'g', est: { calories: 300, protein: 33, carbs: 0, fats: 18 } },
      { name: 'Potatoes', baseQty: 250, unit: 'g', est: { calories: 215, protein: 5, carbs: 48, fats: 0.3 } },
      { name: 'Green Beans', baseQty: 100, unit: 'g', est: { calories: 31, protein: 1.8, carbs: 7, fats: 0.2 } },
      { name: 'Butter', baseQty: 10, unit: 'g', est: { calories: 72, protein: 0.1, carbs: 0, fats: 8 } },
    ],
  },
}

// Apportion each meal total across its ingredients in proportion to their
// estimated share of that macro, so the rows sum EXACTLY to the total per macro.
export function normalizeMeal(ingredients, totals) {
  const sums = Object.fromEntries(
    MACRO_KEYS.map((m) => [m, ingredients.reduce((s, i) => s + i.est[m], 0)])
  )
  return ingredients.map((ing) => {
    const macros = {}
    for (const m of MACRO_KEYS) {
      macros[m] = sums[m] > 0 ? (totals[m] * ing.est[m]) / sums[m] : 0
    }
    return { name: ing.name, baseQty: ing.baseQty, unit: ing.unit, ...macros }
  })
}

// Normalized ingredient rows keyed by time_block.
export function timelineIngredients() {
  return Object.fromEntries(
    Object.entries(MEALS).map(([tb, { ingredients, totals }]) => [tb, normalizeMeal(ingredients, totals)])
  )
}

// Macros for a normalized row at a given amount — linear in quantity.
export function actualMacros(row, actualQty) {
  const f = row.baseQty ? actualQty / row.baseQty : 0
  return Object.fromEntries(MACRO_KEYS.map((m) => [m, row[m] * f]))
}

// Seed the structured ingredients for each meal. The recipe definition here is
// authoritative: on conflict (block_id, name) the row is updated, so recipe edits
// (amounts/macros) and new ingredients propagate on the next boot. User logging
// lives in timeline_ingredient_logs, which this never touches.
export function seedTimelineIngredients(db) {
  const getBlock = db.prepare('SELECT id FROM nutrition_timeline WHERE time_block = ?')
  const insert = db.prepare(
    `INSERT INTO timeline_ingredients
       (block_id, name, base_qty, unit, calories, protein_g, carbs_g, fats_g, sort_order)
     VALUES (@block_id, @name, @base_qty, @unit, @calories, @protein_g, @carbs_g, @fats_g, @sort_order)
     ON CONFLICT (block_id, name) DO UPDATE SET
       base_qty   = excluded.base_qty,
       unit       = excluded.unit,
       calories   = excluded.calories,
       protein_g  = excluded.protein_g,
       carbs_g    = excluded.carbs_g,
       fats_g     = excluded.fats_g,
       sort_order = excluded.sort_order`
  )
  const tx = db.transaction(() => {
    for (const [tb, rows] of Object.entries(timelineIngredients())) {
      const block = getBlock.get(tb)
      if (!block) continue
      rows.forEach((r, idx) => {
        insert.run({
          block_id: block.id,
          name: r.name,
          base_qty: r.baseQty,
          unit: r.unit,
          calories: r.calories,
          protein_g: r.protein,
          carbs_g: r.carbs,
          fats_g: r.fats,
          sort_order: idx + 1,
        })
      })
    }
  })
  tx()
}
