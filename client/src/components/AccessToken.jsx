import { useState } from 'react'
import { saveAccessToken } from '../api.js'
import { ViewHeader } from './ui.jsx'

// Shown when the API answers 401, which only happens when ACCESS_TOKEN is set.
export default function AccessToken({ onSaved }) {
  const [token, setToken] = useState('')

  function handleSubmit(e) {
    e.preventDefault()
    saveAccessToken(token.trim())
    onSaved()
  }

  return (
    <form onSubmit={handleSubmit}>
      <ViewHeader title="Access token" subtitle="Enter the ACCESS_TOKEN this server was started with" />
      <input
        type="password"
        autoComplete="current-password"
        aria-label="Access token"
        value={token}
        onChange={(e) => setToken(e.target.value)}
        className="mb-3 w-full rounded-lg border border-gray-700 bg-gray-900 px-3 py-2.5 text-sm"
      />
      <button
        type="submit"
        disabled={!token.trim()}
        className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
      >
        Continue
      </button>
    </form>
  )
}
