// Per-day accessory schedule. The prescription (sets/reps/hold/distance) is
// fixed here; the LOAD for each accessory comes from the exercise's editable
// current_working_weight in the DB. Day C alternates between two week variants,
// flipping every Friday session.

export const ACCESSORY_SCHEDULE = {
  A: [
    { name: 'Weighted Hyperextensions', sets: 3, reps: 10 },
    { name: 'Sit-ups', sets: 3, reps: 'max' },
    { name: 'Plank', sets: 3, hold: 60 },
  ],
  B: [
    { name: 'Weighted Dips', sets: 3, reps: 8 },
    { name: 'Barbell Curls', sets: 3, reps: 8 },
    { name: 'Dumbbell Lateral Raises', sets: 3, reps: 10 },
  ],
  // Day C is a list of week variants; the active one flips every Friday.
  C: [
    [
      { name: 'Pull-ups', sets: 3, reps: 5 },
      { name: 'Y-T-W Postural Circuit', sets: 3, reps: 10 },
    ],
    [
      { name: 'Pull-ups', sets: 3, reps: 5 },
      { name: "Farmer's Walks", sets: 3, distance: 50 },
    ],
  ],
}

// Human-readable target string for one accessory prescription.
// e.g. "3 × 10", "3 × max", "3 × 60s", "3 × 50m".
export function accessoryTarget(entry) {
  if (entry.hold != null) return `${entry.sets} × ${entry.hold}s`
  if (entry.distance != null) return `${entry.sets} × ${entry.distance}m`
  return `${entry.sets} × ${entry.reps}`
}

// Resolve the accessories for a given day. Day C is a per-week list; weekIndex
// (0/1) selects the variant and flips each completed Friday session.
export function accessoriesForDay(dayType, weekIndex = 0) {
  const entry = ACCESSORY_SCHEDULE[dayType]
  if (!entry) return []
  const list = Array.isArray(entry[0]) ? entry[weekIndex % entry.length] : entry
  return list.map((e) => ({ name: e.name, target: accessoryTarget(e) }))
}
