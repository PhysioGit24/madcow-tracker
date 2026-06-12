import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryDb } from '../db/init.js'
import { createApp } from '../app.js'
import * as q from '../db/queries.js'

async function withServer(run) {
  const db = createMemoryDb()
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

const postJson = (base, path, body) =>
  fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

const putJson = (base, path, body) =>
  fetch(`${base}${path}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

test('POST /weight rejects non-positive weight', async () => {
  await withServer(async ({ base }) => {
    const res = await postJson(base, '/api/health/weight', { weightKg: 0 })
    assert.equal(res.status, 400)
  })
})

test('POST then GET /weight returns ordered history', async () => {
  await withServer(async ({ base }) => {
    await postJson(base, '/api/health/weight', { weightKg: 80.5 })
    await postJson(base, '/api/health/weight', { weightKg: 80.1 })
    const history = await (await fetch(`${base}/api/health/weight`)).json()
    assert.equal(history.length, 2)
    assert.equal(history[0].weight_kg, 80.5)
  })
})

test('PUT /targets validates all four macros', async () => {
  await withServer(async ({ base }) => {
    const res = await putJson(base, '/api/health/targets', { calories: 2000, protein: 150, carbs: 200 })
    assert.equal(res.status, 400) // fats missing
  })
})

test('PUT /targets upserts today and is overwritable', async () => {
  await withServer(async ({ base, db }) => {
    await putJson(base, '/api/health/targets', { calories: 2000, protein: 150, carbs: 200, fats: 60 })
    await putJson(base, '/api/health/targets', { calories: 2200, protein: 160, carbs: 210, fats: 65 })
    const today = new Date().toISOString().slice(0, 10)
    const target = q.getDailyTarget(db, today)
    assert.equal(target.calories, 2200)
    const count = db.prepare('SELECT COUNT(*) AS n FROM daily_targets').get()
    assert.equal(count.n, 1)
  })
})
