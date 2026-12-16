import { CertificatePicker } from './CertificatePicker';
import { api as certificateApi } from './gateway';
import { downloadDocument } from './documentApi';
import { useState } from 'react';
import {
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileWarning,
  Plus,
  RefreshCw,
  Ruler,
  Send,
  Signature,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { AuthGate } from './AuthGate';
import {
  addCorrectiveAction,
  analyseNonConformity,
  calibrationMeasures,
  calibrationSignature,
  completeCorrectiveAction,
  decideCalibration,
  getCalibration,
  getNonConformity,
  listCalibrationPlans,
  listCalibrations,
  listNonConformities,
  nonConformityActions,
  recordMeasures,
  requestNonConformityVerification,
  startNonConformityActions,
  submitCalibration,
  verifyNonConformity,
  type Calibration,
  type CalibrationQuery,
  type CalibrationStatus,
  type Conformity,
  type Gravity,
  type Measure,
  type MeasureInput,
  type NonConformity,
  type NonConformityStatus,
  type Page,
} from './calibrationApi';
import { useApiQuery } from './useApiQuery';
import {
  CopyButton,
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
  toneForCalibrationStatus,
  toneForGravity,
  toneForNcStatus,
} from './ui';

import { t } from './i18n';
const calibrationStatusLabels: Record<CalibrationStatus, string> = {
  BROUILLON: t('Brouillon'),
  SAISI: t('Saisi'),
  EN_VALIDATION: t('En validation'),
  VALIDE: t('Validé'),
  NON_CONFORME: t('Non conforme'),
};

const conformityLabels: Record<Conformity, string> = {
  CONFORME: t('Conforme'),
  NON_CONFORME: t('Non conforme'),
  NON_EVALUE: t('Non évalué'),
};

const ncStatusLabels: Record<NonConformityStatus, string> = {
  OUVERTE: t('Ouverte'),
  EN_ANALYSE: t('En analyse'),
  ACTIONS_EN_COURS: t('Actions en cours'),
  VERIFICATION: t('Vérification'),
  CLOTUREE: t('Clôturée'),
};

const gravityLabels: Record<Gravity, string> = {
  MINEURE: t('Mineure'),
  MAJEURE: t('Majeure'),
  CRITIQUE: t('Critique'),
};

const originLabels = {
  ETALONNAGE: t('Étalonnage'),
  VERIFICATION: t('Vérification'),
  MAINTENANCE: t('Maintenance'),
  AUDIT: t('Audit'),
  AUTRE: t('Autre'),
};

const initialFilters: CalibrationQuery = {
  status: '',
  pole: '',
  page: 1,
  size: 20,
};

export function CalibrationPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow={t('MODULE · ÉTALONNAGES & QUALITÉ')}
        title={t('Étalonnages et qualité')}
        description={t(
          'Saisir les mesures, soumettre au contrôle qualité, signer les décisions et piloter les non-conformités.',
        )}
        icon={Ruler}
        meta={
          <>
            <StatusBadge tone="success">
              {t('Décision signée SHA-256')}
            </StatusBadge>
            <span className="page-meta-item">
              <FileWarning size={14} /> {t('Workflow CAPA connecté')}
            </span>
          </>
        }
      />
      <AuthGate moduleName={t('Étalonnages et qualité')}>
        {(roles) => <CalibrationWorkspace roles={roles} />}
      </AuthGate>
    </div>
  );
}

function CalibrationWorkspace({ roles }: { roles: string[] }) {
  const [tab, setTab] = useState('calibrations');
  return (
    <section className="module-workspace">
      <Tabs
        label={t('Vues du module étalonnages et qualité')}
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'calibrations', label: t('Étalonnages') },
          { id: 'nonconformities', label: t('Non-conformités') },
          { id: 'plans', label: t('Plans de contrôle') },
        ]}
      />
      {tab === 'calibrations' && <CalibrationsPanel roles={roles} />}
      {tab === 'nonconformities' && <NonConformitiesPanel roles={roles} />}
      {tab === 'plans' && <CalibrationPlansPanel />}
    </section>
  );
}

