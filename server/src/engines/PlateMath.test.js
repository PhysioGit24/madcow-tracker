import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  BAR_KG,
  snapToWarmupGrid,
  snapToWorkingGrid,
  platesPerSide,
  plateChanges,
  buildLoadingPlan,
  buildRampPlan,
  WARMUP_PLATES,
} from './PlateMath.js'

// --- snapToWarmupGrid ---

test('snapToWarmupGrid: exact 5kg multiple unchanged', () => {
  assert.equal(snapToWarmupGrid(100), 100)
  assert.equal(snapToWarmupGrid(60), 60)
  assert.equal(snapToWarmupGrid(20), 20)
})

test('snapToWarmupGrid: rounds to nearest 5kg', () => {
  assert.equal(snapToWarmupGrid(102), 100)
  assert.equal(snapToWarmupGrid(103), 105)
  assert.equal(snapToWarmupGrid(57.5), 60)
})

test('snapToWarmupGrid: never goes below bar weight', () => {
  assert.equal(snapToWarmupGrid(0), BAR_KG)
  assert.equal(snapToWarmupGrid(15), BAR_KG)
})

// --- snapToWorkingGrid ---

test('snapToWorkingGrid: rounds to nearest 2.5kg', () => {
  assert.equal(snapToWorkingGrid(101), 100)     // 101/2.5 = 40.4 → rounds down
  assert.equal(snapToWorkingGrid(101.25), 102.5) // 101.25/2.5 = 40.5 → rounds up (JS tie-break)
  assert.equal(snapToWorkingGrid(101.3), 102.5)  // 101.3/2.5 = 40.52 → rounds up
  assert.equal(snapToWorkingGrid(102.5), 102.5)
})

// --- platesPerSide ---

test('platesPerSide: bar weight only = no plates', () => {
  assert.deepEqual(platesPerSide(20), [])
})

test('platesPerSide: standard weights load correctly', () => {
  assert.deepEqual(platesPerSide(60), [20])          // per side: 20
  assert.deepEqual(platesPerSide(80), [25, 5])        // per side: 25+5=30 (greedy picks 25 first)
  assert.deepEqual(platesPerSide(100), [25, 15])      // per side: 25+15=40
  assert.deepEqual(platesPerSide(120), [25, 25])       // per side: 25+25=50 (greedy takes second 25)
  assert.deepEqual(platesPerSide(140), [25, 25, 10])  // per side: 25+25+10=60 (greedy takes second 25)
})

test('platesPerSide: 1.25kg plate used when needed', () => {
  assert.deepEqual(platesPerSide(22.5), [1.25])
})

test('platesPerSide: 1.25kg plate unavailable during warmup returns null', () => {
  assert.equal(platesPerSide(22.5, WARMUP_PLATES), null)
})

test('platesPerSide: unreachable weight returns null', () => {
  assert.equal(platesPerSide(21), null) // 0.5kg per side — no plate for that
})

// --- plateChanges ---

test('plateChanges: empty to plates = all adds', () => {
  const { add, remove } = plateChanges([], [20, 10])
  assert.deepEqual(add, [20, 10])
  assert.deepEqual(remove, [])
})

test('plateChanges: adding a plate', () => {
  const { add, remove } = plateChanges([20], [20, 10])
  assert.deepEqual(add, [10])
  assert.deepEqual(remove, [])
})

test('plateChanges: stripping and adding', () => {
  // Going from [20, 10, 5] → [25, 15]: strip [20,10,5], add [25,15]
  const { add, remove } = plateChanges([20, 10, 5], [25, 15])
  assert.deepEqual(add, [25, 15])
  assert.deepEqual(remove, [20, 10, 5])
})

// --- buildLoadingPlan ---

test('buildLoadingPlan: warmup weights are snapped to 5kg grid', () => {
  const sets = [
    { weight: 42, reps: 5, isWarmup: true },
    { weight: 100, reps: 5, isWarmup: false },
  ]
  const { sets: planned } = buildLoadingPlan(sets)
  assert.equal(planned[0].weight, 40) // snapped from 42 → 40
  assert.equal(planned[1].weight, 100)
})

test('buildLoadingPlan: warmup sets use WARMUP_PLATES only (no 1.25kg)', () => {
  // 22.5kg as a working set uses a 1.25kg plate; as warmup it snaps to 25kg → 2.5kg plate
  const workingSets = [{ weight: 22.5, reps: 5, isWarmup: false }]
  const { sets: ws } = buildLoadingPlan(workingSets)
  assert.deepEqual(ws[0].plates, [1.25])

  // Same weight as warmup: snaps to 25kg, loads with 2.5kg plate (no 1.25 allowed)
  const warmupSets = [{ weight: 22.5, reps: 5, isWarmup: true }]
  const { sets: wm } = buildLoadingPlan(warmupSets)
  assert.equal(wm[0].weight, 25)
  assert.deepEqual(wm[0].plates, [2.5])
  assert.ok(!wm[0].plates.includes(1.25))
})

