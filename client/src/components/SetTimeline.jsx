// Shared "subway map" of a set sequence — one node per set on a horizontal rail,
// coloured by outcome (rose ✗ failed / emerald ✓ passed / ringed active / grey
// pending). Both the main-lift SetFocus and the accessory AccessoryFocus render
// the same widget; they differ only in each node's label (target weight vs. the
// accessory load), so the caller supplies a flat `items` list.
//
//   items: [{ status: 'passed'|'failed'|'pending', label, subLabel?, key? }]
//   activeIndex: index to ring as the current set (-1 when none / all done)

function TimelineNode({ index, status, active, label, subLabel }) {
  const failed = status === 'failed'
  const succeeded = status === 'passed'

  let circle = 'border-gray-600 bg-gray-900 text-gray-500'
  if (failed) circle = 'border-rose-500 bg-rose-500 text-white'
  else if (succeeded) circle = 'border-emerald-500 bg-emerald-500 text-gray-950'
  else if (active) circle = 'border-emerald-400 bg-emerald-500 text-gray-950 ring-4 ring-emerald-500/30'

  return (
    <div className="flex flex-1 flex-col items-center gap-1">
      <div className={`z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold ${circle}`}>
        {failed ? '✗' : succeeded ? '✓' : index + 1}
      </div>
      <span className={`text-[11px] font-semibold ${active ? 'text-emerald-300' : 'text-gray-400'}`}>
        {label}
      </span>
      {subLabel != null && <span className="text-[10px] text-gray-500">{subLabel}</span>}
    </div>
  )
}

export default function SetTimeline({ items, activeIndex = -1 }) {
  return (
    <div className="relative w-full max-w-sm px-2">
      <div className="absolute left-6 right-6 top-4 h-0.5 bg-gray-700" />
      <div className="relative flex justify-between">
        {items.map((item, i) => (
          <TimelineNode
            key={item.key ?? i}
            index={i}
            status={item.status}
            active={i === activeIndex}
            label={item.label}
            subLabel={item.subLabel}
          />
        ))}
      </div>
    </div>
  )
}
