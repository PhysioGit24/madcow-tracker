import IngredientRow from './IngredientRow.jsx'
import { MACRO_KEYS, baseMacros, mealActual, signed } from '../../lib/macros.js'

const EVENT_STYLE = {
  Meal: 'bg-emerald-900/60 text-emerald-300',
  Snack: 'bg-sky-900/60 text-sky-300',
  Workout: 'bg-amber-900/60 text-amber-300',
  Supps: 'bg-purple-900/60 text-purple-300',
}

// One timeline block: checklist card with editable ingredients, macro badge, and
// the macro delta vs. plan when any ingredient amount has changed.
export default function TimelineCard({ block, onToggle, onSetQty }) {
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
