import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ViewHeader, Spinner, ErrorNote, Card } from './ui.jsx'
import MacroConfirmModal from './MacroConfirmModal.jsx'
import MealEditModal from './MealEditModal.jsx'
import { MACROS, MICROS, MEAL_TYPES, round } from '../nutrients.js'

const mealLabel = (key) => MEAL_TYPES.find((m) => m.key === key)?.label ?? key

// One macro's consumed/target with a budget bar.
function MacroBar({ macro, consumed, target, remaining }) {
  const pct = target > 0 ? Math.min(100, (consumed / target) * 100) : 0
  const over = remaining < 0
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-gray-300">{macro.label}</span>
        <span className={over ? 'text-red-400' : 'text-gray-400'}>
          {round(consumed)} / {round(target)} {macro.unit}
          <span className="ml-1 text-xs">({over ? '' : '+'}{round(remaining)} left)</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-800">
        <div
          className={`h-full rounded-full ${over ? 'bg-red-500' : 'bg-emerald-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

// A logged meal with its food items.
function MealCard({ meal, onEdit, onDelete }) {
  return (
    <Card className="p-3">
      <div className="mb-1.5 flex items-baseline justify-between">
        <p className="font-semibold">{mealLabel(meal.mealType)}</p>
        <div className="flex items-center gap-2">
          <p className="text-sm text-gray-400">{round(meal.totals.calories)} kcal</p>
          <button onClick={() => onEdit(meal)} className="text-xs text-gray-400 hover:text-emerald-400" aria-label="edit meal">
            Edit
          </button>
          <button onClick={() => onDelete(meal)} className="text-xs text-gray-400 hover:text-red-400" aria-label="delete meal">
            Delete
          </button>
        </div>
      </div>
      <ul className="space-y-1">
        {meal.items.map((it) => (
          <li key={it.id} className="flex justify-between text-sm">
            <span className="capitalize text-gray-300">
              {it.foodName}
              {it.quantity != null && (
                <span className="ml-1 text-xs text-gray-500">
                  {round(it.quantity)} {it.unit ?? ''}
                </span>
              )}
            </span>
            <span className="text-xs text-gray-500">
              {round(it.calories)} kcal · P{round(it.protein)} C{round(it.carbs)} F{round(it.fats)}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export default function NutritionView() {
  const [ledger, setLedger] = useState(null)
  const [error, setError] = useState(null)
  const [input, setInput] = useState('')
  const [estimate, setEstimate] = useState(null) // pending confirmation
  const [editingMeal, setEditingMeal] = useState(null) // meal being edited
  const [busy, setBusy] = useState(false)

  async function load() {
    try {
      setLedger(await api.getFoodToday())
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleParse(e) {
    e.preventDefault()
    if (!input.trim()) return
    setBusy(true)
    setError(null)
    try {
      setEstimate(await api.parseFood(input.trim()))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirm(mealType) {
    setBusy(true)
    try {
      await api.logFood({ mealType, rawInput: estimate.rawInput, items: estimate.items })
      setEstimate(null)
      setInput('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(meal) {
    if (!window.confirm(`Delete this ${mealLabel(meal.mealType).toLowerCase()}?`)) return
    setError(null)
    try {
      await api.deleteMeal(meal.id)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSaveEdit({ mealType, items }) {
    setBusy(true)
    setError(null)
    try {
      await api.updateMeal(editingMeal.id, { mealType, items })
      setEditingMeal(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (error && !ledger) return <ErrorNote>{error}</ErrorNote>
  if (!ledger) return <Spinner label="Loading nutrition…" />

  const hasTarget = !!ledger.target

  return (
    <div>
      <ViewHeader title="Adaptive Nutrition" subtitle="Log meals · track macros & micros" />

      {/* Natural-language input */}
      <form onSubmit={handleParse} className="mb-4 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder='e.g. "2 eggs and 80g oats"'
          className="flex-1 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm placeholder:text-gray-600"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {busy && !estimate ? '…' : 'Parse'}
        </button>
      </form>

      {error && <div className="mb-3"><ErrorNote>{error}</ErrorNote></div>}

      {/* Imbalance alerts (macros only) */}
      {ledger.alerts?.length > 0 && (
        <div className="mb-4 space-y-2">
          {ledger.alerts.map((a) => (
            <div
              key={a.macro}
              className="rounded-lg border border-amber-800 bg-amber-950/40 px-3 py-2 text-sm text-amber-300"
            >
              ⚠️ <span className="capitalize">{a.macro}</span> severely over budget —{' '}
              {round(a.consumed)} vs {round(a.target)} target.
            </div>
          ))}
        </div>
      )}

      {/* Macro budget */}
      {hasTarget ? (
        <Card className="mb-4 space-y-4">
          {MACROS.map((m) => (
            <MacroBar
              key={m.key}
              macro={m}
              consumed={ledger.consumed[m.key]}
              target={ledger.target[m.key]}
              remaining={ledger.remaining[m.key]}
            />
          ))}
        </Card>
      ) : (
        <Card className="mb-4">
          <p className="text-sm text-gray-400">
            No daily targets set yet. Set them in the Progress tab to track a budget — meals still log below.
          </p>
        </Card>
      )}

      {/* Micronutrient totals (no budget) */}
      <Card className="mb-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Micronutrients · today
        </p>
        <div className="grid grid-cols-3 gap-3">
          {MICROS.map((m) => (
            <div key={m.key}>
              <p className="text-sm font-semibold">
                {round(ledger.micros[m.key])}
                <span className="ml-0.5 text-[10px] font-normal text-gray-500">{m.unit}</span>
              </p>
              <p className="text-[10px] text-gray-500">{m.label}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Today's meals */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-300">Today&apos;s meals</p>
        {ledger.meals.length === 0 ? (
          <p className="text-sm text-gray-500">Nothing logged yet.</p>
        ) : (
          ledger.meals.map((meal) => (
            <MealCard key={meal.id} meal={meal} onEdit={setEditingMeal} onDelete={handleDelete} />
          ))
        )}
      </div>

      <MacroConfirmModal
        estimate={estimate}
        busy={busy}
        onConfirm={handleConfirm}
        onCancel={() => setEstimate(null)}
      />

      {editingMeal && (
        <MealEditModal
          meal={editingMeal}
          busy={busy}
          onSave={handleSaveEdit}
          onCancel={() => setEditingMeal(null)}
        />
      )}
    </div>
  )
}
