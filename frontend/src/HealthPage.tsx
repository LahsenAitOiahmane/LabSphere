import { useEffect, useState } from 'react';
import { parseHealth, services, type HealthSnapshot } from './health';

import { locale, t } from './i18n';
const labels = {
  up: t('Actif'),
  down: t('Indisponible'),
  unknown: t('Inconnu'),
};
const symbols = { up: '✓', down: '!', unknown: '?' };

export function HealthPage() {
  const [snapshot, setSnapshot] = useState<HealthSnapshot>();
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!snapshot) return;
    const remaining = 90_000 - (Date.now() - Date.parse(snapshot.checkedAt));
    const expiry = window.setTimeout(
      () => setSnapshot(undefined),
      Math.max(0, remaining),
    );
    return () => window.clearTimeout(expiry);
  }, [snapshot]);

  useEffect(() => {
    let cancelled = false;
    let pending = false;
    let controller: AbortController;
    async function load() {
      if (pending) return;
      pending = true;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8_000);
      try {
        const response = await fetch('/health/status', {
          signal: controller.signal,
          cache: 'no-store',
          credentials: 'omit',
        });
        if (!response.ok) throw new Error('Health unavailable');
        const next = parseHealth(await response.json());
        if (!cancelled) setSnapshot(next);
      } catch {
        if (!cancelled) setSnapshot(undefined);
      } finally {
        window.clearTimeout(timeout);
        pending = false;
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    const interval = window.setInterval(() => void load(), 30_000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [attempt]);

  const active = services.filter(
    ([id]) => snapshot?.states[id] === 'up',
  ).length;
  return (
    <>
      <h1>{t('Santé de la plateforme')}</h1>
      <p className="page-description">
        {t(
          'État des services du laboratoire. Actualisation automatique toutes les 30 secondes.',
        )}
      </p>
      <section className="health-register" aria-label={t('État des services')}>
        <div className="health-toolbar">
          <div role="status" aria-live="polite">
            <strong>
              {snapshot
                ? `${active} services actifs sur ${services.length}`
                : loading
                  ? t('Vérification en cours…')
                  : t('État indisponible')}
            </strong>
            <p>
              {snapshot ? (
                <>
                  {t('Dernière vérification :')}{' '}
                  <time dateTime={snapshot.checkedAt}>
                    {new Date(snapshot.checkedAt).toLocaleString(locale())}
                  </time>
                </>
              ) : (
                t(
                  'Aucune mesure récente. Vérifiez la connexion puis réessayez.',
                )
              )}
            </p>
          </div>
          <button
            className="refresh-health"
            type="button"
            onClick={() => {
              setLoading(true);
              setSnapshot(undefined);
              setAttempt((value) => value + 1);
            }}
          >
            {t('Actualiser')}
          </button>
        </div>
        <table className="health-table">
          <caption className="visually-hidden">
            {t('Disponibilité des douze services, sans détails internes')}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t('Service')}</th>
              <th scope="col">{t('État')}</th>
            </tr>
          </thead>
          <tbody>
            {services.map(([id, name]) => {
              const state = snapshot?.states[id] ?? 'unknown';
              return (
                <tr key={id}>
                  <th scope="row">{name}</th>
                  <td>
                    <span className={`service-state service-state-${state}`}>
                      <span aria-hidden="true">{symbols[state]}</span>
                      {labels[state]}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <p className="health-note">
        {t(
          'Ces contrôles vérifient la santé des conteneurs, pas les parcours métier ni les services Azure externes. Une mesure de plus de 90 secondes est rejetée. Aucun journal, secret ou accès d’administration n’est publié ici.',
        )}
      </p>
    </>
  );
}
