import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryDb } from '../db/init.js'
import { createApp } from '../app.js'
import * as q from '../db/queries.js'

// Spin up the app on an ephemeral port against a seeded in-memory DB.
async function withServer(seed, run) {
  const db = createMemoryDb()
  if (seed) seed(db)
  const app = createApp(db)
  const server = app.listen(0)
  await new Promise((r) => server.once('listening', r))
  const base = `http://localhost:${server.address().port}`
  try {
    await run({ db, base })
  } finally {
    server.close()
  }
}

const seedProgram = (db) =>
  q.setAllWorkingWeights(db, {
    Squat: 100,
    'Bench Press': 80,
    'Barbell Row': 70,
    'Overhead Press': 60,
    Deadlift: 120,
  })

test('GET /exercises returns the roster grouped by lift type with weights', async () => {
  await withServer(seedProgram, async ({ base }) => {
    const res = await fetch(`${base}/api/workout/exercises`)
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.length, 14) // 5 main barbell lifts + 9 accessories
    const squat = body.find((e) => e.name === 'Squat')
    assert.equal(squat.liftType, 'main')
    assert.equal(squat.currentWorkingWeight, 100)
    // All five barbell lifts are mains now; accessories are the supplementary list.
    assert.equal(body.find((e) => e.name === 'Deadlift').liftType, 'main')
    assert.equal(body.find((e) => e.name === 'Pull-ups').liftType, 'accessory')
  })
})

test('GET /exercises reports zero working weights on a fresh program', async () => {
  await withServer(null, async ({ base }) => {
    const body = await (await fetch(`${base}/api/workout/exercises`)).json()
    assert.ok(body.every((e) => e.currentWorkingWeight === 0))
  })
})

test('PUT /weights sets starting weights for the program', async () => {
  await withServer(null, async ({ base, db }) => {
    const res = await fetch(`${base}/api/workout/weights`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weights: { Squat: 100, 'Bench Press': 80, Deadlift: 120 } }),
    })
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.updated, 3)
    assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 100)
    assert.equal(q.getExerciseByName(db, 'Deadlift').current_working_weight, 120)
  })
})

test('PUT /weights rejects a non-positive weight on a main lift', async () => {
  await withServer(null, async ({ base, db }) => {
    const res = await fetch(`${base}/api/workout/weights`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weights: { Squat: 0 } }),
    })
    assert.equal(res.status, 400)
    assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 0)
  })
})

test('PUT /weights accepts 0 for an accessory (bodyweight)', async () => {
  await withServer(null, async ({ base, db }) => {
    const res = await fetch(`${base}/api/workout/weights`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weights: { 'Pull-ups': 0, 'Weighted Dips': 0 } }),
    })
    assert.equal(res.status, 200)
    assert.equal(q.getExerciseByName(db, 'Pull-ups').current_working_weight, 0)
    assert.equal(q.getExerciseByName(db, 'Weighted Dips').current_working_weight, 0)
  })
})

test('PUT /weights rejects a negative weight on any lift', async () => {
  await withServer(null, async ({ base, db }) => {
    const res = await fetch(`${base}/api/workout/weights`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weights: { 'Pull-ups': -5 } }),
    })
    assert.equal(res.status, 400)
    assert.equal(q.getExerciseByName(db, 'Pull-ups').current_working_weight, 0)
  })
})

test('PUT /weights rejects an unknown exercise name', async () => {
  await withServer(null, async ({ base }) => {
    const res = await fetch(`${base}/api/workout/weights`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weights: { Curl: 30 } }),
    })
    assert.equal(res.status, 400)
  })
})

test('GET /today creates and returns a Day A session', async () => {
  await withServer(seedProgram, async ({ base }) => {
    const res = await fetch(`${base}/api/workout/today`)
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.dayType, 'A')
    assert.deepEqual(body.exercises.map((e) => e.exerciseName), ['Squat', 'Bench Press', 'Barbell Row'])
    assert.equal(body.exercises[0].sets.length, 5)
    // Top working set equals the seeded squat weight
    assert.equal(body.exercises[0].sets[4].targetWeight, 100)
    // Day A accessory block: scheduled lifts with a target + editable weight.
    assert.deepEqual(
      body.accessories.map((a) => a.name),
      ['Weighted Hyperextensions', 'Sit-ups', 'Plank']
    )
    assert.equal(body.accessories.find((a) => a.name === 'Plank').target, '3 × 60s')
    assert.ok(body.accessories.every((a) => typeof a.weight === 'number'))
  })
})

