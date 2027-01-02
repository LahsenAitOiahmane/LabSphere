import { describe, expect, it } from 'vitest';
import { offlineApi } from './offlineMocks';

type Paged<T> = { items: T[]; total: number; page: number; size: number };

describe('offline mock API', () => {
  it('serves deterministic paged labour modules', async () => {
    const interventions = await offlineApi<Paged<{ status: string }>>(
      'interventions?page=1&size=20',
    );
    expect(interventions.total).toBe(3);
    expect(
      (
        await offlineApi<Paged<{ status: string }>>(
          'interventions?status=EN_COURS&page=1&size=20',
        )
      ).items,
    ).toHaveLength(1);
    expect(
      (await offlineApi<Paged<unknown>>('maintenance-plans?page=1&size=20'))
        .items,
    ).toHaveLength(2);
    expect(await offlineApi<unknown[]>('interventions/1/history')).toHaveLength(
      1,
    );
    expect(await offlineApi<unknown[]>('interventions/1/parts')).toEqual([]);

    expect(
      (await offlineApi<Paged<unknown>>('calibrations?page=1&size=20')).total,
    ).toBe(3);
    expect(await offlineApi<unknown>('calibrations/1')).toMatchObject({
      status: 'VALIDE',
    });
    expect(await offlineApi<unknown[]>('calibrations/1/measures')).toHaveLength(
      1,
    );
    expect(await offlineApi<unknown>('calibrations/1/signature')).toMatchObject(
      { valid: true },
    );
    expect(
      (await offlineApi<Paged<unknown>>('calibration-plans?page=1&size=20'))
        .items,
    ).toHaveLength(2);
    expect(
      (
        await offlineApi<Paged<unknown>>(
          'non-conformities?status=ACTIONS_EN_COURS',
        )
      ).items,
    ).toHaveLength(1);
    expect(
      await offlineApi<unknown[]>('non-conformities/1/actions'),
    ).toHaveLength(1);
  });

  it('serves products, lots and movements with basic filters', async () => {
    const all = await offlineApi<Paged<{ level: string }>>(
      'stock-products?page=1&size=20',
    );
    expect(all.total).toBe(3);
    const low = await offlineApi<Paged<unknown>>(
      'stock-products?belowMinimum=true',
    );
    expect(low.items).toHaveLength(2);
    const searched = await offlineApi<Paged<unknown>>('stock-products?q=acéto');
    expect(searched.items).toHaveLength(1);
    expect(await offlineApi<unknown[]>('stock-products/1/lots')).toHaveLength(
      1,
    );
    expect(
      (await offlineApi<Paged<unknown>>('stock-products/1/movements')).items,
    ).toHaveLength(1);
    expect(
      await offlineApi<unknown[]>('stock-lots/expiring?withinDays=30'),
    ).toHaveLength(2);
  });

  it('serves documents, alerts, references and preferences', async () => {
    expect(
      (await offlineApi<Paged<unknown>>('documents?page=1&size=20')).items,
    ).toHaveLength(1);
    expect(
      (await offlineApi<Paged<unknown>>('alerts?page=1&size=20')).items,
    ).toHaveLength(1);
    expect(
      await offlineApi<unknown[]>('equipment-references/poles?page=1&size=100'),
    ).toHaveLength(2);
    expect(
      await offlineApi<unknown[]>('equipment-references/types?page=1&size=100'),
    ).toHaveLength(2);
    expect(await offlineApi<unknown>('notification-preferences')).toEqual({
      email: false,
      address: null,
    });
    expect(
      await offlineApi<unknown>('notification-preferences/digest'),
    ).toEqual({ weeklyDigest: false });
    expect(
      (await offlineApi<Paged<unknown>>('equipments?page=1&size=20')).total,
    ).toBe(0);
    expect(
      (await offlineApi<Paged<unknown>>('audit/equipment?page=1&size=20'))
        .total,
    ).toBe(0);
  });

  it('refuses writes and unknown paths', async () => {
    await expect(
      offlineApi('interventions/1/start', { method: 'POST' }),
    ).rejects.toThrow('consultation uniquement');
    await expect(offlineApi('unknown/module')).rejects.toThrow(
      'pas disponible en mode hors ligne',
    );
  });
});
