import { describe, expect, it, vi } from 'vitest';
import { allPages } from './pagination';
describe('complete pagination', () => {
  it('reads beyond one hundred rows and preserves the audit snapshot', async () => {
    const read = vi.fn(async (page: number, snapshot?: number) => ({
      items: Array.from({ length: page === 3 ? 5 : 100 }, (_, i) => ({
        id: (page - 1) * 100 + i,
      })),
      total: 205,
      page,
      size: 100,
      snapshot: snapshot ?? 700,
    }));
    const result = await allPages(read);
    expect(result.items).toHaveLength(205);
    expect(read).toHaveBeenNthCalledWith(2, 2, 700);
    expect(read).toHaveBeenNthCalledWith(3, 3, 700);
  });
  it('refuses missing pages and changing totals', async () => {
    await expect(
      allPages(async (page) => ({
        items: page === 1 ? [1] : [],
        total: 2,
        page,
        size: 1,
      })),
    ).rejects.toThrow(/changé/);
    await expect(
      allPages(async (page) => ({
        items: [1],
        total: page === 1 ? 2 : 3,
        page,
        size: 1,
      })),
    ).rejects.toThrow(/changé/);
  });
  it('handles empty sources and respects cancellation', async () => {
    expect(
      (
        await allPages(async (page) => ({
          items: [],
          total: 0,
          page,
          size: 100,
        }))
      ).items,
    ).toEqual([]);
    const controller = new AbortController();
    controller.abort();
    await expect(
      allPages(
        async (page) => ({ items: [1], total: 2, page, size: 1 }),
        controller.signal,
      ),
    ).rejects.toThrow();
  });
});
