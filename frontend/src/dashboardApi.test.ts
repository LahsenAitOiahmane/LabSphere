import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listCalibrationPlans,
  listCalibrations,
  type Calibration,
  type CalibrationPlan,
} from './calibrationApi';
import { buildPriorities, loadDashboard } from './dashboardApi';
import { api, references } from './equipmentApi';
import { demoLifeRecord } from './lifeRecordDemo';
import { listInterventions, type Intervention } from './maintenanceApi';
import { expiringLots, listProducts, type Product } from './stockApi';

vi.mock('./equipmentApi', async (original) => ({
  ...(await original<typeof import('./equipmentApi')>()),
  api: vi.fn(),
  references: vi.fn(),
}));
vi.mock('./maintenanceApi', async (original) => ({
  ...(await original<typeof import('./maintenanceApi')>()),
  listInterventions: vi.fn(),
}));
vi.mock('./calibrationApi', async (original) => ({
  ...(await original<typeof import('./calibrationApi')>()),
  listCalibrations: vi.fn(),
  listCalibrationPlans: vi.fn(),
}));
vi.mock('./stockApi', async (original) => ({
  ...(await original<typeof import('./stockApi')>()),
  listProducts: vi.fn(),
  expiringLots: vi.fn(),
}));

const now = new Date(2026, 10, 11, 10);
const sample = demoLifeRecord(1);
const page = <T>(items: T[], total = items.length) => ({
  items,
  total,
  page: 1,
  size: 100,
});

const intervention = (patch: Partial<Intervention>): Intervention => ({
  ...sample.interventions[5],
  pole: 'CHIM',
  ...patch,
});
const calibration = (patch: Partial<Calibration>): Calibration => ({
  ...sample.calibrations[0],
  pole: 'CHIM',
  ...patch,
});
const plan = (patch: Partial<CalibrationPlan>): CalibrationPlan => ({
  id: 1,
  equipmentId: 1,
  equipmentCode: 'CAC-CHIM-HPLC-001',
  pole: 'CHIM',
  calibrationType: 'INTERNE',
  parameter: 'Débit',
  standardId: null,
  tolerance: 1,
  unit: 'mL/min',
  periodicityDays: 365,
  nextDueDate: '2026-11-20',
  active: true,
  version: 1,
  createdAt: '',
  updatedAt: '',
  ...patch,
});
const product = (patch: Partial<Product>): Product => ({
  id: 1,
  reference: 'ACN-01',
  name: 'Acétonitrile',
  type: 'CHIMIQUE',
  unit: 'L',
  manufacturerReference: null,
  location: null,
  minimumStock: 10,
  currentStock: 2,
  level: 'CRITIQUE',
  chemical: null,
  active: true,
  version: 1,
  createdAt: '',
  updatedAt: '',
  ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(references).mockResolvedValue([
    { id: 1, code: 'CHIM', name: 'Chimie' },
    { id: 2, code: 'PHY', name: 'Physique' },
  ]);
  vi.mocked(api).mockImplementation(async (path: string) => {
    const query = new URLSearchParams(path.split('?')[1]);
    const totals: Record<string, number> = {
      'CHIM:FONCTIONNEL': 8,
      'CHIM:EN_MAINTENANCE': 1,
      'CHIM:HORS_SERVICE': 1,
      'PHY:FONCTIONNEL': 5,
    };
    return page([], totals[`${query.get('pole')}:${query.get('status')}`] ?? 0);
  });
  vi.mocked(listInterventions).mockResolvedValue(
    page([
      intervention({
        id: 1,
        type: 'CORRECTIVE',
        status: 'EN_COURS',
        failureAt: '2026-11-03T08:00:00Z',
        cost: 1200,
      }),
      intervention({
        id: 2,
        type: 'PREVENTIVE',
        status: 'VALIDEE',
        failureAt: null,
        createdAt: '2026-10-05T08:00:00Z',
        cost: null,
      }),
      intervention({ id: 3, status: 'ANNULEE' }),
      intervention({
        id: 4,
        failureAt: '2024-01-01T08:00:00Z',
        pole: 'BIO',
      }),
    ]),
  );
  vi.mocked(listCalibrations).mockResolvedValue(
    page([
      calibration({ id: 1, conformity: 'CONFORME' }),
      calibration({ id: 2, conformity: 'NON_CONFORME' }),
      calibration({ id: 3, conformity: 'NON_EVALUE' }),
    ]),
  );
  vi.mocked(listCalibrationPlans).mockResolvedValue(
    page([
      plan({ id: 1, nextDueDate: '2026-11-08' }),
      plan({ id: 2, nextDueDate: '2026-11-25' }),
      plan({ id: 3, active: false }),
    ]),
  );
  vi.mocked(listProducts).mockResolvedValue(page([product({})]));
  vi.mocked(expiringLots).mockResolvedValue([
    {
      id: 9,
      productId: 1,
      lotNumber: 'LOT-9',
      receivedOn: '2026-01-01',
      expiresOn: '2026-11-30',
      initialQuantity: 5,
      available: 3,
      location: null,
    },
  ]);
});

