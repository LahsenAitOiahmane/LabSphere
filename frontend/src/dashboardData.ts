/**
 * Director dashboard (SCRUM-95): labelled demonstration dataset and selectors.
 *
 * No reporting/aggregation contract exists on the gateway yet, so the figures
 * below are deterministic fixtures. The interface labels them as fictitious;
 * never present them as laboratory KPIs. The selectors are pure, so replacing
 * `records` with an API adapter later does not change the page or its tests.
 */

export const DASHBOARD_POLES = [
  'Chimie',
  'Microscopie',
  'Spectroscopie',
  'Matériaux',
] as const;

export type DashboardPole = (typeof DASHBOARD_POLES)[number];
export type PoleFilter = DashboardPole | '';
export type DashboardPeriod = 3 | 6 | 12;
export type Light = 'green' | 'orange' | 'red';

export const DASHBOARD_PERIODS: DashboardPeriod[] = [3, 6, 12];

/** Twelve months ending with the fixture month, oldest first. */
export const DASHBOARD_MONTHS = [
  '2025-12',
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
] as const;

type PoleRecord = {
  equipment: { functional: number; maintenance: number; outOfService: number };
  preventive: number[];
  corrective: number[];
  /** Maintenance spend per month, in thousands of dirhams. */
  cost: number[];
  monthlyBudget: number;
  calibration: {
    conform: number;
    total: number;
    dueSoon: number;
    overdue: number;
  };
  stock: { belowMinimum: number; expiringSoon: number };
};

const records: Record<DashboardPole, PoleRecord> = {
  Chimie: {
    equipment: { functional: 38, maintenance: 4, outOfService: 2 },
    preventive: [3, 4, 3, 5, 4, 4, 3, 2, 5, 4, 4, 5],
    corrective: [2, 1, 3, 2, 1, 2, 1, 1, 4, 2, 1, 2],
    cost: [18, 14, 26, 21, 12, 19, 11, 9, 34, 20, 13, 17],
    monthlyBudget: 20,
    calibration: { conform: 34, total: 36, dueSoon: 3, overdue: 1 },
    stock: { belowMinimum: 3, expiringSoon: 4 },
  },
  Microscopie: {
    equipment: { functional: 21, maintenance: 2, outOfService: 1 },
    preventive: [2, 2, 2, 3, 2, 2, 2, 1, 3, 2, 3, 2],
    corrective: [1, 0, 1, 1, 0, 1, 2, 0, 1, 1, 0, 1],
    cost: [9, 4, 11, 8, 3, 10, 22, 2, 9, 8, 4, 7],
    monthlyBudget: 10,
    calibration: { conform: 19, total: 19, dueSoon: 1, overdue: 0 },
    stock: { belowMinimum: 0, expiringSoon: 1 },
  },
  Spectroscopie: {
    equipment: { functional: 27, maintenance: 3, outOfService: 2 },
    preventive: [2, 3, 3, 3, 3, 2, 3, 1, 4, 3, 3, 3],
    corrective: [1, 2, 1, 0, 2, 1, 1, 0, 2, 3, 1, 1],
    cost: [12, 19, 10, 5, 17, 9, 11, 3, 16, 27, 9, 10],
    monthlyBudget: 14,
    calibration: { conform: 22, total: 25, dueSoon: 2, overdue: 1 },
    stock: { belowMinimum: 1, expiringSoon: 2 },
  },
  Matériaux: {
    equipment: { functional: 18, maintenance: 1, outOfService: 1 },
    preventive: [1, 2, 1, 2, 2, 1, 2, 1, 2, 2, 2, 2],
    corrective: [0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0],
    cost: [3, 7, 2, 8, 3, 6, 2, 1, 7, 3, 6, 2],
    monthlyBudget: 6,
    calibration: { conform: 15, total: 16, dueSoon: 1, overdue: 0 },
    stock: { belowMinimum: 1, expiringSoon: 0 },
  },
};

