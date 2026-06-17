import { PlateStack } from './PlateGuide.jsx'
import SetTimeline from './SetTimeline.jsx'

// Full-screen "hero" view for one main lift: giant current-set readout, the smart
// plate-load badge, a subway-style set timeline, and the big Passed/Failed actions.
// Reps are dictated by the programme; tapping logs the set and the parent reload
// auto-advances the current node (first not-yet-completed set).

function setLabel(set) {
  if (set.setType === 'warmup') return 'Warm-up'
  return set.targetReps === 8 ? 'Back-off' : 'Working'
}

// A completed set with 0 reps is a fail; otherwise it passed.
function setStatus(set) {
  if (!set.completed) return 'pending'
  return (set.actualReps ?? 0) === 0 ? 'failed' : 'passed'
}

export default function SetFocus({ exercise, onLog, onBack, busy }) {
  const sets = exercise.sets
  const firstOpen = sets.findIndex((s) => !s.completed)
  const allDone = firstOpen === -1
  const idx = allDone ? sets.length - 1 : firstOpen
  const current = sets[idx]

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="flex shrink-0 items-center px-4 py-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-sm text-gray-400 hover:text-gray-200"
          aria-label="Back to overview"
        >
          <span className="text-2xl leading-none">‹</span> Back
        </button>
        <h1 className="flex-1 text-center text-lg font-semibold">{exercise.exerciseName}</h1>
        <span className="w-12 text-right text-xs text-gray-500">
          {sets.filter((s) => s.completed).length}/{sets.length}
        </span>
      </header>

      {/* Center: hero readout + plates + timeline */}
      <div className="flex flex-1 flex-col items-center justify-center gap-8 overflow-y-auto px-5 py-4">
        <div className="text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-gray-500">
            Set {idx + 1} of {sets.length} · {setLabel(current)}
          </p>
          <div className="flex items-end justify-center gap-3">
            <span className="text-6xl font-extrabold leading-none text-emerald-400">{current.targetReps}×</span>
            <span className="text-7xl font-extrabold leading-none">
              {current.targetWeight}
              <span className="ml-1 text-3xl font-bold text-gray-400">kg</span>
            </span>
          </div>
        </div>

        {/* Smart plate calculator badge */}
        <div className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900 px-4 py-4 text-center">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-widest text-gray-500">
            Load per side
          </p>
          <PlateStack plates={current.plates} size="lg" center />
          {current.actionText && <p className="mt-2.5 text-xs text-gray-400">{current.actionText}</p>}
        </div>

        {/* Subway-style timeline */}
        <SetTimeline
          items={sets.map((s) => ({
            key: s.id,
            status: setStatus(s),
            label: s.targetWeight,
            subLabel: `×${s.targetReps}`,
          }))}
          activeIndex={allDone ? -1 : idx}
        />
      </div>

      {/* Big bottom actions */}
      <div className="shrink-0 space-y-3 px-5 pb-6 pt-2">
        {allDone ? (
          <button
            onClick={onBack}
            className="w-full rounded-2xl bg-emerald-600 py-5 text-2xl font-bold text-white hover:bg-emerald-500"
          >
            ✓ All sets done — Back
          </button>
        ) : (
          <>
            <button
              disabled={busy}
              onClick={() => onLog(current.id, current.targetReps)}
              className="w-full rounded-2xl bg-emerald-600 py-5 text-2xl font-bold text-white hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-50"
            >
              Passed
            </button>
            <button
              disabled={busy}
              onClick={() => onLog(current.id, 0)}
              className="w-full rounded-2xl bg-rose-600 py-5 text-2xl font-bold text-white hover:bg-rose-500 active:scale-[0.99] disabled:opacity-50"
            >
              Failed
            </button>
          </>
        )}
      </div>
    </div>
  )
}
