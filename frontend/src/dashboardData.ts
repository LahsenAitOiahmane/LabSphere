import { locale, t } from './i18n'; /**
 * Director dashboard (SCRUM-95): data model, pure selectors and the labelled
 * demonstration dataset.
 *
 * The same `DashboardData` shape is produced by the live loader
 * (`dashboardApi.ts`, real gateway calls) and by `demoDashboard()` (fixtures
 * shown only with the explicit `demo=true` flag and a « maquette » banner).
 * Selectors never invent a value: an indicator that cannot be computed is
 * `null` and the interface says so.
 */

export type DashboardPeriod = 3 | 6 | 12;
export type Light = 'green' | 'orange' | 'red' | 'none';
/** Pole code, or an empty string for every pole. */
export type PoleFilter = string;

export const DASHBOARD_PERIODS: DashboardPeriod[] = [3, 6, 12];

export type PoleRecord = {
  equipment: { functional: number; maintenance: number; outOfService: number };
  /** One value per month of `DashboardData.months`. */
  preventive: number[];
  corrective: number[];
  /** Maintenance spend per month, in dirhams. */
  cost: number[];
  /** Null when no budget is defined (there is no budget contract yet). */
  monthlyBudget: number | null;
  calibration: {
    conform: number;
    total: number;
    dueSoon: number;
    overdue: number;
  };
  stock: { belowMinimum: number; expiringSoon: number };
};

export type DashboardPriority = {
  id: string;
  /** Pole code, or null for a laboratory-wide item such as stock. */
  pole: string | null;
  module: 'maintenance' | 'calibration' | 'stock';
  light: 'orange' | 'red';
  title: string;
  detail: string;
  reference: string;
  dueAt: string | null;
};

export type DashboardSource =
  'équipements' | 'maintenance' | 'étalonnages' | 'stocks';

export type DashboardData = {
  source: 'demo' | 'live';
  /** Twelve `YYYY-MM` months ending with the current one, oldest first. */
  months: string[];
  poles: Array<{ code: string; name: string }>;
  records: Record<string, PoleRecord>;
  /** Stock is not attached to a pole in the live contract. */
  globalStock: { belowMinimum: number; expiringSoon: number } | null;
  priorities: DashboardPriority[];
  unavailable: DashboardSource[];
  truncated: boolean;
};

export function emptyRecord(months: number): PoleRecord {
  return {
    equipment: { functional: 0, maintenance: 0, outOfService: 0 },
    preventive: Array.from({ length: months }, () => 0),
    corrective: Array.from({ length: months }, () => 0),
    cost: Array.from({ length: months }, () => 0),
    monthlyBudget: null,
    calibration: { conform: 0, total: 0, dueSoon: 0, overdue: 0 },
    stock: { belowMinimum: 0, expiringSoon: 0 },
  };
}

/** The twelve months ending with `now`, as `YYYY-MM`, oldest first. */
export function lastTwelveMonths(now: Date): string[] {
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  });
}

const monthFormatter = new Intl.DateTimeFormat(locale(), { month: 'short' });
const longMonthFormatter = new Intl.DateTimeFormat(locale(), {
  month: 'long',
  year: 'numeric',
});

function monthDate(month: string) {
  return new Date(`${month}-15T12:00:00`);
}

function selected(data: DashboardData, pole: PoleFilter): PoleRecord[] {
  if (pole) return data.records[pole] ? [data.records[pole]] : [];
  return data.poles.map(
    ({ code }) => data.records[code] ?? emptyRecord(data.months.length),
  );
}

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

