import { useEffect, useState } from 'react';
import { initializeIdentity, login, logout, roles } from './auth';

export type SessionState =
  | { status: 'loading'; roles: string[] }
  | { status: 'anonymous'; roles: string[] }
  | { status: 'authenticated'; roles: string[] }
  | { status: 'error'; roles: string[]; error: string };

const LOADING: SessionState = { status: 'loading', roles: [] };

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
          state: {
            status: authenticated ? 'authenticated' : 'anonymous',
            roles: authenticated ? roles() : [],
          },
        });
      })
      .catch(() => {
        if (!active) return;
        setResult({
          attempt,
          state: {
            status: 'error',
            roles: [],
            error:
              'Connexion indisponible. Vérifiez Keycloak puis réessayez dans quelques instants.',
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
            error: 'Impossible de démarrer la connexion OIDC.',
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
            error: 'Déconnexion indisponible. Réessayez.',
          },
        });
      });
    },
    retry() {
      setAttempt((value) => value + 1);
    },
  };
}
