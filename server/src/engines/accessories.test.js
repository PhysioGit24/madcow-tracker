import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accessoryTarget, accessoriesForDay } from './accessories.js'

// --- accessoryTarget ---

test('accessoryTarget: reps, max, hold, and distance render correctly', () => {
  assert.equal(accessoryTarget({ sets: 3, reps: 10 }), '3 × 10')
  assert.equal(accessoryTarget({ sets: 3, reps: 'max' }), '3 × max')
  assert.equal(accessoryTarget({ sets: 3, hold: 60 }), '3 × 60s')
  assert.equal(accessoryTarget({ sets: 3, distance: 50 }), '3 × 50m')
})

// --- accessoriesForDay ---

test('Day A accessories: hyperextensions, sit-ups, plank', () => {
  const a = accessoriesForDay('A')
  assert.deepEqual(a.map((x) => x.name), ['Weighted Hyperextensions', 'Sit-ups', 'Plank'])
  assert.equal(a.find((x) => x.name === 'Sit-ups').target, '3 × max')
  assert.equal(a.find((x) => x.name === 'Plank').target, '3 × 60s')
})

test('Day B accessories: dips, curls, lateral raises all 3 sets', () => {
  const b = accessoriesForDay('B')
  assert.deepEqual(b.map((x) => x.name), ['Weighted Dips', 'Barbell Curls', 'Dumbbell Lateral Raises'])
  assert.equal(b.find((x) => x.name === 'Dumbbell Lateral Raises').target, '3 × 10')
})

test('Day C flips weekly: Y-T-W on even weeks, Farmer\'s Walks on odd', () => {
  const week1 = accessoriesForDay('C', 0).map((x) => x.name)
  const week2 = accessoriesForDay('C', 1).map((x) => x.name)
  assert.deepEqual(week1, ['Pull-ups', 'Y-T-W Postural Circuit'])
  assert.deepEqual(week2, ['Pull-ups', "Farmer's Walks"])
  // Pull-ups appear in both variants.
  assert.ok(week1.includes('Pull-ups') && week2.includes('Pull-ups'))
})

test('Day C weekIndex wraps (2 → week 1 again)', () => {
  assert.deepEqual(accessoriesForDay('C', 2), accessoriesForDay('C', 0))
  assert.deepEqual(accessoriesForDay('C', 3), accessoriesForDay('C', 1))
})

test('Farmer\'s Walks shows distance in metres', () => {
  const fw = accessoriesForDay('C', 1).find((x) => x.name === "Farmer's Walks")
  assert.equal(fw.target, '3 × 50m')
})
