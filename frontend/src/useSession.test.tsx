import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeIdentity, login, logout, profile, roles } from './auth';
import {
  endOfflineSession,
  inNativeShell,
  offlineProfile,
  offlineRoles,
  offlineSession,
  probeServer,
  startOfflineSession,
} from './offline';
import { useSession } from './useSession';

vi.mock('./auth', () => ({
  initializeIdentity: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  roles: vi.fn(),
  profile: vi.fn(),
}));

vi.mock('./offline', () => ({
  inNativeShell: vi.fn(),
  offlineSession: vi.fn(),
  startOfflineSession: vi.fn(),
  endOfflineSession: vi.fn(),
  offlineProfile: vi.fn(),
  offlineRoles: vi.fn(),
  probeServer: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(initializeIdentity).mockResolvedValue(true);
  vi.mocked(roles).mockReturnValue(['DIRECTEUR']);
  vi.mocked(profile).mockReturnValue({
    username: 'lahsen',
    name: 'Lahsen Ait Oihmane',
    poles: [],
  });
  vi.mocked(login).mockResolvedValue(undefined);
  vi.mocked(logout).mockResolvedValue(undefined);
  vi.mocked(inNativeShell).mockReturnValue(false);
  vi.mocked(offlineSession).mockReturnValue(null);
  vi.mocked(probeServer).mockResolvedValue(true);
  vi.mocked(offlineRoles).mockReturnValue(['DIRECTEUR']);
  vi.mocked(offlineProfile).mockReturnValue({
    username: 'demo',
    name: 'demo',
    poles: [],
  });
  vi.mocked(startOfflineSession).mockReturnValue({
    username: 'demo',
    since: '2026-11-11T09:00:00.000Z',
  });
});

describe('useSession', () => {
  it('never contacts the identity server in demonstration mode', async () => {
    window.history.replaceState(null, '', '/?demo=true');
    try {
      const { result } = renderHook(() => useSession());
      await waitFor(() => expect(result.current.status).toBe('anonymous'));
      expect(initializeIdentity).not.toHaveBeenCalled();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('moves from loading to authenticated with realm roles', async () => {
    const { result } = renderHook(() => useSession());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.roles).toEqual(['DIRECTEUR']);
    expect(result.current.profile).toMatchObject({
      name: 'Lahsen Ait Oihmane',
    });
    expect(result.current.offline).toBeUndefined();
  });

  it('reports anonymous sessions without roles', async () => {
    vi.mocked(initializeIdentity).mockResolvedValue(false);
    const { result } = renderHook(() => useSession());
    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    expect(result.current.roles).toEqual([]);
  });

  it('surfaces identity outages and retries initialization', async () => {
    vi.mocked(initializeIdentity).mockRejectedValueOnce(new Error('down'));
    const { result } = renderHook(() => useSession());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current).toMatchObject({
      error: expect.stringContaining('Connexion indisponible'),
    });

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
  });

  it('reports login and logout failures without losing the screen', async () => {
    const { result } = renderHook(() => useSession());
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    vi.mocked(login).mockRejectedValueOnce(new Error('popup blocked'));
    act(() => result.current.signIn());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current).toMatchObject({
      error: expect.stringContaining('connexion OIDC'),
    });

    vi.mocked(logout).mockRejectedValueOnce(new Error('offline'));
    act(() => result.current.signOut());
    await waitFor(() =>
      expect(result.current).toMatchObject({
        error: expect.stringContaining('Déconnexion'),
      }),
    );
  });

  it('offers and opens a local offline session when the native server is unreachable', async () => {
    vi.mocked(inNativeShell).mockReturnValue(true);
    vi.mocked(probeServer).mockResolvedValue(false);
    const { result } = renderHook(() => useSession());
    await waitFor(() =>
      expect(result.current).toMatchObject({
        status: 'anonymous',
        offline: true,
      }),
    );
    expect(initializeIdentity).not.toHaveBeenCalled();

    act(() => {
      expect(result.current.signInOffline('   ')).toBe(false);
      expect(result.current.signInOffline('  demo  ')).toBe(true);
    });
    expect(startOfflineSession).toHaveBeenCalledWith('demo');
    expect(result.current).toMatchObject({
      status: 'authenticated',
      offline: true,
      profile: { name: 'demo' },
    });

    vi.mocked(offlineSession).mockReturnValue({
      username: 'demo',
      since: '2026-11-11T09:00:00.000Z',
    });
    act(() => result.current.signOut());
    expect(endOfflineSession).toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      status: 'anonymous',
      offline: true,
    });
  });

  it('keeps the regular OIDC flow when the native server answers', async () => {
    vi.mocked(inNativeShell).mockReturnValue(true);
    vi.mocked(probeServer).mockResolvedValue(true);
    const { result } = renderHook(() => useSession());
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(initializeIdentity).toHaveBeenCalled();
    expect(result.current.offline).toBeUndefined();
  });

  it('restores a stored offline session without contacting Keycloak', async () => {
    vi.mocked(offlineSession).mockReturnValue({
      username: 'demo',
      since: '2026-11-11T09:00:00.000Z',
    });
    vi.mocked(probeServer).mockResolvedValue(false);
    const { result } = renderHook(() => useSession());
    await waitFor(() =>
      expect(result.current).toMatchObject({
        status: 'authenticated',
        offline: true,
      }),
    );
    expect(initializeIdentity).not.toHaveBeenCalled();
  });
});
