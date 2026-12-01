import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  ClipboardList,
  Flag,
  History,
  Printer,
  QrCode as QrIcon,
  Ruler,
  ShieldAlert,
  Timer,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { AuthGate } from './AuthGate';
import { QrCode } from './QrCode';
import type { EquipmentState } from './equipmentApi';
import {
  buildTimeline,
  kindLabels,
  lifeRecordUrl,
  lifeStats,
  loadLifeRecord,
  type DueLight,
  type LifeEvent,
  type LifeEventKind,
  type LifeRecord,
  type LifeSource,
} from './lifeRecord';
import { demoLifeRecord } from './lifeRecordDemo';
import {
  CopyButton,
  EmptyState,
  InlineNotice,
  MetricCard,
  MockBanner,
  PageHeader,
  ProblemPanel,
  SkeletonTable,
  StatusBadge,
  Tabs,
  cx,
  formatDate,
  formatNumber,
  type Tone,
} from './ui';
import { useApiQuery } from './useApiQuery';

import { t } from './i18n';
const stateMeta: Record<EquipmentState, { label: string; tone: Tone }> = {
  FONCTIONNEL: { label: t('Fonctionnel'), tone: 'success' },
  EN_MAINTENANCE: { label: t('En maintenance'), tone: 'warning' },
  HORS_SERVICE: { label: t('Hors service'), tone: 'danger' },
  REFORME: { label: t('Réformé'), tone: 'neutral' },
};

const kindIcons: Record<LifeEventKind, LucideIcon> = {
  identity: Flag,
  maintenance: Wrench,
  calibration: Ruler,
  quality: ShieldAlert,
};

const sourceLabels: Record<LifeSource, string> = {
  maintenance: t('maintenance'),
  calibration: t('étalonnages'),
  quality: t('non-conformités'),
};

const dueMeta: Record<DueLight, { label: string; tone: Tone }> = {
  green: { label: t('Vert · à jour'), tone: 'success' },
  orange: { label: t('Orange · sous 30 jours'), tone: 'warning' },
  red: { label: t('Rouge · dépassé'), tone: 'danger' },
  none: { label: t('Aucune échéance connue'), tone: 'neutral' },
};

type Filter = 'all' | LifeSource;

export function LifeRecordPage({
  id,
  demo,
  onBack,
}: {
  id: number;
  demo: boolean;
  onBack: () => void;
}) {
  return (
    <div className="page life-record">
      <button
        className="button button-secondary button-small life-back"
        type="button"
        onClick={onBack}
      >
        <ArrowLeft className="flip-rtl" size={14} aria-hidden="true" />{' '}
        {t('Retour au registre')}
      </button>
      {demo ? (
        <LifeRecordLoader id={id} demo />
      ) : (
        <AuthGate moduleName={t('Équipements')}>
          {() => <LifeRecordLoader id={id} demo={false} />}
        </AuthGate>
      )}
    </div>
  );
}

function LifeRecordLoader({ id, demo }: { id: number; demo: boolean }) {
  const query = useApiQuery(`life-record:${demo}:${id}`, (signal) =>
    demo ? Promise.resolve(demoLifeRecord(id)) : loadLifeRecord(id, signal),
  );
  if (query.status === 'loading')
    return (
      <SkeletonTable columns={4} label={t('Chargement de la fiche de vie…')} />
    );
  if (query.status === 'error')
    return (
      <ProblemPanel
        error={query.error}
        title={t('Fiche de vie indisponible')}
        onRetry={query.retry}
      />
    );
  return <LifeRecordView record={query.data} demo={demo} />;
}

