import { describe, expect, it } from 'vitest';
import {
  demoEquipmentPage,
  equipmentParameters,
  readEquipmentQuery,
} from './equipment';

describe('proposed equipment query contract', () => {
  it('bounds pagination and serializes only API query parameters', () => {
    const query = readEquipmentQuery(
      '?demo=true&q=Raman&pole=Chimie&type=Raman&status=Fonctionnel&page=-1&size=999',
    );
    expect(query.page).toBe(1);
    expect(query.size).toBe(10);
    const parameters = equipmentParameters(query);
    expect(parameters.get('demo')).toBeNull();
    expect(parameters.get('status')).toBe('Fonctionnel');
    expect(parameters.get('q')).toBe('Raman');
    expect(readEquipmentQuery('?page=1.5&size=25').page).toBe(1);
    expect(readEquipmentQuery('?page=9007199254740992').page).toBe(1);
    expect(readEquipmentQuery('?page=abc').page).toBe(1);
  });

  it('filters before pagination and uses stable fixture ordering', () => {
    const fixtures = Array.from({ length: 5 }, (_, i) => ({
      code: `D-${i}`,
      name: 'Équipement',
      pole: i === 0 ? 'Autre' : 'Chimie',
      type: 'Raman',
      state: 'Fonctionnel',
    }));
    const query = readEquipmentQuery(
      '?q=equipement&pole=Chimie&type=Raman&status=Fonctionnel&page=2&size=2',
    );
    expect(demoEquipmentPage(fixtures, query)).toEqual({
      items: fixtures.slice(3),
      total: 4,
      page: 2,
      size: 2,
    });
    expect(demoEquipmentPage(fixtures, { ...query, page: 100 }).page).toBe(2);
    expect(demoEquipmentPage(fixtures, { ...query, q: 'absent' })).toEqual({
      items: [],
      total: 0,
      page: 1,
      size: 2,
    });
  });
});
