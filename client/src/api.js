// Thin fetch wrappers around the backend. All requests go through Vite's /api
// proxy to the Express server. Each helper throws on a non-2xx response so views
// can surface errors uniformly.

// Only needed when the app is opened over the LAN; on localhost nothing is stored.
const TOKEN_KEY = 'madcow.accessToken'
export const ACCESS_TOKEN_REQUIRED = 'Access token required'
export const saveAccessToken = (token) => localStorage.setItem(TOKEN_KEY, token)

async function request(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401) throw new Error(ACCESS_TOKEN_REQUIRED)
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

  // Accessories (editable weight + BW target)
  getAccessories: (dayType) => request(`/accessories/${dayType}`),
  updateAccessory: (id, patch) => request(`/accessories/${id}`, { method: 'PATCH', body: patch }),

  // Nutrition timeline (daily checklist)
  getTimeline: () => request('/timeline/today'),
  setTimelineComplete: (id, completed) =>
    request(`/timeline/${id}/complete`, { method: 'POST', body: { completed } }),
  setIngredientQty: (id, actualQty) =>
    request(`/timeline/ingredients/${id}`, { method: 'PATCH', body: { actualQty } }),

  // Health
  getWeightHistory: () => request('/health/weight'),
  logWeight: (weightKg) => request('/health/weight', { method: 'POST', body: { weightKg } }),
  setTargets: (targets) => request('/health/targets', { method: 'PUT', body: targets }),
}
