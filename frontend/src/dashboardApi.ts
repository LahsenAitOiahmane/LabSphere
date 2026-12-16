import { allPages } from './pagination';
import {
  listCalibrationPlans,
  listCalibrations,
  type CalibrationPlan,
} from './calibrationApi';
import {
  emptyRecord,
  lastTwelveMonths,
  type DashboardData,
  type DashboardPriority,
  type DashboardSource,
  type PoleRecord,
} from './dashboardData';
import { api, references, type Page as EquipmentPage } from './equipmentApi';
import { listInterventions, type Intervention } from './maintenanceApi';
import { expiringLots, listProducts, type Lot, type Product } from './stockApi';

import { t } from './i18n';
/**
 * Live dashboard figures (SCRUM-95), computed in the browser from the list
 * contracts the gateway already exposes. There is no aggregation endpoint yet,
 * so list sources are exhausted page by page. A failed or changing source is
 * listed in `unavailable`, never presented as an exact complete aggregate.
 * The API stays authoritative for roles
 * and poles: a user only ever aggregates what the services return to them.
 */

const PAGE_SIZE = 100;
const MAX_PRIORITIES = 8;
const DAY = 86_400_000;
const FLEET_STATES = [
  ['FONCTIONNEL', 'functional'],
  ['EN_MAINTENANCE', 'maintenance'],
  ['HORS_SERVICE', 'outOfService'],
] as const;
const OPEN_STATUSES = ['DECLAREE', 'PRISE_EN_CHARGE', 'EN_COURS'];

async function settle<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error;
    return null;
  }
}

function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function daysBetween(from: Date, day: string) {
  return Math.round(
    (new Date(`${day}T00:00:00`).getTime() -
      new Date(`${localDay(from)}T00:00:00`).getTime()) /
      DAY,
  );
}

export async function loadDashboard(
  now: Date,
  signal?: AbortSignal,
): Promise<DashboardData> {
  const months = lastTwelveMonths(now);
  const catalog = await references('poles', signal);
  const poles = catalog.map(({ code, name }) => ({ code, name }));
  const records: Record<string, PoleRecord> = Object.fromEntries(
    poles.map(({ code }) => [code, emptyRecord(months.length)]),
  );
  const record = (pole: string) =>
    (records[pole] ??= emptyRecord(months.length));

  const [fleet, interventions, calibrations, plans, lowStock, expiring] =
    await Promise.all([
      settle(
        Promise.all(
          poles.flatMap(({ code }) =>
            FLEET_STATES.map(async ([status, key]) => ({
              code,
              key,
              total: (
                await api<EquipmentPage>(
                  `equipments?pole=${encodeURIComponent(code)}&status=${status}&archived=false&page=1&size=2`,
                  { signal },
                )
              ).total,
            })),
          ),
        ),
      ),
      settle(
        allPages(
          (page) => listInterventions({ page, size: PAGE_SIZE }, signal),
          signal,
        ),
      ),
      settle(
        allPages(
          (page) => listCalibrations({ page, size: PAGE_SIZE }, signal),
          signal,
        ),
      ),
      settle(
        allPages(
          (page) =>
            listCalibrationPlans(
              { page, dueWithinDays: 30, size: PAGE_SIZE },
              signal,
            ),
          signal,
        ),
      ),
      settle(
        allPages(
          (page) =>
            listProducts({ page, belowMinimum: true, size: PAGE_SIZE }, signal),
          signal,
        ),
      ),
      settle(expiringLots(30, signal)),
    ]);

  const unavailable: DashboardSource[] = [];
  if (!fleet) unavailable.push('équipements');
  if (!interventions) unavailable.push('maintenance');
  if (!calibrations || !plans) unavailable.push('étalonnages');
  if (!lowStock || !expiring) unavailable.push('stocks');

  for (const entry of fleet ?? [])
    records[entry.code].equipment[entry.key] = entry.total;

  for (const entry of interventions?.items ?? []) {
    if (entry.status === 'ANNULEE') continue;
    const index = months.indexOf(
      localDay(new Date(entry.failureAt ?? entry.createdAt)).slice(0, 7),
    );
    if (index < 0) continue;
    const target = record(entry.pole);
    target[entry.type === 'CORRECTIVE' ? 'corrective' : 'preventive'][index] +=
      1;
    target.cost[index] += entry.cost ?? 0;
  }

  for (const entry of calibrations?.items ?? []) {
    if (entry.conformity === 'NON_EVALUE') continue;
    const target = record(entry.pole).calibration;
    target.total += 1;
    if (entry.conformity === 'CONFORME') target.conform += 1;
  }

  const duePlans = (plans?.items ?? []).filter((plan) => plan.active);
  for (const plan of duePlans) {
    const target = record(plan.pole).calibration;
    if (daysBetween(now, plan.nextDueDate) < 0) target.overdue += 1;
    else target.dueSoon += 1;
  }

  return {
    source: 'live',
    months,
    poles,
    records,
    globalStock:
      lowStock && expiring
        ? { belowMinimum: lowStock.total, expiringSoon: expiring.length }
        : null,
    priorities: buildPriorities(
      now,
      interventions?.items ?? [],
      duePlans,
      lowStock?.items ?? [],
      expiring ?? [],
    ),
    unavailable,
    truncated: [interventions, calibrations, plans, lowStock].some(
      (page) => page !== null && page.total > page.items.length,
    ),
  };
}

