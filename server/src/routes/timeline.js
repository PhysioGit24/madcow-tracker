import { Router } from 'express'
import * as q from '../db/queries.js'

const today = () => new Date().toISOString().slice(0, 10)

// Reshape a timeline_ingredients row (+ actual_qty for the day) into the API shape.
function shapeIngredient(row) {
  return {
    id: row.id,
    name: row.name,
    baseQty: row.base_qty,
    actualQty: row.actual_qty,
    unit: row.unit,
    calories: row.calories,
    protein: row.protein_g,
    carbs: row.carbs_g,
    fats: row.fats_g,
  }
}

// Reshape a nutrition_timeline row (+ completed flag) into the API shape, with the
// block's structured ingredients (and the day's actual amounts) attached.
function shapeBlock(db, row, date) {
  return {
    id: row.id,
    timeBlock: row.time_block,
    eventType: row.event_type,
    primaryAction: row.primary_action,
    mealPrepIngredients: row.meal_prep_ingredients, // plain recipe (non-structured blocks)
    calories: row.calories,
    protein: row.protein_g,
    carbs: row.carbs_g,
    fats: row.fats_g,
    keyMicros: row.key_micros, // prominent micronutrient note
    pushTrigger: row.push_trigger, // null when there is no reminder
    completed: !!row.completed,
    multiplier: row.multiplier, // deprecated; superseded by per-ingredient amounts
    ingredients: q.getIngredientsForDate(db, row.id, date).map(shapeIngredient),
  }
}

export function createTimelineRouter(db) {
  const router = Router()

  // Today's checklist: every timeline block plus whether it's ticked today.
  // Completion is keyed by calendar date, so a fresh day returns an empty slate.
  router.get('/today', (_req, res) => {
    const date = today()
    res.json({ date, blocks: q.getTimelineForDate(db, date).map((row) => shapeBlock(db, row, date)) })
  })

  // Set the actual amount eaten of an ingredient today. Body: { actualQty >= 0 }.
  // Declared before PATCH /:id so "ingredients" isn't captured as a block id.
  router.patch('/ingredients/:id', (req, res) => {
    const { actualQty } = req.body ?? {}
    if (typeof actualQty !== 'number' || !Number.isFinite(actualQty) || actualQty < 0) {
      return res.status(400).json({ error: 'actualQty must be a non-negative number' })
    }
    const ingredient = q.getIngredient(db, Number(req.params.id))
    if (!ingredient) return res.status(404).json({ error: 'Ingredient not found' })

    q.setIngredientActualQty(db, ingredient.id, today(), actualQty)
    res.json({ ok: true })
  })

  // Tick / untick one block for today. Body: { completed: boolean }.
  router.post('/:id/complete', (req, res) => {
    const { completed } = req.body ?? {}
    if (typeof completed !== 'boolean') {
      return res.status(400).json({ error: 'completed must be a boolean' })
    }
    const block = q.getTimelineBlock(db, Number(req.params.id))
    if (!block) return res.status(404).json({ error: 'Timeline block not found' })

    q.setTimelineCompletion(db, block.id, today(), completed)
    res.json({ ok: true })
  })

  // Set the portion multiplier for a block today (the "Quantity Multiplier" /
  // manual override). Body: { multiplier: number > 0 }. Logs the block if needed.
  router.patch('/:id', (req, res) => {
    const { multiplier } = req.body ?? {}
    if (typeof multiplier !== 'number' || !Number.isFinite(multiplier) || multiplier <= 0) {
      return res.status(400).json({ error: 'multiplier must be a positive number' })
    }
    const block = q.getTimelineBlock(db, Number(req.params.id))
    if (!block) return res.status(404).json({ error: 'Timeline block not found' })

    q.setTimelineMultiplier(db, block.id, today(), multiplier)
    res.json({ ok: true })
  })

  return router
}
