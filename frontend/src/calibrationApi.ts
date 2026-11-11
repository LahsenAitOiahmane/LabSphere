import { api } from './gateway';

export const calibrationStatuses = [
  'BROUILLON',
  'SAISI',
  'EN_VALIDATION',
  'VALIDE',
  'NON_CONFORME',
] as const;
export const conformities = ['CONFORME', 'NON_CONFORME', 'NON_EVALUE'] as const;
export const nonConformityStatuses = [
  'OUVERTE',
  'EN_ANALYSE',
  'ACTIONS_EN_COURS',
  'VERIFICATION',
  'CLOTUREE',
] as const;
export const nonConformityOrigins = [
  'ETALONNAGE',
  'VERIFICATION',
  'MAINTENANCE',
  'AUDIT',
  'AUTRE',
] as const;
export const gravities = ['MINEURE', 'MAJEURE', 'CRITIQUE'] as const;
export const actionTypes = ['CORRECTIVE', 'PREVENTIVE'] as const;

export type CalibrationStatus = (typeof calibrationStatuses)[number];
export type Conformity = (typeof conformities)[number];
export type NonConformityStatus = (typeof nonConformityStatuses)[number];
export type NonConformityOrigin = (typeof nonConformityOrigins)[number];
export type Gravity = (typeof gravities)[number];
export type ActionType = (typeof actionTypes)[number];

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
};

export type Calibration = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  planId: number | null;
  standardId: number | null;
  calibrationType: string;
  calibrationDate: string;
  operator: string;
  status: CalibrationStatus;
  conformity: Conformity;
  globalUncertainty: number | null;
  decidedBy: string | null;
  decidedAt: string | null;
  signatureHash: string | null;
  nextDate: string | null;
  certificateDocumentId: number | null;
  remarks: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type CalibrationPlan = {
  id: number;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  calibrationType: string;
  parameter: string;
  standardId: number | null;
  tolerance: number;
  unit: string | null;
  periodicityDays: number;
  nextDueDate: string;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type Measure = {
  parameter: string;
  referenceValue: number;
  measuredValue: number;
  deviation: number;
  tolerance: number;
  unit: string | null;
  uncertainty: number | null;
  conforming: boolean;
};

export type MeasureInput = {
  parameter: string;
  referenceValue: number;
  measuredValue: number;
  tolerance: number;
  unit?: string | null;
  uncertainty?: number | null;
};

export type SignatureCheck = {
  code: string;
  signatureHash: string;
  valid: boolean;
};

export type NonConformity = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  calibrationId: number | null;
  interventionId: number | null;
  origin: NonConformityOrigin;
  gravity: Gravity;
  description: string;
  cause: string | null;
  impactAnalysis: string | null;
  status: NonConformityStatus;
  openedBy: string;
  openedAt: string;
  closedBy: string | null;
  closedAt: string | null;
  version: number;
  updatedAt: string;
};

export type CorrectiveAction = {
  id: number;
  nonConformityId: number;
  type: ActionType;
  description: string;
  responsible: string;
  dueDate: string | null;
  done: boolean;
  doneBy: string | null;
  doneAt: string | null;
};

export type CalibrationQuery = {
  pole?: string;
  equipmentId?: number;
  status?: CalibrationStatus | '';
  page?: number;
  size?: number;
};

function queryString(values: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  return query.toString();
}

export function listCalibrations(
  query: CalibrationQuery,
  signal?: AbortSignal,
) {
  return api<Page<Calibration>>(
    'calibrations?' +
      queryString({
        pole: query.pole,
        equipmentId: query.equipmentId,
        status: query.status,
        page: query.page ?? 1,
        size: query.size ?? 20,
      }),
    { signal },
  );
}

export function getCalibration(id: number, signal?: AbortSignal) {
  return api<Calibration>(`calibrations/${id}`, { signal });
}

export function calibrationMeasures(id: number, signal?: AbortSignal) {
  return api<Measure[]>(`calibrations/${id}/measures`, { signal });
}

