import { DocumentsWorkspace } from './DocumentsWorkspace';
import { NotificationsWorkspace } from './NotificationsWorkspace';
import { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  FileText,
  Filter,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { mockDocuments, mockNotifications } from './mocks';
import {
  DataTable,
  EmptyState,
  Field,
  MetricCard,
  MockBanner,
  PageHeader,
  StatusBadge,
  Toolbar,
  formatDate,
  formatNumber,
} from './ui';

import { t } from './i18n';
const documentTone = {
  Validé: 'success',
  'En revue': 'warning',
  Archivé: 'neutral',
} as const;

const notificationTone = {
  Critique: 'danger',
  'À traiter': 'warning',
  Information: 'info',
} as const;

/** Display names of the fixture values (the values stay French). */
const LABELS: Record<string, string> = {
  Certificat: t('Certificat'),
  Procédure: t('Procédure'),
  'Fiche de sécurité': t('Fiche de sécurité'),
  Rapport: t('Rapport'),
  Validé: t('Validé'),
  'En revue': t('En revue'),
  Archivé: t('Archivé'),
  Maintenance: t('Maintenance'),
  Étalonnage: t('Étalonnage'),
  Stock: t('Stock'),
  Qualité: t('Qualité'),
  Critique: t('Critique'),
  'À traiter': t('À traiter'),
  Information: t('Information'),
};
const label = (value: string) => LABELS[value] ?? value;

function DemoDocumentsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const filtered = mockDocuments.filter((document) => {
    const haystack = `${document.name} ${document.equipment} ${document.owner}`;
    return (
      haystack
        .toLocaleLowerCase('fr')
        .includes(query.toLocaleLowerCase('fr')) &&
      (!category || document.category === category) &&
      (!status || document.status === status)
    );
  });
  return (
    <div className="page">
      <PageHeader
        eyebrow={t('MODULE · DOCUMENTS')}
        title={t('Documents')}
        description={t(
          'Conserver les versions, certificats et preuves associées aux équipements.',
        )}
        icon={FileText}
        meta={
          <>
            <StatusBadge tone="warning">
              {t('Maquette en attente de contrat')}
            </StatusBadge>
            <span className="page-meta-item">
              <ShieldCheck size={14} /> {t('Aucune donnée réelle affichée')}
            </span>
          </>
        }
      />
      <MockBanner
        module={t('Documents')}
        detail={t(
          'Le service Documents n’expose encore que ses classes de démarrage, sans contrat OpenAPI. Les quatre fiches ci-dessous sont des exemples fictifs et ne doivent pas être utilisées comme preuve.',
        )}
      />
      <div className="metrics-grid">
        <MetricCard
          label={t('Documents fictifs')}
          value={formatNumber(mockDocuments.length)}
          detail={t('Jeu de démonstration local')}
          icon={FileText}
          tone="info"
        />
        <MetricCard
          label={t('Validés')}
          value={formatNumber(
            mockDocuments.filter((document) => document.status === 'Validé')
              .length,
          )}
          detail={t('Exemples de statut')}
          icon={CheckCircle2}
          tone="success"
        />
        <MetricCard
          label={t('En revue')}
          value={formatNumber(
            mockDocuments.filter((document) => document.status === 'En revue')
              .length,
          )}
          detail={t('Circuit de validation à définir')}
          icon={Filter}
          tone="warning"
        />
      </div>
      <Toolbar>
        <Field label={t('Recherche')}>
          <div className="input-with-icon">
            <Search size={16} aria-hidden="true" />
            <input
              value={query}
              placeholder={t('Nom, équipement ou propriétaire')}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </Field>
        <Field label={t('Catégorie')}>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">{t('Toutes les catégories')}</option>
            {[
              ...new Set(mockDocuments.map((document) => document.category)),
            ].map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Statut')}>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">{t('Tous les statuts')}</option>
            <option value="Validé">{t('Validé')}</option>
            <option value="En revue">{t('En revue')}</option>
            <option value="Archivé">{t('Archivé')}</option>
          </select>
        </Field>
      </Toolbar>
      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={t('Aucun document fictif pour ces filtres')}
          description={t(
            'La maquette ne contient que quatre exemples. Réinitialisez la recherche pour les retrouver.',
          )}
          action={
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('');
                setStatus('');
              }}
            >
              {t('Réinitialiser les filtres')}
            </button>
          }
        />
      ) : (
        <DataTable
          caption={t('Documents fictifs de démonstration')}
          head={
            <tr>
              <th scope="col">{t('Document')}</th>
              <th scope="col">{t('Catégorie')}</th>
              <th scope="col">{t('Équipement')}</th>
              <th scope="col">{t('Version')}</th>
              <th scope="col">{t('Propriétaire')}</th>
              <th scope="col">{t('Mis à jour')}</th>
              <th scope="col">{t('Statut')}</th>
            </tr>
          }
        >
          {filtered.map((document) => (
            <tr key={document.id}>
              <td>
                <strong>{document.name}</strong>
                <small className="cell-detail">{document.id}</small>
              </td>
              <td>{label(document.category)}</td>
              <td>
                <code className="code">{document.equipment}</code>
              </td>
              <td>{document.version}</td>
              <td>{document.owner}</td>
              <td>{formatDate(document.updatedAt)}</td>
              <td>
                <StatusBadge tone={documentTone[document.status]}>
                  {label(document.status)}
                </StatusBadge>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
      <section className="contract-panel">
        <h2>{t('Ce qui manque pour brancher le module')}</h2>
        <p>
          {t(
            'Un contrat OpenAPI pour lister, versionner, téléverser et signer les documents. Dès sa publication, le fichier {mocks} sera remplacé par un adaptateur {adapter} passant par la même gateway authentifiée.',
            { mocks: 'mocks.ts', adapter: 'documentApi.ts' },
          )}
        </p>
      </section>
    </div>
  );
}

function DemoNotificationsPage() {
  const [severity, setSeverity] = useState('');
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [read, setRead] = useState(
    () =>
      new Set(
        mockNotifications.filter((item) => item.read).map((item) => item.id),
      ),
  );
  const filtered = mockNotifications.filter(
    (notification) =>
      (!severity || notification.severity === severity) &&
      (!onlyUnread || !read.has(notification.id)),
  );
  const unread = mockNotifications.filter((item) => !read.has(item.id)).length;

  return (
    <div className="page">
      <PageHeader
        eyebrow={t('MODULE · ALERTES')}
        title={t('Alertes')}
        description={t(
          'Retrouver les échéances, ruptures et actions à traiter en un seul flux.',
        )}
        icon={Bell}
        meta={
          <>
            <StatusBadge tone="warning">
              {t('Maquette en attente de contrat')}
            </StatusBadge>
            <span className="page-meta-item">
              <ShieldCheck size={14} /> {t('Aucune notification réelle')}
            </span>
          </>
        }
      />
      <MockBanner
        module={t('Alertes')}
        detail={t(
          'Le service de notifications n’a pas encore de contrat OpenAPI. Les alertes ci-dessous sont fictives ; le bouton « marquer comme lu » ne modifie que l’état local de la maquette.',
        )}
      />
      <div className="metrics-grid">
        <MetricCard
          label={t('Alertes fictives')}
          value={formatNumber(mockNotifications.length)}
          detail={t('Jeu de démonstration local')}
          icon={Bell}
          tone="info"
        />
        <MetricCard
          label={t('Non lues')}
          value={formatNumber(unread)}
          detail={t('État local uniquement')}
          icon={Bell}
          tone="warning"
        />
        <MetricCard
          label={t('Critiques')}
          value={formatNumber(
            mockNotifications.filter((item) => item.severity === 'Critique')
              .length,
          )}
          detail={t('Exemples de priorité')}
          icon={Filter}
          tone="danger"
        />
      </div>
      <Toolbar>
        <Field label={t('Gravité')}>
          <select
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
          >
            <option value="">{t('Toutes les gravités')}</option>
            <option value="Critique">{t('Critique')}</option>
            <option value="À traiter">{t('À traiter')}</option>
            <option value="Information">{t('Information')}</option>
          </select>
        </Field>
        <label className="check-field">
          <input
            type="checkbox"
            checked={onlyUnread}
            onChange={(event) => setOnlyUnread(event.target.checked)}
          />
          {t('Non lues uniquement')}
        </label>
      </Toolbar>
      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={t('Aucune alerte fictive pour ces filtres')}
          description={t(
            'La maquette ne contient que quatre exemples. Réinitialisez les filtres pour les retrouver.',
          )}
          action={
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setSeverity('');
                setOnlyUnread(false);
              }}
            >
              {t('Réinitialiser les filtres')}
            </button>
          }
        />
      ) : (
        <ul className="notification-list">
          {filtered.map((notification) => {
            const isRead = read.has(notification.id);
            return (
              <li
                key={notification.id}
                className={isRead ? 'notification-read' : ''}
              >
                <span className="notification-severity">
                  <StatusBadge tone={notificationTone[notification.severity]}>
                    {label(notification.severity)}
                  </StatusBadge>
                </span>
                <div className="notification-copy">
                  <div>
                    <h3>{notification.title}</h3>
                    <span className="notification-module">
                      {label(notification.module)}
                    </span>
                  </div>
                  <p>{notification.detail}</p>
                  <small>
                    {t('Échéance fictive :')} {formatDate(notification.dueAt)} ·{' '}
                    {notification.id}
                  </small>
                </div>
                <button
                  className="button button-small button-secondary"
                  type="button"
                  onClick={() =>
                    setRead((current) => {
                      const next = new Set(current);
                      if (next.has(notification.id))
                        next.delete(notification.id);
                      else next.add(notification.id);
                      return next;
                    })
                  }
                >
                  {isRead ? t('Marquer non lue') : t('Marquer comme lue')}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <section className="contract-panel">
        <h2>{t('Ce qui manque pour brancher le module')}</h2>
        <p>
          {t(
            'Un contrat OpenAPI pour les notifications, leurs règles de lecture et les préférences par rôle. En attendant, aucune cloche de l’en-tête ne prétend refléter un état serveur.',
          )}
        </p>
      </section>
    </div>
  );
}

export function DocumentsPage({ demo = false }: { demo?: boolean }) {
  return demo ? <DemoDocumentsPage /> : <DocumentsWorkspace />;
}
export function NotificationsPage({ demo = false }: { demo?: boolean }) {
  return demo ? <DemoNotificationsPage /> : <NotificationsWorkspace />;
}
