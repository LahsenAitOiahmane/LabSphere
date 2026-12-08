import { useCallback, useState } from 'react';
import { Bell, CheckCircle2, RefreshCw } from 'lucide-react';
import { roles } from './auth';
import {
  acknowledgeAlert,
  digestPreference,
  listAlerts,
  notificationPreferences,
  updateDigestPreference,
  updateNotificationPreferences,
  type Alert,
} from './notificationApi';
import {
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  ProblemPanel,
  StatusBadge,
  Toolbar,
  formatDateTime,
} from './ui';
import { useResource } from './useResource';
import { t } from './i18n';

/** Readable name of each alert type (the API sends the code). */
const ALERT_TYPES: Record<string, string> = {
  ETALONNAGE_J30: t('Étalonnage dans 30 jours'),
  ETALONNAGE_EXPIRE: t('Étalonnage expiré'),
  MAINTENANCE_J30: t('Maintenance dans 30 jours'),
  MAINTENANCE_DEPASSEE: t('Maintenance dépassée'),
  STOCK_FAIBLE: t('Stock faible'),
  STOCK_CRITIQUE: t('Stock critique'),
  PEREMPTION_PROCHE: t('Péremption proche'),
  PEREMPTION_DEPASSEE: t('Péremption dépassée'),
  PANNE: t('Panne'),
  NON_CONFORMITE: t('Non-conformité'),
};

export function NotificationsWorkspace() {
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('OUVERTE');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(
    (signal: AbortSignal) => listAlerts({ level, status, page }, signal),
    [level, status, page],
  );
  const listing = useResource(JSON.stringify({ level, status, page }), load);
  const loadPreferences = useCallback(
    (signal: AbortSignal) => notificationPreferences(signal),
    [],
  );
  const preferences = useResource('notification-preferences', loadPreferences);
  const loadDigest = useCallback(
    (signal: AbortSignal) => digestPreference(signal),
    [],
  );
  const digest = useResource('notification-digest', loadDigest);
  const emailOn = preferences.data?.email ?? false;
  // Same rule as notification-service: Direction, Quality or the pole manager.
  const canAcknowledge = roles().some((role) =>
    ['DIRECTEUR', 'QUALITE', 'RESPONSABLE_POLE'].includes(role),
  );
  async function update(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      listing.reload();
      preferences.reload();
      digest.reload();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page">
      <PageHeader
        eyebrow={t('MODULE · ALERTES')}
        title={t('Alertes')}
        icon={Bell}
        description={t(
          'Suivre les échéances et les événements du laboratoire.',
        )}
        meta={
          <StatusBadge tone="success">{t('Données connectées')}</StatusBadge>
        }
      />
      {(error || listing.error) && (
        <ProblemPanel error={error || listing.error} onRetry={listing.reload} />
      )}
      <section
        className="panel preference-list"
        aria-label={t('Préférences de notification')}
      >
        {preferences.error ? (
          <ProblemPanel
            error={preferences.error}
            onRetry={preferences.reload}
          />
        ) : (
          <label>
            <input
              type="checkbox"
              checked={preferences.data?.email ?? false}
              disabled={busy || preferences.busy}
              onChange={(e) =>
                void update(() =>
                  updateNotificationPreferences(e.target.checked),
                )
              }
            />
            {t('Recevoir les alertes par e-mail')}
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={emailOn && (digest.data?.weeklyDigest ?? false)}
            disabled={!emailOn || busy || digest.busy || Boolean(digest.error)}
            aria-describedby="digest-hint"
            onChange={(e) =>
              void update(() => updateDigestPreference(e.target.checked))
            }
          />
          {t('Recevoir le résumé hebdomadaire des échéances')}
        </label>
        <small id="digest-hint">
          {emailOn
            ? t(
                'Un résumé par semaine, avec les alertes de la semaine précédente.',
              )
            : t('Disponible après activation des alertes par e-mail.')}
        </small>
        <p>
          {preferences.data?.address ??
            t('Une adresse vérifiée dans votre compte est nécessaire.')}
        </p>
      </section>
      <Toolbar>
        <Field label={t('Gravité')}>
          <select
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t('Toutes les gravités')}</option>
            <option value="ROUGE">{t('Critique')}</option>
            <option value="ORANGE">{t('À traiter')}</option>
          </select>
        </Field>
        <Field label={t('Statut')}>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">{t('Tous les statuts')}</option>
            <option value="OUVERTE">{t('Ouvertes')}</option>
            <option value="ACQUITTEE">{t('Acquittées')}</option>
          </select>
        </Field>
        <button
          className="button button-secondary"
          disabled={listing.busy}
          onClick={listing.reload}
        >
          <RefreshCw size={16} />
          {t('Actualiser')}
        </button>
      </Toolbar>
      {listing.busy ? (
        <p role="status">{t('Chargement…')}</p>
      ) : listing.data?.items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t('Aucune alerte pour ces filtres')}
          description={t(
            'Les nouvelles alertes apparaîtront ici après réception des événements.',
          )}
        />
      ) : (
        <ul className="notification-list">
          {listing.data?.items.map((alert: Alert) => (
            <li key={alert.id} className="panel">
              <StatusBadge
                tone={alert.level === 'ROUGE' ? 'danger' : 'warning'}
              >
                {ALERT_TYPES[alert.type] ?? alert.type.replaceAll('_', ' ')}
              </StatusBadge>
              {/* Written by the server in French when the alert was raised. */}
              <p lang="fr" dir="auto">
                {alert.message}
              </p>
              <small>
                {formatDateTime(alert.createdAt)} ·{' '}
                {alert.pole ?? t('Laboratoire')}
              </small>
              {alert.status === 'ACQUITTEE' ? (
                <StatusBadge tone="success">{t('Acquittée')}</StatusBadge>
              ) : (
                canAcknowledge && (
                  <button
                    className="button button-secondary"
                    disabled={busy}
                    onClick={() => void update(() => acknowledgeAlert(alert))}
                  >
                    <CheckCircle2 size={16} />
                    {t('Acquitter')}
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination
        page={page}
        size={20}
        total={listing.data?.total ?? 0}
        onPage={setPage}
        busy={listing.busy || busy}
      />
    </div>
  );
}