export function calibrationSignature(id: number, signal?: AbortSignal) {
  return api<SignatureCheck>(`calibrations/${id}/signature`, { signal });
}

export function recordMeasures(
  id: number,
  version: number,
  measures: MeasureInput[],
  globalUncertainty?: number | null,
) {
  return api<Calibration>(`calibrations/${id}/measures`, {
    method: 'PUT',
    headers: { 'If-Match': `"${version}"` },
    body: JSON.stringify({
      measures,
      globalUncertainty: globalUncertainty || null,
    }),
  });
}

export function submitCalibration(
  id: number,
  version: number,
  certificateDocumentId: number,
) {
  return api<Calibration>(`calibrations/${id}/submission`, {
    method: 'POST',
    headers: { 'If-Match': `"${version}"` },
    body: JSON.stringify({ certificateDocumentId }),
  });
}

export function decideCalibration(
  id: number,
  version: number,
  decision: Conformity,
) {
  return api<Calibration>(`calibrations/${id}/decision`, {
    method: 'POST',
    headers: { 'If-Match': `"${version}"` },
    body: JSON.stringify({ decision }),
  });
}

export function listCalibrationPlans(
  query: {
    pole?: string;
    equipmentId?: number;
    dueWithinDays?: number;
    page?: number;
    size?: number;
  },
  signal?: AbortSignal,
) {
  return api<Page<CalibrationPlan>>(
    'calibration-plans?' +
      queryString({
        pole: query.pole,
        equipmentId: query.equipmentId,
        dueWithinDays: query.dueWithinDays,
        page: query.page ?? 1,
        size: query.size ?? 20,
      }),
    { signal },
  );
}

export function listNonConformities(
  query: {
    pole?: string;
    equipmentId?: number;
    status?: NonConformityStatus | '';
    page?: number;
    size?: number;
  },
  signal?: AbortSignal,
) {
  return api<Page<NonConformity>>(
    'non-conformities?' +
      queryString({
        pole: query.pole,
        equipmentId: query.equipmentId,
        status: query.status,
        page: query.page ?? 1,
        size: query.size ?? 20,
      }),
    { signal },
  );
}

export function getNonConformity(id: number, signal?: AbortSignal) {
  return api<NonConformity>(`non-conformities/${id}`, { signal });
}

export function nonConformityActions(id: number, signal?: AbortSignal) {
  return api<CorrectiveAction[]>(`non-conformities/${id}/actions`, { signal });
}

function transition<T>(path: string, version: number, body?: unknown) {
  return api<T>(path, {
    method: 'POST',
    headers: { 'If-Match': `"${version}"` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function analyseNonConformity(
  id: number,
  version: number,
  cause: string,
  impact: string,
) {
  return transition<NonConformity>(`non-conformities/${id}/analysis`, version, {
    cause,
    impact,
  });
}

export function addCorrectiveAction(
  id: number,
  action: {
    type: ActionType;
    description: string;
    responsible: string;
    dueDate?: string | null;
  },
) {
  return api<CorrectiveAction>(`non-conformities/${id}/actions`, {
    method: 'POST',
    body: JSON.stringify(action),
  });
}

export function completeCorrectiveAction(id: number, actionId: number) {
  return api<CorrectiveAction>(
    `non-conformities/${id}/actions/${actionId}/completion`,
    { method: 'POST' },
  );
}

export function startNonConformityActions(id: number, version: number) {
  return transition<NonConformity>(`non-conformities/${id}/treatment`, version);
}

export function requestNonConformityVerification(id: number, version: number) {
  return transition<NonConformity>(
    `non-conformities/${id}/verification-request`,
    version,
  );
}

export function verifyNonConformity(
  id: number,
  version: number,
  effective: boolean,
) {
  return transition<NonConformity>(
    `non-conformities/${id}/verification`,
    version,
    {
      effective,
    },
  );
}
