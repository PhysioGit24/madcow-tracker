import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ViewHeader, Spinner, ErrorNote, Card } from './ui.jsx'
import ExerciseCard from './ExerciseCard.jsx'

const DAY_LABEL = {
  A: 'Day A · Heavy (Mon)',
  B: 'Day B · Light (Wed)',
  C: 'Day C · Top-set (Fri)',
}

export default function WorkoutView() {
  const [session, setSession] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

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

  async function handleLogSet(setId, actualReps) {
    setBusy(true)
    try {
      await api.logSet(session.sessionId, setId, actualReps)
      await load() // refetch so completed flags + counts update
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
            load()
          }}
          className="mt-5 w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-500"
        >
          Load next session
        </button>
      </div>
    )
  }

  const allDone = session.exercises.every((ex) => ex.sets.every((s) => s.completed))

  return (
    <div>
      <ViewHeader title="Today's Workout" subtitle={DAY_LABEL[session.dayType] ?? session.dayType} />
      {error && <div className="mb-3"><ErrorNote>{error}</ErrorNote></div>}

      <div className="space-y-3">
        {session.exercises.map((ex, i) => (
          <ExerciseCard
            key={ex.exerciseName}
            exercise={ex}
            defaultOpen={i === 0}
            onLogSet={handleLogSet}
            busy={busy}
          />
        ))}
      </div>

      <button
        onClick={handleComplete}
        disabled={busy}
        className={`mt-5 w-full rounded-lg py-2.5 font-medium text-white disabled:opacity-50 ${
          allDone ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-gray-800 hover:bg-gray-700'
        }`}
      >
        {allDone ? 'Complete session' : 'Complete session (log remaining first)'}
      </button>
    </div>
  )
}
