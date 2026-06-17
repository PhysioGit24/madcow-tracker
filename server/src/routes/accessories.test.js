import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryDb } from '../db/init.js'
import { createApp } from '../app.js'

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

const patch = (base, id, body) =>
  fetch(`${base}/api/accessories/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

test('GET /accessories/:day returns the day roster in order', async () => {
  await withServer(async ({ base }) => {
    const res = await fetch(`${base}/api/accessories/B`)
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.deepEqual(
      body.map((a) => a.name),
      ['Bodyweight Pull-ups', 'Y-T-W Postural Circuit', "Farmer's Walks"]
    )
    const pullups = body[0]
    assert.equal(pullups.trackingType, 'BW_Reps')
    assert.equal(pullups.editableTarget, true)
    assert.equal(pullups.display, '3 × Max')
  })
})

test('GET /accessories/:day rejects a bad day', async () => {
  await withServer(async ({ base }) => {
    assert.equal((await fetch(`${base}/api/accessories/Z`)).status, 400)
  })
})

test('PATCH /accessories/:id updates the weight on any accessory', async () => {
  await withServer(async ({ base }) => {
    const [dips] = await (await fetch(`${base}/api/accessories/A`)).json()
    const res = await patch(base, dips.id, { weight: 22.5 })
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.weight, 22.5)
  })
})

test('PATCH /accessories/:id updates the target on a bodyweight movement', async () => {
  await withServer(async ({ base }) => {
    const dayC = await (await fetch(`${base}/api/accessories/C`)).json()
    const plank = dayC.find((a) => a.name === 'Plank') // BW_Time
    const res = await patch(base, plank.id, { target: '90s' })
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.target, '90s')
    assert.equal(body.display, '3 × 90s')
  })
})

test('PATCH /accessories/:id refuses a target edit on a weighted movement', async () => {
  await withServer(async ({ base }) => {
    const [dips] = await (await fetch(`${base}/api/accessories/A`)).json() // Weighted_Reps
    const res = await patch(base, dips.id, { target: '12' })
    assert.equal(res.status, 400)
  })
})

test('PATCH /accessories/:id validates the weight and the body', async () => {
  await withServer(async ({ base }) => {
    const [dips] = await (await fetch(`${base}/api/accessories/A`)).json()
    assert.equal((await patch(base, dips.id, { weight: -5 })).status, 400)
    assert.equal((await patch(base, dips.id, {})).status, 400)
  })
})

test('PATCH /accessories/:id on an unknown id returns 404', async () => {
  await withServer(async ({ base }) => {
    assert.equal((await patch(base, 99999, { weight: 10 })).status, 404)
  })
})
