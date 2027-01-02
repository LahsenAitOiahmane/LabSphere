import { useEffect, useState } from 'react';
import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { config } from './config';

WebBrowser.maybeCompleteAuthSession();

const STORAGE_KEY = 'labsphere.tokens';

export type Tokens = {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt: number;
};

type TokenResponseLike = {
  accessToken: string;
  refreshToken?: string | null;
  idToken?: string | null;
  expiresIn?: number | null;
  issuedAt?: number | null;
};

function toTokens(response: TokenResponseLike): Tokens {
  const issuedAt = response.issuedAt ?? Math.floor(Date.now() / 1000);
  return {
    accessToken: response.accessToken,
    refreshToken: response.refreshToken ?? undefined,
    idToken: response.idToken ?? undefined,
    expiresAt: (issuedAt + (response.expiresIn ?? 300)) * 1000,
  };
}

export async function loadTokens(): Promise<Tokens | null> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Tokens;
    if (!parsed.accessToken || parsed.expiresAt <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveTokens(tokens: Tokens): Promise<void> {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // The session stays in memory; mobile storage is best-effort only.
  }
}

export async function clearTokens(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

export function useLabsphereAuth() {
  const discovery = AuthSession.useAutoDiscovery(config.oidcIssuer);
  const redirectUri = AuthSession.makeRedirectUri({
    scheme: config.scheme,
    path: 'auth',
  });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: config.oidcClientId,
      scopes: ['openid', 'profile', 'email'],
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
    },
    discovery,
  );
  const [tokens, setTokens] = useState<Tokens | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (response?.type === 'error') {
      setError(
        response.error?.message ?? 'La connexion Keycloak a échoué.',
      );
    }
  }, [response]);

  const verifier = request?.codeVerifier;
  useEffect(() => {
    if (
      response?.type !== 'success' ||
      !verifier ||
      !discovery ||
      !response.params.code
    ) {
      return;
    }
    let cancelled = false;
    setBusy(true);
    AuthSession.exchangeCodeAsync(
      {
        clientId: config.oidcClientId,
        code: response.params.code,
        redirectUri,
        extraParams: { code_verifier: verifier },
      },
      discovery,
    )
      .then((result) => {
        if (!cancelled) {
          const next = toTokens(result);
          setTokens(next);
          void saveTokens(next);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'Échange de jeton impossible.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [response, verifier, discovery, redirectUri]);

  return {
    ready: Boolean(discovery && request),
    tokens,
    busy,
    error,
    signIn: () => {
      setError(null);
      void promptAsync();
    },
  };
}
