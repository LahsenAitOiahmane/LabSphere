import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { HealthPage } from './HealthPage';
import { services } from './health';
import { useSession } from './useSession';

vi.mock('./useSession', () => ({ useSession: vi.fn() }));

const response = (state = 'up') => ({
  ok: true,
  json: async () => ({
    checkedAt: new Date().toISOString(),
    services: services.map(([id]) => ({ id, status: state })),
  }),
});

beforeEach(() => {
  vi.mocked(useSession).mockReturnValue({
    status: 'authenticated',
    roles: ['LABORATORY_MANAGER'],
    signIn: vi.fn(),
    signOut: vi.fn(),
    retry: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState({}, '', '/');
});

describe('service register', () => {
  it('expires a previously accepted measurement before the next poll', async () => {
    vi.useFakeTimers();
    const payload = response();
    payload.json = async () => ({
      checkedAt: new Date(Date.now() - 85_000).toISOString(),
      services: services.map(([id]) => ({ id, status: 'up' })),
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(payload));
    render(<HealthPage />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getAllByText('Actif')).toHaveLength(12);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_001);
    });
    expect(screen.getAllByText('Inconnu')).toHaveLength(12);
  });
  it('is reachable at /health and refreshes without exposing diagnostics', async () => {
    const fetch = vi.fn().mockResolvedValue(response());
    vi.stubGlobal('fetch', fetch);
    window.history.replaceState({}, '', '/health/');
    render(<App />);
    expect(screen.getByRole('button', { name: 'Stocks' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Santé',
    );
    expect(
      screen.getByRole('link', { name: 'Santé de la plateforme' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      await screen.findByText('12 services actifs sur 12'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Actif')).toHaveLength(12);
    expect(fetch).toHaveBeenCalledWith(
      '/health/status',
      expect.objectContaining({ cache: 'no-store', credentials: 'omit' }),
    );
    fetch.mockResolvedValue(response('down'));
    fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
    expect(
      await screen.findByText('0 services actifs sur 12'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Indisponible')).toHaveLength(12);
  });

  it.each(['http', 'network', 'stale', 'json'])(
    'shows unknown for %s failure, then recovers',
    async (failure) => {
      const fetch = vi.fn();
      if (failure === 'http') fetch.mockResolvedValue({ ok: false });
      if (failure === 'network')
        fetch.mockRejectedValue(new Error('private diagnostic'));
      if (failure === 'stale')
        fetch.mockResolvedValue({
          ok: true,
          json: async () => ({
            checkedAt: '2000-01-01',
            services: services.map(([id]) => ({ id, status: 'up' })),
          }),
        });
      if (failure === 'json')
        fetch.mockResolvedValue({
          ok: true,
          json: async () => {
            throw new Error('invalid');
          },
        });
      vi.stubGlobal('fetch', fetch);
      render(<HealthPage />);
      expect(await screen.findByText('État indisponible')).toBeInTheDocument();
      expect(screen.getAllByText('Inconnu')).toHaveLength(12);
      expect(screen.queryByText(/private diagnostic/)).not.toBeInTheDocument();
      fetch.mockResolvedValue(response('unknown'));
      fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
      expect(
        await screen.findByText('0 services actifs sur 12'),
      ).toBeInTheDocument();
    },
  );

  it('polls, bounds hanging requests, avoids overlap and aborts on unmount', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal;
    const fetch = vi
      .fn()
      .mockImplementation((_url, options: { signal: AbortSignal }) => {
        signal = options.signal;
        return new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        });
      });
    vi.stubGlobal('fetch', fetch);
    const view = render(<HealthPage />);
    expect(screen.getByText('Vérification en cours…')).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });
    expect(signal!.aborted).toBe(true);
    expect(screen.getByText('État indisponible')).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(22_000);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    view.unmount();
    expect(signal!.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('ignores a late response after unmount and never overlaps a pending request', async () => {
    vi.useFakeTimers();
    let resolve: (value: unknown) => void = () => {};
    const fetch = vi.fn().mockImplementation(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    vi.stubGlobal('fetch', fetch);
    const view = render(<HealthPage />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    view.unmount();
    await act(async () => {
      resolve(response());
    });
  });
});
