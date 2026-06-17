// The "top set" of a lift = its heaviest set (the working/PR set), shown on the
// overview card.
function topSet(sets) {
  return sets.reduce((a, b) => (b.targetWeight > a.targetWeight ? b : a))
}

// Massive full-width card for one main lift: name + progress on the left, the top
// set target on the right. Tapping opens the focus view.
export default function MainLiftCard({ exercise, onOpen }) {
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
