import { useEffect, useState } from 'react';
import {
  initializeIdentity,
  login,
  logout,
  profile,
  roles,
  type Profile,
} from './auth';

import { t } from './i18n';
export type SessionState =
  | { status: 'loading'; roles: string[]; profile: null }
  | { status: 'anonymous'; roles: string[]; profile: null }
  | { status: 'authenticated'; roles: string[]; profile: Profile | null }
  | { status: 'error'; roles: string[]; profile: null; error: string };

const LOADING: SessionState = { status: 'loading', roles: [], profile: null };

type SessionResult = {
  attempt: number;
  state: SessionState;
};

export function useSession() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SessionResult | null>(null);

  useEffect(() => {
    let active = true;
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
    return () => {
      active = false;
    };
  }, [attempt]);

  const state = result?.attempt === attempt ? result.state : LOADING;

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
    signOut() {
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
