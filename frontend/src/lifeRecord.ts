import { allPages } from './pagination';
import {
  listCalibrations,
  listNonConformities,
  type Calibration,
  type NonConformity,
} from './calibrationApi';
import { api, type Equipment } from './equipmentApi';
import { listInterventions, type Intervention } from './maintenanceApi';
import type { Tone } from './ui';

import { locale, t } from './i18n';
/**
 * Equipment life record (SCRUM-84): one chronology built from the equipment,
 * maintenance and calibration contracts that already exist on the gateway.
 * Each owning service stays authoritative; this module only reads and merges.
 */

export type LifeSource = 'maintenance' | 'calibration' | 'quality';

export type LifeRecord = {
  equipment: Equipment;
  interventions: Intervention[];
  calibrations: Calibration[];
  nonConformities: NonConformity[];
  /** Sources that could not be read (role, pole or service unavailable). */
  unavailable: LifeSource[];
  /** True if a source cannot be loaded completely; failed sources are separately named. */
  truncated: boolean;
};

const PAGE_SIZE = 100;

export async function loadLifeRecord(
  id: number,
  signal?: AbortSignal,
): Promise<LifeRecord> {
  const [equipment, interventions, calibrations, nonConformities] =
    await Promise.all([
      api<Equipment>(`equipments/${id}`, { signal }),
      settle(
        allPages(
          (page) =>
            listInterventions(
              { page, equipmentId: id, size: PAGE_SIZE },
              signal,
            ),
          signal,
        ),
      ),
      settle(
        allPages(
          (page) =>
            listCalibrations(
              { page, equipmentId: id, size: PAGE_SIZE },
              signal,
            ),
          signal,
        ),
      ),
      settle(
        allPages(
          (page) =>
            listNonConformities(
              { page, equipmentId: id, size: PAGE_SIZE },
              signal,
            ),
          signal,
        ),
      ),
    ]);
  const unavailable: LifeSource[] = [];
  if (!interventions) unavailable.push('maintenance');
  if (!calibrations) unavailable.push('calibration');
  if (!nonConformities) unavailable.push('quality');
  return {
    equipment,
    interventions: interventions?.items ?? [],
    calibrations: calibrations?.items ?? [],
    nonConformities: nonConformities?.items ?? [],
    unavailable,
    truncated: [interventions, calibrations, nonConformities].some(
      (page) => page !== null && page.total > page.items.length,
    ),
  };
}

/** A secondary source may fail without hiding the equipment identity. */
async function settle<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error;
    return null;
  }
}

export type LifeEventKind = 'identity' | LifeSource;

export type LifeEvent = {
  id: string;
  at: string;
  kind: LifeEventKind;
  title: string;
  detail?: string;
  badge: string;
  tone: Tone;
  reference?: string;
  facts: string[];
};

export const kindLabels: Record<LifeEventKind, string> = {
  identity: t('Vie de l’appareil'),
  maintenance: t('Maintenance'),
  calibration: t('Étalonnage'),
  quality: t('Qualité'),
};

const interventionStatus: Record<
  Intervention['status'],
  { label: string; tone: Tone }
> = {
  DECLAREE: { label: t('Déclarée'), tone: 'info' },
  PRISE_EN_CHARGE: { label: t('Prise en charge'), tone: 'warning' },
  EN_COURS: { label: t('En cours'), tone: 'warning' },
  RESOLUE: { label: t('Résolue'), tone: 'info' },
  VALIDEE: { label: t('Validée'), tone: 'success' },
  ANNULEE: { label: t('Annulée'), tone: 'neutral' },
};

const conformity: Record<
  Calibration['conformity'],
  { label: string; tone: Tone }
> = {
  CONFORME: { label: t('Conforme'), tone: 'success' },
  NON_CONFORME: { label: t('Non conforme'), tone: 'danger' },
  NON_EVALUE: { label: t('Non évalué'), tone: 'neutral' },
};

const gravity: Record<NonConformity['gravity'], { label: string; tone: Tone }> =
  {
    MINEURE: { label: t('Mineure'), tone: 'info' },
    MAJEURE: { label: t('Majeure'), tone: 'warning' },
    CRITIQUE: { label: t('Critique'), tone: 'danger' },
  };

