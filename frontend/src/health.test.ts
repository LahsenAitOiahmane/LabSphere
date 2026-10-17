import { describe, expect, it } from 'vitest';
import { parseHealth, services } from './health';

const now = Date.parse('2026-10-17T17:00:00Z');
const valid = () => ({
  checkedAt: new Date(now).toISOString(),
  services: services.map(([id]) => ({ id: String(id), status: 'up' })),
});

describe('public health contract', () => {
  it('accepts only a complete recent allowlist and discards extra fields', () => {
    const input = valid();
    input.services[1].status = 'down';
    input.services[2].status = 'unknown';
    expect(parseHealth({ ...input, private: 'ignored' }, now)).toEqual({
      checkedAt: input.checkedAt,
      states: Object.fromEntries(input.services.map((s) => [s.id, s.status])),
    });
    expect(
      parseHealth({ ...valid(), checkedAt: new Date().toISOString() })
        .checkedAt,
    ).toBeDefined();
  });

  it('rejects malformed, partial, duplicate, unknown or stale payloads', () => {
    const duplicate = valid();
    duplicate.services[1] = duplicate.services[0];
    const unknown = valid();
    unknown.services[0].id = 'private-host';
    const invalidState = valid();
    invalidState.services[0].status = 'secret';
    const wrongType = valid();
    const samples: unknown[] = [
      null,
      [],
      {},
      { ...valid(), checkedAt: 4 },
      { ...valid(), services: null },
      { ...valid(), services: [] },
      { ...valid(), checkedAt: 'invalid' },
      { ...valid(), checkedAt: new Date(now - 90_001).toISOString() },
      { ...valid(), checkedAt: new Date(now + 10_001).toISOString() },
      { ...valid(), services: [null, ...wrongType.services.slice(1)] },
      {
        ...valid(),
        services: [{ id: 3, status: 'up' }, ...wrongType.services.slice(1)],
      },
      {
        ...valid(),
        services: [
          { id: 'frontend', status: {} },
          ...wrongType.services.slice(1),
        ],
      },
      duplicate,
      unknown,
      invalidState,
    ];
    for (const sample of samples) {
      expect(() => parseHealth(sample, now)).toThrow();
    }
  });
});
