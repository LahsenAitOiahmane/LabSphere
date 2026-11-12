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

const stateMeta: Record<EquipmentState, { label: string; tone: Tone }> = {
  FONCTIONNEL: { label: 'Fonctionnel', tone: 'success' },
  EN_MAINTENANCE: { label: 'En maintenance', tone: 'warning' },
  HORS_SERVICE: { label: 'Hors service', tone: 'danger' },
  REFORME: { label: 'Réformé', tone: 'neutral' },
};

const kindIcons: Record<LifeEventKind, LucideIcon> = {
  identity: Flag,
  maintenance: Wrench,
  calibration: Ruler,
  quality: ShieldAlert,
};

const sourceLabels: Record<LifeSource, string> = {
  maintenance: 'maintenance',
  calibration: 'étalonnages',
  quality: 'non-conformités',
};

const dueMeta: Record<DueLight, { label: string; tone: Tone }> = {
  green: { label: 'Vert · à jour', tone: 'success' },
  orange: { label: 'Orange · sous 30 jours', tone: 'warning' },
  red: { label: 'Rouge · dépassé', tone: 'danger' },
  none: { label: 'Aucune échéance connue', tone: 'neutral' },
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
        <ArrowLeft size={14} aria-hidden="true" /> Retour au registre
      </button>
      {demo ? (
        <LifeRecordLoader id={id} demo />
      ) : (
        <AuthGate moduleName="Équipements">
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
    return <SkeletonTable columns={4} label="Chargement de la fiche de vie…" />;
  if (query.status === 'error')
    return (
      <ProblemPanel
        error={query.error}
        title="Fiche de vie indisponible"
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
    ['Code', equipment.code],
    ['Pôle', equipment.pole],
    ['Type', equipment.type],
    ['Fabricant', equipment.manufacturer],
    ['Modèle', equipment.model],
    ['Numéro de série', equipment.serialNumber],
    ['Localisation', equipment.location],
    ['Mise en service', equipment.commissionedOn],
    ['Fin de garantie', equipment.warrantyUntil],
    ['Responsable scientifique', equipment.scientificOwner],
    ['Responsable technique', equipment.technicalOwner],
  ];

  return (
    <>
      <PageHeader
        eyebrow={`FICHE DE VIE · ${equipment.code}`}
        title={equipment.name}
        description="Chronologie complète de l’appareil : mise en service, pannes, maintenances, étalonnages et non-conformités."
        icon={ClipboardList}
        meta={
          <>
            <code className="code page-code">{equipment.code}</code>
            <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
            {equipment.archived && (
              <StatusBadge tone="neutral">Archivé</StatusBadge>
            )}
            {demo && (
              <StatusBadge tone="warning">
                Exemple fictif · aucune API appelée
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
              <Printer size={15} aria-hidden="true" /> Imprimer la fiche
            </button>
            <button
              className="button button-primary"
              type="button"
              onClick={() => print('label')}
            >
              <QrIcon size={15} aria-hidden="true" /> Imprimer l’étiquette QR
            </button>
          </>
        }
      />

      {demo && (
        <MockBanner
          module="Fiche de vie"
          detail="Cet appareil et son historique sont inventés pour la démonstration ; ils reprennent la structure de la fiche de vie papier du CAC. Connectez-vous et ouvrez un équipement du registre pour lire les données réelles."
        />
      )}
      {record.unavailable.length > 0 && (
        <InlineNotice tone="warning">
          Historique incomplet : les données{' '}
          {record.unavailable.map((source) => sourceLabels[source]).join(', ')}{' '}
          ne sont pas accessibles avec votre compte ou le service ne répond pas.
        </InlineNotice>
      )}
      {record.truncated && (
        <InlineNotice tone="info">
          Seuls les 100 enregistrements les plus récents de chaque module sont
          affichés.
        </InlineNotice>
      )}

      <ol className="status-rail" aria-label="Situation actuelle">
        <li>
          <small>État actuel</small>
          <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
        </li>
        <li>
          <small>Cause</small>
          <strong>
            {stats.openIntervention
              ? `Intervention ${stats.openIntervention.code} ouverte`
              : stats.openNonConformities > 0
                ? `${formatNumber(stats.openNonConformities)} non-conformité(s) ouverte(s)`
                : 'Aucune intervention ni non-conformité ouverte'}
          </strong>
        </li>
        <li>
          <small>Prochaine échéance d’étalonnage</small>
          <strong>
            {stats.nextCalibrationDue
              ? formatDate(stats.nextCalibrationDue)
              : 'Non planifiée'}
          </strong>
          <StatusBadge tone={due.tone}>{due.label}</StatusBadge>
        </li>
      </ol>

      <div className="life-layout">
        <div className="life-main">
          <div className="metrics-grid">
            <MetricCard
              label="Interventions"
              value={formatNumber(stats.interventions)}
              detail={`dont ${formatNumber(stats.corrective)} corrective(s)`}
              icon={Wrench}
              tone="info"
            />
            <MetricCard
              label="Coût cumulé"
              value={`${formatNumber(stats.totalCost)} MAD`}
              detail="Somme des interventions chiffrées"
              icon={Wallet}
              tone="neutral"
            />
            <MetricCard
              label="Indisponibilité"
              value={`${formatNumber(stats.downtimeHours, 1)} h`}
              detail={
                stats.mttrHours === null
                  ? 'MTTR non mesurable'
                  : `MTTR ${formatNumber(stats.mttrHours, 1)} h · MTBF ${
                      stats.mtbfDays === null
                        ? '—'
                        : `${formatNumber(stats.mtbfDays)} j`
                    }`
              }
              icon={Timer}
              tone={stats.corrective > 0 ? 'warning' : 'success'}
            />
            <MetricCard
              label="Dernier étalonnage"
              value={
                stats.lastCalibration
                  ? formatDate(stats.lastCalibration.calibrationDate)
                  : '—'
              }
              detail={
                stats.lastCalibration
                  ? stats.lastCalibration.conformity === 'CONFORME'
                    ? 'Conforme'
                    : stats.lastCalibration.conformity === 'NON_CONFORME'
                      ? 'Non conforme'
                      : 'Non évalué'
                  : 'Aucun étalonnage enregistré'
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
                  <History size={17} aria-hidden="true" /> Chronologie
                </h2>
                <p aria-live="polite">
                  {formatNumber(visible.length)} événement(s) ·{' '}
                  {newestFirst
                    ? 'du plus récent au plus ancien'
                    : 'du plus ancien au plus récent'}
                </p>
              </div>
              <button
                className="button button-secondary button-small"
                type="button"
                aria-pressed={newestFirst}
                onClick={() => setNewestFirst((value) => !value)}
              >
                Plus récent d’abord
              </button>
            </header>
            <Tabs
              label="Filtrer la chronologie"
              active={filter}
              onChange={(value) => setFilter(value as Filter)}
              tabs={[
                { id: 'all', label: 'Tout', count: events.length },
                {
                  id: 'maintenance',
                  label: 'Maintenance',
                  count: count('maintenance'),
                },
                {
                  id: 'calibration',
                  label: 'Étalonnage',
                  count: count('calibration'),
                },
                { id: 'quality', label: 'Qualité', count: count('quality') },
              ]}
            />
            {years.length === 0 ? (
              <EmptyState
                icon={History}
                title="Aucun événement à afficher"
                description={
                  filter === 'all'
                    ? 'Aucune date de mise en service, intervention ni étalonnage n’est encore enregistré pour cet appareil.'
                    : 'Aucun événement de ce type pour cet appareil. Choisissez « Tout » pour revoir la chronologie complète.'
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
            <h2 id="identity-title">Identité de l’appareil</h2>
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
            <h2 id="qr-title">Étiquette QR</h2>
            <div className="qr-label">
              <QrCode
                value={url}
                label={`QR code vers la fiche de vie ${equipment.code}`}
              />
              <div className="qr-label-copy">
                <span className="qr-brand">LabSphere · CAC-UCA</span>
                <strong>{equipment.code}</strong>
                <span>{equipment.name}</span>
                <small>
                  Scanner pour ouvrir la fiche de vie{' '}
                  <ArrowRight size={11} aria-hidden="true" />
                </small>
              </div>
            </div>
            <p className="qr-url">
              <code>{url}</code>
              <CopyButton value={url} label="Copier le lien" />
            </p>
            {local && (
              <InlineNotice tone="warning">
                Ce QR pointe vers votre poste ({window.location.host}). Générez
                l’étiquette à coller depuis la plateforme déployée.
              </InlineNotice>
            )}
            <p className="qr-hint">
              La fiche reste protégée : après le scan, une connexion LabSphere
              est demandée.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
