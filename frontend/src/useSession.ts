import { useEffect, useState } from 'react';
import {
  initializeIdentity,
  login,
  logout,
  profile,
  roles,
  type Profile,
} from './auth';
import {
  endOfflineSession,
  inNativeShell,
  offlineProfile,
  offlineRoles,
  offlineSession,
  probeServer,
  startOfflineSession,
} from './offline';

import { t } from './i18n';
export type SessionState =
  | { status: 'loading'; roles: string[]; profile: null; offline?: boolean }
  | { status: 'anonymous'; roles: string[]; profile: null; offline?: boolean }
  | {
      status: 'authenticated';
      roles: string[];
      profile: Profile | null;
      offline?: boolean;
    }
  | {
      status: 'error';
      roles: string[];
      profile: null;
      offline?: boolean;
      error: string;
    };

const LOADING: SessionState = { status: 'loading', roles: [], profile: null };

type SessionResult = {
  attempt: number;
  state: SessionState;
};

const RECONNECT_INTERVAL_MS = 15_000;

/** `?demo=true` shows fictitious data only and needs no identity server. */
function demoRequested(): boolean {
  return new URLSearchParams(window.location.search).get('demo') === 'true';
}

export function useSession() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SessionResult | null>(() =>
    demoRequested() && !offlineSession()
      ? {
          attempt: 0,
          state: { status: 'anonymous', roles: [], profile: null },
        }
      : null,
  );

  useEffect(() => {
    let active = true;
    const offline = () => {
      setResult({
        attempt,
        state: {
          status: 'authenticated',
          roles: offlineRoles(),
          profile: offlineProfile(),
          offline: true,
        },
      });
    };
    const connect = () => {
      initializeIdentity()
        .then((authenticated) => {
          if (!active) return;
          setResult({
            attempt,
            state: authenticated
              ? { status: 'authenticated', roles: roles(), profile: profile() }
              : { status: 'anonymous', roles: [], profile: null },
          });
        })
        .catch(() => {
          if (!active) return;
          setResult({
            attempt,
            state: {
              status: 'error',
              roles: [],
              profile: null,
              error: t(
                'Connexion indisponible. Vérifiez Keycloak puis réessayez dans quelques instants.',
              ),
            },
          });
        });
    };

    if (offlineSession()) {
      offline();
    } else if (demoRequested()) {
      // Keycloak's check-sso leaves the page: without a server, the demo would
      // end on a browser connection error. The initial state is enough.
      return;
    } else if (!inNativeShell()) {
      connect();
    } else {
      // Native shell: probe Keycloak before initializing it so an unreachable
      // server never blocks the app on its loading screen.
      void probeServer().then((reachable) => {
        if (!active) return;
        if (!reachable) {
          setResult({
            attempt,
            state: {
              status: 'anonymous',
              roles: [],
              profile: null,
              offline: true,
            },
          });
        } else {
          connect();
        }
      });
    }
    return () => {
      active = false;
    };
  }, [attempt]);

  const state = result?.attempt === attempt ? result.state : LOADING;
  const offlineMode =
    state.offline === true &&
    (state.status === 'authenticated' || state.status === 'anonymous');

  // While offline, probe periodically and on the browser `online` event.
  // As soon as the server answers, leave the mock session and reload to the
  // regular online flow (Keycloak login / real data).
  useEffect(() => {
    if (!offlineMode) return;
    let active = true;
    let busy = false;
    async function check() {
      if (busy) return;
      busy = true;
      try {
        if (!(await probeServer())) return;
        if (!active) return;
        endOfflineSession();
        window.location.replace('/');
      } finally {
        busy = false;
      }
    }
    void check();
    window.addEventListener('online', check);
    const timer = window.setInterval(check, RECONNECT_INTERVAL_MS);
    return () => {
      active = false;
      window.removeEventListener('online', check);
      window.clearInterval(timer);
    };
  }, [offlineMode]);

  return {
    ...state,
    signIn() {
      void login().catch(() => {
        setResult({
          attempt,
          state: {
            status: 'error',
            roles: [],
            profile: null,
            error: t('Impossible de démarrer la connexion OIDC.'),
          },
        });
      });
    },
    /** Local demonstration sign-in; credentials are never checked or stored. */
    signInOffline(username: string) {
      const value = username.trim();
      if (!value) return false;
      startOfflineSession(value);
      setResult({
        attempt,
        state: {
          status: 'authenticated',
          roles: offlineRoles(),
          profile: offlineProfile(),
          offline: true,
        },
      });
      return true;
    },
    signOut() {
      if (offlineSession()) {
        endOfflineSession();
        setResult({
          attempt,
          state: {
            status: 'anonymous',
            roles: [],
            profile: null,
            offline: inNativeShell(),
          },
        });
        return;
      }
      void logout().catch(() => {
        setResult({
          attempt,
          state: {
            status: 'error',
            roles: [],
            profile: null,
            error: t('Déconnexion indisponible. Réessayez.'),
          },
        });
      });
    },
    retry() {
      setAttempt((value) => value + 1);
    },
  };
}

export type Session = ReturnType<typeof useSession>;
