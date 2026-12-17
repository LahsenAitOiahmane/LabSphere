/**
 * Offline demonstration mode for the Capacitor APK.
 *
 * The bundled shell always starts, even with no network. When Keycloak cannot
 * be reached, the person can open a local demonstration session: credentials
 * are never sent anywhere or checked by a server, and every screen reads the
 * fictitious fixtures from `offlineMocks.ts`. A regular browser tab keeps the
 * existing online flow, and a native shell with a reachable server never uses
 * this module.
 */

import { t } from './i18n';

const STORAGE_KEY = 'labsphere.offline.session';
const PROBE_TIMEOUT_MS = 4_000;

export type OfflineSession = { username: string; since: string };
export type OfflineProfile = {
  username: string;
  name: string;
  poles: string[];
};

/** True inside the Capacitor native shell, never in a regular browser tab. */
export function inNativeShell(): boolean {
  const native = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  return native?.isNativePlatform?.() === true;
}

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** The locally signed-in demonstration account, if any. */
export function offlineSession(): OfflineSession | null {
  const raw = storage()?.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<OfflineSession>;
    if (typeof value.username !== 'string' || !value.username.trim())
      return null;
    return {
      username: value.username.trim(),
      since:
        typeof value.since === 'string'
          ? value.since
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function startOfflineSession(username: string): OfflineSession {
  const session: OfflineSession = {
    username: username.trim(),
    since: new Date().toISOString(),
  };
  storage()?.setItem(STORAGE_KEY, JSON.stringify(session));
  return session;
}

export function endOfflineSession(): void {
  storage()?.removeItem(STORAGE_KEY);
}

/** True while the app serves mock data instead of calling the gateway. */
export function offlineActive(): boolean {
  return offlineSession() !== null;
}

export function offlineProfile(): OfflineProfile | null {
  const session = offlineSession();
  if (!session) return null;
  return {
    username: session.username,
    name: session.username,
    poles: [],
  };
}

/** The local demonstration account always sees every module. */
export function offlineRoles(): string[] {
  return ['DIRECTEUR'];
}

type OidcConfiguration = { url: string; realm: string };

async function readOidcConfiguration(): Promise<OidcConfiguration | null> {
  try {
    const response = await fetch('/auth-config.json', {
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!response.ok) return null;
    const value = (await response.json()) as Partial<OidcConfiguration>;
    if (typeof value.url !== 'string' || typeof value.realm !== 'string')
      return null;
    return { url: value.url, realm: value.realm };
  } catch {
    return null;
  }
}

/**
 * Checks that the identity server answers before trying Keycloak. Only the
 * native shell probes: the browser keeps its current initialization path.
 * A failure (timeout, DNS, refused connection) means offline mode is offered.
 */
export async function probeServer(
  timeoutMs = PROBE_TIMEOUT_MS,
): Promise<boolean> {
  if (!inNativeShell()) return true;
  const configuration = await readOidcConfiguration();
  if (!configuration) return false;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const base = configuration.url.replace(/\/+$/, '');
    const response = await fetch(
      `${base}/realms/${encodeURIComponent(configuration.realm)}/.well-known/openid-configuration`,
      {
        signal: controller.signal,
        cache: 'no-store',
        credentials: 'omit',
      },
    );
    return response.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Reasons shown when a write is attempted with mock data. */
export const OFFLINE_READ_ONLY = t(
  'Mode hors ligne : consultation uniquement. Reconnectez-vous au serveur pour modifier les données.',
);
