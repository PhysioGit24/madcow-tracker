import { useState } from 'react'
import { MACROS, MICROS, MEAL_TYPES, round, sumItems, defaultMealType } from '../nutrients.js'

// Confirmation step: the parsed per-item breakdown is shown for the user to
// pick a meal and accept (persist) or cancel. Nothing is saved before confirm.
export default function MacroConfirmModal({ estimate, busy, onConfirm, onCancel }) {
  const [mealType, setMealType] = useState(defaultMealType())
  if (!estimate) return null

  const items = estimate.items ?? []
  const totals = sumItems(items)

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/60 sm:items-center">
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-gray-800 bg-gray-900 p-5 sm:rounded-2xl">
        <h2 className="text-lg font-bold">Confirm meal</h2>
        <p className="mt-0.5 text-sm text-gray-400">“{estimate.rawInput}”</p>

        {/* Meal picker */}
        <div className="mt-3 flex gap-1.5">
          {MEAL_TYPES.map((m) => (
            <button
              key={m.key}
              onClick={() => setMealType(m.key)}
              className={`flex-1 rounded-lg border py-1.5 text-xs font-medium ${
                mealType === m.key
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-gray-700 text-gray-300 hover:bg-gray-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Per-item breakdown */}
        <div className="my-4 space-y-2">
          {items.length === 0 && (
            <p className="text-sm text-gray-500">No foods recognised in that text.</p>
          )}
          {items.map((it, i) => (
            <div key={i} className="rounded-lg border border-gray-800 bg-gray-950 px-3 py-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium capitalize">{it.foodName}</span>
                <span className="text-xs text-gray-500">
                  {it.quantity != null ? `${round(it.quantity)} ${it.unit ?? ''}` : ''}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-gray-400">
                {round(it.calories)} kcal · P {round(it.protein)} · C {round(it.carbs)} · F {round(it.fats)}
              </p>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="mb-4 rounded-lg border border-gray-800 bg-gray-950 px-3 py-2">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Meal total</p>
          <div className="grid grid-cols-4 gap-2 text-center">
            {MACROS.map((m) => (
              <div key={m.key}>
                <p className="text-sm font-semibold">{round(totals[m.key])}</p>
                <p className="text-[10px] text-gray-500">{m.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-gray-500">
            {MICROS.map((m) => `${m.label} ${round(totals[m.key])}${m.unit}`).join(' · ')}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="flex-1 rounded-lg border border-gray-700 py-2.5 font-medium text-gray-300 hover:bg-gray-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(mealType)}
            disabled={busy || items.length === 0}
            className="flex-1 rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {busy ? 'Logging…' : 'Add to log'}
          </button>
        </div>
      </div>
    </div>
  )
}
