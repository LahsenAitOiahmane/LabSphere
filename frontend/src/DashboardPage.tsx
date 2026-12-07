import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  ChartLine,
  ChartNoAxesCombined,
  CircleCheck,
  CircleDashed,
  CircleX,
  Lock,
  Microscope,
  OctagonAlert,
  RefreshCw,
  Download,
  Ruler,
  ShieldCheck,
  Table2,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { AuthGate } from './AuthGate';
import {
  BarList,
  ChartLegend,
  SERIES_COLORS,
  SegmentBar,
  TrendChart,
  type TrendSeries,
} from './charts';
import { loadDashboard } from './dashboardApi';
import {
  DASHBOARD_PERIODS,
  calibrationByPole,
  dashboardCsv,
  dashboardKpis,
  demoDashboard,
  fleetStatus,
  lights,
  monthlyActivity,
  monthlyBudget,
  priorities,
  type DashboardData,
  type DashboardPeriod,
  type Light,
  type PoleFilter,
} from './dashboardData';
import {
  DataTable,
  EmptyState,
  Field,
  InlineNotice,
  MockBanner,
  PageHeader,
  ProblemPanel,
  SkeletonTable,
  StatusBadge,
  cx,
  formatDate,
  formatNumber,
  type Tone,
} from './ui';
import { useApiQuery } from './useApiQuery';

import { t } from './i18n';
const lightMeta: Record<
  Light,
  { label: string; tone: Tone; icon: LucideIcon }
> = {
  green: { label: t('Vert · conforme'), tone: 'success', icon: CircleCheck },
  orange: {
    label: t('Orange · à surveiller'),
    tone: 'warning',
    icon: TriangleAlert,
  },
  red: {
    label: t('Rouge · action requise'),
    tone: 'danger',
    icon: OctagonAlert,
  },
  none: { label: t('Non évaluable'), tone: 'neutral', icon: CircleDashed },
};

const moduleLabel = {
  maintenance: t('Maintenance'),
  calibration: t('Étalonnages'),
  stock: t('Stocks'),
} as const;

const interventionSeries: TrendSeries[] = [
  { id: 'preventive', name: t('Préventives'), color: SERIES_COLORS[0] },
  { id: 'corrective', name: t('Correctives'), color: SERIES_COLORS[1] },
];

const costSeries: TrendSeries[] = [
  { id: 'cost', name: t('Coût de maintenance'), color: SERIES_COLORS[0] },
];

/** Saves a text file through the browser, without any server round trip. */
function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Roles allowed to read laboratory-wide indicators (SCRUM-95). */
const DASHBOARD_ROLES = ['DIRECTEUR', 'QUALITE'];

function KpiCard({
  label,
  value,
  unit,
  detail,
  light,
  icon: Icon,
  action,
  onOpen,
}: {
  label: string;
  value: string;
  unit?: string;
  detail: string;
  light: Light;
  icon: LucideIcon;
  action: string;
  onOpen: () => void;
}) {
  const meta = lightMeta[light];
  const LightIcon = meta.icon;
  return (
    <article className={cx('kpi-card', `kpi-${light}`)}>
      <header>
        <span className="kpi-icon" aria-hidden="true">
          <Icon size={18} />
        </span>
        <h3>{label}</h3>
      </header>
      <p className="kpi-value">
        {value}
        {unit && <span>{unit}</span>}
      </p>
      <p className="kpi-detail">{detail}</p>
      <footer>
        <span className={cx('kpi-light', `status-${meta.tone}`)}>
          <LightIcon size={13} aria-hidden="true" />
          {meta.label}
        </span>
        <button className="kpi-link" type="button" onClick={onOpen}>
          {action}{' '}
          <ArrowRight className="flip-rtl" size={13} aria-hidden="true" />
        </button>
      </footer>
    </article>
  );
}

function ChartCard({
  title,
  subtitle,
  summary,
  legend,
  table,
  wide = false,
  children,
}: {
  title: string;
  subtitle: string;
  summary?: string;
  legend?: ReactNode;
  table?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <section className={cx('chart-card', wide && 'chart-card-wide')}>
      <header className="chart-card-header">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        {table && (
          <div
            className="segmented segmented-small"
            role="group"
            aria-label={t('Affichage — {title}', { title: title })}
          >
            <button
              type="button"
              aria-pressed={view === 'chart'}
              onClick={() => setView('chart')}
            >
              <ChartLine size={13} aria-hidden="true" /> {t('Graphique')}
            </button>
            <button
              type="button"
              aria-pressed={view === 'table'}
              onClick={() => setView('table')}
            >
              <Table2 size={13} aria-hidden="true" /> {t('Tableau')}
            </button>
          </div>
        )}
      </header>
      {view === 'chart' ? (
        <>
          {legend}
          {children}
        </>
      ) : (
        table
      )}
      {summary && <p className="chart-summary">{summary}</p>}
    </section>
  );
}

