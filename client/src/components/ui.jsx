// Small shared presentational helpers reused across views.

export function ViewHeader({ title, subtitle }) {
  return (
    <header className="mb-5">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-0.5 text-sm text-gray-400">{subtitle}</p>}
    </header>
  )
}

export function Card({ children, className = '' }) {
  return (
    <div className={`rounded-xl border border-gray-800 bg-gray-900 p-4 ${className}`}>{children}</div>
  )
}

export function Spinner({ label = 'Loading…' }) {
  return <p className="py-10 text-center text-sm text-gray-500">{label}</p>
}

export function ErrorNote({ children }) {
  return (
    <div className="rounded-lg border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-300">
      {children}
    </div>
  )
}

// A summarised plate count, e.g. [25,25,10] -> "2×25, 1×10" (per side).
export function summarisePlates(plates) {
  if (!plates || plates.length === 0) return 'empty bar'
  const counts = new Map()
  for (const p of plates) counts.set(p, (counts.get(p) || 0) + 1)
  return [...counts.entries()].map(([p, n]) => `${n}×${p}`).join(', ')
}
