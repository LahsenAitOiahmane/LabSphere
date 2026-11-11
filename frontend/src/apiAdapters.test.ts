import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './gateway';
import {
  assignIntervention,
  cancelIntervention,
  getIntervention,
  interventionHistory,
  interventionParts,
  listInterventions,
  listPlans,
  rejectIntervention,
  resolveIntervention,
  startIntervention,
  validateIntervention,
} from './maintenanceApi';
import {
  addCorrectiveAction,
  analyseNonConformity,
  calibrationMeasures,
  calibrationSignature,
  completeCorrectiveAction,
  decideCalibration,
  getCalibration,
  getNonConformity,
  listCalibrationPlans,
  listCalibrations,
  listNonConformities,
  nonConformityActions,
  recordMeasures,
  requestNonConformityVerification,
  startNonConformityActions,
  submitCalibration,
  verifyNonConformity,
} from './calibrationApi';
import {
  adjustStock,
  consumeStock,
  expiringLots,
  getProduct,
  listProducts,
  productLots,
  productMovements,
  receiveStock,
} from './stockApi';

vi.mock('./gateway', () => ({ api: vi.fn() }));

const request = vi.mocked(api);

beforeEach(() => {
  vi.clearAllMocks();
  request.mockResolvedValue(undefined as never);
  vi.stubGlobal('crypto', { randomUUID: () => 'idempotency-key' });
});

function lastCall() {
  return request.mock.calls.at(-1) as [string, RequestInit | undefined];
}

function headersOf(options: RequestInit | undefined) {
  return new Headers(options?.headers);
}

describe('maintenance adapter', () => {
  it('lists interventions and plans with filters and pagination', async () => {
    const signal = new AbortController().signal;
    await listInterventions(
      {
        pole: 'CHIM',
        equipmentId: 4,
        status: 'EN_COURS',
        mine: true,
        size: 50,
      },
      signal,
    );
    expect(lastCall()[0]).toBe(
      'interventions?pole=CHIM&equipmentId=4&status=EN_COURS&mine=true&page=1&size=50',
    );
    expect(lastCall()[1]).toEqual({ signal });

    await listPlans({ pole: 'BIO', dueWithinDays: 30, page: 2 });
    expect(lastCall()[0]).toBe(
      'maintenance-plans?pole=BIO&dueWithinDays=30&page=2&size=20',
    );
  });

  it('loads details, history and parts', async () => {
    await getIntervention(12);
    expect(lastCall()[0]).toBe('interventions/12');
    await interventionHistory(12);
    expect(lastCall()[0]).toBe('interventions/12/history');
    await interventionParts(12);
    expect(lastCall()[0]).toBe('interventions/12/parts');
  });

  it('sends If-Match and idempotent transition payloads', async () => {
    await assignIntervention(3, 7, 'tech-sub', 9);
    expect(lastCall()[0]).toBe('interventions/3/assignment');
    expect(lastCall()[1]).toMatchObject({ method: 'POST' });
    expect(headersOf(lastCall()[1]).get('If-Match')).toBe('"7"');
    expect(JSON.parse(String(lastCall()[1]?.body))).toEqual({
      technician: 'tech-sub',
      providerId: 9,
    });

    await startIntervention(3, 8);
    expect(lastCall()[1]?.body).toBeUndefined();
    expect(headersOf(lastCall()[1]).get('If-Match')).toBe('"8"');

    await resolveIntervention(3, 9, {
      actionTaken: 'Remplacé la vanne',
      cost: 120,
      downtimeHours: 2,
      parts: [{ productId: 5, reference: 'VANNE', quantity: 1 }],
    });
    expect(lastCall()[0]).toBe('interventions/3/resolution');
    expect(JSON.parse(String(lastCall()[1]?.body))).toMatchObject({
      actionTaken: 'Remplacé la vanne',
      cost: 120,
    });

    await validateIntervention(3, 10);
    expect(lastCall()[1]?.body).toBeUndefined();
    await validateIntervention(3, 11, 'Conforme');
    expect(JSON.parse(String(lastCall()[1]?.body))).toEqual({
      comment: 'Conforme',
    });
    await rejectIntervention(3, 12, 'Preuve manquante');
    expect(lastCall()[0]).toBe('interventions/3/rejection');
    await cancelIntervention(3, 13, 'Doublon');
    expect(lastCall()[0]).toBe('interventions/3/cancellation');
  });
});

