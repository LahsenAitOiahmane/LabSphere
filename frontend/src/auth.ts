import Keycloak from 'keycloak-js';

// The adapter keeps access/refresh tokens in memory, never in web storage.
const identity = new Keycloak({
  url: import.meta.env.VITE_OIDC_URL || 'http://localhost:8081',
  realm: 'cac',
  clientId: 'labsphere-frontend-dev',
});
let initialized: Promise<boolean> | undefined;

export function initializeIdentity() {
  initialized ??= identity.init({
    pkceMethod: 'S256',
    checkLoginIframe: false,
    responseMode: 'query',
    onLoad: 'check-sso',
  });
  return initialized;
}

export function login() {
  return identity.login({ redirectUri: window.location.origin + '/' });
}

export function logout() {
  return identity.logout({ redirectUri: window.location.origin + '/' });
}

export function roles(): string[] {
  return identity.realmAccess?.roles ?? [];
}

export async function accessToken() {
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
