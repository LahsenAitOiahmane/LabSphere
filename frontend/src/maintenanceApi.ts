import { api } from './gateway';

export const interventionStatuses = [
  'DECLAREE',
  'PRISE_EN_CHARGE',
  'EN_COURS',
  'RESOLUE',
  'VALIDEE',
  'ANNULEE',
] as const;
export const interventionTypes = ['PREVENTIVE', 'CORRECTIVE'] as const;
export const criticalities = [
  'CRITIQUE',
  'ELEVEE',
  'MOYENNE',
  'FAIBLE',
] as const;

export type InterventionStatus = (typeof interventionStatuses)[number];
export type InterventionType = (typeof interventionTypes)[number];
export type Criticality = (typeof criticalities)[number];

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
};

export type Intervention = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  planId: number | null;
  type: InterventionType;
  criticality: Criticality;
  status: InterventionStatus;
  failureAt: string | null;
  description: string;
  declaredBy: string;
  technician: string | null;
  validatedBy: string | null;
  resolvedBy: string | null;
  providerId: number | null;
  actionTaken: string | null;
  cost: number | null;
  downtimeHours: number | null;
  startedAt: string | null;
  endedAt: string | null;
  returnedToServiceAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type MaintenancePlan = {
  id: number;
  code: string;
  equipmentId: number;
  equipmentCode: string;
  pole: string;
  label: string;
  frequencyDays: number;
  lastDate: string | null;
  nextDate: string;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type StatusChange = {
  from: InterventionStatus | null;
  to: InterventionStatus;
  by: string;
  at: string;
  comment: string | null;
};

export type RecordedPart = {
  productId: number;
  reference: string;
  quantity: number;
  eventId: string;
  createdAt: string;
};

export type InterventionQuery = {
  pole?: string;
  equipmentId?: number;
  status?: InterventionStatus | '';
  mine?: boolean;
  page?: number;
  size?: number;
};

export type PlanQuery = {
  pole?: string;
  equipmentId?: number;
  dueWithinDays?: number;
  page?: number;
  size?: number;
};

function queryString(
  values: Record<string, string | number | boolean | undefined>,
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  return query.toString();
}

export function listInterventions(
  query: InterventionQuery,
  signal?: AbortSignal,
) {
  return api<Page<Intervention>>(
    'interventions?' +
      queryString({
        pole: query.pole,
        equipmentId: query.equipmentId,
        status: query.status,
        mine: query.mine,
        page: query.page ?? 1,
        size: query.size ?? 20,
      }),
    { signal },
  );
}

export function getIntervention(id: number, signal?: AbortSignal) {
  return api<Intervention>(`interventions/${id}`, { signal });
}

export function interventionHistory(id: number, signal?: AbortSignal) {
  return api<StatusChange[]>(`interventions/${id}/history`, { signal });
}

export function interventionParts(id: number, signal?: AbortSignal) {
  return api<RecordedPart[]>(`interventions/${id}/parts`, { signal });
}

function transition<T>(path: string, version: number, body?: unknown) {
  return api<T>(path, {
    method: 'POST',
    headers: { 'If-Match': `"${version}"` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function assignIntervention(
  id: number,
  version: number,
  technician: string,
  providerId?: number | null,
) {
  return transition<Intervention>(`interventions/${id}/assignment`, version, {
    technician,
    providerId: providerId || null,
  });
}

export function startIntervention(id: number, version: number) {
  return transition<Intervention>(`interventions/${id}/start`, version);
}

export function resolveIntervention(
  id: number,
  version: number,
  body: {
    actionTaken: string;
    cost?: number | null;
    downtimeHours?: number | null;
    parts?: Array<{ productId: number; reference?: string; quantity: number }>;
  },
) {
  return transition<Intervention>(
    `interventions/${id}/resolution`,
    version,
    body,
  );
}

export function validateIntervention(
  id: number,
  version: number,
  comment?: string,
) {
  return transition<Intervention>(
    `interventions/${id}/validation`,
    version,
    comment ? { comment } : undefined,
  );
}

export function rejectIntervention(
  id: number,
  version: number,
  comment: string,
) {
  return transition<Intervention>(`interventions/${id}/rejection`, version, {
    comment,
  });
}

export function cancelIntervention(
  id: number,
  version: number,
  comment: string,
) {
  return transition<Intervention>(`interventions/${id}/cancellation`, version, {
    comment,
  });
}

export function listPlans(query: PlanQuery, signal?: AbortSignal) {
  return api<Page<MaintenancePlan>>(
    'maintenance-plans?' +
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
