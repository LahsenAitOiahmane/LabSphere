import Keycloak from 'keycloak-js';

// The adapter keeps access/refresh tokens in memory, never in web storage.
let identity: Keycloak | undefined;
let adapter: Promise<Keycloak> | undefined;
let initialized: Promise<boolean> | undefined;

async function getIdentity() {
  adapter ??= (async () => {
    const local =
      import.meta.env.DEV &&
      ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    const config = local
      ? {
          url: import.meta.env.VITE_OIDC_URL || 'http://localhost:8081',
          realm: 'cac',
          clientId: 'labsphere-frontend-dev',
        }
      : await fetch('/auth-config.json', {
          cache: 'no-store',
          credentials: 'same-origin',
        }).then(async (response) => {
          if (!response.ok) throw new Error('Configuration OIDC indisponible.');
          return (await response.json()) as {
            url?: string;
            realm?: string;
            clientId?: string;
          };
        });
    if (!config.url || !config.realm || !config.clientId)
      throw new Error('Configuration OIDC incomplète.');
    const url = new URL(config.url);
    if (
      !local &&
      (url.protocol !== 'https:' ||
        ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    ) {
      throw new Error('OIDC déployé exige une URL HTTPS publique.');
    }
    if (url.username || url.password || url.search || url.hash)
      throw new Error('URL OIDC invalide.');
    identity = new Keycloak({
      url: url.href,
      realm: config.realm,
      clientId: config.clientId,
    });
    return identity;
  })().catch((error) => {
    adapter = undefined;
    throw error;
  });
  return adapter;
}

export function initializeIdentity() {
  initialized ??= getIdentity()
    .then((client) =>
      client.init({
        pkceMethod: 'S256',
        checkLoginIframe: false,
        responseMode: 'query',
        onLoad: 'check-sso',
      }),
    )
    .catch((error) => {
      // A failed init leaves the adapter unusable. Recreate it on the next
      // retry instead of caching the rejected promise forever.
      initialized = undefined;
      adapter = undefined;
      identity = undefined;
      throw error;
    });
  return initialized;
}

export async function login() {
  return (await getIdentity()).login({ redirectUri: window.location.href });
}

export async function logout() {
  return (await getIdentity()).logout({ redirectUri: window.location.href });
}

export function roles(): string[] {
  return identity?.realmAccess?.roles ?? [];
}

export async function accessToken() {
  const identity = await getIdentity();
  try {
    await identity.updateToken(30);
  } catch {
    identity.clearToken();
    throw new Error('Session expirée. Reconnectez-vous.');
  }
  if (!identity.token)
    throw new Error('Connectez-vous pour accéder aux équipements.');
  return identity.token;
}
