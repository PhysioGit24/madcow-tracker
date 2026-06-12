import { createMemoryDb } from '../../src/db/init.js'
import { createApp } from '../../src/app.js'
import * as q from '../../src/db/queries.js'

// Boot the real app on an ephemeral port with a seeded in-memory DB.
// Returns { base, db, close }.
export async function startTestServer({ fetchFn, seedWeights } = {}) {
  const db = createMemoryDb()
  if (seedWeights) q.setAllWorkingWeights(db, seedWeights)

  const app = createApp(db, { fetchFn })
  const server = app.listen(0)
  await new Promise((r) => server.once('listening', r))

  const base = `http://localhost:${server.address().port}`
  return {
    base,
    db,
    close: () => new Promise((r) => server.close(r)),
  }
}

export const DEFAULT_WEIGHTS = {
  Squat: 100,
  'Bench Press': 80,
  'Barbell Row': 70,
  'Overhead Press': 60,
  Deadlift: 120,
}

export const getJson = async (base, path) => {
  const res = await fetch(`${base}${path}`)
  return { status: res.status, body: await res.json() }
}

export const sendJson = async (base, method, path, body) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

// Fetch today's session, log every set at its target reps, then complete it.
// Returns the completion response body (incl. progressions).
export async function playThroughSession(base) {
  const { body: session } = await getJson(base, '/api/workout/today')
  for (const ex of session.exercises) {
    for (const set of ex.sets) {
      await sendJson(base, 'POST', `/api/workout/sessions/${session.sessionId}/sets/${set.id}`, {
        actualReps: set.targetReps,
      })
    }
  }
  const { body } = await sendJson(base, 'POST', `/api/workout/sessions/${session.sessionId}/complete`)
  return { session, completion: body }
}
