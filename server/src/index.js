import 'dotenv/config'
import { initDb } from './db/init.js'
import { createApp } from './app.js'

const PORT = process.env.PORT || 3001
// Bind loopback only — the API has no auth and must not be reachable across the LAN.
const HOST = process.env.HOST || '127.0.0.1'

const db = initDb()
const app = createApp(db)

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
})
