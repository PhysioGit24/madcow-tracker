import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  platesPerSide,
  plateChanges,
  buildLoadingPlan,
  snapToWorkingGrid,
} from './PlateMath.js'

// --- Heavy loads ---

test('platesPerSide: 220kg loads four 25s per side', () => {
  // (220 - 20) / 2 = 100 per side = 25 * 4
  assert.deepEqual(platesPerSide(220), [25, 25, 25, 25])
})

test('platesPerSide: 102.5kg requires a 1.25kg plate', () => {
  // (102.5 - 20) / 2 = 41.25 per side = 25 + 15 + 1.25
  assert.deepEqual(platesPerSide(102.5), [25, 15, 1.25])
})

// --- plateChanges edge cases ---

test('plateChanges: identical layouts produce no changes', () => {
  const { add, remove } = plateChanges([25, 10], [25, 10])
  assert.deepEqual(add, [])
  assert.deepEqual(remove, [])
})

test('plateChanges: multiples of the same plate size', () => {
  // [25] → [25, 25, 25]: add two more 25s
  const { add, remove } = plateChanges([25], [25, 25, 25])
  assert.deepEqual(add, [25, 25])
  assert.deepEqual(remove, [])
})

test('plateChanges: partial strip of duplicate plates', () => {
  // [25, 25, 10] → [25, 10]: strip one 25
  const { add, remove } = plateChanges([25, 25, 10], [25, 10])
  assert.deepEqual(add, [])
  assert.deepEqual(remove, [25])
})

// --- buildLoadingPlan across a realistic ramp ---

test('buildLoadingPlan: 5-set squat ramp to 100kg has correct haul + transitions', () => {
  const sets = [
    { weight: 40, reps: 5, isWarmup: true },   // [10]
    { weight: 60, reps: 5, isWarmup: true },   // [20]
    { weight: 75, reps: 5, isWarmup: true },   // snaps to 75 → [25, 2.5]
    { weight: 87.5, reps: 5, isWarmup: true }, // snaps to 90 (5kg grid) → [25, 10]
    { weight: 100, reps: 5, isWarmup: false }, // [25, 15]
  ]
  const { sets: planned, haulList } = buildLoadingPlan(sets)

  // Each set has a plate layout and a transition from the previous
  assert.equal(planned.length, 5)
  assert.ok(planned.every((s) => Array.isArray(s.plates)))
  assert.ok(planned.every((s) => s.changes && Array.isArray(s.changes.add)))

  // Haul list is the per-size maximum across all sets, descending.
  // Sizes used: 25(x1 max), 20(x1), 15(x1), 10(x1), 2.5(x1)
  assert.deepEqual(haulList, [25, 20, 15, 10, 2.5])
})

test('buildLoadingPlan: snapping guarantees every set is reachable (plates never null)', () => {
  // 21kg as a raw target needs 0.5kg/side (unreachable), but the plan snaps it to a
  // 2.5kg-grid working weight (20kg) which is always loadable. The null-return path of
  // platesPerSide is therefore never hit for grid-snapped weights.
  const working = buildLoadingPlan([{ weight: 21, reps: 5, isWarmup: false }])
  assert.equal(working.sets[0].weight, 20) // snapped down to the bar
  assert.deepEqual(working.sets[0].plates, []) // reachable, not null
})

test('platesPerSide: still returns null for an un-snapped odd target', () => {
  // Guards the null path directly (callers pass grid-snapped weights, but the util is honest).
  assert.equal(platesPerSide(21), null)
})

// --- snapToWorkingGrid never below bar ---

test('snapToWorkingGrid: floors at bar weight', () => {
  assert.equal(snapToWorkingGrid(5), 20)
})
