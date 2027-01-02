import { accessToken } from './auth';
import { offlineActive } from './offline';
import { offlineApi } from './offlineMocks';

import { t } from './i18n';
export type Problem = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  code?: string;
  traceId?: string;
  fieldErrors?: Record<string, string>;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly traceId?: string;
  readonly fieldErrors: Record<string, string>;

  constructor(
    message: string,
    options: {
      status: number;
      code?: string;
      traceId?: string;
      fieldErrors?: Record<string, string>;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.traceId = options.traceId;
    this.fieldErrors = options.fieldErrors ?? {};
  }
}

export function isPermissionError(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 403;
}

function readProblem(value: unknown): Problem {
  if (!value || typeof value !== 'object') return {};
  return value as Problem;
}

function messageFor(status: number, problem: Problem) {
  if (status === 400)
    return problem.detail || t('La requête est invalide. Vérifiez les champs.');
  if (status === 401) return t('Session expirée. Reconnectez-vous.');
  if (status === 403)
    return (
      problem.detail ||
      t('Accès refusé. Votre rôle ou votre pôle ne couvre pas cette ressource.')
    );
  if (status === 404) return problem.detail || t('Ressource introuvable.');
  if (status === 409)
    return t(
      'Conflit : rechargez la fiche avant de réessayer (version ou doublon).',
    );
  if (status === 422)
    return problem.detail || t('La transition demandée est invalide.');
  return (
    problem.detail ||
    t('La requête a échoué (HTTP {status}).', { status: status })
  );
}

/** Optional origin for native/local shells; deployment keeps same-origin /api. */
function gatewayBase(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
}

/**
 * Calls the domain services through the authenticated gateway.
 * Tokens stay in memory; every call uses the same /api/v1 prefix
 * that Nginx forwards in deployment and Vite proxies locally.
 */
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  // Offline demonstration session: no token, no network, deterministic mocks.
  if (offlineActive()) return offlineApi<T>(path, options);
  const token = await accessToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  headers.set('Accept', 'application/json, application/problem+json');
  if (options.body && !(options.body instanceof FormData))
    headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(gatewayBase() + '/api/v1/' + path, {
      ...options,
      headers,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error;
    throw new Error(
      t('API inaccessible. Vérifiez la gateway et le service concerné.'),
      { cause: error },
    );
  }
  if (!response.ok) {
    const problem = readProblem(await response.json().catch(() => undefined));
    throw new ApiError(messageFor(response.status, problem), {
      status: response.status,
      code: problem.code,
      traceId: problem.traceId,
      fieldErrors: problem.fieldErrors,
    });
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}
