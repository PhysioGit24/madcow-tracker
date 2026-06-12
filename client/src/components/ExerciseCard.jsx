import { useState } from 'react'
import { Card } from './ui.jsx'
import { PlateStack, HaulList } from './PlateGuide.jsx'

// A single set row. Interactive in the Workout view (Succeed/Fail), read-only in
// Plan. Reps are dictated by the program and shown as static text — never editable.
function SetRow({ set, onLog, busy }) {
  // 'working' sets at 8 reps are the Day C back-off; everything else is a warm-up
  // or a straight working set.
  const label =
    set.setType === 'warmup' ? 'Warm-up' : set.targetReps === 8 ? 'Back-off' : 'Working'
  const failed = set.completed && (set.actualReps ?? 0) === 0
  const succeeded = set.completed && !failed

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
        succeeded
          ? 'border-emerald-800 bg-emerald-950/30'
          : failed
            ? 'border-rose-800 bg-rose-950/30'
            : 'border-gray-800 bg-gray-950'
      }`}
    >
      <div className="w-16 shrink-0">
        <p className="text-[10px] uppercase tracking-wide text-gray-500">{label}</p>
        <p className="font-semibold">{set.targetWeight}kg</p>
        <p className="text-xs text-gray-400">Target: {set.targetReps} reps</p>
      </div>

      <div className="min-w-0 flex-1">
        <PlateStack plates={set.plates} />
        {set.actionText && (
          <p className="mt-1 text-[11px] text-gray-400">{set.actionText}</p>
        )}
      </div>

      {onLog &&
        (set.completed ? (
          <span
            className={`shrink-0 text-sm font-semibold ${
              failed ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {failed ? '✗ Failed' : '✓ Done'}
          </span>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              disabled={busy}
              onClick={() => onLog(set.id, set.targetReps)}
              className="rounded bg-emerald-600 px-2.5 py-1 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              ✓ Succeed
            </button>
            <button
              disabled={busy}
              onClick={() => onLog(set.id, 0)}
              className="rounded bg-rose-600 px-2.5 py-1 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
            >
              ✗ Failed
            </button>
          </div>
        ))}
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
