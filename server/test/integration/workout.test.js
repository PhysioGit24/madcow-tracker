import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as q from '../../src/db/queries.js'
import { startTestServer, DEFAULT_WEIGHTS, getJson, sendJson, playThroughSession } from './helpers.js'

test('workout lifecycle: A → B → C drives weekly progression', async () => {
  const { base, db, close } = await startTestServer({ seedWeights: DEFAULT_WEIGHTS })
  try {
    // Day A
    const a = await playThroughSession(base)
    assert.equal(a.session.dayType, 'A')
    assert.deepEqual(a.completion.progressions, []) // no progression on A

    // Day B
    const b = await playThroughSession(base)
    assert.equal(b.session.dayType, 'B')
    assert.deepEqual(b.completion.progressions, [])

    // Day C — top sets hit, weights should bump
    const c = await playThroughSession(base)
    assert.equal(c.session.dayType, 'C')
    const squatProg = c.completion.progressions.find((p) => p.exercise === 'Squat')
    assert.equal(squatProg.from, 100)
    assert.equal(squatProg.to, 105) // +5kg lower body
    assert.equal(squatProg.stalled, false)

    // Persisted working weight reflects the bump
    assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 105)
    assert.equal(q.getExerciseByName(db, 'Bench Press').current_working_weight, 82.5) // +2.5kg upper

    // Rotation wraps back to Day A, now at the heavier weight
    const { body: next } = await getJson(base, '/api/workout/today')
    assert.equal(next.dayType, 'A')
    const squat = next.exercises.find((e) => e.exerciseName === 'Squat')
    assert.equal(squat.sets[squat.sets.length - 1].targetWeight, 105)
  } finally {
    await close()
  }
})

test('workout lifecycle: failed Day C top set stalls that lift only', async () => {
  const { base, db, close } = await startTestServer({ seedWeights: DEFAULT_WEIGHTS })
  try {
    await playThroughSession(base) // A
    await playThroughSession(base) // B

    // Day C — log everything at target EXCEPT the squat PR set (fail it). The PR
    // set is the HEAVIEST set, not the last one (the last set is the back-off).
    const { body: session } = await getJson(base, '/api/workout/today')
    assert.equal(session.dayType, 'C')
    for (const ex of session.exercises) {
      const prWeight = Math.max(...ex.sets.map((s) => s.targetWeight))
      for (const set of ex.sets) {
        const isSquatPr = ex.exerciseName === 'Squat' && set.targetWeight === prWeight
        const reps = isSquatPr ? 1 : set.targetReps
        await sendJson(base, 'POST', `/api/workout/sessions/${session.sessionId}/sets/${set.id}`, { actualReps: reps })
      }
    }
    const { body: completion } = await sendJson(base, 'POST', `/api/workout/sessions/${session.sessionId}/complete`)

    const squatProg = completion.progressions.find((p) => p.exercise === 'Squat')
    assert.equal(squatProg.stalled, true)
    assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 100) // unchanged

    // Bench still progressed
    assert.equal(q.getExerciseByName(db, 'Bench Press').current_working_weight, 82.5)
  } finally {
    await close()
  }
})

test('workout edge: unknown session id returns 404 on complete', async () => {
  const { base, close } = await startTestServer({ seedWeights: DEFAULT_WEIGHTS })
  try {
    const { status } = await sendJson(base, 'POST', '/api/workout/sessions/9999/complete')
    assert.equal(status, 404)
  } finally {
    await close()
  }
})
