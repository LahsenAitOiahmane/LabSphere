import { accessToken } from './auth';

export const states = [
  'FONCTIONNEL',
  'EN_MAINTENANCE',
  'HORS_SERVICE',
  'REFORME',
] as const;
export type EquipmentState = (typeof states)[number];
export type EquipmentInput = {
  name: string;
  pole: string;
  type: string;
  status: EquipmentState;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  acquisitionDate: string | null;
  commissionedOn: string | null;
  warrantyUntil: string | null;
  purchasePrice: number | null;
  location: string | null;
  supplier: string | null;
  scientificOwner: string | null;
  technicalOwner: string | null;
};
export type Equipment = Omit<EquipmentInput, 'status'> & {
  id: number;
  code: string;
  state: EquipmentState;
  archived: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};
export type Reference = { id: number; code: string; name: string };
export type Page = {
  items: Equipment[];
  total: number;
  page: number;
  size: number;
};

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = await accessToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (options.body) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch('/api/v1/' + path, { ...options, headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError')
      throw error;
    throw new Error(
      'API inaccessible. Vérifiez la gateway et le service équipements.',
      { cause: error },
    );
  }
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as {
      detail?: string;
    };
    const message =
      response.status === 401
        ? 'Session expirée. Reconnectez-vous.'
        : response.status === 409
          ? 'Conflit : rechargez la fiche avant de réessayer (version ou doublon).'
          : problem.detail || `La requête a échoué (HTTP ${response.status}).`;
    throw new Error(message);
  }
  return response.status === 204
    ? (undefined as T)
    : (response.json() as Promise<T>);
}

export async function references(
  catalog: 'poles' | 'types',
  signal?: AbortSignal,
) {
  const result: Reference[] = [];
  for (let page = 1; ; page++) {
    const entries = await api<Reference[]>(
      `equipment-references/${catalog}?page=${page}&size=100`,
      { signal },
    );
    result.push(...entries);
    if (entries.length < 100) return result;
  }
}

export function equipmentInput(item?: Equipment): EquipmentInput {
  return {
    name: item?.name ?? '',
    pole: item?.pole ?? '',
    type: item?.type ?? '',
    status: item?.state ?? 'FONCTIONNEL',
    manufacturer: item?.manufacturer ?? null,
    model: item?.model ?? null,
    serialNumber: item?.serialNumber ?? null,
    acquisitionDate: item?.acquisitionDate ?? null,
    commissionedOn: item?.commissionedOn ?? null,
    warrantyUntil: item?.warrantyUntil ?? null,
    purchasePrice: item?.purchasePrice ?? null,
    location: item?.location ?? null,
    supplier: item?.supplier ?? null,
    scientificOwner: item?.scientificOwner ?? null,
    technicalOwner: item?.technicalOwner ?? null,
  };
}
