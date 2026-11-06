import { readEquipmentQuery } from './equipment';

export function readRegisterQuery(search: string) {
  const { q, pole, type, status, page, size } = readEquipmentQuery(search);
  return {
    q,
    pole,
    type,
    status,
    page: page <= 2147483647 ? page : 1,
    size,
    archived: new URLSearchParams(search).get('archived') === 'true',
  };
}

export function registerUrl(query: ReturnType<typeof readRegisterQuery>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(query)) {
    if (value === '' || value === false) url.searchParams.delete(key);
    else url.searchParams.set(key, String(value));
  }
  return url;
}
