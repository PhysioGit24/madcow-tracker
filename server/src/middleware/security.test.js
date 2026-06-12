import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createMemoryDb } from '../db/init.js'
import { createApp } from '../app.js'
import { isLocalHostname, isAllowedOrigin } from './security.js'

// fetch() refuses to set the forbidden Host header, so forge the request at the
// raw HTTP level to simulate a DNS-rebinding caller.
function rawGet(port, { host } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: '/api/health', method: 'GET', headers: host ? { Host: host } : {} },
      (res) => {
        res.resume()
        resolve(res.statusCode)
      }
    )
    req.on('error', reject)
    req.end()
  })
}

test('isLocalHostname accepts loopback names only', () => {
  for (const h of ['localhost', '127.0.0.1', '::1']) assert.equal(isLocalHostname(h), true)
  for (const h of ['evil.example', '192.168.1.50', '0.0.0.0', null, undefined]) {
    assert.equal(isLocalHostname(h), false)
  }
})

test('isAllowedOrigin allows no-origin and loopback origins, denies others', () => {
  assert.equal(isAllowedOrigin(undefined), true) // curl / same-origin
  assert.equal(isAllowedOrigin('http://localhost:5173'), true)
  assert.equal(isAllowedOrigin('http://127.0.0.1:3001'), true)
  assert.equal(isAllowedOrigin('http://evil.example'), false)
  assert.equal(isAllowedOrigin('http://192.168.1.50:3001'), false)
  assert.equal(isAllowedOrigin('not a url'), false)
})

// Boot the real app and prove the Host guard rejects a forged (rebinding) host
// while a genuine loopback request passes.
async function withServer(run) {
  const app = createApp(createMemoryDb())
  const server = app.listen(0)
  await new Promise((r) => server.once('listening', r))
  const port = server.address().port
  try {
    await run(port)
  } finally {
    server.close()
  }
}

test('hostGuard rejects a non-loopback Host header with 403', async () => {
  await withServer(async (port) => {
    assert.equal(await rawGet(port, { host: 'evil.example' }), 403)
  })
})

test('hostGuard allows a loopback Host header', async () => {
  await withServer(async (port) => {
    assert.equal(await rawGet(port, { host: `127.0.0.1:${port}` }), 200)
  })
})
