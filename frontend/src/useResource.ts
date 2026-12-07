import { useCallback, useEffect, useState } from 'react';

/** Request-keyed state: stale responses cannot overwrite the current view. */
export function useResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = key + ':' + attempt;
  const [result, setResult] = useState<{
    key: string;
    data: T | null;
    error: unknown;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    load(controller.signal).then(
      (data) => {
        if (active) setResult({ key: requestKey, data, error: null });
      },
      (error: unknown) => {
        if (active && !controller.signal.aborted)
          setResult({ key: requestKey, data: null, error });
      },
    );
    return () => {
      active = false;
      controller.abort();
    };
  }, [load, requestKey]);
  const current = result?.key === requestKey ? result : null;
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    busy: current === null,
    reload,
  };
}
