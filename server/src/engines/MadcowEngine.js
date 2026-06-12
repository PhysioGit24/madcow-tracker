import { snapToWarmupGrid, snapToWorkingGrid, buildLoadingPlan } from './PlateMath.js'

// Ramping percentages. The final value (1.0) is always the working/top set.
const RAMP_5 = [0.4, 0.6, 0.75, 0.875, 1.0]
const RAMP_4 = [0.5, 0.675, 0.8125, 1.0]

// Three-day rotation. A=Monday, B=Wednesday, C=Friday.
export const DAY_EXERCISES = {
  A: ['Squat', 'Bench Press', 'Barbell Row'],
  B: ['Squat', 'Overhead Press', 'Deadlift'],
  C: ['Squat', 'Bench Press', 'Barbell Row'],
}

export const NEXT_DAY = { A: 'B', B: 'C', C: 'A' }

function buildSets(topWeight, percents, topReps = 5) {
  return percents.map((pct, i) => {
    const isWarmup = pct < 1.0
    const raw = topWeight * pct
    return {
      setNumber: i + 1,
      weight: isWarmup ? snapToWarmupGrid(raw) : snapToWorkingGrid(raw),
      reps: isWarmup ? 5 : topReps,
      isWarmup,
    }
  })
}

// Generate the full loading plan for each exercise in a session.
//
// exercises: Array<{ name, current_working_weight, weekly_increment }>
// Returns:   Array<{ exerciseName, sets, haulList }>
export function generateSession(exercises, dayType) {
  const byName = Object.fromEntries(exercises.map(e => [e.name, e]))
  const result = []

  for (const exerciseName of DAY_EXERCISES[dayType]) {
    const ex = byName[exerciseName]
    if (!ex) continue

    const w = ex.current_working_weight
    let rawSets

    if (dayType === 'B') {
      // Wednesday: ramp up to 90% of working weight (recovery day)
      rawSets = buildSets(snapToWorkingGrid(w * 0.9), RAMP_4)
    } else if (dayType === 'C') {
      // Friday: 4 ramping sets to working weight + 1 PR top set at next week's
      // progression (3 reps) + 1 back-off set at 80% of the top set (8 reps).
      const rampSets = buildSets(w, RAMP_4)
      const progressionWeight = snapToWorkingGrid(w + ex.weekly_increment)
      const backoffWeight = snapToWarmupGrid(progressionWeight * 0.8)
      rawSets = [
        ...rampSets,
        { setNumber: 5, weight: progressionWeight, reps: 3, isWarmup: false },
        { setNumber: 6, weight: backoffWeight, reps: 8, isWarmup: false },
      ]
    } else {
      // Monday (A): 5 ramping sets up to working weight
      rawSets = buildSets(w, RAMP_5)
    }

    const { sets, haulList } = buildLoadingPlan(rawSets)
    result.push({ exerciseName, sets, haulList })
  }

  return result
}

// Apply weekly progression after a Friday (Day C) session.
// Called once per exercise with the number of reps achieved on the Day C top set.
// Returns the new working weight (unchanged on stall).
export function applyProgression(exercise, topSetActualReps) {
  if (topSetActualReps >= 3) {
    return snapToWorkingGrid(exercise.current_working_weight + exercise.weekly_increment)
  }
  return exercise.current_working_weight
}
