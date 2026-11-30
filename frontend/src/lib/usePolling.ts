import { useEffect, useRef, useState } from "react";

export const REFRESH_MS = 30_000;

/** Fetch on mount / when deps change, then refresh every `intervalMs`. */
export function usePolling<T>(fetcher: () => Promise<T>, deps: unknown[], intervalMs = REFRESH_MS) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const run = () =>
      fetcherRef
        .current()
        .then((d) => {
          if (!alive) return;
          setData(d);
          setError(null);
        })
        .catch((e: Error) => alive && setError(e.message))
        .finally(() => alive && setLoading(false));
    run();
    const id = window.setInterval(run, intervalMs);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, intervalMs]);

  return { data, error, loading };
}
