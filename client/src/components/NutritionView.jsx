import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { ViewHeader, Spinner, ErrorNote, Card } from './ui.jsx'

// The example plan is fixed, so the daily target is a hard constant.
const TARGET = { calories: 2000, protein: 120, carbs: 240, fats: 60 }
const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fats']

const MACRO_BARS = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fats', label: 'Fats', unit: 'g' },
]

const MACRO_FMT = {
  calories: (v) => `${v} kcal`,
  protein: (v) => `${v}g P`,
  carbs: (v) => `${v}g C`,
  fats: (v) => `${v}g F`,
}
const signed = (key, v) => `${v > 0 ? '+' : ''}${MACRO_FMT[key](v)}`
const MACRO_SUFFIX = { calories: 'kcal', protein: 'g P', carbs: 'g C', fats: 'g F' }

const EVENT_STYLE = {
  Meal: 'bg-emerald-900/60 text-emerald-300',
  Snack: 'bg-sky-900/60 text-sky-300',
  Workout: 'bg-amber-900/60 text-amber-300',
  Supps: 'bg-purple-900/60 text-purple-300',
}

const fmt = (n) => Math.round(n).toLocaleString()

function msUntilMidnight() {
  const next = new Date()
  next.setHours(24, 0, 0, 0)
  return next - Date.now()
}

const baseMacros = (b) => ({ calories: b.calories, protein: b.protein, carbs: b.carbs, fats: b.fats })

// An ingredient's macros at the amount actually eaten — linear in quantity.
function ingredientActual(ing) {
  const f = ing.baseQty ? ing.actualQty / ing.baseQty : 0
  return Object.fromEntries(MACRO_KEYS.map((m) => [m, ing[m] * f]))
}

// A meal's actual macros: summed from its ingredients (when structured), else its
// own block macros.
function mealActual(b) {
  if (b.ingredients?.length) {
    return b.ingredients.reduce(
      (acc, ing) => {
        const a = ingredientActual(ing)
        for (const m of MACRO_KEYS) acc[m] += a[m]
        return acc
      },
      { calories: 0, protein: 0, carbs: 0, fats: 0 }
    )
  }
  return baseMacros(b)
}

