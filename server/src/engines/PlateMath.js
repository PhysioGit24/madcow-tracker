export const BAR_KG = 20
export const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
export const WARMUP_PLATES = [25, 20, 15, 10, 5, 2.5] // 1.25kg forbidden during warm-ups

// Round target to nearest 5kg increment. Warm-up constraint: no 1.25kg plates.
export function snapToWarmupGrid(kg) {
  return Math.max(BAR_KG, Math.round(kg / 5) * 5)
}

// Round to nearest 2.5kg increment (smallest working-set step).
export function snapToWorkingGrid(kg) {
  return Math.max(BAR_KG, Math.round(kg / 2.5) * 2.5)
}

// Returns the plates to load on each side of the bar (greedy descending).
// Returns null if the exact target weight is unreachable with the given plate set.
export function platesPerSide(targetKg, availablePlates = ALL_PLATES) {
  const perSide = Math.round((targetKg - BAR_KG) * 1000) / 1000 / 2
  if (perSide < -0.001) return null
  if (perSide < 0.001) return []

  const result = []
  let remaining = perSide

  for (const plate of availablePlates) {
    while (remaining >= plate - 0.001) {
      result.push(plate)
      remaining = Math.round((remaining - plate) * 1000) / 1000
    }
  }

  if (remaining > 0.01) return null
  return result
}

// Returns the add/remove plate instructions needed to go from one set to the next (per side).
export function plateChanges(prevPlates = [], nextPlates = []) {
  const count = (arr) => arr.reduce((m, p) => { m[p] = (m[p] || 0) + 1; return m }, {})
  const prev = count(prevPlates)
  const next = count(nextPlates)
  const all = new Set([...prevPlates, ...nextPlates])

  const add = []
  const remove = []

  for (const p of all) {
    const diff = (next[p] || 0) - (prev[p] || 0)
    if (diff > 0) for (let i = 0; i < diff; i++) add.push(+p)
    if (diff < 0) for (let i = 0; i < -diff; i++) remove.push(+p)
  }

  return {
    add: add.sort((a, b) => b - a),
    remove: remove.sort((a, b) => b - a),
  }
}

// Given an ordered array of set configs (lightest → heaviest), compute the plate
// layout for each set and produce a haul list of all plates to bring before Set 1.
//
// Input:  Array<{ weight: number, reps: number, isWarmup: boolean }>
// Output: { sets: Array<{ weight, reps, isWarmup, plates, changes }>, haulList: number[] }
export function buildLoadingPlan(sets) {
  const planned = sets.map(s => {
    const weight = s.isWarmup ? snapToWarmupGrid(s.weight) : snapToWorkingGrid(s.weight)
    const plates = platesPerSide(weight, s.isWarmup ? WARMUP_PLATES : ALL_PLATES)
    return { weight, reps: s.reps, isWarmup: s.isWarmup, plates }
  })

  // Annotate each set with what to add/remove vs the previous set
  for (let i = 1; i < planned.length; i++) {
    planned[i].changes = plateChanges(planned[i - 1].plates ?? [], planned[i].plates ?? [])
  }
  planned[0].changes = { add: planned[0].plates ?? [], remove: [] }

  // Haul list: max count of each plate size needed across any single set (per side).
  // Bring all of these to the rack before Set 1.
  const maxPerSize = {}
  for (const s of planned) {
    if (!s.plates) continue
    const counts = s.plates.reduce((m, p) => { m[p] = (m[p] || 0) + 1; return m }, {})
    for (const [p, n] of Object.entries(counts)) {
      maxPerSize[+p] = Math.max(maxPerSize[+p] || 0, n)
    }
  }

  const haulList = ALL_PLATES.flatMap(p => Array(maxPerSize[p] || 0).fill(p))

  return { sets: planned, haulList }
}
