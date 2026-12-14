import express from 'express'
import cors from 'cors'
import { hostGuard, corsOptions } from './middleware/security.js'
import { accessTokenGuard } from './middleware/accessToken.js'
import { createWorkoutRouter } from './routes/workouts.js'
import { createFoodRouter } from './routes/food.js'
import { createHealthRouter } from './routes/health.js'
import { createTimelineRouter } from './routes/timeline.js'
import { createAccessoryRouter } from './routes/accessories.js'

// Build the Express app around an injected DB handle.
// `fetchFn` is forwarded to the food parser so tests can supply a deterministic stub.
export function createApp(db, { fetchFn, env } = {}) {
  const app = express()

  // Localhost by default: reject hosts that aren't allowed first, then restrict
  // CORS, then require the access token if one is set (always, on a LAN). Cap body size to bound storage abuse.
  app.use(hostGuard)
  app.use(cors(corsOptions))
  app.use('/api', accessTokenGuard(env))
  app.use(express.json({ limit: '64kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/workout', createWorkoutRouter(db))
  app.use('/api/food', createFoodRouter(db, fetchFn))
  app.use('/api/health', createHealthRouter(db))
  app.use('/api/timeline', createTimelineRouter(db))
  app.use('/api/accessories', createAccessoryRouter(db))

  return app
}
