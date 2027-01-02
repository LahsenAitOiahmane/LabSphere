import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, isPermissionError } from './gateway';

vi.mock('./auth', () => ({
  accessToken: vi.fn().mockResolvedValue('signed-token'),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('authenticated gateway', () => {
  it('sends the bearer token and parses successful JSON', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response('{"items":[]}', { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    await expect(api('interventions?page=1')).resolves.toEqual({ items: [] });
    const [url, options] = fetcher.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/interventions?page=1');
    expect(new Headers(options.headers).get('Authorization')).toBe(
      'Bearer signed-token',
    );
    expect(new Headers(options.headers).get('Accept')).toContain(
      'application/problem+json',
    );
  });

  it('supports an explicit API origin for the local native shell', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8080/');
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response('{"items":[]}', { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    await expect(api('equipments')).resolves.toEqual({ items: [] });
    expect(fetcher.mock.calls[0][0]).toBe(
      'http://localhost:8080/api/v1/equipments',
    );
  });

  it('returns undefined for 204 responses and sets JSON content type on bodies', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetcher);
    await expect(
      api('interventions/1/start', {
        method: 'POST',
        body: '{}',
        headers: { 'If-Match': '"2"' },
      }),
    ).resolves.toBeUndefined();
    const options = fetcher.mock.calls[0][1] as RequestInit;
    const headers = new Headers(options.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('If-Match')).toBe('"2"');
  });

  it('maps RFC 7807 fields, permissions and field validation details', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);

    fetcher.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          detail: 'Vous ne couvrez pas ce pôle.',
          code: 'POLE_FORBIDDEN',
          traceId: 'trace-403',
        }),
        { status: 403 },
      ),
    );
    const forbidden = (await api('calibrations').catch(
      (error) => error,
    )) as ApiError;
    expect(forbidden).toBeInstanceOf(ApiError);
    expect(forbidden.message).toBe('Vous ne couvrez pas ce pôle.');
    expect(isPermissionError(forbidden)).toBe(true);
    expect(forbidden.code).toBe('POLE_FORBIDDEN');
    expect(forbidden.traceId).toBe('trace-403');

    fetcher.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          detail: 'Mesures invalides.',
          fieldErrors: { tolerance: 'Doit être positive.' },
        }),
        { status: 422 },
      ),
    );
    const invalid = (await api('calibrations/1/measures').catch(
      (error) => error,
    )) as ApiError;
    expect(invalid.message).toBe('Mesures invalides.');
    expect(invalid.fieldErrors).toEqual({ tolerance: 'Doit être positive.' });
    expect(isPermissionError(invalid)).toBe(false);
  });

  it.each([
    [400, '', 'La requête est invalide'],
    [401, '', 'Session expirée'],
    [403, '', 'Accès refusé'],
    [404, '', 'Ressource introuvable'],
    [409, '', 'Conflit'],
    [422, '', 'La transition demandée est invalide'],
    [502, '', 'HTTP 502'],
  ])('uses the French fallback for HTTP %s', async (status, body, message) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(body, { status })),
    );
    await expect(api('resource')).rejects.toThrow(message);
  });

  it('turns network failures into an actionable gateway error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('connection refused')),
    );
    await expect(api('resource')).rejects.toThrow(
      'API inaccessible. Vérifiez la gateway',
    );
  });

  it('rethrows cancellation untouched', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('aborted', 'AbortError')),
    );
    await expect(api('resource')).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});
