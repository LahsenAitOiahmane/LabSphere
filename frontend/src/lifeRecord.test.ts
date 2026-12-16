import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listCalibrations, listNonConformities } from './calibrationApi';
import { api } from './equipmentApi';
import {
  buildTimeline,
  lifeRecordUrl,
  lifeStats,
  loadLifeRecord,
  timeOf,
} from './lifeRecord';
import { demoLifeRecord } from './lifeRecordDemo';
import { listInterventions } from './maintenanceApi';

vi.mock('./equipmentApi', async (original) => ({
  ...(await original<typeof import('./equipmentApi')>()),
  api: vi.fn(),
}));
vi.mock('./maintenanceApi', async (original) => ({
  ...(await original<typeof import('./maintenanceApi')>()),
  listInterventions: vi.fn(),
}));
vi.mock('./calibrationApi', async (original) => ({
  ...(await original<typeof import('./calibrationApi')>()),
  listCalibrations: vi.fn(),
  listNonConformities: vi.fn(),
}));

const demo = demoLifeRecord(1);
const now = new Date('2026-11-11T10:00:00Z');

function page<T>(items: T[], total = items.length) {
  return { items, total, page: 1, size: 100 };
}

describe('buildTimeline', () => {
  it('orders every event of the appliance chronologically', () => {
    const events = buildTimeline(demo);
    expect(events).toHaveLength(19);
    expect(events[0]).toMatchObject({ id: 'acquisition', kind: 'identity' });
    expect(events[1].title).toBe('Mise en service');
    const times = events.map((event) => timeOf(event.at));
    expect(times).toEqual([...times].sort((left, right) => left - right));
    expect(events.at(-1)?.reference).toBe('INT-DEMO-010');
  });

  it('pairs a failure with its return to service and keeps the evidence', () => {
    const events = buildTimeline(demo);
    const failure = events.find((event) => event.id === 'intervention-6');
    expect(failure).toMatchObject({
      title: 'Panne déclarée',
      badge: 'Validée',
      tone: 'success',
    });
    expect(failure?.facts).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Coût : 4\s200 MAD$/),
        'Indisponibilité : 52 h',
      ]),
    );
    expect(events.find((event) => event.id === 'return-6')?.title).toBe(
      'Remise en service',
    );
    expect(events.find((event) => event.id === 'calibration-2')).toMatchObject({
      badge: 'Non conforme',
      tone: 'danger',
    });
    expect(events.find((event) => event.id === 'nc-closed-1')?.badge).toBe(
      'Clôturée',
    );
  });

  it('flags an unresolved failure and skips missing or invalid dates', () => {
    const events = buildTimeline({
      ...demo,
      equipment: {
        ...demo.equipment,
        acquisitionDate: null,
        commissionedOn: 'pas-une-date',
        location: null,
        technicalOwner: null,
      },
      interventions: [
        {
          ...demo.interventions[5],
          status: 'EN_COURS',
          failureAt: null,
          startedAt: null,
          returnedToServiceAt: null,
          actionTaken: null,
          technician: null,
          cost: null,
          downtimeHours: null,
        },
      ],
      calibrations: [
        {
          ...demo.calibrations[0],
          conformity: 'NON_EVALUE',
          decidedBy: null,
          nextDate: null,
          certificateDocumentId: 12,
        },
      ],
      nonConformities: [
        {
          ...demo.nonConformities[0],
          gravity: 'CRITIQUE',
          cause: null,
          closedAt: null,
        },
      ],
    });
    expect(events.map((event) => event.id)).toEqual([
      'intervention-6',
      'calibration-1',
      'nc-1',
    ]);
    expect(events[0]).toMatchObject({ badge: 'En cours', tone: 'danger' });
    expect(events[0].facts).toEqual([]);
    expect(events[1].facts).toContain('Certificat n° 12');
    expect(events[2].badge).toBe('Gravité critique');
  });
});

describe('buildTimeline with real service payloads', () => {
  it('never shows a raw account identifier and keeps a resolved failure calm', () => {
    const subject = '8d704ab4-ccbf-41c6-bdae-48f64ba954d9';
    const events = buildTimeline({
      ...demo,
      interventions: [
        {
          ...demo.interventions[5],
          status: 'RESOLUE',
          technician: subject,
          returnedToServiceAt: null,
        },
      ],
      calibrations: [{ ...demo.calibrations[0], operator: subject }],
      nonConformities: [
        { ...demo.nonConformities[0], openedBy: subject, closedBy: subject },
      ],
    });
    expect(JSON.stringify(events)).not.toContain(subject);
    expect(events.find((event) => event.id === 'intervention-6')).toMatchObject(
      { badge: 'Résolue', tone: 'info' },
    );
  });
});

