import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const identity = vi.hoisted(() => ({
  init: vi.fn(),
  configuration: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  updateToken: vi.fn(),
  clearToken: vi.fn(),
  token: 'access',
  realmAccess: { roles: ['DIRECTEUR'] } as { roles: string[] } | undefined,
  tokenParsed: undefined as Record<string, unknown> | undefined,
}));
vi.mock('keycloak-js', () => ({
  default: class {
    constructor(config: unknown) {
      identity.configuration(config);
      return identity;
    }
  },
}));
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  window.history.replaceState({}, '', '/');
  identity.token = 'access';
  identity.realmAccess = { roles: ['DIRECTEUR'] };
  identity.tokenParsed = undefined;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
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

it('uses deployment runtime configuration and preserves a shared URL through login', async () => {
  vi.stubEnv('DEV', false);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          url: 'https://labsphere.example/auth',
          realm: 'cac',
          clientId: 'labsphere-web',
        }),
      ),
    ),
  );
  window.history.replaceState(
    {},
    '',
    '/?module=equipment&q=Raman&page=3&size=25',
  );
  const auth = await import('./auth');
  expect(auth.roles()).toEqual([]);
  await auth.initializeIdentity();
  await auth.login();
  expect(identity.configuration).toHaveBeenCalledWith({
    url: 'https://labsphere.example/auth',
    realm: 'cac',
    clientId: 'labsphere-web',
  });
  expect(identity.login).toHaveBeenCalledWith({
    redirectUri: window.location.href,
  });
  expect(fetch).toHaveBeenCalledWith(
    '/auth-config.json',
    expect.objectContaining({ cache: 'no-store' }),
  );
});

it.each([
  {},
  { url: 'http://localhost:8081', realm: 'cac', clientId: 'web' },
  { url: 'https://127.0.0.1', realm: 'cac', clientId: 'web' },
  { url: 'https://user:password@example.org', realm: 'cac', clientId: 'web' },
])('rejects missing or unsafe deployment config: %j', async (config) => {
  vi.stubEnv('DEV', false);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(JSON.stringify(config))),
  );
  const auth = await import('./auth');
  await expect(auth.initializeIdentity()).rejects.toThrow();
  expect(identity.configuration).not.toHaveBeenCalled();
});

it('allows loopback HTTP OIDC only inside the Capacitor native shell', async () => {
  vi.stubEnv('DEV', false);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          url: 'http://localhost:8081',
          realm: 'cac',
          clientId: 'labsphere-frontend-dev',
        }),
      ),
    ),
  );
  const scope = window as unknown as { Capacitor?: unknown };
  scope.Capacitor = { isNativePlatform: () => true };
  try {
    const auth = await import('./auth');
    await auth.initializeIdentity();
    expect(identity.configuration).toHaveBeenCalledWith({
      url: 'http://localhost:8081/',
      realm: 'cac',
      clientId: 'labsphere-frontend-dev',
    });
  } finally {
    delete scope.Capacitor;
  }
});

it('fails closed when deployment configuration cannot be fetched', async () => {
  vi.stubEnv('DEV', false);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('', { status: 404 })),
  );
  const auth = await import('./auth');
  await expect(auth.initializeIdentity()).rejects.toThrow(
    'Configuration OIDC indisponible',
  );
});

it('reads a display profile from the token without trusting it for access', async () => {
  const auth = await import('./auth');
  expect(auth.profile()).toBeNull();
  await auth.initializeIdentity();
  identity.tokenParsed = undefined;
  expect(auth.profile()).toBeNull();
  identity.tokenParsed = {
    preferred_username: 'demo-pole-manager',
    given_name: 'Amina',
    family_name: 'Benali',
    pole_codes: ['CHIM', '', 7],
  };
  expect(auth.profile()).toEqual({
    username: 'demo-pole-manager',
    name: 'Amina Benali',
    poles: ['CHIM'],
  });
  identity.tokenParsed = { name: '  Lahsen  ', pole_codes: 'PHY' };
  expect(auth.profile()).toEqual({
    username: '',
    name: 'Lahsen',
    poles: ['PHY'],
  });
  identity.tokenParsed = { preferred_username: 'tech' };
  expect(auth.profile()).toMatchObject({ name: 'tech', poles: [] });
  identity.tokenParsed = {};
  expect(auth.profile()?.name).toBe('Utilisateur LabSphere');
});

it('exposes the signed-in subject only after initialization', async () => {
  const auth = await import('./auth');
  expect(auth.subject()).toBeNull();
  await auth.initializeIdentity();
  identity.tokenParsed = { sub: 'abc-123' };
  expect(auth.subject()).toBe('abc-123');
  identity.tokenParsed = { sub: 42 };
  expect(auth.subject()).toBeNull();
});
