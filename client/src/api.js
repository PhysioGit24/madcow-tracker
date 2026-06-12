// Thin fetch wrappers around the backend. All requests go through Vite's /api
// proxy to the Express server. Each helper throws on a non-2xx response so views
// can surface errors uniformly.

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`)
  }
  return data
}

export const api = {
  // Workout
  getExercises: () => request('/workout/exercises'),
  setWeights: (weights) => request('/workout/weights', { method: 'PUT', body: { weights } }),
  getToday: () => request('/workout/today'),
  getNext: () => request('/workout/next'),
  logSet: (sessionId, setId, actualReps) =>
    request(`/workout/sessions/${sessionId}/sets/${setId}`, { method: 'POST', body: { actualReps } }),
  completeSession: (sessionId) =>
    request(`/workout/sessions/${sessionId}/complete`, { method: 'POST' }),

  // Nutrition
  parseFood: (rawInput) => request('/food/parse', { method: 'POST', body: { rawInput } }),
  logFood: (entry) => request('/food/log', { method: 'POST', body: entry }),
  updateMeal: (id, entry) => request(`/food/meals/${id}`, { method: 'PUT', body: entry }),
  deleteMeal: (id) => request(`/food/meals/${id}`, { method: 'DELETE' }),
  getFoodToday: () => request('/food/today'),

  // Health
  getWeightHistory: () => request('/health/weight'),
  logWeight: (weightKg) => request('/health/weight', { method: 'POST', body: { weightKg } }),
  setTargets: (targets) => request('/health/targets', { method: 'PUT', body: targets }),
}
