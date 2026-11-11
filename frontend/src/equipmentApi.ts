import { api } from './gateway';

export { api } from './gateway';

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
