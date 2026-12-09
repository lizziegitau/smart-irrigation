import { useCallback, useEffect, useState } from 'react';

// Calls an API function now and then every intervalMs, and keeps the result in state.
//
// Usage:
//   const { data, error, loading, refresh } = usePolling(getLatestReading, 5000);
//
// If fetchFn depends on state, wrap it in useCallback:
//   const fetchReadings = useCallback(() => getReadings(hours), [hours]);
//   const { data } = usePolling(fetchReadings, 30000);
// Why: the hook restarts whenever fetchFn changes. An inline arrow function like
// () => getReadings(hours) is a NEW function on every render, so the hook would restart
// and refetch on every render, endlessly. useCallback keeps the same function until
// `hours` actually changes.
//
// Returns:
//   data    - the last successful response (kept if a later request fails)
//   error   - the last error message, or null after a success
//   loading - true until the first response arrives (success or error)
//   refresh - call it to fetch immediately (e.g. after saving settings)

export default function usePolling(fetchFn, intervalMs) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  // Increasing this number re-runs the effect below, which fetches immediately
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    // Set to true by the cleanup below, so a response that arrives after the effect has
    // restarted (e.g. a slow 24 h request after the user switched to 1 h) is ignored.
    let cancelled = false;

    async function load() {
      try {
        const result = await fetchFn();
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message); // keep the old data on purpose
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load(); // fetch immediately...
    const intervalId = setInterval(load, intervalMs); // ...then every intervalMs

    // Cleanup: React runs this when the component unmounts AND before re-running the effect
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [fetchFn, intervalMs, refreshCount]);

  const refresh = useCallback(() => {
    setRefreshCount((count) => count + 1);
  }, []);

  return { data, error, loading, refresh };
}
