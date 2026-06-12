import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateSession, applyProgression } from './MadcowEngine.js'

const mkExercises = (overrides = {}) =>
  [
    { name: 'Squat', category: 'lower', current_working_weight: 100, weekly_increment: 5 },
    { name: 'Bench Press', category: 'upper', current_working_weight: 80, weekly_increment: 2.5 },
    { name: 'Barbell Row', category: 'upper', current_working_weight: 70, weekly_increment: 2.5 },
    { name: 'Overhead Press', category: 'upper', current_working_weight: 60, weekly_increment: 2.5 },
    { name: 'Deadlift', category: 'lower', current_working_weight: 120, weekly_increment: 5 },
  ].map((e) => ({ ...e, ...(overrides[e.name] ?? {}) }))

test('generateSession: skips a missing exercise gracefully', () => {
  // Drop Bench Press entirely; Day A should then only return Squat + Barbell Row.
  const exercises = mkExercises().filter((e) => e.name !== 'Bench Press')
  const session = generateSession(exercises, 'A')
  assert.deepEqual(session.map((e) => e.exerciseName), ['Squat', 'Barbell Row'])
})

test('generateSession: ramp weights are monotonically non-decreasing for all day types', () => {
  for (const day of ['A', 'B', 'C']) {
    const session = generateSession(mkExercises(), day)
    for (const ex of session) {
      // Day C ends with a deliberate back-off set (lighter than the PR), so only
      // the ramp up to and including the PR set must be non-decreasing.
      const ramp = day === 'C' ? ex.sets.slice(0, -1) : ex.sets
      for (let i = 1; i < ramp.length; i++) {
        assert.ok(
          ramp[i].weight >= ramp[i - 1].weight,
          `${day}/${ex.exerciseName} set ${i + 1} dropped below previous`
        )
      }
    }
  }
})

test('generateSession: bar-only working weight produces no negative plates', () => {
  const exercises = mkExercises({ Squat: { current_working_weight: 0 } })
  const session = generateSession(exercises, 'A')
  const squat = session.find((e) => e.exerciseName === 'Squat')
  for (const s of squat.sets) {
    assert.ok(s.plates === null || s.plates.every((p) => p > 0))
    assert.ok(s.weight >= 20)
  }
})

test('generateSession: Day B top set is 90%-snapped (Squat 100 → 90)', () => {
  const session = generateSession(mkExercises(), 'B')
  const squat = session.find((e) => e.exerciseName === 'Squat')
  assert.equal(squat.sets[squat.sets.length - 1].weight, 90)
})

test('applyProgression: exactly 3 reps still counts as success', () => {
  const squat = { current_working_weight: 100, weekly_increment: 5 }
  assert.equal(applyProgression(squat, 3), 105)
})

test('applyProgression: 0 reps stalls', () => {
  const squat = { current_working_weight: 100, weekly_increment: 5 }
  assert.equal(applyProgression(squat, 0), 100)
})
