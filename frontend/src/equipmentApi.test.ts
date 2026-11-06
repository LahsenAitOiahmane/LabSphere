import { afterEach, expect, it, vi } from 'vitest';
import {
  api,
  equipmentInput,
  references,
  type Equipment,
} from './equipmentApi';

vi.mock('./auth', () => ({
  accessToken: vi.fn().mockResolvedValue('signed-token'),
}));
afterEach(() => vi.unstubAllGlobals());

it('relays tokens and mutation headers; handles empty responses', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response('{"id":1}'))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetcher);
  expect(
    await api('equipments', {
      method: 'POST',
      body: '{}',
      headers: { 'Idempotency-Key': 'key' },
    }),
  ).toEqual({ id: 1 });
  const options = fetcher.mock.calls[0][1] as RequestInit;
  expect(new Headers(options.headers).get('Authorization')).toBe(
    'Bearer signed-token',
  );
  expect(new Headers(options.headers).get('Idempotency-Key')).toBe('key');
  expect(new Headers(options.headers).get('Content-Type')).toBe(
    'application/json',
  );
  expect(await api('equipments/1', { method: 'DELETE' })).toBeUndefined();
});

it('reports authentication, conflict, validation, gateway and network errors', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  for (const [status, message] of [
    [401, 'Session expirée'],
    [409, 'Conflit'],
    [422, 'Transition invalide'],
    [502, 'HTTP 502'],
  ] as const) {
    fetcher.mockResolvedValueOnce(
      new Response(status === 422 ? '{"detail":"Transition invalide"}' : '', {
        status,
      }),
    );
    await expect(api('equipments')).rejects.toThrow(message);
  }
  fetcher.mockRejectedValueOnce(new Error('offline'));
  await expect(api('equipments')).rejects.toThrow('API inaccessible');
  fetcher.mockRejectedValueOnce(new DOMException('aborted', 'AbortError'));
  await expect(api('equipments')).rejects.toThrow('aborted');
});

it('loads every catalog page and preserves all fields in a full replacement', async () => {
  const entries = Array.from({ length: 100 }, (_, id) => ({
    id,
    code: `P${id}`,
    name: 'Pole',
  }));
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(entries)))
    .mockResolvedValueOnce(new Response('[]'));
  vi.stubGlobal('fetch', fetcher);
  expect(await references('poles')).toEqual(entries);
  expect(fetcher.mock.calls[1][0]).toContain('page=2');
  const empty = equipmentInput();
  expect(empty.name).toBe('');
  expect(empty.purchasePrice).toBeNull();
  const item = {
    ...empty,
    id: 1,
    code: 'CAC-CHIM-RAMAN-001',
    archived: false,
    version: 0,
    createdAt: '',
    updatedAt: '',
    name: 'Raman',
    state: 'HORS_SERVICE',
    manufacturer: 'A',
    model: 'B',
    serialNumber: 'C',
    acquisitionDate: '2026-01-01',
    commissionedOn: '2026-01-02',
    warrantyUntil: '2027-01-01',
    location: 'Salle',
    supplier: 'X',
    scientificOwner: 'S',
    technicalOwner: 'T',
    purchasePrice: 12.5,
  } as Equipment;
  expect(equipmentInput(item)).toEqual({
    ...empty,
    name: 'Raman',
    status: 'HORS_SERVICE',
    manufacturer: 'A',
    model: 'B',
    serialNumber: 'C',
    acquisitionDate: '2026-01-01',
    commissionedOn: '2026-01-02',
    warrantyUntil: '2027-01-01',
    location: 'Salle',
    supplier: 'X',
    scientificOwner: 'S',
    technicalOwner: 'T',
    purchasePrice: 12.5,
  });
});
