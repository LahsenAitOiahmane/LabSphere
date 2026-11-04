import { beforeEach, expect, it, vi } from 'vitest';

const identity = vi.hoisted(() => ({
  init: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  updateToken: vi.fn(),
  clearToken: vi.fn(),
  token: 'access',
  realmAccess: { roles: ['DIRECTEUR'] } as { roles: string[] } | undefined,
}));
vi.mock('keycloak-js', () => ({
  default: class {
    constructor() {
      return identity;
    }
  },
}));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  identity.token = 'access';
  identity.realmAccess = { roles: ['DIRECTEUR'] };
});

it('initializes PKCE once and delegates login/logout without storing tokens', async () => {
  const auth = await import('./auth');
  identity.init.mockResolvedValue(true);
  expect(await auth.initializeIdentity()).toBe(true);
  await auth.initializeIdentity();
  expect(identity.init).toHaveBeenCalledTimes(1);
  expect(identity.init).toHaveBeenCalledWith(
    expect.objectContaining({ pkceMethod: 'S256', checkLoginIframe: false }),
  );
  await auth.login();
  await auth.logout();
  expect(identity.login).toHaveBeenCalledWith({
    redirectUri: window.location.origin + '/',
  });
  expect(identity.logout).toHaveBeenCalledWith({
    redirectUri: window.location.origin + '/',
  });
  expect(auth.roles()).toEqual(['DIRECTEUR']);
  identity.realmAccess = undefined;
  expect(auth.roles()).toEqual([]);
  expect(await auth.accessToken()).toBe('access');
  expect(identity.updateToken).toHaveBeenCalledWith(30);
});

it('fails closed when refresh expires or no token exists', async () => {
  const auth = await import('./auth');
  identity.updateToken.mockRejectedValueOnce(new Error('expired'));
  await expect(auth.accessToken()).rejects.toThrow('Session expirée');
  expect(identity.clearToken).toHaveBeenCalled();
  identity.updateToken.mockResolvedValue(false);
  identity.token = '';
  await expect(auth.accessToken()).rejects.toThrow('Connectez-vous');
});