describe('calibration and quality adapter', () => {
  it('lists calibrations and plans', async () => {
    await listCalibrations({ status: 'VALIDE', pole: 'CHIM', size: 10 });
    expect(lastCall()[0]).toBe(
      'calibrations?pole=CHIM&status=VALIDE&page=1&size=10',
    );
    await listCalibrationPlans({ equipmentId: 4, dueWithinDays: 90 });
    expect(lastCall()[0]).toBe(
      'calibration-plans?equipmentId=4&dueWithinDays=90&page=1&size=20',
    );
  });

  it('loads a calibration, its measures and signature', async () => {
    await getCalibration(5);
    expect(lastCall()[0]).toBe('calibrations/5');
    await calibrationMeasures(5);
    expect(lastCall()[0]).toBe('calibrations/5/measures');
    await calibrationSignature(5);
    expect(lastCall()[0]).toBe('calibrations/5/signature');
  });

  it('records measures and sends signed workflow decisions', async () => {
    await recordMeasures(
      5,
      2,
      [
        {
          parameter: 'pH',
          referenceValue: 7,
          measuredValue: 7.1,
          tolerance: 0.2,
        },
      ],
      0.05,
    );
    expect(lastCall()[1]).toMatchObject({ method: 'PUT' });
    expect(headersOf(lastCall()[1]).get('If-Match')).toBe('"2"');
    expect(JSON.parse(String(lastCall()[1]?.body))).toEqual({
      measures: [
        {
          parameter: 'pH',
          referenceValue: 7,
          measuredValue: 7.1,
          tolerance: 0.2,
        },
      ],
      globalUncertainty: 0.05,
    });

    await submitCalibration(5, 3, 42);
    expect(lastCall()[0]).toBe('calibrations/5/submission');
    expect(JSON.parse(String(lastCall()[1]?.body))).toEqual({
      certificateDocumentId: 42,
    });

    await decideCalibration(5, 4, 'CONFORME');
    expect(lastCall()[0]).toBe('calibrations/5/decision');
    expect(JSON.parse(String(lastCall()[1]?.body))).toEqual({
      decision: 'CONFORME',
    });
  });

  it('drives the non-conformity CAPA workflow', async () => {
    await listNonConformities({ status: 'OUVERTE', pole: 'BIO' });
    expect(lastCall()[0]).toBe(
      'non-conformities?pole=BIO&status=OUVERTE&page=1&size=20',
    );
    await getNonConformity(8);
    expect(lastCall()[0]).toBe('non-conformities/8');
    await nonConformityActions(8);
    expect(lastCall()[0]).toBe('non-conformities/8/actions');

    await analyseNonConformity(8, 1, 'Cause racine', 'Impact limité');
    expect(lastCall()[0]).toBe('non-conformities/8/analysis');
    expect(JSON.parse(String(lastCall()[1]?.body))).toEqual({
      cause: 'Cause racine',
      impact: 'Impact limité',
    });

    await addCorrectiveAction(8, {
      type: 'CORRECTIVE',
      description: 'Reformer',
      responsible: 'qualite',
      dueDate: '2026-12-01',
    });
    expect(lastCall()[0]).toBe('non-conformities/8/actions');
    expect(lastCall()[1]?.method).toBe('POST');

    await completeCorrectiveAction(8, 2);
    expect(lastCall()[0]).toBe('non-conformities/8/actions/2/completion');
    await startNonConformityActions(8, 2);
    expect(lastCall()[0]).toBe('non-conformities/8/treatment');
    await requestNonConformityVerification(8, 3);
    expect(lastCall()[0]).toBe('non-conformities/8/verification-request');
    await verifyNonConformity(8, 4, false);
    expect(lastCall()[0]).toBe('non-conformities/8/verification');
    expect(JSON.parse(String(lastCall()[1]?.body))).toEqual({
      effective: false,
    });
  });
});

describe('stock adapter', () => {
  it('lists products, lots, movements and expiring stock', async () => {
    await listProducts({ q: 'acide', type: 'CHIMIQUE', belowMinimum: true });
    expect(lastCall()[0]).toBe(
      'stock-products?q=acide&type=CHIMIQUE&belowMinimum=true&page=1&size=20',
    );
    await getProduct(2);
    expect(lastCall()[0]).toBe('stock-products/2');
    await productLots(2);
    expect(lastCall()[0]).toBe('stock-products/2/lots');
    await productMovements(2);
    expect(lastCall()[0]).toBe('stock-products/2/movements?page=1&size=50');
    await expiringLots(60);
    expect(lastCall()[0]).toBe('stock-lots/expiring?withinDays=60');
  });

  it('posts receipts, consumptions and adjustments with idempotency keys', async () => {
    await receiveStock(2, {
      lotNumber: 'LOT-1',
      quantity: 5,
      receivedOn: '2026-11-10',
    });
    expect(lastCall()[0]).toBe('stock-products/2/receipts');
    expect(headersOf(lastCall()[1]).get('Idempotency-Key')).toBe(
      'idempotency-key',
    );
    expect(JSON.parse(String(lastCall()[1]?.body))).toMatchObject({
      lotNumber: 'LOT-1',
      quantity: 5,
    });

    await consumeStock(2, { quantity: 1, reason: 'Essai' });
    expect(lastCall()[0]).toBe('stock-products/2/consumptions');
    await adjustStock(2, { lotId: 4, delta: -1, reason: 'Casse' });
    expect(lastCall()[0]).toBe('stock-products/2/adjustments');
    expect(headersOf(lastCall()[1]).get('Idempotency-Key')).toBe(
      'idempotency-key',
    );
  });
});