test('GET /today is idempotent while a session is open', async () => {
  await withServer(seedProgram, async ({ base }) => {
    const a = await (await fetch(`${base}/api/workout/today`)).json()
    const b = await (await fetch(`${base}/api/workout/today`)).json()
    assert.equal(a.sessionId, b.sessionId)
  })
})

test('POST set result rejects invalid reps', async () => {
  await withServer(seedProgram, async ({ base }) => {
    const today = await (await fetch(`${base}/api/workout/today`)).json()
    const setId = today.exercises[0].sets[0].id
    const res = await fetch(`${base}/api/workout/sessions/${today.sessionId}/sets/${setId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualReps: -1 }),
    })
    assert.equal(res.status, 400)
  })
})

test('POST set result on unknown set returns 404', async () => {
  await withServer(seedProgram, async ({ base }) => {
    const today = await (await fetch(`${base}/api/workout/today`)).json()
    const res = await fetch(`${base}/api/workout/sessions/${today.sessionId}/sets/99999`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualReps: 5 }),
    })
    assert.equal(res.status, 404)
  })
})

test('completing a Day A session does not change working weights', async () => {
  await withServer(seedProgram, async ({ base, db }) => {
    const today = await (await fetch(`${base}/api/workout/today`)).json()
    const res = await fetch(`${base}/api/workout/sessions/${today.sessionId}/complete`, { method: 'POST' })
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.deepEqual(body.progressions, [])
    assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 100)
  })
})

test('completing an already-completed session returns 409', async () => {
  await withServer(seedProgram, async ({ base }) => {
    const today = await (await fetch(`${base}/api/workout/today`)).json()
    await fetch(`${base}/api/workout/sessions/${today.sessionId}/complete`, { method: 'POST' })
    const res = await fetch(`${base}/api/workout/sessions/${today.sessionId}/complete`, { method: 'POST' })
    assert.equal(res.status, 409)
  })
})

test('completing a Day C session with a successful top set increments weight', async () => {
  await withServer(seedProgram, async ({ base, db }) => {
    // Manually create a Day C session so we don't have to walk A→B→C.
    const sessionId = q.createSession(db, '2026-06-09', 'C')
    const squat = q.getExerciseByName(db, 'Squat')
    q.insertSets(db, [
      { session_id: sessionId, exercise_id: squat.id, set_number: 1, set_type: 'working', target_weight: 100, target_reps: 5 },
      { session_id: sessionId, exercise_id: squat.id, set_number: 2, set_type: 'working', target_weight: 105, target_reps: 3 },
    ])
    const topSet = q.getSetsForSession(db, sessionId).find((s) => s.set_number === 2)
    q.recordSetResult(db, topSet.id, 3) // hit the top set

    const res = await fetch(`${base}/api/workout/sessions/${sessionId}/complete`, { method: 'POST' })
    const body = await res.json()
    assert.equal(body.dayType, 'C')
    const squatProg = body.progressions.find((p) => p.exercise === 'Squat')
    assert.equal(squatProg.to, 105)
    assert.equal(squatProg.stalled, false)
    assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 105)
  })
})

test('completing a Day C session with a failed top set stalls the lift', async () => {
  await withServer(seedProgram, async ({ base, db }) => {
    const sessionId = q.createSession(db, '2026-06-09', 'C')
    const squat = q.getExerciseByName(db, 'Squat')
    q.insertSet(db, { session_id: sessionId, exercise_id: squat.id, set_number: 1, set_type: 'working', target_weight: 105, target_reps: 3 })
    const topSet = q.getSetsForSession(db, sessionId)[0]
    q.recordSetResult(db, topSet.id, 2) // missed reps

    const res = await fetch(`${base}/api/workout/sessions/${sessionId}/complete`, { method: 'POST' })
    const body = await res.json()
    const squatProg = body.progressions.find((p) => p.exercise === 'Squat')
    assert.equal(squatProg.stalled, true)
    assert.equal(q.getExerciseByName(db, 'Squat').current_working_weight, 100)
  })
})