const SOURCE_LABELS: Record<string, string> = {
  équipements: t('équipements'),
  maintenance: t('maintenance'),
  étalonnages: t('étalonnages'),
  stocks: t('stocks'),
};

export function DashboardPage({
  onNavigate,
  demo = false,
}: {
  onNavigate: (id: string) => void;
  demo?: boolean;
}) {
  return (
    <div className="page dashboard">
      <PageHeader
        eyebrow={t('PILOTAGE · DIRECTION ET QUALITÉ')}
        title={t('Tableau de bord')}
        description={t(
          'Disponibilité du parc, échéances d’étalonnage, stocks et coûts de maintenance : les écarts d’abord, le détail ensuite.',
        )}
        icon={ChartNoAxesCombined}
        meta={
          demo ? (
            <>
              <StatusBadge tone="warning">
                {t('Jeu de démonstration · aucune API appelée')}
              </StatusBadge>
              <span className="page-meta-item">
                <ShieldCheck size={14} /> {t('Aucune donnée réelle affichée')}
              </span>
            </>
          ) : (
            <>
              <StatusBadge tone="success">
                {t('Données en direct · API LabSphere')}
              </StatusBadge>
              <span className="page-meta-item">
                <ShieldCheck size={14} />{' '}
                {t('Réservé aux rôles Directeur et Qualité')}
              </span>
            </>
          )
        }
      />
      {demo ? (
        <>
          <MockBanner
            module={t('Tableau de bord')}
            detail={t(
              'Ces indicateurs proviennent d’un jeu fictif figé au 11 novembre 2026 et ne constituent pas des KPI du laboratoire. Connectez-vous sans le mode démonstration pour lire les données réelles.',
            )}
          />
          <DashboardView data={demoDashboard()} onNavigate={onNavigate} />
        </>
      ) : (
        <AuthGate moduleName={t('Tableau de bord')}>
          {(roles) =>
            roles.some((role) => DASHBOARD_ROLES.includes(role)) ? (
              <LiveDashboard onNavigate={onNavigate} />
            ) : (
              <EmptyState
                icon={Lock}
                title={t(
                  'Tableau de bord réservé à la Direction et à la Qualité',
                )}
                description={t(
                  'Votre compte ne possède pas le rôle Directeur ou Qualité. Les modules de votre pôle restent accessibles depuis le menu.',
                )}
              />
            )
          }
        </AuthGate>
      )}
    </div>
  );
}

function LiveDashboard({ onNavigate }: { onNavigate: (id: string) => void }) {
  const query = useApiQuery('dashboard', (signal) =>
    loadDashboard(new Date(), signal),
  );
  if (query.status === 'loading')
    return <SkeletonTable columns={4} label={t('Calcul des indicateurs…')} />;
  if (query.status === 'error')
    return (
      <ProblemPanel
        error={query.error}
        title={t('Indicateurs indisponibles')}
        onRetry={query.retry}
      />
    );
  return (
    <DashboardView
      data={query.data}
      onNavigate={onNavigate}
      onRefresh={query.retry}
    />
  );
}

