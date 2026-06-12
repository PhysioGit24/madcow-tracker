import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { ViewHeader, Spinner, ErrorNote } from './ui.jsx'
import ExerciseCard from './ExerciseCard.jsx'

const DAY_LABEL = { A: 'Day A · Heavy', B: 'Day B · Light', C: 'Day C · Top-set' }

export default function PlanView() {
  const [plan, setPlan] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.getNext().then(setPlan).catch((e) => setError(e.message))
  }, [])

  if (error) return <ErrorNote>{error}</ErrorNote>
  if (!plan) return <Spinner label="Looking ahead…" />

  return (
    <div>
      <ViewHeader title="Next Session" subtitle={DAY_LABEL[plan.dayType] ?? plan.dayType} />
      <p className="mb-3 text-xs text-gray-500">
        Preview only — weights and haul lists for your upcoming session.
      </p>
      <div className="space-y-3">
        {plan.exercises.map((ex) => (
          <ExerciseCard key={ex.exerciseName} exercise={ex} />
        ))}
      </div>
    </div>
  )
}
