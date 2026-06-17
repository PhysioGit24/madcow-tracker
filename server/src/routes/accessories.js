import { Router } from 'express'
import { shapeAccessory, isTargetEditable } from '../engines/accessories.js'
import * as q from '../db/queries.js'

const DAY_TYPES = ['A', 'B', 'C']

export function createAccessoryRouter(db) {
  const router = Router()

  // The full accessory roster, grouped nowhere (client groups by dayType).
  router.get('/', (_req, res) => {
    res.json(q.getAllAccessories(db).map(shapeAccessory))
  })

  // The accessories scheduled for one training day.
  router.get('/:dayType', (req, res) => {
    const dayType = String(req.params.dayType).toUpperCase()
    if (!DAY_TYPES.includes(dayType)) {
      return res.status(400).json({ error: 'dayType must be A, B or C' })
    }
    res.json(q.getAccessoriesForDay(db, dayType).map(shapeAccessory))
  })

  // Update an accessory's editable fields. Body may carry { weight } and/or
  // { target }. weight is editable on every accessory (kg, >= 0); target is only
  // editable on bodyweight movements (BW_Reps / BW_Time).
  router.patch('/:id', (req, res) => {
    const accessory = q.getAccessory(db, Number(req.params.id))
    if (!accessory) return res.status(404).json({ error: 'Accessory not found' })

    const { weight, target } = req.body ?? {}
    if (weight === undefined && target === undefined) {
      return res.status(400).json({ error: 'Provide weight and/or target to update' })
    }

    if (weight !== undefined) {
      if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0) {
        return res.status(400).json({ error: 'weight must be a non-negative number' })
      }
    }

    if (target !== undefined) {
      if (!isTargetEditable(accessory.tracking_type)) {
        return res.status(400).json({ error: `target is not editable for a ${accessory.tracking_type} accessory` })
      }
      if (typeof target !== 'string' || target.trim() === '') {
        return res.status(400).json({ error: 'target must be a non-empty string' })
      }
    }

    if (weight !== undefined) q.updateAccessoryWeight(db, accessory.id, weight)
    if (target !== undefined) q.updateAccessoryTarget(db, accessory.id, target.trim())

    res.json(shapeAccessory(q.getAccessory(db, accessory.id)))
  })

  return router
}
