import { useState } from 'react'
import { Card } from './ui.jsx'
import { PlateStack, HaulList } from './PlateGuide.jsx'

// A single set row. Interactive in the Workout view (log reps), read-only in Plan.
function SetRow({ set, onLog, busy }) {
  const [reps, setReps] = useState(set.actualReps ?? set.targetReps)

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
        set.completed ? 'border-emerald-800 bg-emerald-950/30' : 'border-gray-800 bg-gray-950'
      }`}
    >
      <div className="w-16 shrink-0">
        <p className="text-[10px] uppercase tracking-wide text-gray-500">
          {set.setType === 'warmup' ? 'Warm-up' : 'Working'}
        </p>
        <p className="font-semibold">{set.targetWeight}kg</p>
        <p className="text-xs text-gray-400">× {set.targetReps}</p>
      </div>

      <div className="min-w-0 flex-1">
        <PlateStack plates={set.plates} />
        {set.actionText && (
          <p className="mt-1 text-[11px] text-gray-400">{set.actionText}</p>
        )}
      </div>

      {onLog && (
        <div className="flex shrink-0 items-center gap-1.5">
          <input
            type="number"
            min="0"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            className="w-12 rounded border border-gray-700 bg-gray-900 px-1.5 py-1 text-center text-sm"
            aria-label="actual reps"
          />
          <button
            disabled={busy}
            onClick={() => onLog(set.id, Number(reps))}
            className="rounded bg-emerald-600 px-2.5 py-1 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {set.completed ? '✓' : 'Log'}
          </button>
        </div>
      )}
    </div>
  )
}

export default function ExerciseCard({ exercise, defaultOpen = false, onLogSet, busy }) {
  const [open, setOpen] = useState(defaultOpen)
  const done = exercise.sets.filter((s) => s.completed).length
  const total = exercise.sets.length

  return (
    <Card className="p-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <p className="font-semibold">{exercise.exerciseName}</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-400">
          {onLogSet && (
            <span className={done === total ? 'text-emerald-400' : ''}>
              {done}/{total}
            </span>
          )}
          <span className={`transition-transform ${open ? 'rotate-90' : ''}`}>›</span>
        </div>
      </button>

      {open && (
        <div className="space-y-2 px-4 pb-4">
          {exercise.haulList && <HaulList haulList={exercise.haulList} />}
          {exercise.sets.map((set) => (
            <SetRow key={set.id ?? set.setNumber} set={set} onLog={onLogSet} busy={busy} />
          ))}
        </div>
      )}
    </Card>
  )
}
