import { Router } from 'express'
import { generateSession, applyProgression, NEXT_DAY, DAY_EXERCISES } from '../engines/MadcowEngine.js'
import { buildRampPlan, ALL_PLATES } from '../engines/PlateMath.js'
import { accessoriesForDay } from '../engines/accessories.js'
import * as q from '../db/queries.js'

const today = () => new Date().toISOString().slice(0, 10)

// The accessory block for a day: the scheduled lifts (Day C flips its week every
// completed Friday) joined with each lift's current editable weight.
function accessoryBlock(db, dayType) {
  const weekIndex = dayType === 'C' ? q.getCompletedSessionCount(db, 'C') % 2 : 0
  const weights = new Map(q.getAllExercises(db).map((e) => [e.name, e.current_working_weight]))
  return accessoriesForDay(dayType, weekIndex).map((a) => ({
    name: a.name,
    target: a.target,
    weight: weights.get(a.name) ?? 0,
  }))
}

// Additive "smart lazy loading" plate plan for one exercise's ramp. Takes the
// already-final per-set target weights (kg) and returns per-set plate layouts +
// the human action text, plus a haul list (max count of each plate size needed
// across any single set — bring these to the rack before set 1).
function loadingFor(weights) {
  const ramp = buildRampPlan(weights, { round: false })
  const maxPerSize = {}
  for (const s of ramp) {
    const counts = s.platesPerSide.reduce((m, p) => ((m[p] = (m[p] || 0) + 1), m), {})
    for (const [p, n] of Object.entries(counts)) {
      maxPerSize[+p] = Math.max(maxPerSize[+p] || 0, n)
    }
  }
  const haulList = ALL_PLATES.flatMap((p) => Array(maxPerSize[p] || 0).fill(p))
  return { ramp, haulList }
}

// Decide which day_type comes next: continue an open session, or rotate from the
// last completed one. A brand-new program starts at Day A.
function resolveNextDayType(db) {
  const last = q.getLastCompletedSession(db)
  return last ? NEXT_DAY[last.day_type] : 'A'
}

// Persist a freshly generated session: one workout_sessions row + all its sets.
// Returns the new session id.
function materializeSession(db, dayType) {
  const exercises = q.getAllExercises(db)
  const plan = generateSession(exercises, dayType)
  const byName = Object.fromEntries(exercises.map((e) => [e.name, e]))

  const sessionId = q.createSession(db, today(), dayType)

  const rows = []
  for (const ex of plan) {
    const exercise = byName[ex.exerciseName]
    ex.sets.forEach((s, idx) => {
      rows.push({
        session_id: sessionId,
        exercise_id: exercise.id,
        set_number: idx + 1,
        set_type: s.isWarmup ? 'warmup' : 'working',
        target_weight: s.weight,
        target_reps: s.reps,
      })
    })
  }
  q.insertSets(db, rows)
  return sessionId
}

// Group flat set rows back into a per-exercise shape with the loading plan for the UI.
// Plate layouts are derived from each set's PERSISTED target_weight (not a freshly
// generated plan), so they always match the stored weights even if a lift's working
// weight changes after this session was materialised.
function shapeSession(db, session) {
  const rows = q.getSetsForSession(db, session.id) // ordered by exercise_id, set_number

  const byExercise = new Map()
  for (const s of rows) {
    if (!byExercise.has(s.exercise_name)) {
      byExercise.set(s.exercise_name, {
        exerciseName: s.exercise_name,
        category: s.exercise_category,
        rows: [],
      })
    }
    byExercise.get(s.exercise_name).rows.push(s)
  }

  const exercises = [...byExercise.values()].map((ex) => {
    const { ramp, haulList } = loadingFor(ex.rows.map((s) => s.target_weight))
    return {
      exerciseName: ex.exerciseName,
      category: ex.category,
      haulList,
      sets: ex.rows.map((s, i) => ({
        id: s.id,
        setNumber: s.set_number,
        setType: s.set_type,
        targetWeight: s.target_weight,
        targetReps: s.target_reps,
        actualReps: s.actual_reps,
        completed: !!s.completed,
        plates: ramp[i].platesPerSide,
        actionText: ramp[i].actionText,
      })),
    }
  })

  return {
    sessionId: session.id,
    dayType: session.day_type,
    scheduledDate: session.scheduled_date,
    completedAt: session.completed_at,
    exercises,
    accessories: accessoryBlock(db, session.day_type),
  }
}

