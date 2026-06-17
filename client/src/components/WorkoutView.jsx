import { useState } from 'react'
import { api } from '../api.js'
import { useAsyncData } from '../hooks/useAsyncData.js'
import { useAccessoryProgress } from '../hooks/useAccessoryProgress.js'
import { ViewHeader, Spinner, ErrorNote, Card } from './ui.jsx'
import SetFocus from './SetFocus.jsx'
import AccessoryFocus from './AccessoryFocus.jsx'
import MainLiftCard from './workout/MainLiftCard.jsx'
import AccessoryCard from './workout/AccessoryCard.jsx'

const DAY_LABEL = {
  A: 'Day A · Heavy (Mon)',
  B: 'Day B · Light (Wed)',
  C: 'Day C · Top-set (Fri)',
}

export default function WorkoutView() {
  const { data: session, setData: setSession, error, setError, reload: load } = useAsyncData(api.getToday)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [focus, setFocus] = useState(null) // { kind: 'main' | 'accessory', index }
  const { progress: accProgress, logSet: logAccessorySet, reset: resetAccProgress } = useAccessoryProgress()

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
        onLogSet={(passed) => {
          if (logAccessorySet(accessory, passed)) setFocus(null)
        }}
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
            resetAccProgress()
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
