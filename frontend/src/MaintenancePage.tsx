import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Plus,
  RefreshCw,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { AuthGate } from './AuthGate';
import {
  assignIntervention,
  cancelIntervention,
  getIntervention,
  interventionHistory,
  interventionParts,
  listInterventions,
  listPlans,
  rejectIntervention,
  resolveIntervention,
  startIntervention,
  validateIntervention,
  type Criticality,
  type Intervention,
  type InterventionQuery,
  type InterventionStatus,
  type Page,
  type StatusChange,
} from './maintenanceApi';
import { useApiQuery } from './useApiQuery';
import {
  DataTable,
  Drawer,
  EmptyState,
  Field,
  InlineNotice,
  MetricCard,
  PageHeader,
  Pagination,
  ProblemPanel,
  SkeletonTable,
  StatusBadge,
  Tabs,
  Toolbar,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPerson,
  toneForInterventionStatus,
} from './ui';

import { t } from './i18n';
const statusLabels: Record<InterventionStatus, string> = {
  DECLAREE: t('Déclarée'),
  PRISE_EN_CHARGE: t('Prise en charge'),
  EN_COURS: t('En cours'),
  RESOLUE: t('Résolue'),
  VALIDEE: t('Validée'),
  ANNULEE: t('Annulée'),
};

const typeLabels = {
  PREVENTIVE: t('Préventive'),
  CORRECTIVE: t('Corrective'),
};

const criticalityLabels: Record<Criticality, string> = {
  CRITIQUE: t('Critique'),
  ELEVEE: t('Élevée'),
  MOYENNE: t('Moyenne'),
  FAIBLE: t('Faible'),
};

const criticalityTone: Record<
  Criticality,
  'danger' | 'warning' | 'info' | 'neutral'
> = {
  CRITIQUE: 'danger',
  ELEVEE: 'warning',
  MOYENNE: 'info',
  FAIBLE: 'neutral',
};

const initialFilters: InterventionQuery = {
  status: '',
  pole: '',
  mine: false,
  page: 1,
  size: 20,
};

export function MaintenancePage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow={t('MODULE · MAINTENANCE')}
        title={t('Maintenance')}
        description={t(
          'Déclarer, assigner, résoudre et valider les interventions correctives et préventives de votre périmètre.',
        )}
        icon={Wrench}
        meta={
          <>
            <StatusBadge tone="success">{t('Workflow connecté')}</StatusBadge>
            <span className="page-meta-item">
              <CalendarClock size={14} /> {t('Plans préventifs disponibles')}
            </span>
          </>
        }
      />
      <AuthGate moduleName={t('Maintenance')}>
        {(roles) => <MaintenanceWorkspace roles={roles} />}
      </AuthGate>
    </div>
  );
}

function MaintenanceWorkspace({ roles }: { roles: string[] }) {
  const [tab, setTab] = useState('interventions');
  return (
    <section className="module-workspace">
      <Tabs
        label={t('Vues du module maintenance')}
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'interventions', label: t('Interventions') },
          { id: 'plans', label: t('Plans préventifs') },
        ]}
      />
      {tab === 'interventions' ? (
        <InterventionsPanel roles={roles} />
      ) : (
        <PlansPanel />
      )}
    </section>
  );
}

