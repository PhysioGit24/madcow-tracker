import { useEffect, useState } from 'react'

// Full-screen focus view for an accessory — now a set-by-set stepper that mirrors
// SetFocus. The editable Weight (kg) and Target (reps/time) inputs replace the main
// lift's static hero readout, but the set timeline + big Passed/Failed buttons +
// auto-advance behaviour are identical. Logging the final set closes the view
// (handled by the parent) and marks the accessory done on the overview.

// One node in the horizontal set timeline. Accessory sets are uniform (same weight
// + target), so each node just shows the working load.
function AccTimelineNode({ index, result, active, weight }) {
  const failed = result && !result.passed
  const succeeded = result && result.passed

  let circle = 'border-gray-600 bg-gray-900 text-gray-500'
  if (failed) circle = 'border-rose-500 bg-rose-500 text-white'
  else if (succeeded) circle = 'border-emerald-500 bg-emerald-500 text-gray-950'
  else if (active) circle = 'border-emerald-400 bg-emerald-500 text-gray-950 ring-4 ring-emerald-500/30'

  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <div className={`z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold ${circle}`}>
        {failed ? '✗' : succeeded ? '✓' : index + 1}
      </div>
      <span className={`text-[11px] font-semibold ${active ? 'text-emerald-300' : 'text-gray-400'}`}>
        {weight > 0 ? `${weight}` : 'BW'}
      </span>
    </div>
  )
}

export default function AccessoryFocus({
  accessory,
  progress = [],
  onSetWeight,
  onSetTarget,
  onLogSet,
  onBack,
}) {
  const [weight, setWeight] = useState(String(accessory.weight ?? 0))
  const [target, setTarget] = useState(String(accessory.target ?? ''))

  useEffect(() => setWeight(String(accessory.weight ?? 0)), [accessory.weight])
  useEffect(() => setTarget(String(accessory.target ?? '')), [accessory.target])

  const total = accessory.sets
  const done = progress.length
  const allDone = done >= total
  const idx = allDone ? total - 1 : done // current (next-to-log) set

  const commitWeight = () => {
    const n = Number(weight)
    if (Number.isFinite(n) && n >= 0 && n !== accessory.weight) onSetWeight(accessory.id, n)
    else setWeight(String(accessory.weight ?? 0))
  }
  const commitTarget = () => {
    const t = target.trim()
    if (t && t !== accessory.target) onSetTarget(accessory.id, t)
    else setTarget(String(accessory.target ?? ''))
  }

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
        <h1 className="flex-1 text-center text-lg font-semibold">{accessory.name}</h1>
        <span className="w-12 text-right text-xs text-gray-500">
          {done}/{total}
        </span>
      </header>

      {/* Center: set label + editable weight/target + timeline */}
      <div className="flex flex-1 flex-col items-center justify-center gap-7 overflow-y-auto px-6 py-4">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
          {allDone ? 'All sets done' : `Set ${idx + 1} of ${total}`}
        </p>

        {/* Weight */}
        <div className="w-full max-w-xs text-center">
          <label className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-gray-500">
            Working weight
          </label>
          <div className="flex items-end justify-center gap-2">
            <input
              type="number"
              min="0"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              onBlur={commitWeight}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              className="w-40 rounded-2xl border border-gray-800 bg-gray-900 py-3 text-center text-5xl font-extrabold focus:border-emerald-500 focus:outline-none"
              aria-label={`${accessory.name} weight in kg`}
            />
            <span className="pb-3 text-2xl font-bold text-gray-400">kg</span>
          </div>
        </div>

        {/* Target (reps / time) */}
        <div className="w-full max-w-xs text-center">
          <label className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-gray-500">
            Target {accessory.editableTarget ? '(editable)' : '(programme)'}
          </label>
          {accessory.editableTarget ? (
            <input
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              onBlur={commitTarget}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              className="w-40 rounded-2xl border border-gray-800 bg-gray-900 py-3 text-center text-4xl font-extrabold focus:border-emerald-500 focus:outline-none"
              aria-label={`${accessory.name} target`}
            />
          ) : (
            <p className="text-4xl font-extrabold text-gray-200">{accessory.target}</p>
          )}
        </div>

        {/* Subway-style set timeline */}
        <div className="relative w-full max-w-sm px-2">
          <div className="absolute left-6 right-6 top-4 h-0.5 bg-gray-700" />
          <div className="relative flex justify-between">
            {Array.from({ length: total }, (_, i) => (
              <AccTimelineNode
                key={i}
                index={i}
                result={progress[i]}
                active={!allDone && i === idx}
                weight={accessory.weight}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Big bottom actions — Passed / Failed (or Back when done) */}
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
              onClick={() => onLogSet(true)}
              className="w-full rounded-2xl bg-emerald-600 py-5 text-2xl font-bold text-white hover:bg-emerald-500 active:scale-[0.99]"
            >
              Passed
            </button>
            <button
              onClick={() => onLogSet(false)}
              className="w-full rounded-2xl bg-rose-600 py-5 text-2xl font-bold text-white hover:bg-rose-500 active:scale-[0.99]"
            >
              Failed
            </button>
          </>
        )}
      </div>
    </div>
  )
}
