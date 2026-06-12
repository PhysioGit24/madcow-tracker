import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Loopback only by default, matching the backend's localhost-only posture.
    // Set HOST=0.0.0.0 to opt into LAN testing (pair with the server's
    // ALLOWED_HOSTS). No auth yet — only do this on a trusted network.
    host: process.env.HOST || 'localhost',
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
