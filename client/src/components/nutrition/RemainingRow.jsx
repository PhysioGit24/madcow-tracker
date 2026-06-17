import { MACRO_BARS, MACRO_SUFFIX, TARGET, fmt } from '../../lib/macros.js'

// The "Remaining to Target" line — what's still missing (or over) for the day.
export default function RemainingRow({ consumed }) {
  return (
    <div className="mt-3 border-t border-gray-800 pt-3">
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">Remaining to Target</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {MACRO_BARS.map((m) => {
          const rem = Math.round(TARGET[m.key] - consumed[m.key])
          const over = rem < 0
          return (
            <span key={m.key} className="flex items-baseline gap-1">
              <span className={over ? 'font-semibold text-amber-400' : 'font-semibold text-gray-100'}>
                {over ? `${fmt(Math.abs(rem))} over` : fmt(rem)}
              </span>
              <span className="text-xs text-gray-500">{MACRO_SUFFIX[m.key]}</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}