export type DashboardPriority = {
  id: string;
  pole: DashboardPole;
  module: 'maintenance' | 'calibration' | 'stock';
  light: Exclude<Light, 'green'>;
  title: string;
  detail: string;
  reference: string;
  dueAt: string;
};

const priorityList: DashboardPriority[] = [
  {
    id: 'PRIO-DEMO-001',
    pole: 'Spectroscopie',
    module: 'calibration',
    light: 'red',
    title: 'Étalonnage dépassé — spectromètre RMN 300 MHz',
    detail:
      'Le contrôle annuel est dépassé de 6 jours ; les analyses restent suspendues.',
    reference: 'CAC-SPE-RMN-001',
    dueAt: '2026-11-05',
  },
  {
    id: 'PRIO-DEMO-002',
    pole: 'Chimie',
    module: 'maintenance',
    light: 'red',
    title: 'Panne ouverte depuis 9 jours — HPLC',
    detail:
      'Intervention corrective en attente d’une pompe ; aucun appareil de repli.',
    reference: 'CAC-CHI-HPLC-002',
    dueAt: '2026-11-02',
  },
  {
    id: 'PRIO-DEMO-003',
    pole: 'Chimie',
    module: 'stock',
    light: 'red',
    title: 'Trois consommables sous le seuil minimal',
    detail:
      'Acétonitrile, colonnes C18 et filtres seringue à réapprovisionner.',
    reference: 'Stock Chimie',
    dueAt: '2026-11-11',
  },
  {
    id: 'PRIO-DEMO-004',
    pole: 'Chimie',
    module: 'calibration',
    light: 'orange',
    title: 'Étalonnage à échéance dans 6 jours — balance analytique',
    detail: 'Prestataire à confirmer avant le 17 novembre 2026.',
    reference: 'CAC-CHI-BAL-004',
    dueAt: '2026-11-17',
  },
  {
    id: 'PRIO-DEMO-005',
    pole: 'Microscopie',
    module: 'maintenance',
    light: 'orange',
    title: 'Maintenance préventive planifiée — MEB',
    detail: 'Changement de filament prévu ; réserver une demi-journée d’arrêt.',
    reference: 'CAC-MIC-MEB-001',
    dueAt: '2026-11-20',
  },
  {
    id: 'PRIO-DEMO-006',
    pole: 'Matériaux',
    module: 'stock',
    light: 'orange',
    title: 'Lot proche de la péremption — résine d’enrobage',
    detail: 'Un lot expire dans 21 jours ; consommer en priorité (FEFO).',
    reference: 'Stock Matériaux',
    dueAt: '2026-12-02',
  },
];

const monthFormatter = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
const longMonthFormatter = new Intl.DateTimeFormat('fr-FR', {
  month: 'long',
  year: 'numeric',
});

function monthDate(month: string) {
  return new Date(`${month}-15T12:00:00`);
}

function selected(pole: PoleFilter): PoleRecord[] {
  return pole ? [records[pole]] : DASHBOARD_POLES.map((name) => records[name]);
}

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

function sumSeries(
  poles: PoleRecord[],
  key: 'preventive' | 'corrective' | 'cost',
) {
  return DASHBOARD_MONTHS.map((_, index) =>
    sum(poles.map((record) => record[key][index])),
  );
}

export type MonthlyActivity = {
  month: string;
  label: string;
  longLabel: string;
  preventive: number;
  corrective: number;
  cost: number;
};

export function monthlyActivity(
  pole: PoleFilter,
  period: DashboardPeriod,
): MonthlyActivity[] {
  const poles = selected(pole);
  const preventive = sumSeries(poles, 'preventive');
  const corrective = sumSeries(poles, 'corrective');
  const cost = sumSeries(poles, 'cost');
  return DASHBOARD_MONTHS.map((month, index) => ({
    month,
    label: monthFormatter.format(monthDate(month)).replace('.', ''),
    longLabel: longMonthFormatter.format(monthDate(month)),
    preventive: preventive[index],
    corrective: corrective[index],
    cost: cost[index],
  })).slice(-period);
}

