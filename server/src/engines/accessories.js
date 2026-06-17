// Accessory domain helpers. The per-day schedule now lives in the DB (table
// `accessories`); this module only classifies tracking types and shapes rows for
// the API. Tracking types:
//   Weighted_Reps     — sets × reps at an editable load (target fixed)
//   Weighted_Distance — sets × distance at an editable load (target fixed)
//   BW_Reps           — bodyweight reps; target (e.g. 'Max', '10') is editable
//   BW_Time           — timed hold (e.g. '60s'); target is editable

export const TRACKING_TYPES = ['Weighted_Reps', 'BW_Reps', 'BW_Time', 'Weighted_Distance']

// Bodyweight movements progress by reps/time, so their target is user-editable.
// Weighted movements progress by load, so their target stays as programmed.
export function isTargetEditable(trackingType) {
  return trackingType === 'BW_Reps' || trackingType === 'BW_Time'
}

// A human-readable prescription, e.g. "3 × 8", "3 × Max", "3 × 60s", "3 × 30m".
export function accessoryTarget(row) {
  return `${row.sets} × ${row.target}`
}

// Reshape an `accessories` DB row into the API shape consumed by the client.
export function shapeAccessory(row) {
  return {
    id: row.id,
    dayType: row.day_type,
    name: row.name,
    trackingType: row.tracking_type,
    sets: row.sets,
    target: row.target,
    weight: row.weight,
    editableTarget: isTargetEditable(row.tracking_type),
    display: accessoryTarget(row),
  }
}
