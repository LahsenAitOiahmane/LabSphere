import { api } from './gateway';
import type { Paged } from './documentApi';
export type Alert = {
  id: number;
  type: string;
  level: 'ORANGE' | 'ROUGE';
  pole: string | null;
  entityType: string;
  entityId: number;
  message: string;
  status: 'OUVERTE' | 'ACQUITTEE';
  acknowledgedBy: string | null;
  acknowledgedAt: string | null;
  version: number;
  createdAt: string;
};
export type NotificationPreferences = {
  email: boolean;
  address: string | null;
};
export function listAlerts(
  filters: { status?: string; level?: string; page?: number },
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({
    size: '20',
    page: String(filters.page ?? 1),
  });
  if (filters.status) query.set('status', filters.status);
  if (filters.level) query.set('level', filters.level);
  return api<Paged<Alert>>('alerts?' + query, { signal });
}
export function acknowledgeAlert(alert: Alert) {
  return api<Alert>(`alerts/${alert.id}/acknowledgement`, {
    method: 'POST',
    headers: { 'If-Match': `"${alert.version}"` },
  });
}
export function notificationPreferences(signal?: AbortSignal) {
  return api<NotificationPreferences>('notification-preferences', { signal });
}
export type DigestPreference = { weeklyDigest: boolean };
export function digestPreference(signal?: AbortSignal) {
  return api<DigestPreference>('notification-preferences/digest', { signal });
}
/** The server refuses it until e-mail alerts are enabled for a verified address. */
export function updateDigestPreference(weeklyDigest: boolean) {
  return api<DigestPreference>('notification-preferences/digest', {
    method: 'PUT',
    body: JSON.stringify({ weeklyDigest }),
  });
}
export function updateNotificationPreferences(email: boolean) {
  return api<NotificationPreferences>('notification-preferences', {
    method: 'PUT',
    body: JSON.stringify({ email }),
  });
}
