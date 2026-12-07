import { t } from './i18n';

export type ServerPage<T> = {
  items: T[];
  total: number;
  page: number;
  size: number;
  snapshot?: number;
};

/** Exhausts a source or fails visibly; a changing/truncated source is never called a complete total. */
export async function allPages<T>(
  read: (page: number, snapshot?: number) => Promise<ServerPage<T>>,
  signal?: AbortSignal,
): Promise<ServerPage<T>> {
  const first = await read(1);
  if (
    first.page !== 1 ||
    first.size < 1 ||
    !Number.isSafeInteger(first.total) ||
    first.total < 0
  )
    throw new Error(t('Pagination API invalide.'));
  const items = [...first.items];
  for (let page = 2; items.length < first.total; page++) {
    signal?.throwIfAborted();
    const next = await read(page, first.snapshot);
    if (
      next.page !== page ||
      next.size !== first.size ||
      next.total !== first.total ||
      next.items.length === 0
    )
      throw new Error(
        t(
          'Les données ont changé pendant la lecture ; actualisez les résultats.',
        ),
      );
    items.push(...next.items);
  }
  if (items.length !== first.total)
    throw new Error(t('Lecture incomplète des données.'));
  return { ...first, items };
}