const dateFormat = new Intl.DateTimeFormat(locale(), {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});
const numberFormat = new Intl.NumberFormat(locale(), {
  maximumFractionDigits: 1,
});

/** Date-only values are read at local midnight so they sort before timestamps. */
export function timeOf(value: string) {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value).getTime();
}

function day(value: string) {
  const time = timeOf(value);
  return Number.isNaN(time) ? value : dateFormat.format(time);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Some services record the account identifier, not a name: never show it raw. */
function person(label: string, value: string | null) {
  return value && !UUID.test(value) ? `${label} : ${value}` : null;
}

const OPEN_STATUSES = ['DECLAREE', 'PRISE_EN_CHARGE', 'EN_COURS'];

function compact(values: Array<string | false | null | undefined>) {
  return values.filter((value): value is string => Boolean(value));
}

export function buildTimeline(record: LifeRecord): LifeEvent[] {
  const { equipment } = record;
  const events: LifeEvent[] = [];

  if (equipment.acquisitionDate) {
    events.push({
      id: 'acquisition',
      at: equipment.acquisitionDate,
      kind: 'identity',
      title: t('Acquisition de l’appareil'),
      badge: t('Acquisition'),
      tone: 'neutral',
      facts: compact([
        equipment.supplier &&
          t('Fournisseur : {supplier}', { supplier: equipment.supplier }),
      ]),
    });
  }
  if (equipment.commissionedOn) {
    events.push({
      id: 'commissioning',
      at: equipment.commissionedOn,
      kind: 'identity',
      title: t('Mise en service'),
      badge: t('Mise en service'),
      tone: 'success',
      facts: compact([
        equipment.location &&
          t('Localisation : {location}', { location: equipment.location }),
        equipment.technicalOwner &&
          t('Responsable technique : {technicalOwner}', {
            technicalOwner: equipment.technicalOwner,
          }),
      ]),
    });
  }

  for (const entry of record.interventions) {
    const corrective = entry.type === 'CORRECTIVE';
    const status = interventionStatus[entry.status];
    events.push({
      id: `intervention-${entry.id}`,
      at: entry.failureAt ?? entry.startedAt ?? entry.createdAt,
      kind: 'maintenance',
      title: corrective ? t('Panne déclarée') : t('Maintenance préventive'),
      detail: entry.description,
      badge: status.label,
      tone:
        corrective && OPEN_STATUSES.includes(entry.status)
          ? 'danger'
          : status.tone,
      reference: entry.code,
      facts: compact([
        entry.actionTaken &&
          t('Action : {actionTaken}', { actionTaken: entry.actionTaken }),
        person(t('Réalisée par'), entry.technician),
        entry.cost !== null &&
          t('Coût : {format} MAD', { format: numberFormat.format(entry.cost) }),
        entry.downtimeHours !== null &&
          t('Indisponibilité : {format} h', {
            format: numberFormat.format(entry.downtimeHours),
          }),
      ]),
    });
    if (corrective && entry.returnedToServiceAt) {
      events.push({
        id: `return-${entry.id}`,
        at: entry.returnedToServiceAt,
        kind: 'maintenance',
        title: t('Remise en service'),
        detail: t('Fin de l’intervention {code}.', { code: entry.code }),
        badge: t('Remis en service'),
        tone: 'success',
        reference: entry.code,
        facts: compact([person(t('Validée par'), entry.validatedBy)]),
      });
    }
  }

  for (const entry of record.calibrations) {
    const result = conformity[entry.conformity];
    events.push({
      id: `calibration-${entry.id}`,
      at: entry.calibrationDate,
      kind: 'calibration',
      title: t('Étalonnage — {calibrationType}', {
        calibrationType: entry.calibrationType,
      }),
      detail: entry.remarks ?? undefined,
      badge: result.label,
      tone: result.tone,
      reference: entry.code,
      facts: compact([
        person(t('Opérateur'), entry.operator),
        person(t('Décision'), entry.decidedBy),
        entry.nextDate &&
          t('Prochaine échéance : {day}', { day: day(entry.nextDate) }),
        entry.certificateDocumentId !== null &&
          t('Certificat n° {certificateDocumentId}', {
            certificateDocumentId: entry.certificateDocumentId,
          }),
      ]),
    });
  }

  for (const entry of record.nonConformities) {
    const level = gravity[entry.gravity];
    events.push({
      id: `nc-${entry.id}`,
      at: entry.openedAt,
      kind: 'quality',
      title: t('Non-conformité ouverte'),
      detail: entry.description,
      badge: t('Gravité {level}', { level: level.label.toLowerCase() }),
      tone: level.tone,
      reference: entry.code,
      facts: compact([
        person(t('Ouverte par'), entry.openedBy),
        entry.cause && t('Cause : {cause}', { cause: entry.cause }),
      ]),
    });
    if (entry.closedAt) {
      events.push({
        id: `nc-closed-${entry.id}`,
        at: entry.closedAt,
        kind: 'quality',
        title: t('Non-conformité clôturée'),
        badge: t('Clôturée'),
        tone: 'success',
        reference: entry.code,
        facts: compact([person(t('Clôturée par'), entry.closedBy)]),
      });
    }
  }

  return events
    .filter((event) => !Number.isNaN(timeOf(event.at)))
    .sort((left, right) => timeOf(left.at) - timeOf(right.at));
}

export type DueLight = 'green' | 'orange' | 'red' | 'none';

export type LifeStats = {
  interventions: number;
  corrective: number;
  totalCost: number;
  downtimeHours: number;
  /** Mean time to repair, in hours; null without measured downtime. */
  mttrHours: number | null;
  /** Mean time between failures, in days; null without a failure or a start. */
  mtbfDays: number | null;
  lastCalibration: Calibration | null;
  nextCalibrationDue: string | null;
  dueLight: DueLight;
  openIntervention: Intervention | null;
  openNonConformities: number;
};

const DAY = 86_400_000;

export function lifeStats(record: LifeRecord, now: Date): LifeStats {
  const active = record.interventions.filter(
    (entry) => entry.status !== 'ANNULEE',
  );
  const failures = active.filter((entry) => entry.type === 'CORRECTIVE');
  const repaired = failures.filter((entry) => entry.downtimeHours !== null);
  const downtimeHours = active.reduce(
    (total, entry) => total + (entry.downtimeHours ?? 0),
    0,
  );
  const start = record.equipment.commissionedOn;
  const age = start ? (now.getTime() - timeOf(start)) / DAY : Number.NaN;
  const lastCalibration =
    [...record.calibrations].sort(
      (left, right) =>
        timeOf(right.calibrationDate) - timeOf(left.calibrationDate),
    )[0] ?? null;
  const nextCalibrationDue = lastCalibration?.nextDate ?? null;
  const remaining = nextCalibrationDue
    ? (timeOf(nextCalibrationDue) - now.getTime()) / DAY
    : Number.NaN;
  const open = active
    .filter((entry) => !['VALIDEE', 'RESOLUE'].includes(entry.status))
    .sort((left, right) => timeOf(right.createdAt) - timeOf(left.createdAt))[0];
  return {
    interventions: active.length,
    corrective: failures.length,
    totalCost: active.reduce((total, entry) => total + (entry.cost ?? 0), 0),
    downtimeHours,
    mttrHours:
      repaired.length > 0
        ? repaired.reduce(
            (total, entry) => total + (entry.downtimeHours ?? 0),
            0,
          ) / repaired.length
        : null,
    mtbfDays:
      failures.length > 0 && age > 0 ? Math.round(age / failures.length) : null,
    lastCalibration,
    nextCalibrationDue,
    dueLight: Number.isNaN(remaining)
      ? 'none'
      : remaining < 0
        ? 'red'
        : remaining <= 30
          ? 'orange'
          : 'green',
    openIntervention: open ?? null,
    openNonConformities: record.nonConformities.filter(
      (entry) => entry.status !== 'CLOTUREE',
    ).length,
  };
}

/** Direct, shareable address of a life record; this is what the QR encodes. */
export function lifeRecordUrl(id: number, origin: string) {
  const url = new URL('/', origin);
  url.searchParams.set('module', 'equipment');
  url.searchParams.set('fiche', String(id));
  return url.href;
}
