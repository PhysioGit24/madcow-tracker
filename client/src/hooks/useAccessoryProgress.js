import { useState } from 'react'

// Ephemeral per-accessory set progress, keyed by accessory id → array of
// { passed }. Like an in-progress workout it lives only client-side and resets
// with the session (no server persistence). The view owns the focus overlay, so
// `logSet` just records a set and reports whether that was the final one — the
// caller closes the overlay on `true`.
export function useAccessoryProgress() {
  const [progress, setProgress] = useState({})

  function logSet(accessory, passed) {
    const done = progress[accessory.id] ?? []
    if (done.length >= accessory.sets) return false
    const next = [...done, { passed }]
    setProgress((prev) => ({ ...prev, [accessory.id]: next }))
    return next.length >= accessory.sets
  }

  const reset = () => setProgress({})

  return { progress, logSet, reset }
}
