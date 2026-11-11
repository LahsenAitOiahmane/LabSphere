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

export function DocumentsPage() {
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
        eyebrow="MODULE · DOCUMENTS"
        title="Documents"
        description="Conserver les versions, certificats et preuves associées aux équipements."
        icon={FileText}
        meta={
          <>
            <StatusBadge tone="warning">
              Maquette en attente de contrat
            </StatusBadge>
            <span className="page-meta-item">
              <ShieldCheck size={14} /> Aucune donnée réelle affichée
            </span>
          </>
        }
      />
      <MockBanner
        module="Documents"
        detail="Le service Documents n’expose encore que ses classes de démarrage, sans contrat OpenAPI. Les quatre fiches ci-dessous sont des exemples fictifs et ne doivent pas être utilisées comme preuve."
      />
      <div className="metrics-grid">
        <MetricCard
          label="Documents fictifs"
          value={formatNumber(mockDocuments.length)}
          detail="Jeu de démonstration local"
          icon={FileText}
          tone="info"
        />
        <MetricCard
          label="Validés"
          value={formatNumber(
            mockDocuments.filter((document) => document.status === 'Validé')
              .length,
          )}
          detail="Exemples de statut"
          icon={CheckCircle2}
          tone="success"
        />
        <MetricCard
          label="En revue"
          value={formatNumber(
            mockDocuments.filter((document) => document.status === 'En revue')
              .length,
          )}
          detail="Circuit de validation à définir"
          icon={Filter}
          tone="warning"
        />
      </div>
      <Toolbar>
        <Field label="Recherche">
          <div className="input-with-icon">
            <Search size={16} aria-hidden="true" />
            <input
              value={query}
              placeholder="Nom, équipement ou propriétaire"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </Field>
        <Field label="Catégorie">
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">Toutes les catégories</option>
            {[
              ...new Set(mockDocuments.map((document) => document.category)),
            ].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Statut">
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">Tous les statuts</option>
            <option value="Validé">Validé</option>
            <option value="En revue">En revue</option>
            <option value="Archivé">Archivé</option>
          </select>
        </Field>
      </Toolbar>
      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Aucun document fictif pour ces filtres"
          description="La maquette ne contient que quatre exemples. Réinitialisez la recherche pour les retrouver."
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
              Réinitialiser les filtres
            </button>
          }
        />
      ) : (
        <DataTable
          caption="Documents fictifs de démonstration"
          head={
            <tr>
              <th scope="col">Document</th>
              <th scope="col">Catégorie</th>
              <th scope="col">Équipement</th>
              <th scope="col">Version</th>
              <th scope="col">Propriétaire</th>
              <th scope="col">Mis à jour</th>
              <th scope="col">Statut</th>
            </tr>
          }
        >
          {filtered.map((document) => (
            <tr key={document.id}>
              <td>
                <strong>{document.name}</strong>
                <small className="cell-detail">{document.id}</small>
              </td>
              <td>{document.category}</td>
              <td>
                <code className="code">{document.equipment}</code>
              </td>
              <td>{document.version}</td>
              <td>{document.owner}</td>
              <td>{formatDate(document.updatedAt)}</td>
              <td>
                <StatusBadge tone={documentTone[document.status]}>
                  {document.status}
                </StatusBadge>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
      <section className="contract-panel">
        <h2>Ce qui manque pour brancher le module</h2>
        <p>
          Un contrat OpenAPI pour lister, versionner, téléverser et signer les
          documents. Dès sa publication, <code>mocks.ts</code> sera remplacé par
          un adaptateur <code>documentApi.ts</code> passant par la même gateway
          authentifiée.
        </p>
      </section>
    </div>
  );
}

export function NotificationsPage() {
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
        eyebrow="MODULE · ALERTES"
        title="Alertes"
        description="Retrouver les échéances, ruptures et actions à traiter en un seul flux."
        icon={Bell}
        meta={
          <>
            <StatusBadge tone="warning">
              Maquette en attente de contrat
            </StatusBadge>
            <span className="page-meta-item">
              <ShieldCheck size={14} /> Aucune notification réelle
            </span>
          </>
        }
      />
      <MockBanner
        module="Alertes"
        detail="Le service de notifications n’a pas encore de contrat OpenAPI. Les alertes ci-dessous sont fictives ; le bouton « marquer comme lu » ne modifie que l’état local de la maquette."
      />
      <div className="metrics-grid">
        <MetricCard
          label="Alertes fictives"
          value={formatNumber(mockNotifications.length)}
          detail="Jeu de démonstration local"
          icon={Bell}
          tone="info"
        />
        <MetricCard
          label="Non lues"
          value={formatNumber(unread)}
          detail="État local uniquement"
          icon={Bell}
          tone="warning"
        />
        <MetricCard
          label="Critiques"
          value={formatNumber(
            mockNotifications.filter((item) => item.severity === 'Critique')
              .length,
          )}
          detail="Exemples de priorité"
          icon={Filter}
          tone="danger"
        />
      </div>
      <Toolbar>
        <Field label="Gravité">
          <select
            value={severity}
            onChange={(event) => setSeverity(event.target.value)}
          >
            <option value="">Toutes les gravités</option>
            <option value="Critique">Critique</option>
            <option value="À traiter">À traiter</option>
            <option value="Information">Information</option>
          </select>
        </Field>
        <label className="check-field">
          <input
            type="checkbox"
            checked={onlyUnread}
            onChange={(event) => setOnlyUnread(event.target.checked)}
          />
          Non lues uniquement
        </label>
      </Toolbar>
      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Aucune alerte fictive pour ces filtres"
          description="La maquette ne contient que quatre exemples. Réinitialisez les filtres pour les retrouver."
          action={
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setSeverity('');
                setOnlyUnread(false);
              }}
            >
              Réinitialiser les filtres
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
                    {notification.severity}
                  </StatusBadge>
                </span>
                <div className="notification-copy">
                  <div>
                    <h3>{notification.title}</h3>
                    <span className="notification-module">
                      {notification.module}
                    </span>
                  </div>
                  <p>{notification.detail}</p>
                  <small>
                    Échéance fictive : {formatDate(notification.dueAt)} ·{' '}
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
                  {isRead ? 'Marquer non lue' : 'Marquer comme lue'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <section className="contract-panel">
        <h2>Ce qui manque pour brancher le module</h2>
        <p>
          Un contrat OpenAPI pour les notifications, leurs règles de lecture et
          les préférences par rôle. En attendant, aucune cloche de l’en-tête ne
          prétend refléter un état serveur.
        </p>
      </section>
    </div>
  );
}