function CalibrationsPanel({ roles }: { roles: string[] }) {
  const [filters, setFilters] = useState<CalibrationQuery>(initialFilters);
  const [draft, setDraft] = useState<CalibrationQuery>(initialFilters);
  const [selected, setSelected] = useState<number | null>(null);
  const result = useApiQuery<Page<Calibration>>(
    `calibrations:${JSON.stringify(filters)}`,
    (signal) => listCalibrations(filters, signal),
  );
  const items = result.status === 'ready' ? result.data.items : [];
  const waiting = items.filter(
    (item) => item.status === 'EN_VALIDATION',
  ).length;
  const nonConform = items.filter(
    (item) => item.status === 'NON_CONFORME',
  ).length;

  return (
    <>
      <div className="metrics-grid">
        <MetricCard
          label={t('Étalonnages accessibles')}
          value={
            result.status === 'ready' ? formatNumber(result.data.total) : '—'
          }
          detail={t('Selon vos pôles et rôles')}
          icon={Ruler}
          tone="info"
        />
        <MetricCard
          label={t('En attente qualité')}
          value={result.status === 'ready' ? waiting : '—'}
          detail={t('Sur cette page')}
          icon={ClipboardCheck}
          tone="warning"
        />
        <MetricCard
          label={t('Non conformes')}
          value={result.status === 'ready' ? nonConform : '—'}
          detail={t('Décisions défavorables')}
          icon={TriangleAlert}
          tone="danger"
        />
      </div>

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
        <Field label={t('Statut')}>
          <select
            value={draft.status}
            onChange={(event) =>
              setDraft({
                ...draft,
                status: event.target.value as CalibrationStatus | '',
              })
            }
          >
            <option value="">{t('Tous les statuts')}</option>
            {Object.entries(calibrationStatusLabels).map(([value, label]) => (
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
        <button
          className="button button-primary"
          type="button"
          onClick={() => setFilters({ ...draft, page: 1 })}
        >
          {t('Filtrer')}
        </button>
      </Toolbar>

      {result.status === 'loading' && (
        <SkeletonTable columns={6} label={t('Chargement des étalonnages…')} />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.total === 0 && (
        <EmptyState
          icon={Ruler}
          title={t('Aucun étalonnage pour ces filtres')}
          description={t(
            'Les campagnes d’étalonnage apparaissent ici dès qu’elles sont créées depuis un plan de contrôle ou le registre.',
          )}
        />
      )}
      {result.status === 'ready' && result.data.total > 0 && (
        <>
          <DataTable
            caption={t('Campagnes d’étalonnage accessibles')}
            head={
              <tr>
                <th scope="col">{t('Code')}</th>
                <th scope="col">{t('Équipement')}</th>
                <th scope="col">{t('Type')}</th>
                <th scope="col">{t('Date')}</th>
                <th scope="col">{t('Statut')}</th>
                <th scope="col">{t('Conformité')}</th>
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
                <td>{item.calibrationType}</td>
                <td>{formatDate(item.calibrationDate)}</td>
                <td>
                  <StatusBadge tone={toneForCalibrationStatus[item.status]}>
                    {calibrationStatusLabels[item.status]}
                  </StatusBadge>
                </td>
                <td>{conformityLabels[item.conformity]}</td>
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
        <CalibrationDetail
          id={selected}
          roles={roles}
          onClose={() => setSelected(null)}
          onChanged={result.retry}
        />
      )}
    </>
  );
}

function CalibrationDetail({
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
  const detail = useApiQuery(`calibration:${id}`, async (signal) => {
    const [item, measures] = await Promise.all([
      getCalibration(id, signal),
      calibrationMeasures(id, signal),
    ]);
    return { item, measures };
  });
  const [mode, setMode] = useState<'measures' | 'submit' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [certificate, setCertificate] = useState('');
  const [globalUncertainty, setGlobalUncertainty] = useState('');
  const [draftMeasures, setDraftMeasures] = useState<
    Array<{
      parameter: string;
      referenceValue: string;
      measuredValue: string;
      tolerance: string;
      unit: string;
      uncertainty: string;
    }>
  >([]);

  const item = detail.status === 'ready' ? detail.data.item : undefined;
  const canDecide = roles.includes('QUALITE') || roles.includes('DIRECTEUR');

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

  function openMeasures() {
    const source = detail.status === 'ready' ? detail.data.measures : [];
    const current = detail.status === 'ready' ? detail.data.item : undefined;
    setGlobalUncertainty(
      current?.globalUncertainty === null ||
        current?.globalUncertainty === undefined
        ? ''
        : String(current.globalUncertainty),
    );
    setDraftMeasures(
      source.length > 0
        ? source.map((measure: Measure) => ({
            parameter: measure.parameter,
            referenceValue: String(measure.referenceValue),
            measuredValue: String(measure.measuredValue),
            tolerance: String(measure.tolerance),
            unit: measure.unit ?? '',
            uncertainty:
              measure.uncertainty === null ? '' : String(measure.uncertainty),
          }))
        : [
            {
              parameter: '',
              referenceValue: '',
              measuredValue: '',
              tolerance: '',
              unit: '',
              uncertainty: '',
            },
          ],
    );
    setMode('measures');
  }

  function measurePayload(): MeasureInput[] {
    return draftMeasures.map((measure) => ({
      parameter: measure.parameter,
      referenceValue: Number(measure.referenceValue),
      measuredValue: Number(measure.measuredValue),
      tolerance: Number(measure.tolerance),
      unit: measure.unit || null,
      uncertainty: measure.uncertainty ? Number(measure.uncertainty) : null,
    }));
  }

  return (
    <Drawer
      title={item ? item.code : t('Étalonnage')}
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
            <StatusBadge tone={toneForCalibrationStatus[item.status]}>
              {calibrationStatusLabels[item.status]}
            </StatusBadge>
            <StatusBadge
              tone={
                item.conformity === 'CONFORME'
                  ? 'success'
                  : item.conformity === 'NON_CONFORME'
                    ? 'danger'
                    : 'neutral'
              }
            >
              {conformityLabels[item.conformity]}
            </StatusBadge>
            <span className="detail-version">
              {t('Version')} {item.version}
            </span>
          </div>

          <dl className="detail-grid">
            <div>
              <dt>{t('Type')}</dt>
              <dd>{item.calibrationType}</dd>
            </div>
            <div>
              <dt>{t('Date')}</dt>
              <dd>{formatDate(item.calibrationDate)}</dd>
            </div>
            <div>
              <dt>{t('Opérateur')}</dt>
              <dd>{formatPerson(item.operator)}</dd>
            </div>
            <div>
              <dt>{t('Prochaine échéance')}</dt>
              <dd>{formatDate(item.nextDate)}</dd>
            </div>
            <div>
              <dt>{t('Incertitude globale')}</dt>
              <dd>
                {item.globalUncertainty === null
                  ? '—'
                  : formatNumber(item.globalUncertainty, 4)}
              </dd>
            </div>
            <div>
              <dt>{t('Décidé par')}</dt>
              <dd>{formatPerson(item.decidedBy)}</dd>
            </div>
            <div>
              <dt>{t('Décidé le')}</dt>
              <dd>{formatDateTime(item.decidedAt)}</dd>
            </div>
            <div>
              <dt>{t('Certificat')}</dt>
              <dd>
                {item.certificateDocumentId ? (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() =>
                      run(async () => {
                        const proof = await certificateApi<{
                          documentId: number;
                          version: number;
                        }>('calibrations/' + item.id + '/certificate');
                        await downloadDocument(
                          {
                            id: proof.documentId,
                            name: 'certificat-' + item.code + '.pdf',
                          },
                          proof.version,
                        );
                      }, t('Téléchargement préparé.'))
                    }
                  >
                    {t('Télécharger le certificat')}
                  </button>
                ) : (
                  t('Non rattaché')
                )}
              </dd>
            </div>
          </dl>

          {item.remarks && (
            <section className="detail-section">
              <h3>{t('Remarques')}</h3>
              <p>{item.remarks}</p>
            </section>
          )}

          <section className="detail-section">
            <h3>{t('Mesures')}</h3>
            {detail.data.measures.length === 0 ? (
              <p className="muted">
                {t('Aucune mesure saisie pour le moment.')}
              </p>
            ) : (
              <div className="data-table-wrap compact">
                <table className="data-table">
                  <caption className="visually-hidden">
                    {t('Mesures et écarts de l’étalonnage')}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('Paramètre')}</th>
                      <th scope="col">{t('Référence')}</th>
                      <th scope="col">{t('Mesure')}</th>
                      <th scope="col">{t('Écart')}</th>
                      <th scope="col">{t('Tolérance')}</th>
                      <th scope="col">{t('Conforme')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.data.measures.map((measure, index) => (
                      <tr key={`${measure.parameter}-${index}`}>
                        <td>{measure.parameter}</td>
                        <td>{formatNumber(measure.referenceValue, 4)}</td>
                        <td>{formatNumber(measure.measuredValue, 4)}</td>
                        <td>{formatNumber(measure.deviation, 6)}</td>
                        <td>
                          ± {formatNumber(measure.tolerance, 4)}{' '}
                          {measure.unit ?? ''}
                        </td>
                        <td>
                          <StatusBadge
                            tone={measure.conforming ? 'success' : 'danger'}
                          >
                            {measure.conforming ? t('Oui') : t('Non')}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {item.signatureHash && <SignaturePanel id={item.id} />}

          {notice && <InlineNotice tone="success">{notice}</InlineNotice>}
          {error && <InlineNotice tone="danger">{error}</InlineNotice>}

          <section className="detail-section action-zone">
            <h3>{t('Actions autorisées')}</h3>
            <div className="button-row">
              {(item.status === 'BROUILLON' || item.status === 'SAISI') && (
                <button
                  className="button button-primary"
                  type="button"
                  onClick={openMeasures}
                >
                  <Ruler size={16} /> {t('Saisir les mesures')}
                </button>
              )}
              {item.status === 'SAISI' && (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => setMode('submit')}
                >
                  <Send className="flip-rtl" size={16} />{' '}
                  {t('Soumettre au contrôle qualité')}
                </button>
              )}
              {item.status === 'EN_VALIDATION' && canDecide && (
                <>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          decideCalibration(item.id, item.version, 'CONFORME'),
                        t('Décision CONFORME signée.'),
                      )
                    }
                  >
                    <BadgeCheck size={16} /> {t('Déclarer conforme')}
                  </button>
                  <button
                    className="button button-danger-ghost"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          decideCalibration(
                            item.id,
                            item.version,
                            'NON_CONFORME',
                          ),
                        t('Décision NON CONFORME signée.'),
                      )
                    }
                  >
                    <TriangleAlert size={16} /> {t('Déclarer non conforme')}
                  </button>
                </>
              )}
              {item.status === 'EN_VALIDATION' && !canDecide && (
                <p className="muted">
                  {t(
                    'La décision appartient au rôle Qualité. Votre accès reste en lecture.',
                  )}
                </p>
              )}
              {['VALIDE', 'NON_CONFORME'].includes(item.status) && (
                <p className="muted">
                  {t(
                    'Décision enregistrée. Le certificat et la signature restent consultables ci-dessus.',
                  )}
                </p>
              )}
            </div>

            {mode === 'measures' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      recordMeasures(
                        item.id,
                        item.version,
                        measurePayload(),
                        globalUncertainty ? Number(globalUncertainty) : null,
                      ),
                    t('Mesures enregistrées.'),
                  );
                }}
              >
                <fieldset className="parts-fieldset">
                  <legend>{t('Points de mesure')}</legend>
                  {draftMeasures.map((measure, index) => (
                    <div className="measure-row" key={index}>
                      <input
                        aria-label={t('Paramètre {index1}', {
                          index1: index + 1,
                        })}
                        required
                        placeholder={t('Paramètre')}
                        value={measure.parameter}
                        onChange={(event) =>
                          setDraftMeasures(
                            draftMeasures.map((entry, position) =>
                              position === index
                                ? { ...entry, parameter: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={t('Valeur de référence {index1}', {
                          index1: index + 1,
                        })}
                        required
                        type="number"
                        step="any"
                        placeholder={t('Référence')}
                        value={measure.referenceValue}
                        onChange={(event) =>
                          setDraftMeasures(
                            draftMeasures.map((entry, position) =>
                              position === index
                                ? {
                                    ...entry,
                                    referenceValue: event.target.value,
                                  }
                                : entry,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={t('Valeur mesurée {index1}', {
                          index1: index + 1,
                        })}
                        required
                        type="number"
                        step="any"
                        placeholder={t('Mesure')}
                        value={measure.measuredValue}
                        onChange={(event) =>
                          setDraftMeasures(
                            draftMeasures.map((entry, position) =>
                              position === index
                                ? {
                                    ...entry,
                                    measuredValue: event.target.value,
                                  }
                                : entry,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={t('Tolérance {index1}', {
                          index1: index + 1,
                        })}
                        required
                        type="number"
                        min="0"
                        step="any"
                        placeholder={t('Tolérance')}
                        value={measure.tolerance}
                        onChange={(event) =>
                          setDraftMeasures(
                            draftMeasures.map((entry, position) =>
                              position === index
                                ? { ...entry, tolerance: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={t('Unité {index1}', { index1: index + 1 })}
                        placeholder={t('Unité')}
                        maxLength={20}
                        value={measure.unit}
                        onChange={(event) =>
                          setDraftMeasures(
                            draftMeasures.map((entry, position) =>
                              position === index
                                ? { ...entry, unit: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                      <input
                        aria-label={t('Incertitude {index1}', {
                          index1: index + 1,
                        })}
                        type="number"
                        min="0"
                        step="any"
                        placeholder={t('Incertitude')}
                        value={measure.uncertainty}
                        onChange={(event) =>
                          setDraftMeasures(
                            draftMeasures.map((entry, position) =>
                              position === index
                                ? { ...entry, uncertainty: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                      <button
                        className="icon-button"
                        type="button"
                        aria-label={t('Supprimer la mesure {index1}', {
                          index1: index + 1,
                        })}
                        onClick={() =>
                          setDraftMeasures(
                            draftMeasures.filter(
                              (_, position) => position !== index,
                            ),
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
                      setDraftMeasures([
                        ...draftMeasures,
                        {
                          parameter: '',
                          referenceValue: '',
                          measuredValue: '',
                          tolerance: '',
                          unit: '',
                          uncertainty: '',
                        },
                      ])
                    }
                  >
                    <Plus size={14} /> {t('Ajouter un point')}
                  </button>
                </fieldset>
                <Field label={t('Incertitude globale (optionnel)')}>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={globalUncertainty}
                    onChange={(event) =>
                      setGlobalUncertainty(event.target.value)
                    }
                  />
                </Field>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Enregistrer les mesures')}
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

            {mode === 'submit' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      submitCalibration(
                        item.id,
                        item.version,
                        Number(certificate),
                      ),
                    t('Étalonnage soumis au contrôle qualité.'),
                  );
                }}
              >
                <CertificatePicker
                  equipmentId={item.equipmentId}
                  pole={item.pole}
                  value={certificate}
                  onChange={setCertificate}
                />
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Soumettre')}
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
          </section>
        </>
      )}
    </Drawer>
  );
}

function SignaturePanel({ id }: { id: number }) {
  const signature = useApiQuery(`signature:${id}`, (signal) =>
    calibrationSignature(id, signal),
  );
  return (
    <section className="detail-section signature-panel">
      <h3>
        <Signature size={17} /> {t('Signature de décision')}
      </h3>
      {signature.status === 'loading' && (
        <p className="muted">{t('Vérification…')}</p>
      )}
      {signature.status === 'error' && (
        <p className="muted">{t('Signature momentanément indisponible.')}</p>
      )}
      {signature.status === 'ready' && (
        <>
          <div className="signature-row">
            <code>{signature.data.signatureHash}</code>
            <CopyButton value={signature.data.signatureHash} />
          </div>
          <StatusBadge tone={signature.data.valid ? 'success' : 'danger'}>
            {signature.data.valid
              ? t('Empreinte vérifiée')
              : t('Empreinte invalide')}
          </StatusBadge>
        </>
      )}
    </section>
  );
}

function NonConformitiesPanel({ roles }: { roles: string[] }) {
  const [filters, setFilters] = useState({
    status: '' as NonConformityStatus | '',
    pole: '',
    page: 1,
    size: 20,
  });
  const [draft, setDraft] = useState(filters);
  const [selected, setSelected] = useState<number | null>(null);
  const result = useApiQuery<Page<NonConformity>>(
    `nonconformities:${JSON.stringify(filters)}`,
    (signal) => listNonConformities(filters, signal),
  );
  const items = result.status === 'ready' ? result.data.items : [];
  const open = items.filter((item) => item.status !== 'CLOTUREE').length;
  const major = items.filter(
    (item) => item.gravity !== 'MINEURE' && item.status !== 'CLOTUREE',
  ).length;

  return (
    <>
      <div className="metrics-grid">
        <MetricCard
          label={t('Non-conformités accessibles')}
          value={
            result.status === 'ready' ? formatNumber(result.data.total) : '—'
          }
          detail={t('Selon vos pôles et rôles')}
          icon={FileWarning}
          tone="info"
        />
        <MetricCard
          label={t('Ouvertes sur cette page')}
          value={result.status === 'ready' ? open : '—'}
          detail={t('Traitement en cours')}
          icon={TriangleAlert}
          tone="warning"
        />
        <MetricCard
          label={t('Majeures ou critiques')}
          value={result.status === 'ready' ? major : '—'}
          detail={t('Bloquantes pour l’équipement')}
          icon={TriangleAlert}
          tone="danger"
        />
      </div>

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
        <Field label={t('Statut')}>
          <select
            value={draft.status}
            onChange={(event) =>
              setDraft({
                ...draft,
                status: event.target.value as NonConformityStatus | '',
              })
            }
          >
            <option value="">{t('Tous les statuts')}</option>
            {Object.entries(ncStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t('Pôle')}>
          <input
            value={draft.pole}
            placeholder={t('Ex. CHIM')}
            onChange={(event) =>
              setDraft({ ...draft, pole: event.target.value })
            }
          />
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
          label={t('Chargement des non-conformités…')}
        />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.total === 0 && (
        <EmptyState
          icon={CheckCircle2}
          title={t('Aucune non-conformité pour ces filtres')}
          description={t(
            'Les non-conformités ouvertes par la qualité ou une décision d’étalonnage apparaissent ici.',
          )}
        />
      )}
      {result.status === 'ready' && result.data.total > 0 && (
        <>
          <DataTable
            caption={t('Non-conformités accessibles')}
            head={
              <tr>
                <th scope="col">{t('Code')}</th>
                <th scope="col">{t('Équipement')}</th>
                <th scope="col">{t('Origine')}</th>
                <th scope="col">{t('Gravité')}</th>
                <th scope="col">{t('Statut')}</th>
                <th scope="col">{t('Ouverte le')}</th>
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
                <td>{originLabels[item.origin]}</td>
                <td>
                  <StatusBadge tone={toneForGravity[item.gravity]}>
                    {gravityLabels[item.gravity]}
                  </StatusBadge>
                </td>
                <td>
                  <StatusBadge tone={toneForNcStatus[item.status]}>
                    {ncStatusLabels[item.status]}
                  </StatusBadge>
                </td>
                <td>{formatDate(item.openedAt)}</td>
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
        <NonConformityDetail
          id={selected}
          roles={roles}
          onClose={() => setSelected(null)}
          onChanged={result.retry}
        />
      )}
    </>
  );
}

function NonConformityDetail({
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
  const detail = useApiQuery(`nonconformity:${id}`, async (signal) => {
    const [item, actions] = await Promise.all([
      getNonConformity(id, signal),
      nonConformityActions(id, signal),
    ]);
    return { item, actions };
  });
  const [mode, setMode] = useState<'analysis' | 'action' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cause, setCause] = useState('');
  const [impact, setImpact] = useState('');
  const [actionType, setActionType] = useState<'CORRECTIVE' | 'PREVENTIVE'>(
    'CORRECTIVE',
  );
  const [actionDescription, setActionDescription] = useState('');
  const [responsible, setResponsible] = useState('');
  const [dueDate, setDueDate] = useState('');

  const item = detail.status === 'ready' ? detail.data.item : undefined;
  const actions = detail.status === 'ready' ? detail.data.actions : [];
  const canManage =
    roles.includes('QUALITE') ||
    roles.includes('DIRECTEUR') ||
    roles.includes('RESPONSABLE_POLE');
  const openActions = actions.filter((action) => !action.done).length;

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

  return (
    <Drawer
      title={item ? item.code : t('Non-conformité')}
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
            <StatusBadge tone={toneForNcStatus[item.status]}>
              {ncStatusLabels[item.status]}
            </StatusBadge>
            <StatusBadge tone={toneForGravity[item.gravity]}>
              {gravityLabels[item.gravity]}
            </StatusBadge>
            <span className="detail-version">
              {t('Version')} {item.version}
            </span>
          </div>
          <p className="detail-description">{item.description}</p>
          <dl className="detail-grid">
            <div>
              <dt>{t('Origine')}</dt>
              <dd>{originLabels[item.origin]}</dd>
            </div>
            <div>
              <dt>{t('Ouverte par')}</dt>
              <dd>{formatPerson(item.openedBy)}</dd>
            </div>
            <div>
              <dt>{t('Ouverte le')}</dt>
              <dd>{formatDateTime(item.openedAt)}</dd>
            </div>
            <div>
              <dt>{t('Étalonnage lié')}</dt>
              <dd>{item.calibrationId ?? '—'}</dd>
            </div>
            <div>
              <dt>{t('Cause racine')}</dt>
              <dd>{item.cause ?? t('À analyser')}</dd>
            </div>
            <div>
              <dt>{t('Impact')}</dt>
              <dd>{item.impactAnalysis ?? t('À analyser')}</dd>
            </div>
            <div>
              <dt>{t('Clôturée par')}</dt>
              <dd>{formatPerson(item.closedBy)}</dd>
            </div>
            <div>
              <dt>{t('Clôturée le')}</dt>
              <dd>{formatDateTime(item.closedAt)}</dd>
            </div>
          </dl>

          <section className="detail-section">
            <h3>{t('Actions correctives et préventives')}</h3>
            {actions.length === 0 ? (
              <p className="muted">{t('Aucune action définie.')}</p>
            ) : (
              <ul className="action-list">
                {actions.map((action) => (
                  <li
                    key={action.id}
                    className={action.done ? 'action-done' : ''}
                  >
                    <span className="action-type">{action.type}</span>
                    <div>
                      <strong>{action.description}</strong>
                      <small>
                        {t('{responsible} · échéance {dueDate}', {
                          responsible: action.responsible,
                          dueDate: formatDate(action.dueDate),
                        })}
                      </small>
                    </div>
                    {action.done ? (
                      <StatusBadge tone="success">{t('Terminée')}</StatusBadge>
                    ) : (
                      canManage && (
                        <button
                          className="button button-small button-secondary"
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            run(
                              () =>
                                completeCorrectiveAction(item.id, action.id),
                              t('Action marquée comme terminée.'),
                            )
                          }
                        >
                          {t('Terminer')}
                        </button>
                      )
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {notice && <InlineNotice tone="success">{notice}</InlineNotice>}
          {error && <InlineNotice tone="danger">{error}</InlineNotice>}

          <section className="detail-section action-zone">
            <h3>{t('Actions autorisées')}</h3>
            <div className="button-row">
              {item.status === 'OUVERTE' && canManage && (
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => setMode('analysis')}
                >
                  {t('Analyser la cause et l’impact')}
                </button>
              )}
              {(item.status === 'EN_ANALYSE' ||
                item.status === 'ACTIONS_EN_COURS') &&
                canManage && (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => setMode('action')}
                  >
                    <Plus size={16} /> {t('Ajouter une action')}
                  </button>
                )}
              {item.status === 'EN_ANALYSE' && canManage && (
                <button
                  className="button button-primary"
                  type="button"
                  disabled={busy || actions.length === 0}
                  onClick={() =>
                    run(
                      () => startNonConformityActions(item.id, item.version),
                      t('Traitement des actions démarré.'),
                    )
                  }
                >
                  {t('Démarrer le traitement')}
                </button>
              )}
              {item.status === 'ACTIONS_EN_COURS' && canManage && (
                <button
                  className="button button-primary"
                  type="button"
                  disabled={busy || openActions > 0}
                  onClick={() =>
                    run(
                      () =>
                        requestNonConformityVerification(item.id, item.version),
                      t('Vérification demandée.'),
                    )
                  }
                >
                  {t('Demander la vérification')}
                </button>
              )}
              {item.status === 'ACTIONS_EN_COURS' && openActions > 0 && (
                <p className="muted">
                  {t(
                    '{count} action(s) restent à terminer avant la vérification.',
                    { count: openActions },
                  )}
                </p>
              )}
              {item.status === 'VERIFICATION' && canManage && (
                <>
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => verifyNonConformity(item.id, item.version, true),
                        t('Non-conformité clôturée.'),
                      )
                    }
                  >
                    <CheckCircle2 size={16} /> {t('Vérifier et clôturer')}
                  </button>
                  <button
                    className="button button-danger-ghost"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => verifyNonConformity(item.id, item.version, false),
                        t('Vérification jugée inefficace.'),
                      )
                    }
                  >
                    {t('Juger inefficace')}
                  </button>
                </>
              )}
              {item.status === 'CLOTUREE' && (
                <p className="muted">
                  {t(
                    'Non-conformité clôturée. L’historique reste consultable.',
                  )}
                </p>
              )}
              {!canManage && item.status !== 'CLOTUREE' && (
                <p className="muted">
                  {t(
                    'Le pilotage des non-conformités est réservé aux rôles Qualité, Direction et Responsable de pôle.',
                  )}
                </p>
              )}
            </div>

            {mode === 'analysis' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      analyseNonConformity(
                        item.id,
                        item.version,
                        cause,
                        impact,
                      ),
                    t('Analyse enregistrée.'),
                  );
                }}
              >
                <Field label={t('Cause racine')}>
                  <textarea
                    required
                    rows={3}
                    maxLength={4000}
                    value={cause}
                    onChange={(event) => setCause(event.target.value)}
                  />
                </Field>
                <Field label={t('Analyse d’impact')}>
                  <textarea
                    required
                    rows={3}
                    maxLength={4000}
                    value={impact}
                    onChange={(event) => setImpact(event.target.value)}
                  />
                </Field>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Enregistrer l’analyse')}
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

            {mode === 'action' && (
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(
                    () =>
                      addCorrectiveAction(item.id, {
                        type: actionType,
                        description: actionDescription,
                        responsible,
                        dueDate: dueDate || null,
                      }),
                    t('Action ajoutée.'),
                  );
                }}
              >
                <div className="field-row">
                  <Field label={t('Type')}>
                    <select
                      value={actionType}
                      onChange={(event) =>
                        setActionType(
                          event.target.value as 'CORRECTIVE' | 'PREVENTIVE',
                        )
                      }
                    >
                      <option value="CORRECTIVE">{t('Corrective')}</option>
                      <option value="PREVENTIVE">{t('Préventive')}</option>
                    </select>
                  </Field>
                  <Field label={t('Responsable')}>
                    <input
                      required
                      maxLength={255}
                      value={responsible}
                      onChange={(event) => setResponsible(event.target.value)}
                    />
                  </Field>
                  <Field label={t('Échéance')}>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(event) => setDueDate(event.target.value)}
                    />
                  </Field>
                </div>
                <Field label={t('Description de l’action')}>
                  <textarea
                    required
                    rows={3}
                    maxLength={4000}
                    value={actionDescription}
                    onChange={(event) =>
                      setActionDescription(event.target.value)
                    }
                  />
                </Field>
                <div className="button-row">
                  <button
                    className="button button-primary"
                    type="submit"
                    disabled={busy}
                  >
                    {t('Ajouter l’action')}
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
          </section>
        </>
      )}
    </Drawer>
  );
}

function CalibrationPlansPanel() {
  const [filters, setFilters] = useState({
    pole: '',
    dueWithinDays: 30,
    page: 1,
    size: 20,
  });
  const [draft, setDraft] = useState(filters);
  const result = useApiQuery<Page<import('./calibrationApi').CalibrationPlan>>(
    `calibrationplans:${JSON.stringify(filters)}`,
    (signal) => listCalibrationPlans(filters, signal),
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
          label={t('Chargement des plans de contrôle…')}
        />
      )}
      {result.status === 'error' && (
        <ProblemPanel error={result.error} onRetry={result.retry} />
      )}
      {result.status === 'ready' && result.data.total === 0 && (
        <EmptyState
          icon={CalendarClock}
          title={t('Aucun plan de contrôle sur cette échéance')}
          description={t(
            'Les plans actifs apparaissent ici avec leur paramètre, leur tolérance et leur prochaine date.',
          )}
        />
      )}
      {result.status === 'ready' && result.data.total > 0 && (
        <>
          <DataTable
            caption={t('Plans de contrôle métrologique')}
            head={
              <tr>
                <th scope="col">{t('Équipement')}</th>
                <th scope="col">{t('Type')}</th>
                <th scope="col">{t('Paramètre')}</th>
                <th scope="col">{t('Tolérance')}</th>
                <th scope="col">{t('Périodicité')}</th>
                <th scope="col">{t('Prochaine échéance')}</th>
                <th scope="col">{t('État')}</th>
              </tr>
            }
          >
            {result.data.items.map((plan) => (
              <tr key={plan.id}>
                <td>
                  <strong>{plan.equipmentCode}</strong>
                  <small className="cell-detail">{plan.pole}</small>
                </td>
                <td>{plan.calibrationType}</td>
                <td>{plan.parameter}</td>
                <td>
                  ± {formatNumber(plan.tolerance, 4)} {plan.unit ?? ''}
                </td>
                <td>
                  {t('Tous les {days} jours', { days: plan.periodicityDays })}
                </td>
                <td>{formatDate(plan.nextDueDate)}</td>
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
