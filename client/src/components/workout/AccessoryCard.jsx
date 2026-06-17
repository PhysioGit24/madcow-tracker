// Clean accessory card: name + completion status on the left, weight on the right.
// Mirrors MainLiftCard's done/total + "✓ all sets done" feedback.
export default function AccessoryCard({ accessory, progress, onOpen }) {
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