export function buildPriorities(
  now: Date,
  interventions: Intervention[],
  plans: CalibrationPlan[],
  lowStock: Product[],
  expiring: Lot[],
): DashboardPriority[] {
  const list: DashboardPriority[] = [];
  for (const plan of plans) {
    const days = daysBetween(now, plan.nextDueDate);
    list.push({
      id: `plan-${plan.id}`,
      pole: plan.pole,
      module: 'calibration',
      light: days < 0 ? 'red' : 'orange',
      title:
        days < 0
          ? t('Étalonnage dépassé de {days} jour(s) — {parameter}', {
              days: -days,
              parameter: plan.parameter,
            })
          : t('Étalonnage à échéance dans {days} jour(s) — {parameter}', {
              days: days,
              parameter: plan.parameter,
            }),
      detail: t(
        'Plan {calibrationType}, périodicité {periodicityDays} jours.',
        {
          calibrationType: plan.calibrationType,
          periodicityDays: plan.periodicityDays,
        },
      ),
      reference: plan.equipmentCode,
      dueAt: plan.nextDueDate,
    });
  }
  for (const entry of interventions) {
    if (entry.type !== 'CORRECTIVE' || !OPEN_STATUSES.includes(entry.status))
      continue;
    const since = entry.failureAt ?? entry.createdAt;
    list.push({
      id: `intervention-${entry.id}`,
      pole: entry.pole,
      module: 'maintenance',
      light: ['CRITIQUE', 'ELEVEE'].includes(entry.criticality)
        ? 'red'
        : 'orange',
      title: t('Panne ouverte — {equipmentCode}', {
        equipmentCode: entry.equipmentCode,
      }),
      detail: entry.description,
      reference: entry.code,
      dueAt: since,
    });
  }
  for (const product of lowStock) {
    list.push({
      id: `product-${product.id}`,
      pole: null,
      module: 'stock',
      light: product.level === 'CRITIQUE' ? 'red' : 'orange',
      title: t('Stock sous le seuil — {name}', { name: product.name }),
      detail: t(
        '{currentStock} {unit} en stock pour un minimum de {minimumStock} {unit2}.',
        {
          currentStock: product.currentStock,
          unit: product.unit,
          minimumStock: product.minimumStock,
          unit2: product.unit,
        },
      ),
      reference: product.reference,
      dueAt: null,
    });
  }
  for (const lot of expiring) {
    list.push({
      id: `lot-${lot.id}`,
      pole: null,
      module: 'stock',
      light: 'orange',
      title: t('Lot proche de la péremption — {lotNumber}', {
        lotNumber: lot.lotNumber,
      }),
      detail: t(
        '{available} unité(s) disponible(s) ; à consommer en priorité (FEFO).',
        { available: lot.available },
      ),
      reference: lot.lotNumber,
      dueAt: lot.expiresOn,
    });
  }
  return list
    .sort(
      (left, right) =>
        Number(right.light === 'red') - Number(left.light === 'red') ||
        (left.dueAt ?? '9999').localeCompare(right.dueAt ?? '9999'),
    )
    .slice(0, MAX_PRIORITIES);
}
