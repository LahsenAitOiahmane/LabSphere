import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useApiQuery } from './useApiQuery';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useApiQuery', () => {
  it('exposes loading then ready and retries the latest loader', async () => {
    const first = deferred<string>();
    const load = vi.fn().mockReturnValueOnce(first.promise);
    const { result } = renderHook(() => useApiQuery('key', load));
    expect(result.current.status).toBe('loading');
    expect(load).toHaveBeenCalledTimes(1);

    await act(async () => first.resolve('value'));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toBe('value');

    const second = deferred<string>();
    load.mockReturnValueOnce(second.promise);
    act(() => result.current.retry());
    expect(result.current.status).toBe('loading');
    await act(async () => second.resolve('retried'));
    await waitFor(() => expect(result.current.data).toBe('retried'));
  });

  it('surfaces errors and recovers on retry', async () => {
    const failure = deferred<string>();
    const load = vi.fn().mockReturnValueOnce(failure.promise);
    const { result } = renderHook(() => useApiQuery('key', load));
    await act(async () => failure.reject(new Error('boom')));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect((result.current.error as Error).message).toBe('boom');

    load.mockResolvedValueOnce('recovered');
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toBe('recovered');
  });

  it('cancels the previous request and never shows a stale result', async () => {
    const stale = deferred<string>();
    const fresh = deferred<string>();
    const load = vi
      .fn()
      .mockReturnValueOnce(stale.promise)
      .mockReturnValueOnce(fresh.promise);
    const { result, rerender } = renderHook(
      ({ key }) => useApiQuery(key, load),
      { initialProps: { key: 'first' } },
    );
    rerender({ key: 'second' });
    expect(result.current.status).toBe('loading');
    await act(async () => stale.resolve('stale'));
    expect(result.current.status).toBe('loading');
    await act(async () => fresh.resolve('fresh'));
    await waitFor(() => expect(result.current.data).toBe('fresh'));
  });

  it('aborts the in-flight request on unmount', () => {
    const pending = deferred<string>();
    const load = vi.fn().mockReturnValue(pending.promise);
    const { unmount } = renderHook(() => useApiQuery('key', load));
    const signal = load.mock.calls[0][0] as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });
});
