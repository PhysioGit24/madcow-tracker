// Access token for LAN use.
//
// On loopback the API needs no sign-in: only this machine can reach it. Opening
// it to the network removes that protection, and the Host header check does not
// replace it, because any LAN client can send whatever Host it likes. So we
// refuse to start in that mode unless ACCESS_TOKEN is set.

import { createHash, timingSafeEqual } from 'node:crypto'

export function isLoopbackAddress(host) {
  return host === 'localhost' || host === '::1' || /^127(\.\d{1,3}){3}$/.test(host)
}

const readToken = (env) => (env.ACCESS_TOKEN || '').trim()

// ALLOWED_HOSTS counts as LAN exposure too: the dev server can relay LAN traffic
// to an API that is itself still bound to loopback.
function isExposed(env) {
  const extraHosts = (env.ALLOWED_HOSTS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return [env.HOST || '127.0.0.1', ...extraHosts].some((h) => !isLoopbackAddress(h))
}

// Throws when the settings would expose the API to the network without a token.
export function assertSafeExposure(env = process.env) {
  if (isExposed(env) && !readToken(env)) {
    throw new Error(
      'Refusing to start: HOST or ALLOWED_HOSTS opens the app to your network, but ACCESS_TOKEN is not set. ' +
        'Set ACCESS_TOKEN to a long random value, or remove both settings to stay on localhost.'
    )
  }
}

const digest = (value) => createHash('sha256').update(value).digest()

// Requires `Authorization: Bearer <token>` on every request when a token is set.
// Both sides are hashed so the constant-time compare gets equal-length inputs.
export function accessTokenGuard(env = process.env) {
  const token = readToken(env)
  if (!token) return (_req, _res, next) => next()

  const expected = digest(token)
  return (req, res, next) => {
    const [, supplied = ''] = /^Bearer (.+)$/i.exec(req.headers.authorization || '') || []
    if (!timingSafeEqual(digest(supplied), expected)) {
      return res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Access token required' })
    }
    next()
  }
}
