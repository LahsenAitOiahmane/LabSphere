import { describe, expect, it } from 'vitest';
import {
  calibrationByPole,
  dashboardCsv,
  dashboardKpis,
  demoDashboard,
  emptyRecord,
  fleetStatus,
  lastTwelveMonths,
  lights,
  monthlyActivity,
  monthlyBudget,
  priorities,
  type DashboardData,
} from './dashboardData';

const demo = demoDashboard();

describe('dashboard selectors on the demo dataset', () => {
  it('aggregates the fleet across poles or for one pole', () => {
    expect(fleetStatus(demo, '')).toEqual({
      functional: 104,
      maintenance: 10,
      outOfService: 6,
      total: 120,
    });
    expect(fleetStatus(demo, 'Matériaux').total).toBe(20);
    expect(fleetStatus(demo, 'Inconnu').total).toBe(0);
  });

  it('returns the most recent months, oldest first', () => {
    const months = monthlyActivity(demo, '', 3);
    expect(months.map((entry) => entry.month)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
    ]);
    expect(months[2]).toMatchObject({
      label: 'nov',
      longLabel: 'novembre 2026',
      preventive: 12,
      corrective: 4,
      cost: 36000,
    });
    expect(monthlyActivity(demo, 'Chimie', 12)).toHaveLength(12);
  });

  it('derives KPIs and compares with the previous equal period', () => {
    const kpis = dashboardKpis(demo, '', 6);
    expect(kpis.availability.rate).toBeCloseTo(86.67, 1);
    expect(kpis.calibration).toMatchObject({ dueSoon: 7, overdue: 2 });
    expect(kpis.stock).toEqual({
      belowMinimum: 5,
      expiringSoon: 7,
      global: false,
    });
    expect(kpis.cost.budget).toBe(monthlyBudget(demo, '')! * 6);
    expect(kpis.interventions.correctiveDelta).toBe(
      kpis.interventions.corrective -
        monthlyActivity(demo, '', 12)
          .slice(0, 6)
          .reduce((total, entry) => total + entry.corrective, 0),
    );
    expect(
      dashboardKpis(demo, '', 12).interventions.correctiveDelta,
    ).toBeNull();
  });

  it('lists calibration conformity for every pole', () => {
    const rows = calibrationByPole(demo);
    expect(rows).toHaveLength(4);
    expect(rows.find((row) => row.code === 'Microscopie')?.rate).toBe(100);
  });

  it('filters priorities by pole', () => {
    expect(priorities(demo, '')).toHaveLength(6);
    expect(
      priorities(demo, 'Chimie').every((entry) => entry.pole === 'Chimie'),
    ).toBe(true);
  });
});

describe('dashboard selectors on live-shaped data', () => {
  const months = lastTwelveMonths(new Date(2026, 10, 11));
  const live: DashboardData = {
    source: 'live',
    months,
    poles: [
      { code: 'CHIM', name: 'Chimie' },
      { code: 'PHY', name: 'Physique' },
    ],
    records: { CHIM: emptyRecord(12) },
    globalStock: { belowMinimum: 2, expiringSoon: 1 },
    priorities: [
      {
        id: 'p1',
        pole: null,
        module: 'stock',
        light: 'red',
        title: 'Stock',
        detail: '',
        reference: 'R',
        dueAt: null,
      },
    ],
    unavailable: [],
    truncated: false,
  };

  it('never invents a rate, a budget or a missing pole', () => {
    const kpis = dashboardKpis(live, '', 6);
    expect(kpis.availability.rate).toBeNull();
    expect(kpis.calibration.rate).toBeNull();
    expect(kpis.cost).toEqual({ spent: 0, budget: null, ratio: null });
    expect(kpis.stock).toEqual({
      belowMinimum: 2,
      expiringSoon: 1,
      global: true,
    });
    expect(monthlyBudget(live, '')).toBeNull();
    expect(monthlyBudget(live, 'INCONNU')).toBeNull();
    expect(calibrationByPole(live)[1]).toMatchObject({
      code: 'PHY',
      rate: null,
    });
  });

  it('keeps laboratory-wide priorities visible for every pole', () => {
    expect(priorities(live, 'PHY')).toHaveLength(1);
  });

  it('builds twelve calendar months across a year boundary', () => {
    expect(lastTwelveMonths(new Date(2026, 1, 3))).toEqual([
      '2025-03',
      '2025-04',
      '2025-05',
      '2025-06',
      '2025-07',
      '2025-08',
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });
});

describe('traffic-light rules', () => {
  it('applies the unified rules and reports what cannot be evaluated', () => {
    expect(lights.availability(95)).toBe('green');
    expect(lights.availability(85)).toBe('orange');
    expect(lights.availability(70)).toBe('red');
    expect(lights.availability(null)).toBe('none');
    expect(lights.calibration(1, 0)).toBe('red');
    expect(lights.calibration(0, 2)).toBe('orange');
    expect(lights.calibration(0, 0)).toBe('green');
    expect(lights.stock(1, 0)).toBe('red');
    expect(lights.stock(0, 1)).toBe('orange');
    expect(lights.stock(0, 0)).toBe('green');
    expect(lights.cost(101)).toBe('red');
    expect(lights.cost(95)).toBe('orange');
    expect(lights.cost(60)).toBe('green');
    expect(lights.cost(null)).toBe('none');
  });
});

describe('dashboardCsv', () => {
  const now = new Date(2026, 10, 11, 9, 30);

  it('exports what the dashboard shows, ready for a French spreadsheet', () => {
    const csv = dashboardCsv(demo, '', 6, now);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('LabSphere — tableau de bord');
    expect(lines).toContain('Période;6 derniers mois');
    expect(lines).toContain('Périmètre;Tous les pôles');
    expect(lines).toContain('Source;Jeu de démonstration fictif');
    expect(lines).toContain('Indicateur;Valeur;Détail;Feu');
    expect(lines).toContain(
      'Disponibilité du parc (%);86,7;104 fonctionnel(s) sur 120;Orange',
    );
    expect(lines).toContain('Mois;Préventives;Correctives;Coût (MAD)');
    expect(lines).toContain('novembre 2026;12;4;36000');
    expect(
      lines.filter((line) => line.includes(';Rouge;')).length,
    ).toBeGreaterThan(0);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('quotes text that contains separators and keeps unknown values empty', () => {
    const csv = dashboardCsv(
      {
        ...demo,
        source: 'live',
        poles: [{ code: 'CHIM', name: 'Chimie' }],
        records: { CHIM: emptyRecord(12) },
        globalStock: null,
        priorities: [
          {
            id: 'x',
            pole: null,
            module: 'stock',
            light: 'orange',
            title: 'Lot "A"; à surveiller',
            detail: 'ligne 1\nligne 2',
            reference: 'LOT-A',
            dueAt: null,
          },
        ],
      },
      'CHIM',
      3,
      now,
    );
    expect(csv).toContain('Périmètre;Pôle Chimie');
    expect(csv).toContain('Source;Données en direct (API LabSphere)');
    expect(csv).toContain('Disponibilité du parc (%);;0 fonctionnel(s) sur 0;');
    expect(csv).toContain('Coût de maintenance (MAD);0;Aucun budget défini;');
    expect(csv).toContain(
      '"Lot ""A""; à surveiller";Orange;LOT-A;Tous pôles;;"ligne 1\nligne 2"',
    );
  });
});
