import { config } from './config';

export type Tokens = {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt: number;
};

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiGet<T>(
  path: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(
    `${config.apiBaseUrl}/${path.replace(/^\//, '')}`,
    {
      headers: {
        Accept: 'application/json, application/problem+json',
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    },
  );
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new ApiError(
      detail || `Requête refusée (HTTP ${response.status}).`,
      response.status,
    );
  }
  return (await response.json()) as T;
}
