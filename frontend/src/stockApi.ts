import { api } from './gateway';

export const productTypes = [
  'CHIMIQUE',
  'CONSOMMABLE',
  'PIECE_DETACHEE',
] as const;
export const stockLevels = ['NORMAL', 'FAIBLE', 'CRITIQUE'] as const;
export const movementTypes = ['ENTREE', 'SORTIE', 'AJUSTEMENT'] as const;

export type ProductType = (typeof productTypes)[number];
export type StockLevel = (typeof stockLevels)[number];
export type MovementType = (typeof movementTypes)[number];

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
};

export type Chemical = {
  formula: string | null;
  casNumber: string | null;
  hazardPictograms: string | null;
  storageClass: string | null;
  incompatibilities: string | null;
  safetyDataSheetId: number | null;
};

export type Product = {
  id: number;
  reference: string;
  name: string;
  type: ProductType;
  unit: string;
  manufacturerReference: string | null;
  location: string | null;
  minimumStock: number;
  currentStock: number;
  level: StockLevel;
  chemical: Chemical | null;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type Lot = {
  id: number;
  productId: number;
  lotNumber: string;
  receivedOn: string;
  expiresOn: string | null;
  initialQuantity: number;
  available: number;
  location: string | null;
};

export type Movement = {
  id: number;
  productId: number;
  lotId: number | null;
  type: MovementType;
  quantity: number;
  balanceAfter: number;
  reason: string | null;
  interventionId: number | null;
  actor: string;
  at: string;
};

export type MovementResponse = {
  product: Product;
  movements: Movement[];
  applied: boolean;
};

export type ProductQuery = {
  q?: string;
  type?: ProductType | '';
  belowMinimum?: boolean;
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

export function listProducts(query: ProductQuery, signal?: AbortSignal) {
  return api<Page<Product>>(
    'stock-products?' +
      queryString({
        q: query.q,
        type: query.type,
        belowMinimum: query.belowMinimum,
        page: query.page ?? 1,
        size: query.size ?? 20,
      }),
    { signal },
  );
}

export function getProduct(id: number, signal?: AbortSignal) {
  return api<Product>(`stock-products/${id}`, { signal });
}

export function productLots(id: number, signal?: AbortSignal) {
  return api<Lot[]>(`stock-products/${id}/lots`, { signal });
}

export function productMovements(id: number, signal?: AbortSignal) {
  return api<Page<Movement>>(`stock-products/${id}/movements?page=1&size=50`, {
    signal,
  });
}

export function expiringLots(withinDays = 30, signal?: AbortSignal) {
  return api<Lot[]>(`stock-lots/expiring?withinDays=${withinDays}`, { signal });
}

function movement(
  id: number,
  action: 'receipts' | 'consumptions' | 'adjustments',
  body: unknown,
) {
  return api<MovementResponse>(`stock-products/${id}/${action}`, {
    method: 'POST',
    headers: { 'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify(body),
  });
}

export function receiveStock(
  id: number,
  body: {
    lotNumber: string;
    quantity: number;
    receivedOn: string;
    expiresOn?: string | null;
    location?: string | null;
  },
) {
  return movement(id, 'receipts', body);
}

export function consumeStock(
  id: number,
  body: { quantity: number; reason: string; interventionId?: number | null },
) {
  return movement(id, 'consumptions', body);
}

export function adjustStock(
  id: number,
  body: { lotId: number; delta: number; reason: string },
) {
  return movement(id, 'adjustments', body);
}
