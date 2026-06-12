import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ViewHeader, Spinner, ErrorNote, Card } from './ui.jsx'

// Minimal dependency-free sparkline for the body-weight series.
function Sparkline({ points }) {
  if (points.length < 2) {
    return <p className="text-sm text-gray-500">Log at least two readings to see a trend.</p>
  }
  const W = 300
  const H = 80
  const weights = points.map((p) => p.weight_kg)
  const min = Math.min(...weights)
  const max = Math.max(...weights)
  const span = max - min || 1
  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * W
    const y = H - ((p.weight_kg - min) / span) * H
    return [x, y]
  })
  const path = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full" preserveAspectRatio="none">
      <path d={path} fill="none" stroke="#34d399" strokeWidth="2" />
      {coords.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.5" fill="#34d399" />
      ))}
    </svg>
  )
}

export default function ProgressView() {
  const [history, setHistory] = useState(null)
  const [error, setError] = useState(null)
  const [weight, setWeight] = useState('')
  const [busy, setBusy] = useState(false)

  async function load() {
    try {
      setHistory(await api.getWeightHistory())
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function handleLog(e) {
    e.preventDefault()
    const kg = Number(weight)
    if (!(kg > 0)) return
    setBusy(true)
    setError(null)
    try {
      await api.logWeight(kg)
      setWeight('')
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (error && !history) return <ErrorNote>{error}</ErrorNote>
  if (!history) return <Spinner label="Loading progress…" />

  const latest = history[history.length - 1]

  return (
    <div>
      <ViewHeader title="Progress" subtitle="Body weight trend" />

      <Card className="mb-4">
        {latest && (
          <p className="mb-2 text-sm text-gray-400">
            Latest: <span className="font-semibold text-gray-100">{latest.weight_kg}kg</span>
          </p>
        )}
        <Sparkline points={history} />
      </Card>

      <form onSubmit={handleLog} className="flex gap-2">
        <input
          type="number"
          step="0.1"
          min="0"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          placeholder="Today's weight (kg)"
          className="flex-1 rounded-lg border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm placeholder:text-gray-600"
        />
        <button
          type="submit"
          disabled={busy || !weight}
          className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          Log
        </button>
      </form>

      {error && <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>}
    </div>
  )
}
