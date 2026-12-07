import { t } from './i18n';
export const services = [
  ['frontend', t('Interface web')],
  ['api-gateway', t('Passerelle API')],
  ['equipment', t('Équipements')],
  ['maintenance', t('Maintenance')],
  ['calibration', t('Étalonnages et qualité')],
  ['stock', t('Stocks')],
  ['document', t('Documents')],
  ['notification', t('Alertes')],
  ['identity', t('Identité')],
  ['database', t('Base de données')],
  ['messaging', t('Messagerie')],
  ['cache', t('Cache')],
] as const;

export type ServiceState = 'up' | 'down' | 'unknown';
export type HealthSnapshot = {
  checkedAt: string;
  states: Record<string, ServiceState>;
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseHealth(value: unknown, now = Date.now()): HealthSnapshot {
  if (
    !record(value) ||
    typeof value.checkedAt !== 'string' ||
    !Array.isArray(value.services) ||
    value.services.length !== services.length
  ) {
    throw new Error('Invalid health snapshot');
  }
  const age = now - Date.parse(value.checkedAt);
  if (!Number.isFinite(age) || age > 90_000 || age < -10_000) {
    throw new Error('Stale health snapshot');
  }
  const states: Record<string, ServiceState> = {};
  for (const entry of value.services) {
    if (
      !record(entry) ||
      typeof entry.id !== 'string' ||
      !services.some(([id]) => id === entry.id) ||
      Object.hasOwn(states, entry.id) ||
      typeof entry.status !== 'string' ||
      !['up', 'down', 'unknown'].includes(String(entry.status))
    ) {
      throw new Error('Invalid service state');
    }
    states[entry.id] = entry.status as ServiceState;
  }
  return { checkedAt: value.checkedAt, states };
}