export function DashboardView({
  data,
  onNavigate,
  onRefresh,
}: {
  data: DashboardData;
  onNavigate: (id: string) => void;
  onRefresh?: () => void;
}) {
  const [period, setPeriod] = useState<DashboardPeriod>(6);
  const [pole, setPole] = useState<PoleFilter>('');

  const kpis = dashboardKpis(data, pole, period);
  const activity = monthlyActivity(data, pole, period);
  const fleet = fleetStatus(data, pole);
  const budget = monthlyBudget(data, pole);
  const calibration = calibrationByPole(data);
  const todo = priorities(data, pole);
  const poleName = data.poles.find((entry) => entry.code === pole)?.name;
  const scope = poleName
    ? t('pôle {poleName}', { poleName: poleName })
    : t('tous les pôles');
  const delta = kpis.interventions.correctiveDelta;
  const total = kpis.interventions.preventive + kpis.interventions.corrective;
  const peak = activity.reduce((best, entry) =>
    entry.corrective > best.corrective ? entry : best,
  );
  const overBudget =
    budget === null
      ? 0
      : activity.filter((entry) => entry.cost > budget).length;

  return (
    <>
      {data.unavailable.length > 0 && (
        <InlineNotice tone="warning">
          {t(
            'Indicateurs partiels : les données {sources} ne sont pas accessibles (service arrêté ou droit manquant). Les valeurs correspondantes restent à zéro.',
            {
              sources: data.unavailable
                .map((source) => SOURCE_LABELS[source])
                .join(', '),
            },
          )}
        </InlineNotice>
      )}
      {data.truncated && (
        <InlineNotice tone="info">
          {t(
            'Calcul limité aux 100 enregistrements les plus récents de chaque module, en attendant une API d’agrégation.',
          )}
        </InlineNotice>
      )}

      <div className="dashboard-filters">
        <div
          className="segmented"
          role="group"
          aria-label={t('Période analysée')}
        >
          {DASHBOARD_PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
            >
              {t('{value} mois', { value })}
            </button>
          ))}
        </div>
        <Field label={t('Pôle')}>
          <select
            value={pole}
            onChange={(event) => setPole(event.target.value)}
          >
            <option value="">{t('Tous les pôles')}</option>
            {data.poles.map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.name}
              </option>
            ))}
          </select>
        </Field>
        {onRefresh && (
          <button
            className="button button-secondary"
            type="button"
            onClick={onRefresh}
          >
            <RefreshCw size={15} aria-hidden="true" /> {t('Actualiser')}
          </button>
        )}
        <button
          className="button button-secondary"
          type="button"
          onClick={() => {
            const now = new Date();
            downloadText(
              `labsphere-tableau-de-bord-${now.toISOString().slice(0, 10)}.csv`,
              dashboardCsv(data, pole, period, now),
            );
          }}
        >
          <Download size={15} aria-hidden="true" /> {t('Exporter (CSV)')}
        </button>
        <p className="dashboard-scope" aria-live="polite">
          <CalendarClock size={14} aria-hidden="true" />
          {t('{period} derniers mois · {scope}', { period, scope })}
        </p>
      </div>

      <section className="kpi-grid" aria-label={t('Indicateurs clés')}>
        <KpiCard
          label={t('Disponibilité du parc')}
          value={
            kpis.availability.rate === null
              ? '—'
              : formatNumber(kpis.availability.rate, 1)
          }
          unit={kpis.availability.rate === null ? undefined : '%'}
          detail={
            kpis.availability.total === 0
              ? t('Aucun appareil actif dans ce périmètre')
              : t('{functional} appareils fonctionnels sur {total}', {
                  functional: formatNumber(kpis.availability.functional),
                  total: formatNumber(kpis.availability.total),
                })
          }
          light={lights.availability(kpis.availability.rate)}
          icon={Microscope}
          action={t('Équipements')}
          onOpen={() => onNavigate('equipment')}
        />
        <KpiCard
          label={t('Étalonnages à échéance')}
          value={formatNumber(
            kpis.calibration.dueSoon + kpis.calibration.overdue,
          )}
          detail={t('{overdue} dépassé(s) · {dueSoon} sous 30 jours · {rate}', {
            overdue: formatNumber(kpis.calibration.overdue),
            dueSoon: formatNumber(kpis.calibration.dueSoon),
            rate:
              kpis.calibration.rate === null
                ? t('aucune décision de conformité')
                : t('{rate} % conformes', {
                    rate: formatNumber(kpis.calibration.rate, 1),
                  }),
          })}
          light={lights.calibration(
            kpis.calibration.overdue,
            kpis.calibration.dueSoon,
          )}
          icon={Ruler}
          action={t('Étalonnages')}
          onOpen={() => onNavigate('calibration')}
        />
        <KpiCard
          label={t('Stocks sous le seuil')}
          value={formatNumber(kpis.stock.belowMinimum)}
          detail={
            kpis.stock.global
              ? t('{count} lot(s) proche(s) de la péremption · tous pôles', {
                  count: formatNumber(kpis.stock.expiringSoon),
                })
              : t('{count} lot(s) proche(s) de la péremption', {
                  count: formatNumber(kpis.stock.expiringSoon),
                })
          }
          light={lights.stock(kpis.stock.belowMinimum, kpis.stock.expiringSoon)}
          icon={Boxes}
          action={t('Stocks')}
          onOpen={() => onNavigate('stock')}
        />
        <KpiCard
          label={t('Coût de maintenance')}
          value={formatNumber(kpis.cost.spent)}
          unit="MAD"
          detail={
            kpis.cost.budget === null || kpis.cost.ratio === null
              ? t('Aucun budget défini dans LabSphere')
              : t('{ratio} % du budget de {budget} MAD sur la période', {
                  ratio: formatNumber(kpis.cost.ratio),
                  budget: formatNumber(kpis.cost.budget),
                })
          }
          light={lights.cost(kpis.cost.ratio)}
          icon={Wallet}
          action={t('Maintenance')}
          onOpen={() => onNavigate('maintenance')}
        />
      </section>

      <div className="chart-grid-layout">
        <ChartCard
          wide
          title={t('Interventions par mois')}
          subtitle={t('Préventives et correctives · {scope}', { scope: scope })}
          legend={<ChartLegend series={interventionSeries} />}
          summary={
            total === 0
              ? t('Aucune intervention enregistrée sur {period} mois.', {
                  period: period,
                })
              : t(
                  'Sur {period} mois : {preventive} préventives et {corrective} correctives.{peak}',
                  {
                    period,
                    preventive: formatNumber(kpis.interventions.preventive),
                    corrective: formatNumber(kpis.interventions.corrective),
                    peak:
                      peak.corrective > 0
                        ? t(' Pic correctif en {month} ({count}).', {
                            month: peak.longLabel,
                            count: formatNumber(peak.corrective),
                          })
                        : '',
                  },
                )
          }
          table={
            <DataTable
              caption={t('Interventions par mois')}
              head={
                <tr>
                  <th scope="col">{t('Mois')}</th>
                  <th scope="col">{t('Préventives')}</th>
                  <th scope="col">{t('Correctives')}</th>
                </tr>
              }
            >
              {activity.map((entry) => (
                <tr key={entry.month}>
                  <td>{entry.longLabel}</td>
                  <td>{formatNumber(entry.preventive)}</td>
                  <td>{formatNumber(entry.corrective)}</td>
                </tr>
              ))}
            </DataTable>
          }
        >
          <TrendChart
            label={t('Interventions par mois, {scope}', { scope: scope })}
            series={interventionSeries}
            points={activity.map((entry) => ({
              label: entry.label,
              longLabel: entry.longLabel,
              values: [entry.preventive, entry.corrective],
            }))}
          />
          {delta !== null && total > 0 && (
            <p className={cx('trend-delta', delta > 0 && 'trend-delta-up')}>
              {delta > 0 ? (
                <TrendingUp size={14} aria-hidden="true" />
              ) : (
                <TrendingDown size={14} aria-hidden="true" />
              )}
              {delta === 0
                ? t('Correctives stables par rapport à la période précédente')
                : t(
                    '{sign}{count} corrective(s) par rapport à la période précédente',
                    {
                      sign: delta > 0 ? '+' : '−',
                      count: formatNumber(Math.abs(delta)),
                    },
                  )}
            </p>
          )}
        </ChartCard>

        <ChartCard
          title={t('État du parc')}
          subtitle={t('{formatNumber} appareils · {scope}', {
            formatNumber: formatNumber(fleet.total),
            scope: scope,
          })}
        >
          <SegmentBar
            label={t('Répartition du parc par état')}
            segments={[
              {
                id: 'functional',
                label: t('Fonctionnel'),
                value: fleet.functional,
                tone: 'success',
                icon: <CircleCheck size={13} aria-hidden="true" />,
              },
              {
                id: 'maintenance',
                label: t('En maintenance'),
                value: fleet.maintenance,
                tone: 'warning',
                icon: <Wrench size={13} aria-hidden="true" />,
              },
              {
                id: 'out',
                label: t('Hors service'),
                value: fleet.outOfService,
                tone: 'danger',
                icon: <CircleX size={13} aria-hidden="true" />,
              },
            ]}
          />
        </ChartCard>

        <ChartCard
          title={t('Coût de maintenance mensuel')}
          subtitle={t('En dirhams · {scope}', { scope: scope })}
          summary={
            budget === null
              ? t(
                  'Aucun budget n’est encore défini dans LabSphere : le coût est affiché sans seuil.',
                )
              : overBudget === 0
                ? t(
                    'Aucun mois au-dessus du budget mensuel de {formatNumber} MAD.',
                    { formatNumber: formatNumber(budget) },
                  )
                : t(
                    '{formatNumber} mois sur {period} au-dessus du budget mensuel de {formatNumber2} MAD.',
                    {
                      formatNumber: formatNumber(overBudget),
                      period: period,
                      formatNumber2: formatNumber(budget),
                    },
                  )
          }
          table={
            <DataTable
              caption={t('Coût de maintenance mensuel')}
              head={
                <tr>
                  <th scope="col">{t('Mois')}</th>
                  <th scope="col">{t('Coût (MAD)')}</th>
                  <th scope="col">{t('Budget (MAD)')}</th>
                </tr>
              }
            >
              {activity.map((entry) => (
                <tr key={entry.month}>
                  <td>{entry.longLabel}</td>
                  <td>{formatNumber(entry.cost)}</td>
                  <td>{budget === null ? '—' : formatNumber(budget)}</td>
                </tr>
              ))}
            </DataTable>
          }
        >
          <TrendChart
            label={t('Coût de maintenance mensuel, {scope}', { scope: scope })}
            series={costSeries}
            unit="MAD"
            reference={
              budget === null
                ? undefined
                : {
                    value: budget,
                    label: t('Budget {formatNumber} MAD', {
                      formatNumber: formatNumber(budget),
                    }),
                  }
            }
            points={activity.map((entry) => ({
              label: entry.label,
              longLabel: entry.longLabel,
              values: [entry.cost],
            }))}
          />
        </ChartCard>

        <ChartCard
          title={t('Conformité des étalonnages')}
          subtitle={t('Part des étalonnages conformes par pôle')}
          summary={t(
            'Objectif qualité : 100 % des appareils sous étalonnage valide.',
          )}
        >
          {calibration.length === 0 ? (
            <EmptyState
              icon={Ruler}
              title={t('Aucun pôle accessible')}
              description={t(
                'Aucun pôle n’est défini ou visible avec votre compte.',
              )}
            />
          ) : (
            <BarList
              label={t('Conformité des étalonnages par pôle')}
              max={100}
              rows={calibration.map((row) => ({
                id: row.code,
                label: row.name,
                value: row.rate ?? 0,
                display:
                  row.rate === null ? '—' : `${formatNumber(row.rate, 1)} %`,
                detail:
                  row.rate === null
                    ? t('Aucun étalonnage décidé')
                    : `${formatNumber(row.conform)} / ${formatNumber(row.total)}`,
                dimmed: pole !== '' && pole !== row.code,
              }))}
            />
          )}
        </ChartCard>
      </div>

      <section className="priority-panel" aria-labelledby="priority-title">
        <header className="chart-card-header">
          <div>
            <h2 id="priority-title">{t('À traiter en priorité')}</h2>
            <p>
              {t('{count} écart(s) ouvert(s) · {scope}', {
                count: formatNumber(todo.length),
                scope,
              })}
            </p>
          </div>
        </header>
        {todo.length === 0 ? (
          <EmptyState
            icon={CircleCheck}
            title={t('Aucun écart ouvert')}
            description={t(
              'Aucune panne ouverte, échéance d’étalonnage proche ni alerte de stock pour ce périmètre.',
            )}
          />
        ) : (
          <ul className="priority-list">
            {todo.map((entry) => {
              const meta = lightMeta[entry.light];
              const LightIcon = meta.icon;
              const entryPole = data.poles.find(
                (candidate) => candidate.code === entry.pole,
              )?.name;
              return (
                <li key={entry.id}>
                  <span
                    className={cx('priority-mark', `status-${meta.tone}`)}
                    aria-hidden="true"
                  >
                    <LightIcon size={16} />
                  </span>
                  <div className="priority-copy">
                    <strong>{entry.title}</strong>
                    <p>{entry.detail}</p>
                    <small>
                      <code className="code">{entry.reference}</code>
                      {[
                        entryPole
                          ? t('Pôle {entryPole}', { entryPole: entryPole })
                          : t('Tous pôles'),
                        entry.dueAt &&
                          t('échéance {date}', {
                            date: formatDate(entry.dueAt),
                          }),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                  <StatusBadge tone={meta.tone}>
                    {entry.light === 'red' ? t('Rouge') : t('Orange')}
                  </StatusBadge>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    onClick={() => onNavigate(entry.module)}
                  >
                    {moduleLabel[entry.module]}
                    <ArrowRight
                      className="flip-rtl"
                      size={13}
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
