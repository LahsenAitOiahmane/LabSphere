import { useEffect, useEffectEvent, useState } from 'react';

export type QueryState<T> =
  | { status: 'loading'; data: undefined; error: undefined }
  | { status: 'ready'; data: T; error: undefined }
  | { status: 'error'; data: undefined; error: unknown };

const LOADING = {
  status: 'loading',
  data: undefined,
  error: undefined,
} as const;

type QueryResult<T> = {
  key: string;
  revision: number;
  state: QueryState<T>;
};

/**
 * Small request hook: one key per query, cancellation on key change/unmount,
 * and an explicit retry counter. The latest loader is read through an effect
 * event so callers can build a fresh closure without restarting the request on
 * every render. A stale result is never shown while a new key is loading.
 */
export function useApiQuery<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<QueryResult<T> | null>(null);
  const loadLatest = useEffectEvent(load);

  useEffect(() => {
    const abort = new AbortController();
    loadLatest(abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) {
          setResult({
            key,
            revision,
            state: { status: 'ready', data, error: undefined },
          });
        }
      })
      .catch((error: unknown) => {
        if (!abort.signal.aborted) {
          setResult({
            key,
            revision,
            state: { status: 'error', data: undefined, error },
          });
        }
      });
    return () => abort.abort();
  }, [key, revision]);

  const state =
    result?.key === key && result.revision === revision
      ? result.state
      : (LOADING as QueryState<T>);

  return {
    ...state,
    retry() {
      setRevision((value) => value + 1);
    },
  };
}