export function monthlyBudget(pole: PoleFilter) {
  return sum(selected(pole).map((record) => record.monthlyBudget));
}

export type FleetStatus = {
  functional: number;
  maintenance: number;
  outOfService: number;
  total: number;
};

export function fleetStatus(pole: PoleFilter): FleetStatus {
  const poles = selected(pole);
  const functional = sum(poles.map((record) => record.equipment.functional));
  const maintenance = sum(poles.map((record) => record.equipment.maintenance));
  const outOfService = sum(
    poles.map((record) => record.equipment.outOfService),
  );
  return {
    functional,
    maintenance,
    outOfService,
    total: functional + maintenance + outOfService,
  };
}

export type CalibrationRow = {
  pole: DashboardPole;
  conform: number;
  total: number;
  rate: number;
};

export function calibrationByPole(): CalibrationRow[] {
  return DASHBOARD_POLES.map((pole) => {
    const { conform, total } = records[pole].calibration;
    return { pole, conform, total, rate: (conform / total) * 100 };
  });
}

export function priorities(pole: PoleFilter): DashboardPriority[] {
  return priorityList.filter((entry) => !pole || entry.pole === pole);
}

export type DashboardKpis = {
  availability: { rate: number; functional: number; total: number };
  calibration: { rate: number; dueSoon: number; overdue: number };
  stock: { belowMinimum: number; expiringSoon: number };
  cost: { spent: number; budget: number; ratio: number };
  interventions: {
    preventive: number;
    corrective: number;
    /** Corrective count minus the previous equal period; null when unknown. */
    correctiveDelta: number | null;
  };
};

export function dashboardKpis(
  pole: PoleFilter,
  period: DashboardPeriod,
): DashboardKpis {
  const poles = selected(pole);
  const fleet = fleetStatus(pole);
  const activity = monthlyActivity(pole, period);
  const corrective = sum(activity.map((entry) => entry.corrective));
  const allCorrective = sumSeries(poles, 'corrective');
  const previous =
    period * 2 <= DASHBOARD_MONTHS.length
      ? sum(allCorrective.slice(-period * 2, -period))
      : null;
  const conform = sum(poles.map((record) => record.calibration.conform));
  const calibrated = sum(poles.map((record) => record.calibration.total));
  const spent = sum(activity.map((entry) => entry.cost));
  const budget = monthlyBudget(pole) * period;
  return {
    availability: {
      rate: (fleet.functional / fleet.total) * 100,
      functional: fleet.functional,
      total: fleet.total,
    },
    calibration: {
      rate: (conform / calibrated) * 100,
      dueSoon: sum(poles.map((record) => record.calibration.dueSoon)),
      overdue: sum(poles.map((record) => record.calibration.overdue)),
    },
    stock: {
      belowMinimum: sum(poles.map((record) => record.stock.belowMinimum)),
      expiringSoon: sum(poles.map((record) => record.stock.expiringSoon)),
    },
    cost: { spent, budget, ratio: (spent / budget) * 100 },
    interventions: {
      preventive: sum(activity.map((entry) => entry.preventive)),
      corrective,
      correctiveDelta: previous === null ? null : corrective - previous,
    },
  };
}

/** Unified traffic-light rules of the specification (vert / orange / rouge). */
export const lights = {
  availability: (rate: number): Light =>
    rate >= 90 ? 'green' : rate >= 80 ? 'orange' : 'red',
  calibration: (overdue: number, dueSoon: number): Light =>
    overdue > 0 ? 'red' : dueSoon > 0 ? 'orange' : 'green',
  stock: (belowMinimum: number, expiringSoon: number): Light =>
    belowMinimum > 0 ? 'red' : expiringSoon > 0 ? 'orange' : 'green',
  cost: (ratio: number): Light =>
    ratio > 100 ? 'red' : ratio > 90 ? 'orange' : 'green',
};