describe('loadDashboard', () => {
  it('computes live indicators from the existing list contracts', async () => {
    const data = await loadDashboard(now);
    expect(data.source).toBe('live');
    expect(data.months.at(-1)).toBe('2026-11');
    expect(data.poles).toEqual([
      { code: 'CHIM', name: 'Chimie' },
      { code: 'PHY', name: 'Physique' },
    ]);
    expect(data.records.CHIM.equipment).toEqual({
      functional: 8,
      maintenance: 1,
      outOfService: 1,
    });
    expect(data.records.CHIM.corrective.at(-1)).toBe(1);
    expect(data.records.CHIM.preventive.at(-2)).toBe(1);
    expect(data.records.CHIM.cost.at(-1)).toBe(1200);
    expect(data.records.CHIM.calibration).toEqual({
      conform: 1,
      total: 2,
      dueSoon: 1,
      overdue: 1,
    });
    expect(data.records.CHIM.monthlyBudget).toBeNull();
    expect(data.globalStock).toEqual({ belowMinimum: 1, expiringSoon: 1 });
    expect(data.unavailable).toEqual([]);
    expect(data.truncated).toBe(false);
    expect(data.priorities.map((entry) => entry.id)).toEqual([
      'intervention-1',
      'plan-1',
      'product-1',
      'plan-2',
      'lot-9',
    ]);
    expect(api).toHaveBeenCalledWith(
      'equipments?pole=CHIM&status=FONCTIONNEL&archived=false&page=1&size=2',
      { signal: undefined },
    );
  });

  it('reports failed or inconsistent sources instead of showing incomplete totals', async () => {
    vi.mocked(api).mockRejectedValue(new Error('403'));
    vi.mocked(listCalibrationPlans).mockRejectedValue(new Error('503'));
    vi.mocked(expiringLots).mockRejectedValue(new Error('503'));
    vi.mocked(listInterventions).mockResolvedValue(page([], 400));
    const data = await loadDashboard(now);
    expect(data.unavailable).toEqual([
      'équipements',
      'maintenance',
      'étalonnages',
      'stocks',
    ]);
    expect(data.globalStock).toBeNull();
    expect(data.truncated).toBe(false);
    expect(data.records.CHIM.equipment.functional).toBe(0);
  });

  it('reports maintenance as unavailable and propagates cancellation', async () => {
    vi.mocked(listInterventions).mockRejectedValue(new Error('down'));
    vi.mocked(listCalibrations).mockRejectedValue(new Error('down'));
    expect((await loadDashboard(now)).unavailable).toEqual([
      'maintenance',
      'étalonnages',
    ]);
    vi.mocked(listProducts).mockRejectedValue(
      new DOMException('Aborted', 'AbortError'),
    );
    await expect(loadDashboard(now)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  it('aggregates all poles without the old twelve-pole limit', async () => {
    vi.mocked(references).mockResolvedValue(
      Array.from({ length: 14 }, (_, index) => ({
        id: index,
        code: `P${index}`,
        name: `Pôle ${index}`,
      })),
    );
    const data = await loadDashboard(now);
    expect(data.poles).toHaveLength(14);
    expect(data.truncated).toBe(false);
  });
});

describe('buildPriorities', () => {
  it('orders red items first, then by date, and skips calm records', () => {
    const list = buildPriorities(
      now,
      [
        intervention({ id: 5, type: 'PREVENTIVE', status: 'DECLAREE' }),
        intervention({ id: 6, status: 'VALIDEE' }),
        intervention({
          id: 7,
          status: 'DECLAREE',
          criticality: 'FAIBLE',
          failureAt: null,
          createdAt: '2026-11-01T00:00:00Z',
        }),
      ],
      [plan({ id: 4, nextDueDate: '2026-11-11' })],
      [product({ id: 2, level: 'FAIBLE' })],
      [],
    );
    expect(list.map((entry) => [entry.id, entry.light])).toEqual([
      ['intervention-7', 'orange'],
      ['plan-4', 'orange'],
      ['product-2', 'orange'],
    ]);
    expect(list[1].title).toBe('Étalonnage à échéance dans 0 jour(s) — Débit');
  });
});
