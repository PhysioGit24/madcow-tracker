import { useEffect, useState } from 'react'

// Commit-on-blur numeric field. It holds the in-progress text locally so a
// half-typed or invalid value never escapes to the parent; on blur or Enter it
// commits a clean number via `onCommit`, reverting to `value` when the input is
// not a finite number ≥ 0, or is unchanged. Resyncs whenever the committed
// `value` changes upstream (optimistic update / refetch).
//
// Extra props (min, step, aria-label, …) pass straight through to the <input>;
// the controlled value/handlers can't be overridden.
export default function EditableNumber({ value, onCommit, className = '', ...rest }) {
  const [text, setText] = useState(String(value))

  useEffect(() => setText(String(value)), [value])

  const commit = () => {
    const n = Number(text)
    if (Number.isFinite(n) && n >= 0 && n !== value) onCommit(n)
    else setText(String(value))
  }

  return (
    <input
      type="number"
      inputMode="decimal"
      {...rest}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      className={className}
    />
  )
}
