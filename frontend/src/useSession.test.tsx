import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeIdentity, login, logout, profile, roles } from './auth';
import { useSession } from './useSession';

vi.mock('./auth', () => ({
  initializeIdentity: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  roles: vi.fn(),
  profile: vi.fn(),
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
});

describe('useSession', () => {
  it('moves from loading to authenticated with realm roles', async () => {
    const { result } = renderHook(() => useSession());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.roles).toEqual(['DIRECTEUR']);
    expect(result.current.profile).toMatchObject({
      name: 'Lahsen Ait Oihmane',
    });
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
});
