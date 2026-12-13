import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { assertSafeExposure } from '../server/src/middleware/accessToken.js'

// Same rule as the API server: no LAN access without ACCESS_TOKEN. Checked on the
// resolved config so that `vite --host` is covered as well as HOST.
const lanGuard = {
  name: 'lan-guard',
  configResolved({ command, isPreview, server, preview }) {
    if (command !== 'serve') return
    const { host } = isPreview ? preview : server
    assertSafeExposure({ ...process.env, HOST: host === true ? '0.0.0.0' : host || 'localhost' })
  },
}

export default defineConfig({
  plugins: [react(), lanGuard],
  server: {
    // Loopback only by default, matching the backend's localhost-only posture.
    // Set HOST=0.0.0.0 to opt into LAN use, together with ALLOWED_HOSTS
    // and ACCESS_TOKEN. Only do this on a trusted network.
    host: process.env.HOST || 'localhost',
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