function sumSeries(
  data: DashboardData,
  poles: PoleRecord[],
  key: 'preventive' | 'corrective' | 'cost',
) {
  return data.months.map((_, index) =>
    sum(poles.map((record) => record[key][index] ?? 0)),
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
  data: DashboardData,
  pole: PoleFilter,
  period: DashboardPeriod,
): MonthlyActivity[] {
  const poles = selected(data, pole);
  const preventive = sumSeries(data, poles, 'preventive');
  const corrective = sumSeries(data, poles, 'corrective');
  const cost = sumSeries(data, poles, 'cost');
  return data.months
    .map((month, index) => ({
      month,
      label: monthFormatter.format(monthDate(month)).replace('.', ''),
      longLabel: longMonthFormatter.format(monthDate(month)),
      preventive: preventive[index],
      corrective: corrective[index],
      cost: cost[index],
    }))
    .slice(-period);
}

/** Monthly budget of the selection; null as soon as one pole has none. */
export function monthlyBudget(data: DashboardData, pole: PoleFilter) {
  const poles = selected(data, pole);
  if (
    poles.length === 0 ||
    poles.some((record) => record.monthlyBudget === null)
  )
    return null;
  return sum(poles.map((record) => record.monthlyBudget ?? 0));
}

export type FleetStatus = {
  functional: number;
  maintenance: number;
  outOfService: number;
  total: number;
};

export function fleetStatus(
  data: DashboardData,
  pole: PoleFilter,
): FleetStatus {
  const poles = selected(data, pole);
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
  code: string;
  name: string;
  conform: number;
  total: number;
  /** Null when no calibration has been decided for the pole. */
  rate: number | null;
};

export function calibrationByPole(data: DashboardData): CalibrationRow[] {
  return data.poles.map(({ code, name }) => {
    const { conform, total } =
      data.records[code]?.calibration ?? emptyRecord(0).calibration;
    return {
      code,
      name,
      conform,
      total,
      rate: total > 0 ? (conform / total) * 100 : null,
    };
  });
}

export function priorities(
  data: DashboardData,
  pole: PoleFilter,
): DashboardPriority[] {
  return data.priorities.filter(
    (entry) => !pole || entry.pole === pole || entry.pole === null,
  );
}

export type DashboardKpis = {
  availability: { rate: number | null; functional: number; total: number };
  calibration: { rate: number | null; dueSoon: number; overdue: number };
  stock: { belowMinimum: number; expiringSoon: number; global: boolean };
  cost: { spent: number; budget: number | null; ratio: number | null };
  interventions: {
    preventive: number;
    corrective: number;
    /** Corrective count minus the previous equal period; null when unknown. */
    correctiveDelta: number | null;
  };
};

export function dashboardKpis(
  data: DashboardData,
  pole: PoleFilter,
  period: DashboardPeriod,
): DashboardKpis {
  const poles = selected(data, pole);
  const fleet = fleetStatus(data, pole);
  const activity = monthlyActivity(data, pole, period);
  const corrective = sum(activity.map((entry) => entry.corrective));
  const allCorrective = sumSeries(data, poles, 'corrective');
  const previous =
    period * 2 <= data.months.length
      ? sum(allCorrective.slice(-period * 2, -period))
      : null;
  const conform = sum(poles.map((record) => record.calibration.conform));
  const calibrated = sum(poles.map((record) => record.calibration.total));
  const spent = sum(activity.map((entry) => entry.cost));
  const monthly = monthlyBudget(data, pole);
  const budget = monthly === null ? null : monthly * period;
  return {
    availability: {
      rate: fleet.total > 0 ? (fleet.functional / fleet.total) * 100 : null,
      functional: fleet.functional,
      total: fleet.total,
    },
    calibration: {
      rate: calibrated > 0 ? (conform / calibrated) * 100 : null,
      dueSoon: sum(poles.map((record) => record.calibration.dueSoon)),
      overdue: sum(poles.map((record) => record.calibration.overdue)),
    },
    stock: data.globalStock
      ? { ...data.globalStock, global: true }
      : {
          belowMinimum: sum(poles.map((record) => record.stock.belowMinimum)),
          expiringSoon: sum(poles.map((record) => record.stock.expiringSoon)),
          global: false,
        },
    cost: {
      spent,
      budget,
      ratio: budget !== null && budget > 0 ? (spent / budget) * 100 : null,
    },
    interventions: {
      preventive: sum(activity.map((entry) => entry.preventive)),
      corrective,
      correctiveDelta: previous === null ? null : corrective - previous,
    },
  };
}

/** Unified traffic-light rules of the specification (vert / orange / rouge). */
export const lights = {
  availability: (rate: number | null): Light =>
    rate === null
      ? 'none'
      : rate >= 90
        ? 'green'
        : rate >= 80
          ? 'orange'
          : 'red',
  calibration: (overdue: number, dueSoon: number): Light =>
    overdue > 0 ? 'red' : dueSoon > 0 ? 'orange' : 'green',
  stock: (belowMinimum: number, expiringSoon: number): Light =>
    belowMinimum > 0 ? 'red' : expiringSoon > 0 ? 'orange' : 'green',
  cost: (ratio: number | null): Light =>
    ratio === null
      ? 'none'
      : ratio > 100
        ? 'red'
        : ratio > 90
          ? 'orange'
          : 'green',
};

/* ------------------------------------------------------------- demo data */

const DEMO_MONTHS = lastTwelveMonths(new Date(2026, 10, 11));

function demoRecord(
  equipment: [number, number, number],
  preventive: number[],
  corrective: number[],
  costInThousands: number[],
  budgetInThousands: number,
  calibration: [number, number, number, number],
  stock: [number, number],
): PoleRecord {
  return {
    equipment: {
      functional: equipment[0],
      maintenance: equipment[1],
      outOfService: equipment[2],
    },
    preventive,
    corrective,
    cost: costInThousands.map((value) => value * 1000),
    monthlyBudget: budgetInThousands * 1000,
    calibration: {
      conform: calibration[0],
      total: calibration[1],
      dueSoon: calibration[2],
      overdue: calibration[3],
    },
    stock: { belowMinimum: stock[0], expiringSoon: stock[1] },
  };
}

const demoRecords: Record<string, PoleRecord> = {
  Chimie: demoRecord(
    [38, 4, 2],
    [3, 4, 3, 5, 4, 4, 3, 2, 5, 4, 4, 5],
    [2, 1, 3, 2, 1, 2, 1, 1, 4, 2, 1, 2],
    [18, 14, 26, 21, 12, 19, 11, 9, 34, 20, 13, 17],
    20,
    [34, 36, 3, 1],
    [3, 4],
  ),
  Microscopie: demoRecord(
    [21, 2, 1],
    [2, 2, 2, 3, 2, 2, 2, 1, 3, 2, 3, 2],
    [1, 0, 1, 1, 0, 1, 2, 0, 1, 1, 0, 1],
    [9, 4, 11, 8, 3, 10, 22, 2, 9, 8, 4, 7],
    10,
    [19, 19, 1, 0],
    [0, 1],
  ),
  Spectroscopie: demoRecord(
    [27, 3, 2],
    [2, 3, 3, 3, 3, 2, 3, 1, 4, 3, 3, 3],
    [1, 2, 1, 0, 2, 1, 1, 0, 2, 3, 1, 1],
    [12, 19, 10, 5, 17, 9, 11, 3, 16, 27, 9, 10],
    14,
    [22, 25, 2, 1],
    [1, 2],
  ),
  Matériaux: demoRecord(
    [18, 1, 1],
    [1, 2, 1, 2, 2, 1, 2, 1, 2, 2, 2, 2],
    [0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0],
    [3, 7, 2, 8, 3, 6, 2, 1, 7, 3, 6, 2],
    6,
    [15, 16, 1, 0],
    [1, 0],
  ),
};

const demoPriorities: DashboardPriority[] = [
  {
    id: 'PRIO-DEMO-001',
    pole: t('Spectroscopie'),
    module: 'calibration',
    light: 'red',
    title: t('Étalonnage dépassé — spectromètre RMN 300 MHz'),
    detail: t(
      'Le contrôle annuel est dépassé de 6 jours ; les analyses restent suspendues.',
    ),
    reference: 'CAC-SPE-RMN-001',
    dueAt: '2026-11-05',
  },
  {
    id: 'PRIO-DEMO-002',
    pole: t('Chimie'),
    module: 'maintenance',
    light: 'red',
    title: t('Panne ouverte depuis 9 jours — HPLC'),
    detail: t(
      'Intervention corrective en attente d’une pompe ; aucun appareil de repli.',
    ),
    reference: 'CAC-CHI-HPLC-002',
    dueAt: '2026-11-02',
  },
  {
    id: 'PRIO-DEMO-003',
    pole: t('Chimie'),
    module: 'stock',
    light: 'red',
    title: t('Trois consommables sous le seuil minimal'),
    detail: t(
      'Acétonitrile, colonnes C18 et filtres seringue à réapprovisionner.',
    ),
    reference: t('Stock Chimie'),
    dueAt: '2026-11-11',
  },
  {
    id: 'PRIO-DEMO-004',
    pole: t('Chimie'),
    module: 'calibration',
    light: 'orange',
    title: t('Étalonnage à échéance dans 6 jours — balance analytique'),
    detail: t('Prestataire à confirmer avant le 17 novembre 2026.'),
    reference: 'CAC-CHI-BAL-004',
    dueAt: '2026-11-17',
  },
  {
    id: 'PRIO-DEMO-005',
    pole: t('Microscopie'),
    module: 'maintenance',
    light: 'orange',
    title: t('Maintenance préventive planifiée — MEB'),
    detail: t(
      'Changement de filament prévu ; réserver une demi-journée d’arrêt.',
    ),
    reference: 'CAC-MIC-MEB-001',
    dueAt: '2026-11-20',
  },
  {
    id: 'PRIO-DEMO-006',
    pole: t('Matériaux'),
    module: 'stock',
    light: 'orange',
    title: t('Lot proche de la péremption — résine d’enrobage'),
    detail: t('Un lot expire dans 21 jours ; consommer en priorité (FEFO).'),
    reference: t('Stock Matériaux'),
    dueAt: '2026-12-02',
  },
];

/** Fictitious dataset frozen on 11 November 2026; never laboratory KPIs. */
export function demoDashboard(): DashboardData {
  return {
    source: 'demo',
    months: DEMO_MONTHS,
    poles: Object.keys(demoRecords).map((name) => ({ code: name, name })),
    records: demoRecords,
    globalStock: null,
    priorities: demoPriorities,
    unavailable: [],
    truncated: false,
  };
}

/* ------------------------------------------------------------ CSV export */

const LIGHT_LABELS: Record<Light, string> = {
  green: t('Vert'),
  orange: t('Orange'),
  red: t('Rouge'),
  none: t('Non évaluable'),
};

/** French spreadsheet conventions: semicolon separator, comma decimals. */
function csvCell(value: string | number | null) {
  if (value === null) return '';
  const text =
    typeof value === 'number'
      ? String(Math.round(value * 10) / 10).replace('.', ',')
      : value;
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function csvRow(values: Array<string | number | null>) {
  return values.map(csvCell).join(';');
}

/**
 * The dashboard as it is displayed, for a spreadsheet: indicators with their
 * traffic light, monthly activity and open priorities. The Byte Order Mark
 * makes Excel read the accents correctly.
 */
export function dashboardCsv(
  data: DashboardData,
  pole: PoleFilter,
  period: DashboardPeriod,
  now: Date,
): string {
  const kpis = dashboardKpis(data, pole, period);
  const activity = monthlyActivity(data, pole, period);
  const scope = data.poles.find((entry) => entry.code === pole)?.name;
  const rows = [
    csvRow([t('LabSphere — tableau de bord')]),
    csvRow([t('Exporté le'), now.toLocaleString(locale())]),
    csvRow([t('Période'), `${period} derniers mois`]),
    csvRow([
      t('Périmètre'),
      scope ? t('Pôle {scope}', { scope: scope }) : t('Tous les pôles'),
    ]),
    csvRow([
      t('Source'),
      data.source === 'demo'
        ? t('Jeu de démonstration fictif')
        : t('Données en direct (API LabSphere)'),
    ]),
    '',
    csvRow([t('Indicateur'), t('Valeur'), t('Détail'), t('Feu')]),
    csvRow([
      t('Disponibilité du parc (%)'),
      kpis.availability.rate,
      t('{functional} fonctionnel(s) sur {total}', {
        functional: kpis.availability.functional,
        total: kpis.availability.total,
      }),
      LIGHT_LABELS[lights.availability(kpis.availability.rate)],
    ]),
    csvRow([
      t('Étalonnages à échéance'),
      kpis.calibration.dueSoon + kpis.calibration.overdue,
      t('{overdue} dépassé(s), {dueSoon} sous 30 jours', {
        overdue: kpis.calibration.overdue,
        dueSoon: kpis.calibration.dueSoon,
      }),
      LIGHT_LABELS[
        lights.calibration(kpis.calibration.overdue, kpis.calibration.dueSoon)
      ],
    ]),
    csvRow([
      t('Stocks sous le seuil'),
      kpis.stock.belowMinimum,
      t('{expiringSoon} lot(s) proche(s) de la péremption', {
        expiringSoon: kpis.stock.expiringSoon,
      }),
      LIGHT_LABELS[
        lights.stock(kpis.stock.belowMinimum, kpis.stock.expiringSoon)
      ],
    ]),
    csvRow([
      t('Coût de maintenance (MAD)'),
      kpis.cost.spent,
      kpis.cost.budget === null
        ? t('Aucun budget défini')
        : t('Budget {budget} MAD', { budget: kpis.cost.budget }),
      LIGHT_LABELS[lights.cost(kpis.cost.ratio)],
    ]),
    '',
    csvRow([t('Mois'), t('Préventives'), t('Correctives'), t('Coût (MAD)')]),
    ...activity.map((entry) =>
      csvRow([entry.longLabel, entry.preventive, entry.corrective, entry.cost]),
    ),
    '',
    csvRow([
      t('Priorité'),
      t('Feu'),
      t('Référence'),
      t('Pôle'),
      t('Échéance'),
      t('Détail'),
    ]),
    ...priorities(data, pole).map((entry) =>
      csvRow([
        entry.title,
        LIGHT_LABELS[entry.light],
        entry.reference,
        entry.pole ?? t('Tous pôles'),
        entry.dueAt ? entry.dueAt.slice(0, 10) : '',
        entry.detail,
      ]),
    ),
  ];
  return '﻿' + rows.join('\r\n') + '\r\n';
}