// One consumed/target macro bar.
function ConsumedBar({ label, unit, consumed, target }) {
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

// An editable ingredient amount: "Muesli  [60] g".
function IngredientRow({ ingredient, onSetQty }) {
  const [qty, setQty] = useState(String(ingredient.actualQty))

  useEffect(() => setQty(String(ingredient.actualQty)), [ingredient.actualQty])

  const commit = () => {
    const n = Number(qty)
    if (Number.isFinite(n) && n >= 0 && n !== ingredient.actualQty) onSetQty(ingredient.id, n)
    else setQty(String(ingredient.actualQty))
  }

  const changed = ingredient.actualQty !== ingredient.baseQty
  return (
    <li className="flex items-center gap-2 text-xs">
      <span className="flex-1 text-gray-300">{ingredient.name}</span>
      <input
        type="number"
        min="0"
        step="any"
        inputMode="decimal"
        value={qty}
        onChange={(e) => setQty(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className={`w-16 rounded border bg-gray-900 px-1.5 py-1 text-center ${
          changed ? 'border-sky-600 text-sky-300' : 'border-gray-700 text-gray-200'
        }`}
        aria-label={`${ingredient.name} amount`}
      />
      <span className="w-10 text-gray-500">{ingredient.unit}</span>
    </li>
  )
}

// One timeline block: checklist card with editable ingredients, macro badge, and
// the macro delta vs. plan when any ingredient amount has changed.
function TimelineCard({ block, onToggle, onSetQty }) {
  const done = block.completed
  const base = baseMacros(block)
  const hasMacros = MACRO_KEYS.some((k) => base[k] > 0)
  const structured = block.ingredients?.length > 0
  // Plain recipe text only for non-structured blocks, and never for the Workout slot.
  const showRecipeText = !structured && block.eventType !== 'Workout' && !!block.mealPrepIngredients

  const actual = mealActual(block)
  const deltas = MACRO_KEYS.map((k) => ({ key: k, d: Math.round(actual[k]) - base[k] })).filter((x) => x.d !== 0)

  return (
    <li>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={done}
          onChange={(e) => onToggle(block.id, e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-500"
          aria-label={`${block.primaryAction} done`}
        />
        <div className={`flex-1 ${done ? 'opacity-70' : ''}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-xs text-gray-400">{block.timeBlock}</span>
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                EVENT_STYLE[block.eventType] ?? 'bg-gray-800 text-gray-300'
              }`}
            >
              {block.eventType}
            </span>
            <span className={`text-sm font-medium ${done ? 'text-gray-400 line-through' : 'text-gray-200'}`}>
              {block.primaryAction}
            </span>
          </div>

          {/* Editable food-scale ingredients (structured meals). */}
          {structured && (
            <ul className="mt-1.5 space-y-1 rounded-md bg-gray-950/60 px-2.5 py-2">
              {block.ingredients.map((ing) => (
                <IngredientRow key={ing.id} ingredient={ing} onSetQty={onSetQty} />
              ))}
            </ul>
          )}

          {/* Plain recipe text for the supplement stack (water is dropped). */}
          {showRecipeText && <p className="mt-1.5 text-xs text-gray-500">{block.mealPrepIngredients}</p>}

          {hasMacros && (
            <p className="mt-1.5 inline-block rounded bg-gray-800 px-2 py-0.5 text-xs font-medium text-gray-200">
              {base.calories} kcal • {base.protein}g P • {base.carbs}g C • {base.fats}g F
            </p>
          )}
          {block.pushTrigger && <p className="mt-1 text-[11px] text-amber-400/80">🔔 {block.pushTrigger}</p>}

          {/* Meal-level delta — net effect of the ingredient amount changes. */}
          {deltas.length > 0 && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]">
              <span className="text-gray-500">Delta:</span>
              {deltas.map(({ key, d }) => (
                <span key={key} className={d < 0 ? 'text-red-400' : 'text-emerald-400'}>
                  {signed(key, d)}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </li>
  )
}

// The "Remaining to Target" line — what's still missing (or over) for the day.
function RemainingRow({ consumed }) {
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

export default function NutritionView() {
  const [blocks, setBlocks] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      const data = await api.getTimeline()
      setBlocks(data.blocks)
    } catch (e) {
      setError(e.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const t = setTimeout(load, msUntilMidnight() + 1000)
    return () => clearTimeout(t)
  }, [blocks, load])

  // Ticking a block logs it; optimistic flip → persist → resync on error.
  async function toggle(id, completed) {
    setError(null)
    setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, completed } : b)))
    try {
      await api.setTimelineComplete(id, completed)
    } catch (e) {
      setError(e.message)
      load()
    }
  }

  // Editing an ingredient's amount: optimistic patch of that ingredient, then persist.
  async function setQty(blockId, ingredientId, actualQty) {
    setError(null)
    setBlocks((bs) =>
      bs.map((b) =>
        b.id === blockId
          ? { ...b, ingredients: b.ingredients.map((ing) => (ing.id === ingredientId ? { ...ing, actualQty } : ing)) }
          : b
      )
    )
    try {
      await api.setIngredientQty(ingredientId, actualQty)
    } catch (e) {
      setError(e.message)
      load()
    }
  }

  if (error && !blocks) return <ErrorNote>{error}</ErrorNote>
  if (!blocks) return <Spinner label="Loading nutrition…" />

  // Consumed = sum of every checked block's ACTUAL (ingredient-adjusted) macros.
  const consumed = blocks.reduce(
    (acc, b) => {
      if (b.completed) {
        const a = mealActual(b)
        for (const k of MACRO_KEYS) acc[k] += a[k]
      }
      return acc
    },
    { calories: 0, protein: 0, carbs: 0, fats: 0 }
  )

  const doneCount = blocks.filter((b) => b.completed).length

  return (
    <div>
      <ViewHeader title="Adaptive Nutrition" subtitle="Tick each block to log its macros" />

      {/* Fixed target + live consumed totals + remaining */}
      <Card className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Daily Target</p>
        <p className="mt-1 text-sm font-medium text-gray-200">
          2,000 kcal <span className="text-gray-600">|</span> 120g P{' '}
          <span className="text-gray-600">|</span> 240g C <span className="text-gray-600">|</span> 60g F
        </p>
        <div className="mt-3 space-y-3">
          {MACRO_BARS.map((m) => (
            <ConsumedBar
              key={m.key}
              label={m.label}
              unit={m.unit}
              consumed={consumed[m.key]}
              target={TARGET[m.key]}
            />
          ))}
        </div>
        <RemainingRow consumed={consumed} />
      </Card>

      {error && <div className="mb-3"><ErrorNote>{error}</ErrorNote></div>}

      {/* Checklist-driven timeline */}
      <Card>
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-sm font-semibold text-gray-300">Daily Timeline</p>
          <span className="text-xs text-gray-500">
            {doneCount}/{blocks.length} done
          </span>
        </div>
        <ul className="space-y-4">
          {blocks.map((b) => (
            <TimelineCard
              key={b.id}
              block={b}
              onToggle={toggle}
              onSetQty={(ingredientId, qty) => setQty(b.id, ingredientId, qty)}
            />
          ))}
        </ul>
      </Card>
    </div>
  )
}
