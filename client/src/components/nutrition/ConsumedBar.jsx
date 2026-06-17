import { fmt } from '../../lib/macros.js'

// One consumed/target macro bar.
export default function ConsumedBar({ label, unit, consumed, target }) {
  const pct = target > 0 ? Math.min(100, (consumed / target) * 100) : 0
  const over = consumed > target
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-gray-300">{label}</span>
        <span className={over ? 'text-amber-400' : 'text-gray-400'}>
          {fmt(consumed)} / {fmt(target)} {unit}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-800">
        <div
          className={`h-full rounded-full ${over ? 'bg-amber-500' : 'bg-emerald-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
