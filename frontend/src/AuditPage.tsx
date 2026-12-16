import { useCallback, useState } from 'react';
import { ClipboardList, Download } from 'lucide-react';
import { api } from './gateway';
import { allPages, type ServerPage } from './pagination';
import { useResource } from './useResource';
import {
  DataTable,
  Field,
  PageHeader,
  Pagination,
  ProblemPanel,
  Toolbar,
  formatDateTime,
  formatPerson,
} from './ui';
import { t } from './i18n';
type AuditEntry = {
  id: number;
  service: string;
  entityType: string;
  entityId: number;
  action: string;
  actor: string;
  occurredAt: string;
  before: unknown;
  after: unknown;
};
const SERVICES = [
  'equipment',
  'maintenance',
  'calibration',
  'stock',
  'document',
  'notification',
];
const SERVICE_LABELS: Record<string, string> = {
  equipment: t('Équipements'),
  maintenance: t('Maintenance'),
  calibration: t('Étalonnages et qualité'),
  stock: t('Stocks'),
  document: t('Documents'),
  notification: t('Alertes'),
};
/** Known action and entity codes; an unknown code is shown as recorded. */
const ACTION_LABELS: Record<string, string> = {
  CREATE: t('Création'),
  UPDATE: t('Modification'),
  ARCHIVE: t('Archivage'),
  VERSION: t('Nouvelle version'),
  MEASURES: t('Saisie des mesures'),
  ACKNOWLEDGE: t('Acquittement'),
};
const ENTITY_LABELS: Record<string, string> = {
  Equipment: t('Équipement'),
  Intervention: t('Intervention'),
  Calibration: t('Étalonnage'),
  NonConformity: t('Non-conformité'),
  Product: t('Produit'),
  Lot: t('Lot'),
  Document: t('Document'),
  Alert: t('Alerte'),
};
const cell = (value: unknown) =>
  '"' +
  String(value ?? '')
    .replaceAll('"', '""')
    .replace(/^[=+@-]/, "'") +
  '"';
export function AuditPage() {
  const [service, setService] = useState('equipment');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const query = useCallback(
    (n: number, snapshot?: number) => {
      const params = new URLSearchParams({
        page: String(n),
        size: '20',
        actor,
        action,
      });
      if (snapshot !== undefined) params.set('snapshot', String(snapshot));
      return params;
    },
    [actor, action],
  );
  const load = useCallback(
    (signal: AbortSignal) =>
      api<ServerPage<AuditEntry>>('audit/' + service + '?' + query(page), {
        signal,
      }),
    [service, query, page],
  );
  const listing = useResource(service + actor + action + page, load);
  async function exportCsv() {
    setExporting(true);
    setError(null);
    try {
      const data = await allPages((n, snapshot) =>
        api<ServerPage<AuditEntry>>(
          'audit/' + service + '?' + query(n, snapshot),
        ),
      );
      const rows = [
        [
          'service',
          'id',
          'date',
          'actor',
          'entity',
          'entityId',
          'action',
          'before',
          'after',
        ],
        ...data.items.map((e) => [
          e.service,
          e.id,
          e.occurredAt,
          e.actor,
          e.entityType,
          e.entityId,
          e.action,
          JSON.stringify(e.before),
          JSON.stringify(e.after),
        ]),
      ];
      const url = URL.createObjectURL(
        new Blob(
          ['\uFEFF' + rows.map((row) => row.map(cell).join(';')).join('\r\n')],
          { type: 'text/csv;charset=utf-8' },
        ),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'audit-' + service + '.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(failure);
    } finally {
      setExporting(false);
    }
  }
  return (
    <div className="page">
      <PageHeader
        title={t('Journal d’audit')}
        eyebrow={t('ADMINISTRATION')}
        icon={ClipboardList}
        description={t(
          'Consulter les écritures immuables et exporter les preuves autorisées.',
        )}
      />
      {listing.error || error ? (
        <ProblemPanel error={listing.error || error} onRetry={listing.reload} />
      ) : null}
      <Toolbar>
        <Field label={t('Service')}>
          <select
            value={service}
            onChange={(e) => {
              setService(e.target.value);
              setPage(1);
            }}
          >
            {SERVICES.map((s) => (
              <option key={s} value={s}>
                {SERVICE_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Acteur')}>
          <input
            value={actor}
            onChange={(e) => {
              setActor(e.target.value);
              setPage(1);
            }}
          />
        </Field>
        <Field label={t('Action')}>
          <input
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          />
        </Field>
        <button
          className="button button-secondary"
          disabled={exporting || listing.busy}
          onClick={() => void exportCsv()}
        >
          <Download size={16} />
          {t('Exporter CSV')}
        </button>
      </Toolbar>
      {listing.busy ? (
        <p role="status">{t('Chargement…')}</p>
      ) : (
        listing.data && (
          <DataTable
            caption={t('Écritures d’audit')}
            head={
              <tr>
                <th>{t('Date')}</th>
                <th>{t('Acteur')}</th>
                <th>{t('Ressource')}</th>
                <th>{t('Action')}</th>
                <th>{t('Détails')}</th>
              </tr>
            }
          >
            {listing.data.items.map((e) => (
              <tr key={e.id}>
                <td>{formatDateTime(e.occurredAt)}</td>
                <td>{formatPerson(e.actor)}</td>
                <td>
                  {ENTITY_LABELS[e.entityType] ?? e.entityType} #{e.entityId}
                </td>
                <td>{ACTION_LABELS[e.action] ?? e.action}</td>
                <td>
                  <button
                    className="button button-secondary"
                    onClick={() => setSelected(e)}
                  >
                    {t('Avant / après')}
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
        )
      )}
      <Pagination
        page={page}
        size={20}
        total={listing.data?.total ?? 0}
        busy={listing.busy}
        onPage={setPage}
      />
      {selected && (
        <section className="panel">
          <button
            className="button button-secondary"
            onClick={() => setSelected(null)}
          >
            {t('Fermer')}
          </button>
          <h2>{t('Avant / après')}</h2>
          <pre>
            {JSON.stringify(
              { before: selected.before, after: selected.after },
              null,
              2,
            )}
          </pre>
        </section>
      )}
    </div>
  );
}
