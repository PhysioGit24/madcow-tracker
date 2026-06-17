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

test('GET /timeline/today returns the seeded blocks, ordered, all unchecked', async () => {
  await withServer(async ({ base }) => {
    const res = await fetch(`${base}/api/timeline/today`)
    const body = await res.json()
    assert.equal(res.status, 200)
    assert.equal(body.blocks.length, 6)
    assert.deepEqual(
      body.blocks.map((b) => b.timeBlock),
      ['08:00', '12:30', '16:00', '18:00', '20:00', '22:00']
    )
    // Shape + content of the first block, including its pre-calculated macros.
    const first = body.blocks[0]
    assert.equal(first.timeBlock, '08:00')
    assert.equal(first.primaryAction, 'Breakfast')
    assert.deepEqual([first.calories, first.protein, first.carbs, first.fats], [480, 28, 72, 9])
    assert.equal(first.completed, false)
    // Structured ingredients, each at its planned base amount, summing to the meal.
    assert.deepEqual(
      first.ingredients.map((i) => i.name),
      ['Muesli', 'Greek Yoghurt', 'Banana', 'Water']
    )
    assert.deepEqual(
      first.ingredients.map((i) => [i.baseQty, i.actualQty]),
      [[60, 60], [200, 200], [1, 1], [150, 150]]
    )
    const sumP = first.ingredients.reduce((s, i) => s + i.protein, 0)
    assert.ok(Math.abs(sumP - 28) < 1e-9)
    // The lunch block's hard numbers.
    const lunch = body.blocks.find((b) => b.timeBlock === '12:30')
    assert.deepEqual([lunch.calories, lunch.protein, lunch.carbs, lunch.fats], [560, 32, 70, 16])
    // The workout slot carries zero macros and no push reminder.
    const workout = body.blocks.find((b) => b.eventType === 'Workout')
    assert.equal(workout.calories, 0)
    assert.equal(workout.pushTrigger, null)
    assert.ok(body.blocks.every((b) => b.completed === false))
  })
})

test('POST /timeline/:id/complete ticks then unticks a block for today', async () => {
  await withServer(async ({ base }) => {
    const { blocks } = await (await fetch(`${base}/api/timeline/today`)).json()
    const id = blocks[0].id

    const tick = await fetch(`${base}/api/timeline/${id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    })
    assert.equal(tick.status, 200)

    let after = await (await fetch(`${base}/api/timeline/today`)).json()
    assert.equal(after.blocks.find((b) => b.id === id).completed, true)
    // Ticking is idempotent — a second tick stays completed (no duplicate row error).
    await fetch(`${base}/api/timeline/${id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    })
    after = await (await fetch(`${base}/api/timeline/today`)).json()
    assert.equal(after.blocks.find((b) => b.id === id).completed, true)

    // Untick.
    await fetch(`${base}/api/timeline/${id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: false }),
    })
    after = await (await fetch(`${base}/api/timeline/today`)).json()
    assert.equal(after.blocks.find((b) => b.id === id).completed, false)
  })
})

test('POST /timeline/:id/complete rejects a non-boolean completed', async () => {
  await withServer(async ({ base }) => {
    const { blocks } = await (await fetch(`${base}/api/timeline/today`)).json()
    const res = await fetch(`${base}/api/timeline/${blocks[0].id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: 'yes' }),
    })
    assert.equal(res.status, 400)
  })
})

test('POST /timeline/:id/complete on an unknown block returns 404', async () => {
  await withServer(async ({ base }) => {
    const res = await fetch(`${base}/api/timeline/99999/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    })
    assert.equal(res.status, 404)
  })
})

test('PATCH /timeline/:id sets a portion multiplier and logs the block', async () => {
  await withServer(async ({ base }) => {
    const { blocks } = await (await fetch(`${base}/api/timeline/today`)).json()
    const lunch = blocks.find((b) => b.timeBlock === '12:30')
    assert.equal(lunch.completed, false)
    assert.equal(lunch.multiplier, 1)

    const res = await fetch(`${base}/api/timeline/${lunch.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ multiplier: 0.6 }),
    })
    assert.equal(res.status, 200)

    // The override persists, and adjusting the portion also marked it logged.
    const after = (await (await fetch(`${base}/api/timeline/today`)).json()).blocks.find(
      (b) => b.id === lunch.id
    )
    assert.equal(after.multiplier, 0.6)
    assert.equal(after.completed, true)
  })
})

test('PATCH /timeline/:id rejects a non-positive multiplier', async () => {
  await withServer(async ({ base }) => {
    const { blocks } = await (await fetch(`${base}/api/timeline/today`)).json()
    const res = await fetch(`${base}/api/timeline/${blocks[0].id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ multiplier: 0 }),
    })
    assert.equal(res.status, 400)
  })
})

test('PATCH /timeline/:id on an unknown block returns 404', async () => {
  await withServer(async ({ base }) => {
    const res = await fetch(`${base}/api/timeline/99999`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ multiplier: 1.5 }),
    })
    assert.equal(res.status, 404)
  })
})

const patchQty = (base, id, actualQty) =>
  fetch(`${base}/api/timeline/ingredients/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ actualQty }),
  })

test('PATCH /timeline/ingredients/:id sets an actual amount that persists', async () => {
  await withServer(async ({ base }) => {
    const { blocks } = await (await fetch(`${base}/api/timeline/today`)).json()
    const muesli = blocks.find((b) => b.timeBlock === '08:00').ingredients.find((i) => i.name === 'Muesli')
    assert.equal(muesli.actualQty, muesli.baseQty)

    assert.equal((await patchQty(base, muesli.id, 30)).status, 200)

    const after = (await (await fetch(`${base}/api/timeline/today`)).json()).blocks
      .find((b) => b.timeBlock === '08:00')
      .ingredients.find((i) => i.name === 'Muesli')
    assert.equal(after.actualQty, 30)
    // Setting it back to the planned amount clears the override.
    assert.equal((await patchQty(base, muesli.id, muesli.baseQty)).status, 200)
    const reset = (await (await fetch(`${base}/api/timeline/today`)).json()).blocks
      .find((b) => b.timeBlock === '08:00')
      .ingredients.find((i) => i.name === 'Muesli')
    assert.equal(reset.actualQty, muesli.baseQty)
  })
})

test('PATCH /timeline/ingredients/:id validates the amount and the id', async () => {
  await withServer(async ({ base }) => {
    const { blocks } = await (await fetch(`${base}/api/timeline/today`)).json()
    const muesli = blocks.find((b) => b.timeBlock === '08:00').ingredients[0]
    assert.equal((await patchQty(base, muesli.id, -5)).status, 400)
    assert.equal((await patchQty(base, 99999, 50)).status, 404)
  })
})
