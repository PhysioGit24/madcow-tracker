import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSession, applyProgression, NEXT_DAY, DAY_EXERCISES } from './MadcowEngine.js'

const EXERCISES = [
  { name: 'Squat',          category: 'lower', current_working_weight: 100, weekly_increment: 5 },
  { name: 'Bench Press',    category: 'upper', current_working_weight: 80,  weekly_increment: 2.5 },
  { name: 'Barbell Row',    category: 'upper', current_working_weight: 70,  weekly_increment: 2.5 },
  { name: 'Overhead Press', category: 'upper', current_working_weight: 60,  weekly_increment: 2.5 },
  { name: 'Deadlift',       category: 'lower', current_working_weight: 120, weekly_increment: 5 },
]

// --- Day rotation ---

test('NEXT_DAY rotation: A→B→C→A', () => {
  assert.equal(NEXT_DAY['A'], 'B')
  assert.equal(NEXT_DAY['B'], 'C')
  assert.equal(NEXT_DAY['C'], 'A')
})

// --- generateSession Day A (Monday) ---

test('Day A: generates 3 exercises with 5 sets each', () => {
  const session = generateSession(EXERCISES, 'A')
  assert.equal(session.length, 3)
  for (const ex of session) {
    assert.equal(ex.sets.length, 5)
  }
})

test('Day A: last set is the working set (not warmup)', () => {
  const session = generateSession(EXERCISES, 'A')
  for (const ex of session) {
    assert.equal(ex.sets[4].isWarmup, false)
  }
})

test('Day A: sets 1–4 are warmups', () => {
  const session = generateSession(EXERCISES, 'A')
  for (const ex of session) {
    for (let i = 0; i < 4; i++) {
      assert.equal(ex.sets[i].isWarmup, true)
    }
  }
})

test('Day A: top set weight equals working weight (squat = 100kg)', () => {
  const session = generateSession(EXERCISES, 'A')
  const squat = session.find(e => e.exerciseName === 'Squat')
  assert.equal(squat.sets[4].weight, 100)
})

test('Day A: set weights are strictly ascending', () => {
  const session = generateSession(EXERCISES, 'A')
  for (const ex of session) {
    for (let i = 1; i < ex.sets.length; i++) {
      assert.ok(ex.sets[i].weight >= ex.sets[i - 1].weight, `${ex.exerciseName} set ${i + 1} not ascending`)
    }
  }
})

test('Day A: exercises are Squat, Bench Press, Barbell Row', () => {
  const session = generateSession(EXERCISES, 'A')
  assert.deepEqual(session.map(e => e.exerciseName), DAY_EXERCISES['A'])
})

// --- generateSession Day B (Wednesday) ---

test('Day B: generates 3 exercises with 4 sets each', () => {
  const session = generateSession(EXERCISES, 'B')
  assert.equal(session.length, 3)
  for (const ex of session) {
    assert.equal(ex.sets.length, 4)
  }
})

test('Day B: top set ≤ 90% of working weight', () => {
  const session = generateSession(EXERCISES, 'B')
  const squat = session.find(e => e.exerciseName === 'Squat')
  assert.ok(squat.sets[3].weight <= 100 * 0.9 + 2.5, 'Day B top set should be ≤ 90% working weight')
})

test('Day B: exercises are Squat, Overhead Press, Deadlift', () => {
  const session = generateSession(EXERCISES, 'B')
  assert.deepEqual(session.map(e => e.exerciseName), DAY_EXERCISES['B'])
})

// --- generateSession Day C (Friday) ---

test('Day C: generates 3 exercises with 6 sets each (ramp + PR + back-off)', () => {
  const session = generateSession(EXERCISES, 'C')
  assert.equal(session.length, 3)
  for (const ex of session) {
    assert.equal(ex.sets.length, 6)
  }
})

test('Day C: the PR set (set 5) targets next week progression weight at 3 reps', () => {
  const session = generateSession(EXERCISES, 'C')
  const squat = session.find(e => e.exerciseName === 'Squat')
  // Squat working weight 100kg + 5kg increment = 105kg
  assert.equal(squat.sets[4].weight, 105)
  assert.equal(squat.sets[4].reps, 3)
})

test('Day C: the back-off set (set 6) is 8 reps at ~80% of the PR set', () => {
  const session = generateSession(EXERCISES, 'C')
  const squat = session.find(e => e.exerciseName === 'Squat')
  const pr = squat.sets[4].weight        // 105
  const backoff = squat.sets[5]
  assert.equal(backoff.reps, 8)
  // 80% of 105 = 84, snapped to the nearest 5kg = 85
  assert.equal(backoff.weight, 85)
  assert.ok(backoff.weight < pr, 'back-off must be lighter than the PR set')
})

// --- applyProgression ---

test('applyProgression: successful top set increments weight', () => {
  const squat = EXERCISES.find(e => e.name === 'Squat')
  const newWeight = applyProgression(squat, 3)
  assert.equal(newWeight, 105)
})

test('applyProgression: failed top set keeps weight unchanged', () => {
  const squat = EXERCISES.find(e => e.name === 'Squat')
  const newWeight = applyProgression(squat, 2)
  assert.equal(newWeight, 100)
})

test('applyProgression: upper body increments by 2.5kg', () => {
  const bench = EXERCISES.find(e => e.name === 'Bench Press')
  const newWeight = applyProgression(bench, 3)
  assert.equal(newWeight, 82.5)
})
