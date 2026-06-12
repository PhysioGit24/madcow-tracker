import { useState } from 'react'
import { MEAL_TYPES, MACROS } from '../nutrients.js'

// Edit a logged meal: change its meal type, tweak each item's name/quantity/macros,
// or remove items. Micronutrients are preserved untouched (carried in item state).
export default function MealEditModal({ meal, busy, onSave, onCancel }) {
  const [mealType, setMealType] = useState(meal.mealType)
  const [items, setItems] = useState(() => meal.items.map((it) => ({ ...it })))

  if (!meal) return null

  const setField = (i, key, value) =>
    setItems((list) => list.map((it, idx) => (idx === i ? { ...it, [key]: value } : it)))

  const removeItem = (i) => setItems((list) => list.filter((_, idx) => idx !== i))

  // Numeric fields go back as numbers; empty → 0.
  const handleSave = () => {
    const cleaned = items.map((it) => ({
      ...it,
      quantity: it.quantity === '' || it.quantity == null ? null : Number(it.quantity),
      ...Object.fromEntries(MACROS.map((m) => [m.key, Number(it[m.key]) || 0])),
    }))
    onSave({ mealType, items: cleaned })
  }

  const canSave = items.length > 0 && items.every((it) => String(it.foodName).trim() !== '')

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/60 sm:items-center">
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-gray-800 bg-gray-900 p-5 sm:rounded-2xl">
        <h2 className="text-lg font-bold">Edit meal</h2>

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

        {/* Editable items */}
        <div className="my-4 space-y-3">
          {items.length === 0 && (
            <p className="text-sm text-amber-400">No items left — add one back or cancel (a meal cannot be empty).</p>
          )}
          {items.map((it, i) => (
            <div key={i} className="rounded-lg border border-gray-800 bg-gray-950 p-3">
              <div className="mb-2 flex items-center gap-2">
                <input
                  value={it.foodName}
                  onChange={(e) => setField(i, 'foodName', e.target.value)}
                  className="min-w-0 flex-1 rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm"
                  aria-label="food name"
                />
                <input
                  type="number"
                  min="0"
                  value={it.quantity ?? ''}
                  onChange={(e) => setField(i, 'quantity', e.target.value)}
                  placeholder="qty"
                  className="w-16 rounded border border-gray-700 bg-gray-900 px-2 py-1 text-right text-sm"
                  aria-label="quantity"
                />
                <button
                  onClick={() => removeItem(i)}
                  className="rounded px-2 py-1 text-sm text-red-400 hover:bg-red-950/50"
                  aria-label="remove item"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {MACROS.map((m) => (
                  <label key={m.key} className="text-center">
                    <input
                      type="number"
                      min="0"
                      value={it[m.key] ?? 0}
                      onChange={(e) => setField(i, m.key, e.target.value)}
                      className="w-full rounded border border-gray-700 bg-gray-900 px-1 py-1 text-center text-sm"
                      aria-label={m.label}
                    />
                    <span className="text-[10px] text-gray-500">{m.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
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
            onClick={handleSave}
            disabled={busy || !canSave}
            className="flex-1 rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  )
}