test('buildLoadingPlan: haul list covers all unique plates needed across all sets', () => {
  const sets = [
    { weight: 60, reps: 5, isWarmup: true },  // → [20]
    { weight: 80, reps: 5, isWarmup: true },  // → [25, 5]  (greedy: 25+5=30)
    { weight: 100, reps: 5, isWarmup: false }, // → [25, 15]
  ]
  const { haulList } = buildLoadingPlan(sets)
  // max per plate: 25×1, 20×1, 15×1, 5×1 → [25, 20, 15, 5]
  assert.deepEqual(haulList, [25, 20, 15, 5])
})

test('buildLoadingPlan: first set changes = load from scratch', () => {
  const sets = [{ weight: 60, reps: 5, isWarmup: true }]
  const { sets: planned } = buildLoadingPlan(sets)
  assert.deepEqual(planned[0].changes.add, [20])
  assert.deepEqual(planned[0].changes.remove, [])
})

// --- buildRampPlan (Smart Lazy Loading) ---

const platesOf = (plan) => plan.map((s) => s.platesPerSide)

test('buildRampPlan: the [50,65,75,90,100] case proves Priority B (no heavy strip)', () => {
  const plan = buildRampPlan([50, 65, 75, 90, 100])

  // Full additive trace: never strips the heaviest 15kg base.
  assert.deepEqual(platesOf(plan), [
    [15],            // Set 1: greedy
    [15, 5, 2.5],    // Set 2: pure addition (slide 5 + 2.5 on)
    [15, 10, 2.5],   // Set 3: anchor 15, swap 5→10 (NOT 20!)
    [15, 10, 10],    // Set 4: anchor 15, build with 10s (not a 2nd 15)
    [15, 10, 10, 5], // Set 5: pure addition — the ideal top set
  ])

  // Top set is the requested shape.
  assert.deepEqual(plan[4].platesPerSide, [15, 10, 10, 5])
  // Every set keeps the original 15kg anchor on the bar.
  assert.ok(plan.every((s) => s.platesPerSide[0] === 15))
  // 4-plate-per-side cap respected throughout.
  assert.ok(plan.every((s) => s.platesPerSide.length <= 4))

  // Spec's exact Priority-B example: from [15,5,2.5] @22.5 → 27.5/side, the
  // result MUST be [15,10,2.5] (keep the 15, swap 5→10) — never [20,5,2.5].
  assert.deepEqual(plan[1].platesPerSide, [15, 5, 2.5]) // the [22.5] state
  assert.deepEqual(plan[2].platesPerSide, [15, 10, 2.5]) // → [27.5]
  assert.equal(plan[2].strategy, 'anchor')
  assert.match(plan[2].actionText, /Keep the 15kg base/)
})

test('buildRampPlan: rounds 1-4 to 5kg and the top set to 2.5kg', () => {
  const plan = buildRampPlan([62, 73, 84, 93, 101])
  assert.deepEqual(
    plan.map((s) => s.targetWeight),
    [60, 75, 85, 95, 100], // 62→60, 73→75, 84→85, 93→95 (nearest 5); 101→100 (nearest 2.5)
  )
})

test('buildRampPlan: Set 1 uses standard greedy', () => {
  const plan = buildRampPlan([100, 100, 100, 100, 100])
  assert.deepEqual(plan[0].platesPerSide, [20, 20]) // 40/side greedy
  assert.equal(plan[0].strategy, 'greedy')
  assert.match(plan[0].actionText, /^Load /)
})

test('buildRampPlan: a light set forces full consolidation (Priority C)', () => {
  // Drop back down after a heavy set — addition/anchor can't lighten, so reset.
  const plan = buildRampPlan([100, 100, 100, 100, 50])
  assert.equal(plan[4].strategy, 'greedy')
  assert.deepEqual(plan[4].platesPerSide, [15]) // 15/side fresh
})

test('buildRampPlan: 40kg top set ramp loads cleanly — 30kg set is a single [5]', () => {
  // Day-A style ramp to a 40kg top set. The 30kg set (5kg/side) must be [5],
  // never [2.5,1.25,1.25]. Light sets have no heavy base, so each is clean greedy.
  const plan = buildRampPlan([20, 25, 30, 35, 40], { round: false })
  assert.deepEqual(platesOf(plan), [
    [],          // 20kg — empty bar
    [2.5],       // 25kg — 2.5/side
    [5],         // 30kg — 5/side: a SINGLE [5], not [2.5,1.25,1.25]
    [5, 2.5],    // 35kg — 7.5/side
    [10],        // 40kg — 10/side: a single [10], not [5,2.5,1.25,1.25]
  ])
})

test('buildRampPlan: warm-up sets never use a 1.25kg plate', () => {
  // Across a spread of working weights, no warm-up (non-top) set may contain 1.25.
  for (const top of [40, 60, 82.5, 95, 117.5]) {
    const plan = buildRampPlan([top * 0.5, top * 0.625, top * 0.75, top * 0.875, top])
    plan.slice(0, 4).forEach((s) => {
      assert.ok(
        !s.platesPerSide.includes(1.25),
        `warm-up ${s.targetWeight}kg used a 1.25: ${s.platesPerSide}`
      )
    })
  }
})
