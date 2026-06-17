import { useEffect } from 'react'
import { api } from '../api.js'
import { useAsyncData } from '../hooks/useAsyncData.js'
import { ViewHeader, Spinner, ErrorNote, Card } from './ui.jsx'
import { MACRO_BARS, TARGET, sumConsumed } from '../lib/macros.js'
import ConsumedBar from './nutrition/ConsumedBar.jsx'
import TimelineCard from './nutrition/TimelineCard.jsx'
import RemainingRow from './nutrition/RemainingRow.jsx'

function msUntilMidnight() {
  const next = new Date()
  next.setHours(24, 0, 0, 0)
  return next - Date.now()
}

export default function NutritionView() {
  const {
    data: blocks,
    setData: setBlocks,
    error,
    setError,
    reload: load,
  } = useAsyncData(() => api.getTimeline().then((d) => d.blocks))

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

  const consumed = sumConsumed(blocks)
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
