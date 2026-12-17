import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OFFLINE_READ_ONLY,
  endOfflineSession,
  inNativeShell,
  offlineActive,
  offlineProfile,
  offlineRoles,
  offlineSession,
  probeServer,
  startOfflineSession,
} from './offline';

const native = window as unknown as { Capacitor?: unknown };

function nativeShell() {
  native.Capacitor = { isNativePlatform: () => true };
}

beforeEach(() => {
  window.sessionStorage.clear();
  delete native.Capacitor;
  vi.unstubAllGlobals();
});

afterEach(() => {
  delete native.Capacitor;
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe('offline session storage', () => {
  it('detects the Capacitor shell only', () => {
    expect(inNativeShell()).toBe(false);
    native.Capacitor = { isNativePlatform: () => false };
    expect(inNativeShell()).toBe(false);
    nativeShell();
    expect(inNativeShell()).toBe(true);
  });

  it('stores, reads and clears a local demonstration session', () => {
    expect(offlineSession()).toBeNull();
    expect(offlineActive()).toBe(false);
    expect(offlineProfile()).toBeNull();
    startOfflineSession('  demo-hors-ligne  ');
    expect(offlineActive()).toBe(true);
    expect(offlineSession()).toMatchObject({ username: 'demo-hors-ligne' });
    expect(offlineProfile()).toEqual({
      username: 'demo-hors-ligne',
      name: 'demo-hors-ligne',
      poles: [],
    });
    expect(offlineRoles()).toEqual(['DIRECTEUR']);
    endOfflineSession();
    expect(offlineSession()).toBeNull();
    expect(offlineActive()).toBe(false);
  });

  it('ignores corrupted storage values', () => {
    window.sessionStorage.setItem('labsphere.offline.session', '{not-json');
    expect(offlineSession()).toBeNull();
    window.sessionStorage.setItem(
      'labsphere.offline.session',
      JSON.stringify({ username: '   ' }),
    );
    expect(offlineSession()).toBeNull();
  });

  it('keeps an empty profile name out of the session', () => {
    startOfflineSession('demo');
    offlineSession();
    expect(offlineProfile()?.name).toBe('demo');
  });
});

describe('offline connectivity probe', () => {
  it('always considers a regular browser online', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(probeServer()).resolves.toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('reports online when the OIDC discovery document answers', async () => {
    nativeShell();
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            url: 'http://localhost:8081',
            realm: 'cac',
            clientId: 'labsphere-frontend-dev',
          }),
        ),
      )
      .mockResolvedValueOnce(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    await expect(probeServer(500)).resolves.toBe(true);
    expect(fetcher.mock.calls[1][0]).toBe(
      'http://localhost:8081/realms/cac/.well-known/openid-configuration',
    );
  });

  it('reports offline when the configuration or the server is missing', async () => {
    nativeShell();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 404 })),
    );
    await expect(probeServer(500)).resolves.toBe(false);

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              url: 'http://localhost:8081',
              realm: 'cac',
            }),
          ),
        )
        .mockRejectedValueOnce(new Error('connection refused')),
    );
    await expect(probeServer(500)).resolves.toBe(false);
  });

  it('aborts a hanging probe after the timeout', async () => {
    nativeShell();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ url: 'http://localhost:8081', realm: 'cac' }),
          ),
        )
        .mockImplementationOnce(
          (_url: string, options: RequestInit) =>
            new Promise((_resolve, reject) => {
              options.signal?.addEventListener('abort', () =>
                reject(new DOMException('aborted', 'AbortError')),
              );
            }),
        ),
    );
    await expect(probeServer(10)).resolves.toBe(false);
  });

  it('exposes a clear read-only message for offline writes', () => {
    expect(OFFLINE_READ_ONLY).toContain('consultation uniquement');
  });
});
