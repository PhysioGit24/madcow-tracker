// Localhost-by-default network guards.
//
// This is a local-first, single-user app. Even though the data layer is safe
// (parameterised SQL throughout), the API has no sign-in on loopback, so we keep it
// reachable only from the same machine (LAN use needs a token, see accessToken.js) and defend against the classic browser-side attack
// for local services: DNS rebinding. A malicious page can rebind its own domain
// to 127.0.0.1 and script requests at us; the kernel accepts the connection, but
// the forged request still carries the attacker's Host/Origin. We reject anything
// whose Host header isn't a loopback name, and restrict CORS to loopback origins.

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1'])

// Hosts the API will accept. Loopback always; additionally any names/IPs listed
// in ALLOWED_HOSTS (comma-separated) — used to opt into LAN testing, e.g.
// ALLOWED_HOSTS=192.0.2.10. Empty by default → localhost-only.
function allowedHostnames() {
  const extra = (process.env.ALLOWED_HOSTS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return new Set([...LOCAL_HOSTNAMES, ...extra])
}

// Pull the bare hostname out of a `host:port` (or bracketed IPv6) header value.
function hostnameOf(hostHeader) {
  if (!hostHeader) return null
  // IPv6 literal: [::1]:3001  ->  ::1
  if (hostHeader.startsWith('[')) {
    const end = hostHeader.indexOf(']')
    return end === -1 ? null : hostHeader.slice(1, end)
  }
  // host:port -> host  (a bare IPv6 without brackets has multiple colons; reject it)
  const colon = hostHeader.indexOf(':')
  return colon === -1 ? hostHeader : hostHeader.slice(0, colon)
}

export function isLocalHostname(hostname) {
  return hostname != null && LOCAL_HOSTNAMES.has(hostname)
}

// Reject requests that aren't addressed to a loopback host. Stops DNS-rebinding:
// the attacker's JS resolves their domain to 127.0.0.1, so the socket connects,
// but the Host header is still `evil.example`, which fails this check.
export function hostGuard(req, res, next) {
  const hostname = hostnameOf(req.headers.host)
  if (hostname == null || !allowedHostnames().has(hostname)) {
    return res.status(403).json({ error: 'Forbidden host' })
  }
  next()
}

// CORS origin check: allow same-origin / non-browser callers (no Origin header)
// and any allowed-host origin; deny everything else.
export function isAllowedOrigin(origin) {
  if (!origin) return true // curl, server-side proxy, same-origin navigations
  try {
    return allowedHostnames().has(new URL(origin).hostname)
  } catch {
    return false
  }
}

export const corsOptions = {
  origin(origin, callback) {
    callback(null, isAllowedOrigin(origin))
  },
}