export function createWorkoutRouter(db) {
  const router = Router()

  // Today's workout: reuse an open session or create the next one in the rotation.
  router.get('/today', (_req, res) => {
    let session = q.getOpenSession(db)
    if (!session) {
      const dayType = resolveNextDayType(db)
      const id = materializeSession(db, dayType)
      session = q.getSession(db, id)
    }
    res.json(shapeSession(db, session))
  })

  // Look-ahead: preview the *next* session in the rotation without persisting it.
  // Powers the Plan tab.
  router.get('/next', (_req, res) => {
    const open = q.getOpenSession(db)
    const currentDay = open ? open.day_type : resolveNextDayType(db)
    const nextDay = NEXT_DAY[currentDay]

    const exercises = q.getAllExercises(db)
    const byName = Object.fromEntries(exercises.map((e) => [e.name, e]))
    const plan = generateSession(exercises, nextDay)

    res.json({
      dayType: nextDay,
      accessories: accessoryBlock(db, nextDay),
      exercises: plan.map((p) => {
        const { ramp, haulList } = loadingFor(p.sets.map((s) => s.weight))
        return {
          exerciseName: p.exerciseName,
          category: byName[p.exerciseName]?.category ?? null,
          haulList,
          sets: p.sets.map((s, i) => ({
            setNumber: i + 1,
            setType: s.isWarmup ? 'warmup' : 'working',
            targetWeight: s.weight,
            targetReps: s.reps,
            plates: ramp[i].platesPerSide,
            actionText: ramp[i].actionText,
          })),
        }
      }),
    })
  })

  // The exercise roster with current working weights. Drives onboarding (which
  // lifts still need a starting weight) and is grouped main vs accessory.
  router.get('/exercises', (_req, res) => {
    const exercises = q.getAllExercises(db).map((e) => ({
      id: e.id,
      name: e.name,
      category: e.category,
      liftType: e.lift_type,
      currentWorkingWeight: e.current_working_weight,
    }))
    res.json(exercises)
  })

  // Set starting/working weights for one or more lifts (used by onboarding).
  // Body: { weights: { "Squat": 100, "Bench Press": 80, ... } }
  // Main lifts need a positive 5RM; accessories may be 0 (bodyweight movements
  // like pull ups or dips can be programmed without added load).
  router.put('/weights', (req, res) => {
    const { weights } = req.body ?? {}
    if (!weights || typeof weights !== 'object' || Array.isArray(weights)) {
      return res.status(400).json({ error: 'weights must be an object of { name: kg }' })
    }

    const liftTypeByName = new Map(q.getAllExercises(db).map((e) => [e.name, e.lift_type]))
    for (const [name, kg] of Object.entries(weights)) {
      const liftType = liftTypeByName.get(name)
      if (liftType === undefined) {
        return res.status(400).json({ error: `Unknown exercise: ${name}` })
      }
      if (typeof kg !== 'number' || !Number.isFinite(kg) || kg < 0) {
        return res.status(400).json({ error: `${name} weight must be a non-negative number` })
      }
      if (liftType === 'main' && kg <= 0) {
        return res.status(400).json({ error: `${name} weight must be a positive number` })
      }
    }

    q.setAllWorkingWeights(db, weights)
    res.json({ ok: true, updated: Object.keys(weights).length })
  })

  // Record the result of a single set.
  router.post('/sessions/:id/sets/:setId', (req, res) => {
    const { actualReps } = req.body ?? {}
    if (!Number.isInteger(actualReps) || actualReps < 0) {
      return res.status(400).json({ error: 'actualReps must be a non-negative integer' })
    }
    const set = q.getSet(db, Number(req.params.setId))
    if (!set || set.session_id !== Number(req.params.id)) {
      return res.status(404).json({ error: 'Set not found for this session' })
    }
    q.recordSetResult(db, set.id, actualReps)
    res.json({ ok: true })
  })

  // Complete a session. On a Day C session, apply weekly progression per lift
  // using the logged reps of that lift's top (final, heaviest) set.
  router.post('/sessions/:id/complete', (req, res) => {
    const session = q.getSession(db, Number(req.params.id))
    if (!session) return res.status(404).json({ error: 'Session not found' })
    if (session.completed_at) return res.status(409).json({ error: 'Session already completed' })

    q.markSessionComplete(db, session.id, new Date().toISOString())

    const progressions = []
    if (session.day_type === 'C') {
      const sets = q.getSetsForSession(db, session.id)
      const exercises = q.getAllExercises(db)
      const byId = Object.fromEntries(exercises.map((e) => [e.id, e]))

      // Group sets by exercise; the PR top set is the HEAVIEST set (highest
      // target_weight), not the highest set_number — the Day C back-off set has
      // a higher number but a lighter weight and must not drive progression.
      const topByExercise = new Map()
      for (const s of sets) {
        const cur = topByExercise.get(s.exercise_id)
        if (!cur || s.target_weight > cur.target_weight) topByExercise.set(s.exercise_id, s)
      }

      for (const [exerciseId, topSet] of topByExercise) {
        const exercise = byId[exerciseId]
        const reps = topSet.actual_reps ?? 0
        const newWeight = applyProgression(exercise, reps)
        if (newWeight !== exercise.current_working_weight) {
          q.updateWorkingWeight(db, exerciseId, newWeight)
        }
        progressions.push({
          exercise: exercise.name,
          from: exercise.current_working_weight,
          to: newWeight,
          stalled: newWeight === exercise.current_working_weight,
        })
      }
    }

    res.json({ ok: true, dayType: session.day_type, progressions })
  })

  return router
}

export { DAY_EXERCISES }
