// Fixed bottom tab bar — the app's primary navigation (PRD: Workout, Progress,
// Plan, Nutrition).

const ITEMS = [
  { key: 'workout', label: 'Workout', icon: '🏋️' },
  { key: 'progress', label: 'Progress', icon: '📈' },
  { key: 'plan', label: 'Plan', icon: '🗓️' },
  { key: 'nutrition', label: 'Nutrition', icon: '🥗' },
]

export default function BottomNav({ active, onChange }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-gray-800 bg-gray-900/95 backdrop-blur">
      <div className="mx-auto flex max-w-md">
        {ITEMS.map((item) => {
          const isActive = active === item.key
          return (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              className={`flex flex-1 flex-col items-center gap-0.5 py-3 text-xs transition-colors ${
                isActive ? 'text-emerald-400' : 'text-gray-500 hover:text-gray-300'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="text-lg leading-none">{item.icon}</span>
              {item.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
