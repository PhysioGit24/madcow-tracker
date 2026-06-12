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

// ---------------------------------------------------------------------------
// Smart Lazy Loading — additive ramp plan
//
// Madcow runs 5 ramping sets. A naive greedy-per-set plan makes the lifter
// strip heavy plates off the bar only to re-load slightly heavier ones. This
// builder keeps plates on the bar wherever possible, preferring to slide small
// plates onto the end over hauling heavy iron back and forth.
// ---------------------------------------------------------------------------

export const RAMP_BAR_KG = 20
// Inventory for the ramp builder, strictly descending. NOTE: no 25kg plate —
// these are the plates the gym actually has for ramping (matches the lifter's set).
export const RAMP_PLATES = [20, 15, 10, 5, 2.5, 1.25]
// Warm-up sets (1..n-1) round to the nearest 5kg, so the per-side target is
// always a multiple of 2.5kg — a 1.25kg plate is NEVER needed and is forbidden.
// Only the top set (rounded to 2.5kg) may use the 1.25kg plate.
export const RAMP_WARMUP_PLATES = [20, 15, 10, 5, 2.5]
const MAX_PLATES_PER_SIDE = 4
// Only bother keeping a base on the bar (additive/anchor) when it spares the
// lifter from re-racking a genuinely heavy plate. Below this, plain greedy is
// cleaner (e.g. 5kg/side is a single [5], never [2.5,1.25,1.25]).
const HEAVY_BASE_KG = 10
const EPS = 1e-6

const r3 = (n) => Math.round(n * 1000) / 1000
const sum = (arr) => arr.reduce((a, b) => a + b, 0)

// Greedy largest-first exact fill of `target` (per side) from `plates`
// (descending). Returns the plate array, or null if `target` can't be hit
// exactly with the given plate set.
function greedyFill(target, plates = RAMP_PLATES) {
  let rem = r3(target)
  if (rem < -EPS) return null
  const out = []
  for (const p of plates) {
    while (rem >= p - EPS) {
      out.push(p)
      rem = r3(rem - p)
    }
  }
  return Math.abs(rem) < EPS ? out : null
}

// Priority A — Pure Addition: keep the previous set's EXACT plates and slide
// smaller plates onto the end (each added plate must be lighter than the
// lightest plate already on the bar). Fails if it can't hit the target exactly
// or would exceed the 4-plate-per-side cap.
function tryAddition(prev, perSide, inv) {
  const delta = r3(perSide - sum(prev))
  if (delta < -EPS) return null
  if (delta < EPS) return [...prev] // already at target — nothing to add
  const cap = prev[prev.length - 1] // lightest plate on the sleeve (prev is desc)
  const added = greedyFill(delta, inv.filter((p) => p < cap - EPS))
  if (!added) return null
  // Reject a reducible tail: if the added plates could be a single larger plate
  // (e.g. [2.5,2.5] -> [5]), don't stack the small ones — let the anchor handle
  // it with a cleaner load.
  const canonical = greedyFill(sum(added), inv)
  if (canonical && canonical.length < added.length) return null
  const res = [...prev, ...added]
  return res.length > MAX_PLATES_PER_SIDE ? null : res
}

// Priority B — Heavy Base Anchor: leave the heaviest plate(s) permanently on
// the bar and re-fill the remainder with lighter plates (never anything as
// heavy as the anchor — that's the iron we refuse to lift). Strips the lighter
// outer plates only. Fails on inexact fill or >4 plates.
function tryAnchor(prev, perSide, inv) {
  const heavy = prev[0]
  const nHeavy = prev.filter((p) => Math.abs(p - heavy) < EPS).length
  const remainder = r3(perSide - heavy * nHeavy)
  if (remainder < -EPS) return null
  const filled = greedyFill(remainder, inv.filter((p) => p < heavy - EPS))
  if (!filled) return null
  const res = [...Array(nHeavy).fill(heavy), ...filled]
  return res.length > MAX_PLATES_PER_SIDE ? null : res
}

function describeAction(prev, plates, setNumber, strategy) {
  const fmt = (arr) => arr.map((p) => `${p}kg`).join(', ')
  if (setNumber === 1 || prev === null) {
    return plates.length ? `Load ${fmt(plates)} per side` : 'Empty bar (20kg)'
  }
  const { add, remove } = plateChanges(prev, plates)
  if (!add.length && !remove.length) return 'No change — same as previous set'

  const parts = []
  if (strategy === 'anchor' && plates.length) parts.push(`Keep the ${plates[0]}kg base`)
  if (remove.length) parts.push(`strip ${fmt(remove)}`)
  if (add.length) parts.push(`add ${fmt(add)}`)
  return `${parts.join('; ')} per side`
}

// Build the full ramp plan from an array of target *total* weights (kg).
// With `round` (default), sets 1..n-1 snap to the nearest 5kg (2.5kg/side) and
// the final (top) set snaps to the nearest 2.5kg. Pass `{ round: false }` when
// the weights are already final (e.g. persisted set weights) to load them
// exactly as given. Each set is loaded with Pure Addition → Heavy Base Anchor →
// Full Consolidation, in that priority order.
//
// Returns: Array<{ setNumber, targetWeight, platesPerSide, actionText, strategy }>
export function buildRampPlan(weights, { round = true } = {}) {
  const out = []
  let prev = null

  weights.forEach((w, i) => {
    const setNumber = i + 1
    const isTop = setNumber === weights.length
    const grid = isTop ? 2.5 : 5 // top set is finer
    // Warm-up sets snap to 5kg and forbid the 1.25kg plate; the top set snaps to
    // 2.5kg and may use it.
    const inv = isTop ? RAMP_PLATES : RAMP_WARMUP_PLATES
    const targetWeight = round
      ? Math.max(RAMP_BAR_KG, Math.round(w / grid) * grid)
      : Math.max(RAMP_BAR_KG, w)
    const perSide = r3((targetWeight - RAMP_BAR_KG) / 2)

    let plates
    let strategy
    if (perSide < EPS) {
      plates = []
      strategy = 'bar'
    } else if (prev && prev.length && prev[0] >= HEAVY_BASE_KG) {
      // Only keep a base on the bar when it spares re-racking a heavy plate.
      const addition = tryAddition(prev, perSide, inv)
      const anchor = addition ? null : tryAnchor(prev, perSide, inv)
      if (addition) {
        plates = addition
        strategy = 'addition'
      } else if (anchor) {
        plates = anchor
        strategy = 'anchor'
      } else {
        plates = greedyFill(perSide, inv) ?? [] // Priority C: full strip + greedy
        strategy = 'greedy'
      }
    } else {
      // First set, or a light set with no heavy base worth keeping: clean greedy.
      plates = greedyFill(perSide, inv) ?? []
      strategy = 'greedy'
    }

    out.push({
      setNumber,
      targetWeight,
      platesPerSide: plates,
      actionText: describeAction(prev, plates, setNumber, strategy),
      strategy,
    })
    prev = plates
  })

  return out
}
