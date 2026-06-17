import EditableNumber from '../EditableNumber.jsx'

// An editable ingredient amount: "Muesli  [60] g".
export default function IngredientRow({ ingredient, onSetQty }) {
  const changed = ingredient.actualQty !== ingredient.baseQty
  return (
    <li className="flex items-center gap-2 text-xs">
      <span className="flex-1 text-gray-300">{ingredient.name}</span>
      <EditableNumber
        value={ingredient.actualQty}
        onCommit={(n) => onSetQty(ingredient.id, n)}
        min="0"
        step="any"
        className={`w-16 rounded border bg-gray-900 px-1.5 py-1 text-center ${
          changed ? 'border-sky-600 text-sky-300' : 'border-gray-700 text-gray-200'
        }`}
        aria-label={`${ingredient.name} amount`}
      />
      <span className="w-10 text-gray-500">{ingredient.unit}</span>
    </li>
  )
}