export function LifeRecordView({
  record,
  demo,
  now,
}: {
  record: LifeRecord;
  demo: boolean;
  now?: Date;
}) {
  const { equipment } = record;
  const [filter, setFilter] = useState<Filter>('all');
  const [newestFirst, setNewestFirst] = useState(false);
  const [today] = useState(() => now ?? new Date());

  const events = useMemo(() => buildTimeline(record), [record]);
  const stats = useMemo(() => lifeStats(record, today), [record, today]);
  const url = lifeRecordUrl(equipment.id, window.location.origin);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(
    window.location.hostname,
  );
  const state = stateMeta[equipment.state];
  const due = dueMeta[stats.dueLight];

  useEffect(() => {
    function reset() {
      delete document.body.dataset.print;
    }
    window.addEventListener('afterprint', reset);
    return () => {
      window.removeEventListener('afterprint', reset);
      reset();
    };
  }, []);

  function print(target: 'record' | 'label') {
    document.body.dataset.print = target;
    window.print();
  }

  const count = (kind: LifeSource) =>
    events.filter((event) => event.kind === kind).length;
  const visible = events.filter(
    (event) => filter === 'all' || event.kind === filter,
  );
  const ordered = newestFirst ? [...visible].reverse() : visible;
  const years: Array<{ year: string; events: LifeEvent[] }> = [];
  for (const event of ordered) {
    const year = event.at.slice(0, 4);
    const group = years[years.length - 1];
    if (group?.year === year) group.events.push(event);
    else years.push({ year, events: [event] });
  }

  const identity: Array<[string, string | null]> = [
    [t('Code'), equipment.code],
    [t('Pôle'), equipment.pole],
    [t('Type'), equipment.type],
    [t('Fabricant'), equipment.manufacturer],
    [t('Modèle'), equipment.model],
    [t('Numéro de série'), equipment.serialNumber],
    [t('Localisation'), equipment.location],
    [t('Mise en service'), equipment.commissionedOn],
    [t('Fin de garantie'), equipment.warrantyUntil],
    [t('Responsable scientifique'), equipment.scientificOwner],
    [t('Responsable technique'), equipment.technicalOwner],
  ];

  return (
    <>
      <PageHeader
        eyebrow={t('FICHE DE VIE · {code}', { code: equipment.code })}
        title={equipment.name}
        description={t(
          'Chronologie complète de l’appareil : mise en service, pannes, maintenances, étalonnages et non-conformités.',
        )}
        icon={ClipboardList}
        meta={
          <>
            <code className="code page-code">{equipment.code}</code>
            <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
            {equipment.archived && (
              <StatusBadge tone="neutral">{t('Archivé')}</StatusBadge>
            )}
            {demo && (
              <StatusBadge tone="warning">
                {t('Exemple fictif · aucune API appelée')}
              </StatusBadge>
            )}
          </>
        }
        actions={
          <>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => print('record')}
            >
              <Printer size={15} aria-hidden="true" /> {t('Imprimer la fiche')}
            </button>
            <button
              className="button button-primary"
              type="button"
              onClick={() => print('label')}
            >
              <QrIcon size={15} aria-hidden="true" />{' '}
              {t('Imprimer l’étiquette QR')}
            </button>
          </>
        }
      />

      {demo && (
        <MockBanner
          module={t('Fiche de vie')}
          detail={t(
            'Cet appareil et son historique sont inventés pour la démonstration ; ils reprennent la structure de la fiche de vie papier du CAC. Connectez-vous et ouvrez un équipement du registre pour lire les données réelles.',
          )}
        />
      )}
      {record.unavailable.length > 0 && (
        <InlineNotice tone="warning">
          {t(
            'Historique incomplet : les données {sources} ne sont pas accessibles avec votre compte ou le service ne répond pas.',
            {
              sources: record.unavailable
                .map((source) => sourceLabels[source])
                .join(', '),
            },
          )}
        </InlineNotice>
      )}
      {record.truncated && (
        <InlineNotice tone="info">
          {t(
            'Seuls les 100 enregistrements les plus récents de chaque module sont affichés.',
          )}
        </InlineNotice>
      )}

      <ol className="status-rail" aria-label={t('Situation actuelle')}>
        <li>
          <small>{t('État actuel')}</small>
          <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
        </li>
        <li>
          <small>{t('Cause')}</small>
          <strong>
            {stats.openIntervention
              ? t('Intervention {code} ouverte', {
                  code: stats.openIntervention.code,
                })
              : stats.openNonConformities > 0
                ? t('{formatNumber} non-conformité(s) ouverte(s)', {
                    formatNumber: formatNumber(stats.openNonConformities),
                  })
                : t('Aucune intervention ni non-conformité ouverte')}
          </strong>
        </li>
        <li>
          <small>{t('Prochaine échéance d’étalonnage')}</small>
          <strong>
            {stats.nextCalibrationDue
              ? formatDate(stats.nextCalibrationDue)
              : t('Non planifiée')}
          </strong>
          <StatusBadge tone={due.tone}>{due.label}</StatusBadge>
        </li>
      </ol>

      <div className="life-layout">
        <div className="life-main">
          <div className="metrics-grid">
            <MetricCard
              label={t('Interventions')}
              value={formatNumber(stats.interventions)}
              detail={t('dont {count} corrective(s)', {
                count: formatNumber(stats.corrective),
              })}
              icon={Wrench}
              tone="info"
            />
            <MetricCard
              label={t('Coût cumulé')}
              value={`${formatNumber(stats.totalCost)} MAD`}
              detail={t('Somme des interventions chiffrées')}
              icon={Wallet}
              tone="neutral"
            />
            <MetricCard
              label={t('Indisponibilité')}
              value={`${formatNumber(stats.downtimeHours, 1)} h`}
              detail={
                stats.mttrHours === null
                  ? t('MTTR non mesurable')
                  : stats.mtbfDays === null
                    ? t('MTTR {mttr} h · MTBF —', {
                        mttr: formatNumber(stats.mttrHours, 1),
                      })
                    : t('MTTR {mttr} h · MTBF {mtbf} j', {
                        mttr: formatNumber(stats.mttrHours, 1),
                        mtbf: formatNumber(stats.mtbfDays),
                      })
              }
              icon={Timer}
              tone={stats.corrective > 0 ? 'warning' : 'success'}
            />
            <MetricCard
              label={t('Dernier étalonnage')}
              value={
                stats.lastCalibration
                  ? formatDate(stats.lastCalibration.calibrationDate)
                  : '—'
              }
              detail={
                stats.lastCalibration
                  ? stats.lastCalibration.conformity === 'CONFORME'
                    ? t('Conforme')
                    : stats.lastCalibration.conformity === 'NON_CONFORME'
                      ? t('Non conforme')
                      : t('Non évalué')
                  : t('Aucun étalonnage enregistré')
              }
              icon={CalendarClock}
              tone={
                stats.dueLight === 'red'
                  ? 'danger'
                  : stats.dueLight === 'orange'
                    ? 'warning'
                    : 'success'
              }
            />
          </div>

          <section className="lifeline-panel" aria-labelledby="lifeline-title">
            <header className="lifeline-header">
              <div>
                <h2 id="lifeline-title">
                  <History size={17} aria-hidden="true" /> {t('Chronologie')}
                </h2>
                <p aria-live="polite">
                  {newestFirst
                    ? t(
                        '{count} événement(s) · du plus récent au plus ancien',
                        {
                          count: formatNumber(visible.length),
                        },
                      )
                    : t(
                        '{count} événement(s) · du plus ancien au plus récent',
                        {
                          count: formatNumber(visible.length),
                        },
                      )}
                </p>
              </div>
              <button
                className="button button-secondary button-small"
                type="button"
                aria-pressed={newestFirst}
                onClick={() => setNewestFirst((value) => !value)}
              >
                {t('Plus récent d’abord')}
              </button>
            </header>
            <Tabs
              label={t('Filtrer la chronologie')}
              active={filter}
              onChange={(value) => setFilter(value as Filter)}
              tabs={[
                { id: 'all', label: t('Tout'), count: events.length },
                {
                  id: 'maintenance',
                  label: t('Maintenance'),
                  count: count('maintenance'),
                },
                {
                  id: 'calibration',
                  label: t('Étalonnage'),
                  count: count('calibration'),
                },
                { id: 'quality', label: t('Qualité'), count: count('quality') },
              ]}
            />
            {years.length === 0 ? (
              <EmptyState
                icon={History}
                title={t('Aucun événement à afficher')}
                description={
                  filter === 'all'
                    ? t(
                        'Aucune date de mise en service, intervention ni étalonnage n’est encore enregistré pour cet appareil.',
                      )
                    : t(
                        'Aucun événement de ce type pour cet appareil. Choisissez « Tout » pour revoir la chronologie complète.',
                      )
                }
              />
            ) : (
              years.map((group) => (
                <section className="lifeline-year" key={group.year}>
                  <h3>{group.year}</h3>
                  <ol className="lifeline">
                    {group.events.map((event) => {
                      const Icon = kindIcons[event.kind];
                      return (
                        <li
                          key={event.id}
                          className={cx(
                            'lifeline-event',
                            `lifeline-${event.kind}`,
                          )}
                        >
                          <span className="lifeline-marker" aria-hidden="true">
                            <Icon size={15} />
                          </span>
                          <div className="lifeline-card">
                            <p className="lifeline-when">
                              <time dateTime={event.at}>
                                {formatDate(event.at)}
                              </time>
                              <span>{kindLabels[event.kind]}</span>
                            </p>
                            <div className="lifeline-title">
                              <strong>{event.title}</strong>
                              <StatusBadge tone={event.tone}>
                                {event.badge}
                              </StatusBadge>
                            </div>
                            {event.detail && <p>{event.detail}</p>}
                            {event.facts.length > 0 && (
                              <ul className="lifeline-facts">
                                {event.facts.map((fact) => (
                                  <li key={fact}>{fact}</li>
                                ))}
                              </ul>
                            )}
                            {event.reference && (
                              <code className="code">{event.reference}</code>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))
            )}
          </section>
        </div>

        <aside className="life-aside">
          <section className="identity-card" aria-labelledby="identity-title">
            <h2 id="identity-title">{t('Identité de l’appareil')}</h2>
            <dl>
              {identity.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {value
                      ? /^\d{4}-\d{2}-\d{2}$/.test(value)
                        ? formatDate(value)
                        : value
                      : '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="qr-panel" aria-labelledby="qr-title">
            <h2 id="qr-title">{t('Étiquette QR')}</h2>
            <div className="qr-label">
              <QrCode
                value={url}
                label={t('QR code vers la fiche de vie {code}', {
                  code: equipment.code,
                })}
              />
              <div className="qr-label-copy">
                <span className="qr-brand">{t('LabSphere · CAC-UCA')}</span>
                <strong>{equipment.code}</strong>
                <span>{equipment.name}</span>
                <small>
                  {t('Scanner pour ouvrir la fiche de vie')}{' '}
                  <ArrowRight
                    className="flip-rtl"
                    size={11}
                    aria-hidden="true"
                  />
                </small>
              </div>
            </div>
            <p className="qr-url">
              <code>{url}</code>
              <CopyButton value={url} label={t('Copier le lien')} />
            </p>
            {local && (
              <InlineNotice tone="warning">
                {t(
                  'Ce QR pointe vers votre poste ({host}). Générez l’étiquette à coller depuis la plateforme déployée.',
                  { host: window.location.host },
                )}
              </InlineNotice>
            )}
            <p className="qr-hint">
              {t(
                'La fiche reste protégée : après le scan, une connexion LabSphere est demandée.',
              )}
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
