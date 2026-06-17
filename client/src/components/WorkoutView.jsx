import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ViewHeader, Spinner, ErrorNote, Card } from './ui.jsx'
import SetFocus from './SetFocus.jsx'
import AccessoryFocus from './AccessoryFocus.jsx'

const DAY_LABEL = {
  A: 'Day A · Heavy (Mon)',
  B: 'Day B · Light (Wed)',
  C: 'Day C · Top-set (Fri)',
}

// The "top set" of a lift = its heaviest set (the working/PR set), shown on the
// overview card.
function topSet(sets) {
  return sets.reduce((a, b) => (b.targetWeight > a.targetWeight ? b : a))
}

// Massive full-width card for one main lift: name + progress on the left, the top
// set target on the right. Tapping opens the focus view.
function MainLiftCard({ exercise, onOpen }) {
  const done = exercise.sets.filter((s) => s.completed).length
  const total = exercise.sets.length
  const allDone = done === total
  const top = topSet(exercise.sets)

  return (
    <button
      onClick={onOpen}
      className={`flex w-full items-center justify-between rounded-2xl border px-5 py-6 text-left transition-colors ${
        allDone
          ? 'border-emerald-800 bg-emerald-950/30'
          : 'border-gray-800 bg-gray-900 hover:border-gray-700'
      }`}
    >
      <div>
        <p className="text-xl font-bold">{exercise.exerciseName}</p>
        <p className={`mt-1 text-xs ${allDone ? 'text-emerald-400' : 'text-gray-500'}`}>
          {allDone ? '✓ all sets done' : `${done}/${total} sets`}
        </p>
      </div>
      <div className="text-right">
        <p className="text-2xl font-extrabold leading-none">
          {top.targetWeight}
          <span className="ml-1 text-base font-bold text-gray-400">kg</span>
        </p>
        <p className="mt-1 text-sm text-gray-400">× {top.targetReps}</p>
      </div>
    </button>
  )
}

// Clean accessory card: name + completion status on the left, weight on the right.
// Mirrors MainLiftCard's done/total + "✓ all sets done" feedback.
function AccessoryCard({ accessory, progress, onOpen }) {
  const done = progress?.length ?? 0
  const total = accessory.sets
  const allDone = total > 0 && done >= total

  return (
    <button
      onClick={onOpen}
      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-colors ${
        allDone
          ? 'border-emerald-800 bg-emerald-950/30'
          : 'border-gray-800 bg-gray-900 hover:border-gray-700'
      }`}
    >
      <div>
        <p className="font-semibold">{accessory.name}</p>
        <p className={`mt-0.5 text-xs ${allDone ? 'text-emerald-400' : 'text-gray-500'}`}>
          {allDone ? '✓ all sets done' : `${done}/${total} sets · ${accessory.target}`}
        </p>
      </div>
      <p className="text-sm font-semibold text-gray-300">
        {accessory.weight > 0 ? `${accessory.weight} kg` : 'BW'}
      </p>
    </button>
  )
}

export default function WorkoutView() {
  const [session, setSession] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [focus, setFocus] = useState(null) // { kind: 'main' | 'accessory', index }
  // Per-accessory set progress, keyed by accessory id → array of { passed }.
  // Client-side + ephemeral (resets with the session), like an in-progress workout.
  const [accProgress, setAccProgress] = useState({})

  async function load() {
    setError(null)
    try {
      setSession(await api.getToday())
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleSetAccessoryWeight(id, weight) {
    try {
      await api.updateAccessory(id, { weight })
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  async function handleSetAccessoryTarget(id, target) {
    try {
      await api.updateAccessory(id, { target })
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  // Log one accessory set, then auto-advance. When the final set is logged, close
  // the focus view and return to the overview (where the card now reads "✓ done").
  function handleLogAccessorySet(accessory, passed) {
    const done = accProgress[accessory.id] ?? []
    if (done.length >= accessory.sets) return
    const next = [...done, { passed }]
    setAccProgress((prev) => ({ ...prev, [accessory.id]: next }))
    if (next.length >= accessory.sets) setFocus(null)
  }

  async function handleLogSet(setId, actualReps) {
    setBusy(true)
    try {
      await api.logSet(session.sessionId, setId, actualReps)
      await load() // refetch so completed flags + the timeline advance
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleComplete() {
    setBusy(true)
    setError(null)
    try {
      setResult(await api.completeSession(session.sessionId))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (error && !session) return <ErrorNote>{error}</ErrorNote>
  if (!session) return <Spinner label="Loading today's workout…" />

  // --- Focus mode (Level 2) ---
  if (focus?.kind === 'main') {
    return (
      <SetFocus
        exercise={session.exercises[focus.index]}
        onLog={handleLogSet}
        onBack={() => setFocus(null)}
        busy={busy}
      />
    )
  }
  if (focus?.kind === 'accessory') {
    const accessory = session.accessories[focus.index]
    return (
      <AccessoryFocus
        accessory={accessory}
        progress={accProgress[accessory.id] ?? []}
        onSetWeight={handleSetAccessoryWeight}
        onSetTarget={handleSetAccessoryTarget}
        onLogSet={(passed) => handleLogAccessorySet(accessory, passed)}
        onBack={() => setFocus(null)}
      />
    )
  }

  // After completion we show a summary and offer to load the next session.
  if (result) {
    return (
      <div>
        <ViewHeader title="Session complete 🎉" subtitle={DAY_LABEL[result.dayType]} />
        {result.progressions?.length > 0 ? (
          <Card>
            <p className="mb-2 text-sm font-semibold text-gray-300">Weekly progression</p>
            <ul className="space-y-1.5 text-sm">
              {result.progressions.map((p) => (
                <li key={p.exercise} className="flex justify-between">
                  <span>{p.exercise}</span>
                  <span className={p.stalled ? 'text-amber-400' : 'text-emerald-400'}>
                    {p.stalled ? `held at ${p.from}kg (stalled)` : `${p.from} → ${p.to}kg`}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <p className="text-sm text-gray-400">No progression on this day — nicely done.</p>
        )}
        <button
          onClick={() => {
            setResult(null)
            setSession(null)
            setAccProgress({})
            load()
          }}
          className="mt-5 w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-500"
        >
          Load next session
        </button>
      </div>
    )
  }

  // --- Overview (Level 1) ---
  const allDone = session.exercises.every((ex) => ex.sets.every((s) => s.completed))

  return (
    <div>
      <ViewHeader title="Today's Workout" subtitle={DAY_LABEL[session.dayType] ?? session.dayType} />
      {error && <div className="mb-3"><ErrorNote>{error}</ErrorNote></div>}

      {/* Main lifts */}
      <div className="space-y-3">
        {session.exercises.map((ex, i) => (
          <MainLiftCard key={ex.exerciseName} exercise={ex} onOpen={() => setFocus({ kind: 'main', index: i })} />
        ))}
      </div>

      {/* Accessories */}
      {session.accessories?.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Accessories</p>
          <div className="space-y-2">
            {session.accessories.map((a, i) => (
              <AccessoryCard
                key={a.id}
                accessory={a}
                progress={accProgress[a.id]}
                onOpen={() => setFocus({ kind: 'accessory', index: i })}
              />
            ))}
          </div>
        </div>
      )}

      <button
        onClick={handleComplete}
        disabled={busy}
        className={`mt-6 w-full rounded-2xl py-3.5 font-semibold text-white disabled:opacity-50 ${
          allDone ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-gray-800 hover:bg-gray-700'
        }`}
      >
        {allDone ? 'Complete session' : 'Complete session (log remaining first)'}
      </button>
    </div>
  )
}