describe('lifeStats', () => {
  it('computes cost, downtime, MTTR, MTBF and the calibration light', () => {
    const stats = lifeStats(demo, now);
    expect(stats).toMatchObject({
      interventions: 10,
      corrective: 2,
      totalCost: 6350,
      downtimeHours: 72,
      mttrHours: 36,
      nextCalibrationDue: '2026-12-04',
      dueLight: 'orange',
      openIntervention: null,
      openNonConformities: 0,
    });
    expect(stats.mtbfDays).toBeGreaterThan(1500);
    expect(stats.lastCalibration?.code).toBe('ETA-DEMO-003');
    expect(lifeStats(demo, new Date('2027-01-01')).dueLight).toBe('red');
    expect(lifeStats(demo, new Date('2026-06-01')).dueLight).toBe('green');
  });

  it('stays honest when nothing can be measured', () => {
    const stats = lifeStats(
      {
        ...demo,
        equipment: { ...demo.equipment, commissionedOn: null },
        interventions: [
          { ...demo.interventions[5], status: 'ANNULEE' },
          {
            ...demo.interventions[8],
            status: 'DECLAREE',
            downtimeHours: null,
            cost: null,
          },
        ],
        calibrations: [],
        nonConformities: [{ ...demo.nonConformities[0], status: 'EN_ANALYSE' }],
      },
      now,
    );
    expect(stats).toMatchObject({
      interventions: 1,
      corrective: 1,
      totalCost: 0,
      mttrHours: null,
      mtbfDays: null,
      lastCalibration: null,
      dueLight: 'none',
      openNonConformities: 1,
    });
    expect(stats.openIntervention?.code).toBe('INT-DEMO-009');
  });
});

describe('loadLifeRecord', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api).mockResolvedValue(demo.equipment);
    vi.mocked(listInterventions).mockResolvedValue(page(demo.interventions));
    vi.mocked(listCalibrations).mockResolvedValue(page(demo.calibrations));
    vi.mocked(listNonConformities).mockResolvedValue(
      page(demo.nonConformities),
    );
  });

  it('reads the equipment and its three histories by equipment id', async () => {
    const record = await loadLifeRecord(7);
    expect(api).toHaveBeenCalledWith('equipments/7', { signal: undefined });
    expect(listInterventions).toHaveBeenCalledWith(
      { page: 1, equipmentId: 7, size: 100 },
      undefined,
    );
    expect(record.interventions).toHaveLength(10);
    expect(record.unavailable).toEqual([]);
    expect(record.truncated).toBe(false);
  });

  it('keeps the identity when a secondary source is refused or truncated', async () => {
    vi.mocked(listCalibrations).mockRejectedValue(new Error('403'));
    vi.mocked(listNonConformities).mockRejectedValue(new Error('503'));
    vi.mocked(listInterventions).mockResolvedValue(
      page(demo.interventions, 240),
    );
    const record = await loadLifeRecord(1);
    expect(record.unavailable).toEqual([
      'maintenance',
      'calibration',
      'quality',
    ]);
    expect(record.calibrations).toEqual([]);
    expect(record.truncated).toBe(false);
  });

  it('reports maintenance as unavailable and fails without the equipment', async () => {
    vi.mocked(listInterventions).mockRejectedValue(new Error('down'));
    expect((await loadLifeRecord(1)).unavailable).toEqual(['maintenance']);
    vi.mocked(api).mockRejectedValue(new Error('Ressource introuvable.'));
    await expect(loadLifeRecord(1)).rejects.toThrow('Ressource introuvable.');
  });

  it('propagates cancellation instead of hiding it', async () => {
    vi.mocked(listCalibrations).mockRejectedValue(
      new DOMException('Aborted', 'AbortError'),
    );
    await expect(loadLifeRecord(1)).rejects.toMatchObject({
      name: 'AbortError',
    });
  });
});

describe('lifeRecordUrl', () => {
  it('builds the direct address encoded in the QR label', () => {
    expect(lifeRecordUrl(42, 'https://labsphere.example')).toBe(
      'https://labsphere.example/?module=equipment&fiche=42',
    );
  });
});
