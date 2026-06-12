import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer, getJson, sendJson } from './helpers.js'

test('health lifecycle: set targets, log weight twice, read ordered history', async () => {
  const { base, close } = await startTestServer()
  try {
    const t = await sendJson(base, 'PUT', '/api/health/targets', { calories: 2200, protein: 160, carbs: 210, fats: 65 })
    assert.equal(t.status, 200)

    await sendJson(base, 'POST', '/api/health/weight', { weightKg: 81.0 })
    await sendJson(base, 'POST', '/api/health/weight', { weightKg: 80.6 })

    const history = await getJson(base, '/api/health/weight')
    assert.equal(history.status, 200)
    assert.equal(history.body.length, 2)
    assert.equal(history.body[0].weight_kg, 81.0)
    assert.equal(history.body[1].weight_kg, 80.6)
  } finally {
    await close()
  }
})

test('health edge: invalid weight and incomplete targets are rejected', async () => {
  const { base, close } = await startTestServer()
  try {
    const w = await sendJson(base, 'POST', '/api/health/weight', { weightKg: -5 })
    assert.equal(w.status, 400)

    const t = await sendJson(base, 'PUT', '/api/health/targets', { calories: 2000 })
    assert.equal(t.status, 400)
  } finally {
    await close()
  }
})
