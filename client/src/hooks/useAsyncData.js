import { useCallback, useEffect, useState } from 'react'

// Shared data-fetching lifecycle. Every view repeated the same shape: a nullable
// `data` + `error` pair, a `load()` that fetches-or-captures-the-message, a mount
// effect, and the "render Spinner until loaded / ErrorNote on a cold failure"
// guard. This collapses that boilerplate into one hook.
//
//   const { data, error, reload } = useAsyncData(api.getToday)
//   if (error && !data) return <ErrorNote>{error}</ErrorNote>
//   if (!data) return <Spinner />
//
// `setData` is exposed for optimistic updates (tick a block, log a set) and
// `setError`/`reload` for the post-mutation resync-on-failure pattern. `fetcher`
// is captured per-render; pass `deps` if it closes over changing values.
export function useAsyncData(fetcher, deps = []) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await fetcher())
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, deps)

  useEffect(() => {
    reload()
  }, [reload])

  return { data, setData, error, setError, loading, reload }
}