function InterventionsPanel({ roles }: { roles: string[] }) {
  const [filters, setFilters] = useState<InterventionQuery>(initialFilters);
  const [draft, setDraft] = useState<InterventionQuery>(initialFilters);
  const [selected, setSelected] = useState<number | null>(null);
  const result = useApiQuery<Page<Intervention>>(
    `interventions:${JSON.stringify(filters)}`,
    (signal) => listInterventions(filters, signal),
  );

  const items = result.status === 'ready' ? result.data.items : [];
  const open = items.filter(
    (item) => item.status !== 'VALIDEE' && item.status !== 'ANNULEE',
  ).length;
  const critical = items.filter(
    (item) => item.criticality === 'CRITIQUE',
  ).length;

  function apply() {
    setFilters({ ...draft, page: 1 });
  }

  return (
    <>
      <div className="metrics-grid">
        <MetricCard
          label={t('Interventions accessibles')}
          value={
            result.status === 'ready' ? formatNumber(result.data.total) : '—'
          }
          detail={t('Selon vos pôles et rôles')}
          icon={ClipboardList}
          tone="info"
        />
        <MetricCard
          label={t('Ouvertes sur cette page')}
          value={result.status === 'ready' ? open : '—'}
          detail={t('Hors validées et annulées')}
          icon={Wrench}
          tone="warning"
        />
        <MetricCard
          label={t('Critiques sur cette page')}
          value={result.status === 'ready' ? critical : '—'}
          detail={t('À traiter en priorité')}
          icon={CalendarClock}
          tone="danger"
        />
      </div>

      <Toolbar
        actions={
          <>
            <button
              className="button button-secondary"
              type="button"
              onClick={result.retry}
              disabled={result.status === 'loading'}
            >
              <RefreshCw size={16} /> {t('Actualiser')}
            </button>
          </>
        }
      >
        <Field label={t('Statut')}>
          <select
            value={draft.status}
            onChange={(event) =>
              setDraft({
                ...draft,
                status: event.target.value as InterventionStatus | '',
              })
            }
          >
            <option value="">{t('Tous les statuts')}</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Pôle')}>
          <input
            value={draft.pole}
            maxLength={20}
            placeholder={t('Ex. CHIM')}
            onChange={(event) =>
              setDraft({ ...draft, pole: event.target.value })
            }
          />
        </Field>
        <label className="check-field">
          <input
            type="checkbox"
            checked={draft.mine}
            onChange={(event) =>
              setDraft({ ...draft, mine: event.target.checked })
            }
          />
          {t('Mes interventions assignées')}
        </label>
        <Field label={t('Par page')}>
          <select
            value={draft.size}
            onChange={(event) =>
              setDraft({ ...draft, size: Number(event.target.value) })
            }
          >
            {[10, 20, 50].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </Field>
        <button className="button button-primary" type="button" onClick={apply}>
          {t('Filtrer')}
        </button>
      </Toolbar>

      {result.status === 'loading' && (
        <SkeletonTable columns={6} label={t('Chargement des interventions…')} />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.total === 0 && (
        <EmptyState
          icon={ClipboardList}
          title={t('Aucune intervention pour ces filtres')}
          description={t(
            'Élargissez le statut ou le pôle, ou déclarez une nouvelle intervention depuis le registre équipements.',
          )}
          action={
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setDraft(initialFilters);
                setFilters(initialFilters);
              }}
            >
              {t('Réinitialiser les filtres')}
            </button>
          }
        />
      )}
      {result.status === 'ready' && result.data.total > 0 && (
        <>
          <DataTable
            caption={t('Interventions accessibles à votre compte')}
            head={
              <tr>
                <th scope="col">{t('Code')}</th>
                <th scope="col">{t('Équipement')}</th>
                <th scope="col">{t('Type')}</th>
                <th scope="col">{t('Criticité')}</th>
                <th scope="col">{t('Statut')}</th>
                <th scope="col">{t('Déclarée le')}</th>
                <th scope="col">{t('Action')}</th>
              </tr>
            }
          >
            {result.data.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <code className="code">{item.code}</code>
                </td>
                <td>
                  <strong>{item.equipmentCode}</strong>
                  <small className="cell-detail">{item.pole}</small>
                </td>
                <td>{typeLabels[item.type]}</td>
                <td>
                  <StatusBadge tone={criticalityTone[item.criticality]}>
                    {criticalityLabels[item.criticality]}
                  </StatusBadge>
                </td>
                <td>
                  <StatusBadge tone={toneForInterventionStatus[item.status]}>
                    {statusLabels[item.status]}
                  </StatusBadge>
                </td>
                <td>{formatDate(item.createdAt)}</td>
                <td>
                  <button
                    className="button button-small button-secondary"
                    type="button"
                    onClick={() => setSelected(item.id)}
                  >
                    {t('Ouvrir')} {item.code}
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
          <Pagination
            page={result.data.page}
            size={result.data.size}
            total={result.data.total}
            onPage={(page) => setFilters({ ...filters, page })}
          />
        </>
      )}

      {selected !== null && (
        <InterventionDetail
          id={selected}
          roles={roles}
          onClose={() => setSelected(null)}
          onChanged={result.retry}
        />
      )}
    </>
  );
}

function PlansPanel() {
  const [filters, setFilters] = useState({
    pole: '',
    dueWithinDays: 30,
    page: 1,
    size: 20,
  });
  const [draft, setDraft] = useState(filters);
  const result = useApiQuery<Page<import('./maintenanceApi').MaintenancePlan>>(
    `plans:${JSON.stringify(filters)}`,
    (signal) => listPlans(filters, signal),
  );
  return (
    <>
      <Toolbar
        actions={
          <button
            className="button button-secondary"
            type="button"
            onClick={result.retry}
            disabled={result.status === 'loading'}
          >
            <RefreshCw size={16} /> {t('Actualiser')}
          </button>
        }
      >
        <Field label={t('Pôle')}>
          <input
            value={draft.pole}
            placeholder={t('Ex. CHIM')}
            onChange={(event) =>
              setDraft({ ...draft, pole: event.target.value })
            }
          />
        </Field>
        <Field label={t('Échéance')}>
          <select
            value={draft.dueWithinDays}
            onChange={(event) =>
              setDraft({ ...draft, dueWithinDays: Number(event.target.value) })
            }
          >
            {[7, 30, 90, 365].map((days) => (
              <option key={days} value={days}>
                {t('Sous {days} jours', { days })}
              </option>
            ))}
          </select>
        </Field>
        <button
          className="button button-primary"
          type="button"
          onClick={() => setFilters({ ...draft, page: 1 })}
        >
          {t('Filtrer')}
        </button>
      </Toolbar>
      {result.status === 'loading' && (
        <SkeletonTable
          columns={6}
          label={t('Chargement des plans préventifs…')}
        />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.total === 0 && (
        <EmptyState
          icon={CalendarClock}
          title={t('Aucun plan préventif sur cette échéance')}
          description={t(
            'Les plans actifs apparaissent ici avec leur prochaine date de maintenance.',
          )}
        />
      )}
      {result.status === 'ready' && result.data.total > 0 && (
        <>
          <DataTable
            caption={t('Plans de maintenance préventive')}
            head={
              <tr>
                <th scope="col">{t('Code')}</th>
                <th scope="col">{t('Équipement')}</th>
                <th scope="col">{t('Libellé')}</th>
                <th scope="col">{t('Fréquence')}</th>
                <th scope="col">{t('Prochaine échéance')}</th>
                <th scope="col">{t('État')}</th>
              </tr>
            }
          >
            {result.data.items.map((plan) => (
              <tr key={plan.id}>
                <td>
                  <code className="code">{plan.code}</code>
                </td>
                <td>
                  <strong>{plan.equipmentCode}</strong>
                  <small className="cell-detail">{plan.pole}</small>
                </td>
                <td>{plan.label}</td>
                <td>
                  {t('Tous les {days} jours', { days: plan.frequencyDays })}
                </td>
                <td>{formatDate(plan.nextDate)}</td>
                <td>
                  <StatusBadge tone={plan.active ? 'success' : 'neutral'}>
                    {plan.active ? t('Actif') : t('Inactif')}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </DataTable>
          <Pagination
            page={result.data.page}
            size={result.data.size}
            total={result.data.total}
            onPage={(page) => setFilters({ ...filters, page })}
          />
        </>
      )}
    </>
  );
}

function InterventionDetail({
  id,
  roles,
  onClose,
  onChanged,
}: {
  id: number;
  roles: string[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const detail = useApiQuery(`intervention:${id}`, async (signal) => {
    const [item, history, parts] = await Promise.all([
      getIntervention(id, signal),
      interventionHistory(id, signal),
      interventionParts(id, signal),
    ]);
    return { item, history, parts };
  });
  const [mode, setMode] = useState<
    'assign' | 'resolve' | 'reject' | 'cancel' | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [technician, setTechnician] = useState('');
  const [providerId, setProviderId] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [cost, setCost] = useState('');
  const [downtime, setDowntime] = useState('');
  const [comment, setComment] = useState('');
  const [parts, setParts] = useState([
    { productId: '', reference: '', quantity: '' },
  ]);

  const canManage =
    roles.includes('DIRECTEUR') || roles.includes('RESPONSABLE_POLE');
  const canWork = canManage || roles.includes('TECHNICIEN');

  function run(task: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    void task()
      .then(() => {
        setNotice(message);
        setMode(null);
        detail.retry();
        onChanged();
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setBusy(false));
  }

  const item = detail.status === 'ready' ? detail.data.item : undefined;

  return (
    <Drawer
      title={item ? item.code : t('Intervention')}
      subtitle={
        item ? `${item.equipmentCode} · ${item.pole}` : t('Chargement…')
      }
      onClose={onClose}
      wide
    >
      {detail.status === 'loading' && (
        <SkeletonTable
          columns={3}
          rows={4}
          label={t('Chargement de la fiche…')}
        />
      )}
      {detail.status === 'error' && (
        <ProblemPanel error={detail.error} onRetry={detail.retry} />
      )}
      {detail.status === 'ready' && item && (
        <>
          <div className="detail-topline">
            <StatusBadge tone={toneForInterventionStatus[item.status]}>
              {statusLabels[item.status]}
            </StatusBadge>
            <StatusBadge tone={criticalityTone[item.criticality]}>
              {criticalityLabels[item.criticality]}
            </StatusBadge>
            <span className="detail-version">
              {t('Version')} {item.version}
            </span>
          </div>

          <p className="detail-description">{item.description}</p>

          <dl className="detail-grid">
            <div>
              <dt>{t('Type')}</dt>
              <dd>{typeLabels[item.type]}</dd>
            </div>
            <div>
              <dt>{t('Déclarée par')}</dt>
              <dd>{formatPerson(item.declaredBy)}</dd>
            </div>
            <div>
              <dt>{t('Technicien')}</dt>
              <dd>{formatPerson(item.technician, t('Non assigné'))}</dd>
            </div>
            <div>
              <dt>{t('Créée le')}</dt>
              <dd>{formatDateTime(item.createdAt)}</dd>
            </div>
            <div>
              <dt>{t('Démarrée le')}</dt>
              <dd>{formatDateTime(item.startedAt)}</dd>
            </div>
            <div>
              <dt>{t('Coût')}</dt>
              <dd>
                {item.cost === null
                  ? t('Masqué')
                  : `${formatNumber(item.cost, 2)} €`}
              </dd>
            </div>
            <div>
              <dt>{t('Immobilisation')}</dt>
              <dd>
                {item.downtimeHours === null
                  ? '—'
                  : `${formatNumber(item.downtimeHours, 1)} h`}
              </dd>
            </div>
            <div>
              <dt>{t('Validée par')}</dt>
              <dd>{formatPerson(item.validatedBy)}</dd>
            </div>
          </dl>

          {item.actionTaken && (
            <section className="detail-section">
              <h3>{t('Action réalisée')}</h3>
              <p>{item.actionTaken}</p>
            </section>
          )}

          {detail.data.parts.length > 0 && (
            <section className="detail-section">
              <h3>{t('Pièces consommées')}</h3>
              <ul className="plain-list">
                {detail.data.parts.map((part) => (
                  <li key={part.eventId}>
                    <strong>
                      {part.reference ||
                        t('Produit #{productId}', {
                          productId: part.productId,
                        })}
                    </strong>
                    <span>{formatNumber(part.quantity, 3)}</span>
                    <small>{formatDateTime(part.createdAt)}</small>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="detail-section">
            <h3>{t('Chronologie')}</h3>
            <ol className="timeline">
              {detail.data.history.map((change: StatusChange, index) => (
                <li key={`${change.at}-${index}`}>
                  <span className="timeline-dot" aria-hidden="true" />
                  <div>
                    <strong>
                      {change.from ? `${statusLabels[change.from]} → ` : ''}
                      {statusLabels[change.to]}
                    </strong>
                    <small>
                      {formatPerson(change.by)} · {formatDateTime(change.at)}
                    </small>
                    {change.comment && <p>{change.comment}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {notice && <InlineNotice tone="success">{notice}</InlineNotice>}
          {error && <InlineNotice tone="danger">{error}</InlineNotice>}

          <section className="detail-section action-zone">
            <h3>{t('Actions autorisées')}</h3>
            <div className="button-row">
              {item.status === 'DECLAREE' && canManage && (
                <>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => setMode('assign')}
                  >
                    {t('Prendre en charge')}
                  </button>
                  <button
                    className="button button-danger-ghost"
                    type="button"
                    onClick={() => setMode('cancel')}
                  >
                    {t('Annuler la déclaration')}
                  </button>
                </>
              )}
              {item.status === 'PRISE_EN_CHARGE' && canWork && (
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() =>
                    run(
                      () => startIntervention(item.id, item.version),
                      t('Intervention démarrée.'),
                    )
                  }
                  disabled={busy}
                >
                  {t('Démarrer l’intervention')}
                </button>
              )}
              {item.status === 'EN_COURS' && canWork && (
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => setMode('resolve')}
                >
                  {t('Enregistrer la résolution')}
                </button>
              )}
              {item.status === 'RESOLUE' && canManage && (
                <>
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() =>
                      run(
                        () => validateIntervention(item.id, item.version),
                        t('Intervention validée.'),
                      )
                    }
                    disabled={busy}
                  >
                    <CheckCircle2 size={16} /> {t('Valider')}
                  </button>
                  <button
                    className="button button-danger-ghost"
                    type="button"
                    onClick={() => setMode('reject')}
                  >
                    <XCircle size={16} /> {t('Refuser la validation')}
                  </button>
                </>
              )}
              {!['DECLAREE', 'PRISE_EN_CHARGE', 'EN_COURS', 'RESOLUE'].includes(
                item.status,
              ) && (
                <p className="muted">
                  {t('Aucune transition disponible pour ce statut.')}
                </p>
              )}
            </div>

            {mode === 'assign' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      assignIntervention(
                        item.id,
                        item.version,
                        technician,
                        providerId ? Number(providerId) : null,
                      ),
                    t('Intervention assignée.'),
                  );
                }}
              >
                <Field
                  label={t('Technicien (identifiant Keycloak)')}
                  hint={t(
                    'Le sujet du compte, transmis au service maintenance.',
                  )}
                >
                  <input
                    required
                    value={technician}
                    onChange={(event) => setTechnician(event.target.value)}
                    placeholder={t('Identifiant Keycloak (sub)')}
                  />
                </Field>
                <Field label={t('Prestataire (optionnel)')}>
                  <input
                    type="number"
                    min="1"
                    value={providerId}
                    onChange={(event) => setProviderId(event.target.value)}
                  />
                </Field>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Assigner')}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    {t('Annuler')}
                  </button>
                </div>
              </form>
            )}

            {mode === 'resolve' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      resolveIntervention(item.id, item.version, {
                        actionTaken,
                        cost: cost ? Number(cost) : null,
                        downtimeHours: downtime ? Number(downtime) : null,
                        parts: parts
                          .filter((part) => part.productId && part.quantity)
                          .map((part) => ({
                            productId: Number(part.productId),
                            reference: part.reference || undefined,
                            quantity: Number(part.quantity),
                          })),
                      }),
                    t('Résolution enregistrée.'),
                  );
                }}
              >
                <Field label={t('Action réalisée')}>
                  <textarea
                    required
                    rows={4}
                    maxLength={4000}
                    value={actionTaken}
                    onChange={(event) => setActionTaken(event.target.value)}
                  />
                </Field>
                <div className="field-row">
                  <Field label={t('Coût (€)')}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={cost}
                      onChange={(event) => setCost(event.target.value)}
                    />
                  </Field>
                  <Field label={t('Immobilisation (h)')}>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={downtime}
                      onChange={(event) => setDowntime(event.target.value)}
                    />
                  </Field>
                </div>
                <fieldset className="parts-fieldset">
                  <legend>{t('Pièces utilisées (optionnel)')}</legend>
                  {parts.map((part, index) => (
                    <div className="part-row" key={index}>
                      <input
                        aria-label={t('Identifiant produit {index1}', {
                          index1: index + 1,
                        })}
                        type="number"
                        min="1"
                        placeholder={t('Produit #')}
                        value={part.productId}
                        onChange={(event) =>
                          setParts(
                            parts.map((entry, position) =>
                              position === index
                                ? { ...entry, productId: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={t('Référence {index1}', {
                          index1: index + 1,
                        })}
                        placeholder={t('Référence')}
                        maxLength={80}
                        value={part.reference}
                        onChange={(event) =>
                          setParts(
                            parts.map((entry, position) =>
                              position === index
                                ? { ...entry, reference: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={t('Quantité {index1}', {
                          index1: index + 1,
                        })}
                        type="number"
                        min="0.001"
                        step="0.001"
                        placeholder={t('Qté')}
                        value={part.quantity}
                        onChange={(event) =>
                          setParts(
                            parts.map((entry, position) =>
                              position === index
                                ? { ...entry, quantity: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={t('Supprimer la pièce {index1}', {
                          index1: index + 1,
                        })}
                        onClick={() =>
                          setParts(
                            parts.filter((_, position) => position !== index),
                          )
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  <button
                    className="button button-small button-secondary"
                    type="button"
                    onClick={() =>
                      setParts([
                        ...parts,
                        { productId: '', reference: '', quantity: '' },
                      ])
                    }
                  >
                    <Plus size={14} /> {t('Ajouter une pièce')}
                  </button>
                </fieldset>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Enregistrer la résolution')}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    {t('Annuler')}
                  </button>
                </div>
              </form>
            )}

            {(mode === 'reject' || mode === 'cancel') && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      mode === 'reject'
                        ? rejectIntervention(item.id, item.version, comment)
                        : cancelIntervention(item.id, item.version, comment),
                    mode === 'reject'
                      ? t('Validation refusée.')
                      : t('Déclaration annulée.'),
                  );
                }}
              >
                <Field label={t('Commentaire obligatoire')}>
                  <textarea
                    required
                    rows={3}
                    maxLength={2000}
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                  />
                </Field>
                <div className="button-row">
                  <button
                    className="button button-danger"
                    type="submit"
                    disabled={busy}
                  >
                    {mode === 'reject'
                      ? t('Refuser')
                      : t('Annuler la déclaration')}
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode(null)}
                  >
                    {t('Retour')}
                  </button>
                </div>
              </form>
            )}
          </section>
        </>
      )}
    </Drawer>
  );
}
