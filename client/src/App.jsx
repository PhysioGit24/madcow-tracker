import { useState } from 'react'
import { api, ACCESS_TOKEN_REQUIRED } from './api.js'
import { useAsyncData } from './hooks/useAsyncData.js'
import AccessToken from './components/AccessToken.jsx'
import BottomNav from './components/BottomNav.jsx'
import Onboarding from './components/Onboarding.jsx'
import WorkoutView from './components/WorkoutView.jsx'
import ProgressView from './components/ProgressView.jsx'
import PlanView from './components/PlanView.jsx'
import NutritionView from './components/NutritionView.jsx'
import { Spinner, ErrorNote } from './components/ui.jsx'

const TABS = {
  workout: WorkoutView,
  progress: ProgressView,
  plan: PlanView,
  nutrition: NutritionView,
}

// App shell: dark frame + room for the fixed bottom nav.
function Shell({ children, nav }) {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <main className="mx-auto max-w-md px-4 pb-24 pt-6">{children}</main>
      {nav}
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState('workout')
  const { data: exercises, error, reload: loadExercises } = useAsyncData(api.getExercises)

  if (error === ACCESS_TOKEN_REQUIRED && !exercises) {
    return <Shell><AccessToken onSaved={loadExercises} /></Shell>
  }
  if (error && !exercises) return <Shell><ErrorNote>{error}</ErrorNote></Shell>
  if (!exercises) return <Shell><Spinner label="Starting up…" /></Shell>

  // First run: gate on the onboarding screen until every MAIN lift has a
  // starting 5RM. Accessories may legitimately stay at 0 (bodyweight), so they
  // can't be used as the "not set up yet" signal.
  const needsOnboarding = exercises.some((e) => e.liftType === 'main' && e.currentWorkingWeight <= 0)
  if (needsOnboarding) {
    return (
      <Shell>
        <Onboarding exercises={exercises} onDone={loadExercises} />
      </Shell>
    )
  }

  const ActiveView = TABS[tab]
  return (
    <Shell nav={<BottomNav active={tab} onChange={setTab} />}>
      <ActiveView />
    </Shell>
  )
}
