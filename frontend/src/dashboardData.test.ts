import { describe, expect, it } from 'vitest';
import {
  calibrationByPole,
  dashboardKpis,
  fleetStatus,
  lights,
  monthlyActivity,
  monthlyBudget,
  priorities,
} from './dashboardData';

describe('dashboard selectors', () => {
  it('aggregates the fleet across poles or for one pole', () => {
    expect(fleetStatus('')).toEqual({
      functional: 104,
      maintenance: 10,
      outOfService: 6,
      total: 120,
    });
    expect(fleetStatus('Matériaux').total).toBe(20);
  });

  it('returns the most recent months, oldest first', () => {
    const months = monthlyActivity('', 3);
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
      cost: 36,
    });
    expect(monthlyActivity('Chimie', 12)).toHaveLength(12);
  });

  it('derives KPIs and compares with the previous equal period', () => {
    const kpis = dashboardKpis('', 6);
    expect(kpis.availability.rate).toBeCloseTo(86.67, 1);
    expect(kpis.calibration).toMatchObject({ dueSoon: 7, overdue: 2 });
    expect(kpis.stock).toEqual({ belowMinimum: 5, expiringSoon: 7 });
    expect(kpis.cost.budget).toBe(monthlyBudget('') * 6);
    expect(kpis.interventions.correctiveDelta).toBe(
      kpis.interventions.corrective -
        monthlyActivity('', 12)
          .slice(0, 6)
          .reduce((total, entry) => total + entry.corrective, 0),
    );
    expect(dashboardKpis('', 12).interventions.correctiveDelta).toBeNull();
  });

  it('lists calibration conformity for every pole', () => {
    const rows = calibrationByPole();
    expect(rows).toHaveLength(4);
    expect(rows.find((row) => row.pole === 'Microscopie')?.rate).toBe(100);
  });

  it('filters priorities by pole', () => {
    expect(priorities('')).toHaveLength(6);
    expect(priorities('Chimie').every((entry) => entry.pole === 'Chimie')).toBe(
      true,
    );
  });

  it('applies the unified traffic-light rules', () => {
    expect(lights.availability(95)).toBe('green');
    expect(lights.availability(85)).toBe('orange');
    expect(lights.availability(70)).toBe('red');
    expect(lights.calibration(1, 0)).toBe('red');
    expect(lights.calibration(0, 2)).toBe('orange');
    expect(lights.calibration(0, 0)).toBe('green');
    expect(lights.stock(1, 0)).toBe('red');
    expect(lights.stock(0, 1)).toBe('orange');
    expect(lights.stock(0, 0)).toBe('green');
    expect(lights.cost(101)).toBe('red');
    expect(lights.cost(95)).toBe('orange');
    expect(lights.cost(60)).toBe('green');
  });
});
