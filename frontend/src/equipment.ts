/** Frontend search contract proposal; backend agreement is still required. */
export interface Equipment {
  code: string;
  name: string;
  pole: string;
  type: string;
  state: string;
}

export interface EquipmentQuery {
  q: string;
  pole: string;
  type: string;
  status: string;
  page: number;
  size: number;
  demo: boolean;
}

export interface EquipmentPage {
  items: Equipment[];
  total: number;
  page: number;
  size: number;
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim();

export function readEquipmentQuery(search: string): EquipmentQuery {
  const params = new URLSearchParams(search);
  const page = Number(params.get('page'));
  const size = Number(params.get('size'));
  return {
    q: params.get('q') ?? '',
    pole: params.get('pole') ?? '',
    type: params.get('type') ?? '',
    status: params.get('status') ?? '',
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    size: [2, 10, 25, 50].includes(size) ? size : 10,
    demo: params.get('demo') === 'true',
  };
}

export function equipmentParameters(query: EquipmentQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of ['q', 'pole', 'type', 'status'] as const) {
    if (query[key]) params.set(key, query[key]);
  }
  params.set('page', String(query.page));
  params.set('size', String(query.size));
  return params;
}

/** Explicit demo adapter implementing the proposed paginated result contract. */
export function demoEquipmentPage(
  items: Equipment[],
  query: EquipmentQuery,
): EquipmentPage {
  const filtered = items.filter(
    (item) =>
      normalize(`${item.code} ${item.name}`).includes(normalize(query.q)) &&
      (!query.pole || item.pole === query.pole) &&
      (!query.type || item.type === query.type) &&
      (!query.status || item.state === query.status),
  );
  const page = Math.min(
    query.page,
    Math.max(1, Math.ceil(filtered.length / query.size)),
  );
  return {
    items: filtered.slice((page - 1) * query.size, page * query.size),
    total: filtered.length,
    page,
    size: query.size,
  };
}
