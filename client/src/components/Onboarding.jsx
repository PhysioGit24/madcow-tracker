import { useState } from 'react'
import { api } from '../api.js'
import { ViewHeader, ErrorNote } from './ui.jsx'

// First-run setup: capture a starting working weight for every lift so the plate
// math has real numbers to work with. Mains are entered as a 5RM, accessories as
// an RPE-8 weight (different prompt, same destination: current_working_weight).
function WeightRow({ exercise, value, onChange }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-gray-800 bg-gray-950 px-3 py-2.5">
      <span className="text-sm">
        {exercise.name}
        <span className="ml-1 text-xs capitalize text-gray-500">· {exercise.category}</span>
      </span>
      <span className="flex items-center gap-1.5">
        <input
          type="number"
          min="0"
          step="0.5"
          value={value}
          onChange={(e) => onChange(exercise.name, e.target.value)}
          placeholder="0"
          className="w-20 rounded border border-gray-700 bg-gray-900 px-2 py-1 text-right text-sm"
        />
        <span className="text-xs text-gray-500">kg</span>
      </span>
    </label>
  )
}

export default function Onboarding({ exercises, onDone }) {
  const mains = exercises.filter((e) => e.liftType === 'main')
  const accessories = exercises.filter((e) => e.liftType === 'accessory')

  const [weights, setWeights] = useState(() =>
    Object.fromEntries(
      exercises.map((e) => [e.name, e.currentWorkingWeight > 0 ? String(e.currentWorkingWeight) : ''])
    )
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const setWeight = (name, value) => setWeights((w) => ({ ...w, [name]: value }))

  // Mains need a positive 5RM. Accessories may be left blank or 0 (bodyweight),
  // but a typed value must still be a non-negative number.
  const accessoryValid = (name) => {
    const v = weights[name]
    if (v === '' || v == null) return true
    const n = Number(v)
    return Number.isFinite(n) && n >= 0
  }
  const allValid =
    mains.every((e) => Number(weights[e.name]) > 0) && accessories.every((e) => accessoryValid(e.name))

  async function handleSave() {
    setBusy(true)
    setError(null)
    try {
      const payload = Object.fromEntries(
        Object.entries(weights).map(([name, v]) => [name, Number(v)])
      )
      await api.setWeights(payload)
      onDone()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <ViewHeader title="Welcome 👋" subtitle="Let's set your starting weights" />

      {mains.length > 0 && (
        <section className="mb-5">
          <p className="mb-2 text-sm font-medium text-gray-300">
            Please enter your 5RM for each exercise:
          </p>
          <div className="space-y-2">
            {mains.map((e) => (
              <WeightRow key={e.name} exercise={e} value={weights[e.name]} onChange={setWeight} />
            ))}
          </div>
        </section>
      )}

      {accessories.length > 0 && (
        <section className="mb-5">
          <p className="mb-2 text-sm font-medium text-gray-300">
            Please enter a weight that is RPE 8 for the following exercises:
            <span className="ml-1 font-normal text-gray-500">(leave at 0 for bodyweight)</span>
          </p>
          <div className="space-y-2">
            {accessories.map((e) => (
              <WeightRow key={e.name} exercise={e} value={weights[e.name]} onChange={setWeight} />
            ))}
          </div>
        </section>
      )}

      {error && <div className="mb-3"><ErrorNote>{error}</ErrorNote></div>}

      <button
        onClick={handleSave}
        disabled={busy || !allValid}
        className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
      >
        {busy ? 'Saving…' : 'Start training'}
      </button>
      {!allValid && (
        <p className="mt-2 text-center text-xs text-gray-500">Enter a 5RM for every main lift to continue.</p>
      )}
    </div>
  )
}
