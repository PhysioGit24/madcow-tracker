import 'dotenv/config'
import { initDb } from './db/init.js'
import { createApp } from './app.js'
import { assertSafeExposure } from './middleware/accessToken.js'

const PORT = process.env.PORT || 3001
// Loopback by default. Any other address needs ACCESS_TOKEN (checked below).
const HOST = process.env.HOST || '127.0.0.1'

try {
  assertSafeExposure()
} catch (e) {
  console.error(e.message)
  process.exit(1)
}

const db = initDb()
const app = createApp(db)

app.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`)
})
