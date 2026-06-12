import { Router } from 'express'
import * as q from '../db/queries.js'

const today = () => new Date().toISOString().slice(0, 10)
const MACROS = ['calories', 'protein', 'carbs', 'fats']

export function createHealthRouter(db) {
  const router = Router()

  // Log a body weight reading.
  router.post('/weight', (req, res) => {
    const { weightKg } = req.body ?? {}
    if (typeof weightKg !== 'number' || weightKg <= 0) {
      return res.status(400).json({ error: 'weightKg must be a positive number' })
    }
    const id = q.insertBodyWeight(db, weightKg)
    res.status(201).json({ id })
  })

  // Body weight history for the Progress graph.
  router.get('/weight', (_req, res) => {
    res.json(q.getBodyWeightHistory(db))
  })

  // Set (or update) today's macro targets.
  router.put('/targets', (req, res) => {
    const body = req.body ?? {}
    for (const m of MACROS) {
      if (typeof body[m] !== 'number' || body[m] < 0) {
        return res.status(400).json({ error: `${m} must be a non-negative number` })
      }
    }
    const effectiveDate = body.effectiveDate ?? today()
    q.upsertDailyTarget(db, {
      effective_date: effectiveDate,
      calories: body.calories,
      protein: body.protein,
      carbs: body.carbs,
      fats: body.fats,
    })
    res.json({ ok: true, effectiveDate })
  })

  return router
}
