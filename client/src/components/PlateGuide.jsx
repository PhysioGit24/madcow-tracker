import { summarisePlates } from './ui.jsx'

// Plate sizes → tailwind colour, roughly mirroring real calibrated-plate colours.
const PLATE_STYLE = {
  25: 'bg-blue-600',
  20: 'bg-black text-white',
  15: 'bg-yellow-400 text-black',
  10: 'bg-green-500 text-black',
  5: 'bg-red-600 text-white',
  2.5: 'bg-purple-500 text-black',
  1.25: 'bg-pink-400 text-black',
}

// Visual stack of the plates on ONE side of the bar (heaviest nearest the bar).
function PlateStack({ plates }) {
  if (!plates || plates.length === 0) {
    return <span className="text-xs text-gray-500">empty bar (20kg)</span>
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      {plates.map((p, i) => (
        <span
          key={`${p}-${i}`}
          className={`inline-flex h-6 min-w-[2.25rem] items-center justify-center rounded text-[11px] font-semibold text-white ${
            PLATE_STYLE[p] || 'bg-gray-600'
          }`}
        >
          {p}
        </span>
      ))}
    </div>
  )
}

// The "Haul List": everything to grab from the rack before Set 1 (per side).
export function HaulList({ haulList }) {
  return (
    <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/30 p-3">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-400">
        Haul list · per side
      </p>
      <PlateStack plates={haulList} />
      <p className="mt-1.5 text-[11px] text-gray-500">{summarisePlates(haulList)}</p>
    </div>
  )
}

export { PlateStack }
