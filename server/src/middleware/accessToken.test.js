import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createMemoryDb } from '../db/init.js'
import { createApp } from '../app.js'
import { assertSafeExposure, isLoopbackAddress } from './accessToken.js'

const ENTRY = fileURLToPath(new URL('../index.js', import.meta.url))
const TOKEN = 'demo-token-for-tests'

async function getStatus(env, headers = {}) {
  const server = createApp(createMemoryDb(), { env }).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/workout/exercises`, { headers })
    await res.text()
    return res.status
  } finally {
    server.closeAllConnections()
    server.close()
  }
}

test('isLoopbackAddress accepts loopback only', () => {
  for (const h of ['localhost', '127.0.0.1', '127.0.0.2', '::1']) assert.equal(isLoopbackAddress(h), true)
  for (const h of ['0.0.0.0', '::', '192.0.2.10', '127.evil.example']) assert.equal(isLoopbackAddress(h), false)
})

test('loopback without a token is allowed to start and serves requests', async () => {
  for (const env of [{}, { HOST: '127.0.0.1' }, { HOST: 'localhost', ALLOWED_HOSTS: '127.0.0.1' }]) {
    assert.doesNotThrow(() => assertSafeExposure(env))
  }
  assert.equal(await getStatus({}), 200)
})

test('LAN settings without a token are refused', () => {
  for (const env of [
    { HOST: '0.0.0.0' },
    { HOST: '::' },
    { HOST: '192.0.2.10' },
    { HOST: '0.0.0.0', ACCESS_TOKEN: '   ' },
    { ALLOWED_HOSTS: '192.0.2.10' },
  ]) {
    assert.throws(() => assertSafeExposure(env), /ACCESS_TOKEN is not set/)
  }
  assert.doesNotThrow(() => assertSafeExposure({ HOST: '0.0.0.0', ACCESS_TOKEN: TOKEN }))
})

test('the server process exits before listening when LAN has no token', () => {
  const run = spawnSync(process.execPath, [ENTRY], {
    cwd: tmpdir(), // keep a developer's server/.env out of the test
    env: { ...process.env, HOST: '0.0.0.0', ALLOWED_HOSTS: '', ACCESS_TOKEN: '', PORT: '0' },
    encoding: 'utf8',
    timeout: 10_000,
  })
  assert.equal(run.status, 1)
  assert.match(run.stderr, /ACCESS_TOKEN is not set/)
  assert.doesNotMatch(run.stdout, /Server running/)
})

test('LAN with a missing or wrong token gets 401, the right one gets 200', async () => {
  const env = { HOST: '0.0.0.0', ACCESS_TOKEN: TOKEN }
  assert.equal(await getStatus(env), 401)
  for (const authorization of ['Bearer wrong', `Bearer ${TOKEN}x`, `Basic ${TOKEN}`, 'Bearer ']) {
    assert.equal(await getStatus(env, { authorization }), 401)
  }
  assert.equal(await getStatus(env, { authorization: `Bearer ${TOKEN}` }), 200)
})
