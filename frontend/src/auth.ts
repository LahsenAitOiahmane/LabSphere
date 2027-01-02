import Keycloak from 'keycloak-js';

import { t } from './i18n';
// The adapter keeps access/refresh tokens in memory, never in web storage.
let identity: Keycloak | undefined;
let adapter: Promise<Keycloak> | undefined;
let initialized: Promise<boolean> | undefined;

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** True inside the Capacitor native shell, never in a regular browser tab. */
function inNativeShell() {
  const native = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  return native?.isNativePlatform?.() === true;
}

async function getIdentity() {
  adapter ??= (async () => {
    const local =
      import.meta.env.DEV && LOOPBACK_HOSTS.includes(window.location.hostname);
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
          if (!response.ok)
            throw new Error(t('Configuration OIDC indisponible.'));
          return (await response.json()) as {
            url?: string;
            realm?: string;
            clientId?: string;
          };
        });
    if (!config.url || !config.realm || !config.clientId)
      throw new Error(t('Configuration OIDC incomplète.'));
    const url = new URL(config.url);
    // The local Android shell talks to the loopback-only Keycloak through
    // `adb reverse`, so HTTP loopback is accepted only in that native shell.
    const nativeLoopback =
      inNativeShell() &&
      url.protocol === 'http:' &&
      LOOPBACK_HOSTS.includes(url.hostname);
    if (
      !local &&
      !nativeLoopback &&
      (url.protocol !== 'https:' || LOOPBACK_HOSTS.includes(url.hostname))
    ) {
      throw new Error(t('OIDC déployé exige une URL HTTPS publique.'));
    }
    if (url.username || url.password || url.search || url.hash)
      throw new Error('URL OIDC invalide.');
    identity = new Keycloak({
      url: url.href,
      realm: config.realm,
      clientId: config.clientId,
    });
    return identity;
  })();
  return adapter;
}

export function initializeIdentity() {
  initialized ??= getIdentity().then((client) =>
    client.init({
      // Capacitor exposes a Cordova-compatible object; without this Keycloak
      // picks its legacy Cordova adapter and sends `http://localhost` as the
      // redirect URI instead of the WebView origin.
      adapter: 'default',
      pkceMethod: 'S256',
      checkLoginIframe: false,
      responseMode: 'query',
      onLoad: 'check-sso',
    }),
  );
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

/** Keycloak subject of the signed-in person, or null before sign-in. */
export function subject(): string | null {
  const value = (identity?.tokenParsed as { sub?: unknown } | undefined)?.sub;
  return typeof value === 'string' ? value : null;
}

export type Profile = {
  username: string;
  name: string;
  poles: string[];
};

/** Display identity from the verified token; never used for authorization. */
export function profile(): Profile | null {
  const claims = identity?.tokenParsed as Record<string, unknown> | undefined;
  if (!claims) return null;
  const text = (value: unknown) =>
    typeof value === 'string' && value.trim() ? value.trim() : '';
  const username = text(claims.preferred_username);
  const fullName =
    text(claims.name) ||
    [text(claims.given_name), text(claims.family_name)]
      .filter(Boolean)
      .join(' ');
  const poles = claims.pole_codes;
  return {
    username,
    name: fullName || username || t('Utilisateur LabSphere'),
    poles: (Array.isArray(poles) ? poles : poles ? [poles] : []).filter(
      (pole): pole is string => typeof pole === 'string' && pole.length > 0,
    ),
  };
}

export async function accessToken() {
  const identity = await getIdentity();
  try {
    await identity.updateToken(30);
  } catch {
    identity.clearToken();
    throw new Error(t('Session expirée. Reconnectez-vous.'));
  }
  if (!identity.token)
    throw new Error(t('Connectez-vous pour accéder aux équipements.'));
  return identity.token;
}
