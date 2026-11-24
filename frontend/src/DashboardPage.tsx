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

const lightMeta: Record<
  Light,
  { label: string; tone: Tone; icon: LucideIcon }
> = {
  green: { label: 'Vert · conforme', tone: 'success', icon: CircleCheck },
  orange: {
    label: 'Orange · à surveiller',
    tone: 'warning',
    icon: TriangleAlert,
  },
  red: { label: 'Rouge · action requise', tone: 'danger', icon: OctagonAlert },
  none: { label: 'Non évaluable', tone: 'neutral', icon: CircleDashed },
};

const moduleLabel = {
  maintenance: 'Maintenance',
  calibration: 'Étalonnages',
  stock: 'Stocks',
} as const;

const interventionSeries: TrendSeries[] = [
  { id: 'preventive', name: 'Préventives', color: SERIES_COLORS[0] },
  { id: 'corrective', name: 'Correctives', color: SERIES_COLORS[1] },
];

const costSeries: TrendSeries[] = [
  { id: 'cost', name: 'Coût de maintenance', color: SERIES_COLORS[0] },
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
          {action} <ArrowRight size={13} aria-hidden="true" />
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
            aria-label={`Affichage — ${title}`}
          >
            <button
              type="button"
              aria-pressed={view === 'chart'}
              onClick={() => setView('chart')}
            >
              <ChartLine size={13} aria-hidden="true" /> Graphique
            </button>
            <button
              type="button"
              aria-pressed={view === 'table'}
              onClick={() => setView('table')}
            >
              <Table2 size={13} aria-hidden="true" /> Tableau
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
        eyebrow="PILOTAGE · DIRECTION ET QUALITÉ"
        title="Tableau de bord"
        description="Disponibilité du parc, échéances d’étalonnage, stocks et coûts de maintenance : les écarts d’abord, le détail ensuite."
        icon={ChartNoAxesCombined}
        meta={
          demo ? (
            <>
              <StatusBadge tone="warning">
                Jeu de démonstration · aucune API appelée
              </StatusBadge>
              <span className="page-meta-item">
                <ShieldCheck size={14} /> Aucune donnée réelle affichée
              </span>
            </>
          ) : (
            <>
              <StatusBadge tone="success">
                Données en direct · API LabSphere
              </StatusBadge>
              <span className="page-meta-item">
                <ShieldCheck size={14} /> Réservé aux rôles Directeur et Qualité
              </span>
            </>
          )
        }
      />
      {demo ? (
        <>
          <MockBanner
            module="Tableau de bord"
            detail="Ces indicateurs proviennent d’un jeu fictif figé au 11 novembre 2026 et ne constituent pas des KPI du laboratoire. Connectez-vous sans le mode démonstration pour lire les données réelles."
          />
          <DashboardView data={demoDashboard()} onNavigate={onNavigate} />
        </>
      ) : (
        <AuthGate moduleName="Tableau de bord">
          {(roles) =>
            roles.some((role) => DASHBOARD_ROLES.includes(role)) ? (
              <LiveDashboard onNavigate={onNavigate} />
            ) : (
              <EmptyState
                icon={Lock}
                title="Tableau de bord réservé à la Direction et à la Qualité"
                description="Votre compte ne possède pas le rôle Directeur ou Qualité. Les modules de votre pôle restent accessibles depuis le menu."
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
    return <SkeletonTable columns={4} label="Calcul des indicateurs…" />;
  if (query.status === 'error')
    return (
      <ProblemPanel
        error={query.error}
        title="Indicateurs indisponibles"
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
  const scope = poleName ? `pôle ${poleName}` : 'tous les pôles';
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
          Indicateurs partiels : les données {data.unavailable.join(', ')} ne
          sont pas accessibles (service arrêté ou droit manquant). Les valeurs
          correspondantes restent à zéro.
        </InlineNotice>
      )}
      {data.truncated && (
        <InlineNotice tone="info">
          Calcul limité aux 100 enregistrements les plus récents de chaque
          module, en attendant une API d’agrégation.
        </InlineNotice>
      )}

      <div className="dashboard-filters">
        <div className="segmented" role="group" aria-label="Période analysée">
          {DASHBOARD_PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
            >
              {value} mois
            </button>
          ))}
        </div>
        <Field label="Pôle">
          <select
            value={pole}
            onChange={(event) => setPole(event.target.value)}
          >
            <option value="">Tous les pôles</option>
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
            <RefreshCw size={15} aria-hidden="true" /> Actualiser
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
          <Download size={15} aria-hidden="true" /> Exporter (CSV)
        </button>
        <p className="dashboard-scope" aria-live="polite">
          <CalendarClock size={14} aria-hidden="true" />
          {period} derniers mois · {scope}
        </p>
      </div>

      <section className="kpi-grid" aria-label="Indicateurs clés">
        <KpiCard
          label="Disponibilité du parc"
          value={
            kpis.availability.rate === null
              ? '—'
              : formatNumber(kpis.availability.rate, 1)
          }
          unit={kpis.availability.rate === null ? undefined : '%'}
          detail={
            kpis.availability.total === 0
              ? 'Aucun appareil actif dans ce périmètre'
              : `${formatNumber(kpis.availability.functional)} appareils fonctionnels sur ${formatNumber(kpis.availability.total)}`
          }
          light={lights.availability(kpis.availability.rate)}
          icon={Microscope}
          action="Équipements"
          onOpen={() => onNavigate('equipment')}
        />
        <KpiCard
          label="Étalonnages à échéance"
          value={formatNumber(
            kpis.calibration.dueSoon + kpis.calibration.overdue,
          )}
          detail={`${formatNumber(kpis.calibration.overdue)} dépassé(s) · ${formatNumber(kpis.calibration.dueSoon)} sous 30 jours · ${
            kpis.calibration.rate === null
              ? 'aucune décision de conformité'
              : `${formatNumber(kpis.calibration.rate, 1)} % conformes`
          }`}
          light={lights.calibration(
            kpis.calibration.overdue,
            kpis.calibration.dueSoon,
          )}
          icon={Ruler}
          action="Étalonnages"
          onOpen={() => onNavigate('calibration')}
        />
        <KpiCard
          label="Stocks sous le seuil"
          value={formatNumber(kpis.stock.belowMinimum)}
          detail={`${formatNumber(kpis.stock.expiringSoon)} lot(s) proche(s) de la péremption${kpis.stock.global ? ' · tous pôles' : ''}`}
          light={lights.stock(kpis.stock.belowMinimum, kpis.stock.expiringSoon)}
          icon={Boxes}
          action="Stocks"
          onOpen={() => onNavigate('stock')}
        />
        <KpiCard
          label="Coût de maintenance"
          value={formatNumber(kpis.cost.spent)}
          unit="MAD"
          detail={
            kpis.cost.budget === null || kpis.cost.ratio === null
              ? 'Aucun budget défini dans LabSphere'
              : `${formatNumber(kpis.cost.ratio)} % du budget de ${formatNumber(kpis.cost.budget)} MAD sur la période`
          }
          light={lights.cost(kpis.cost.ratio)}
          icon={Wallet}
          action="Maintenance"
          onOpen={() => onNavigate('maintenance')}
        />
      </section>

      <div className="chart-grid-layout">
        <ChartCard
          wide
          title="Interventions par mois"
          subtitle={`Préventives et correctives · ${scope}`}
          legend={<ChartLegend series={interventionSeries} />}
          summary={
            total === 0
              ? `Aucune intervention enregistrée sur ${period} mois.`
              : `Sur ${period} mois : ${formatNumber(kpis.interventions.preventive)} préventives et ${formatNumber(kpis.interventions.corrective)} correctives.${
                  peak.corrective > 0
                    ? ` Pic correctif en ${peak.longLabel} (${formatNumber(peak.corrective)}).`
                    : ''
                }`
          }
          table={
            <DataTable
              caption="Interventions par mois"
              head={
                <tr>
                  <th scope="col">Mois</th>
                  <th scope="col">Préventives</th>
                  <th scope="col">Correctives</th>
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
            label={`Interventions par mois, ${scope}`}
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
                ? 'Correctives stables par rapport à la période précédente'
                : `${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))} corrective(s) par rapport à la période précédente`}
            </p>
          )}
        </ChartCard>

        <ChartCard
          title="État du parc"
          subtitle={`${formatNumber(fleet.total)} appareils · ${scope}`}
        >
          <SegmentBar
            label="Répartition du parc par état"
            segments={[
              {
                id: 'functional',
                label: 'Fonctionnel',
                value: fleet.functional,
                tone: 'success',
                icon: <CircleCheck size={13} aria-hidden="true" />,
              },
              {
                id: 'maintenance',
                label: 'En maintenance',
                value: fleet.maintenance,
                tone: 'warning',
                icon: <Wrench size={13} aria-hidden="true" />,
              },
              {
                id: 'out',
                label: 'Hors service',
                value: fleet.outOfService,
                tone: 'danger',
                icon: <CircleX size={13} aria-hidden="true" />,
              },
            ]}
          />
        </ChartCard>

        <ChartCard
          title="Coût de maintenance mensuel"
          subtitle={`En dirhams · ${scope}`}
          summary={
            budget === null
              ? 'Aucun budget n’est encore défini dans LabSphere : le coût est affiché sans seuil.'
              : overBudget === 0
                ? `Aucun mois au-dessus du budget mensuel de ${formatNumber(budget)} MAD.`
                : `${formatNumber(overBudget)} mois sur ${period} au-dessus du budget mensuel de ${formatNumber(budget)} MAD.`
          }
          table={
            <DataTable
              caption="Coût de maintenance mensuel"
              head={
                <tr>
                  <th scope="col">Mois</th>
                  <th scope="col">Coût (MAD)</th>
                  <th scope="col">Budget (MAD)</th>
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
            label={`Coût de maintenance mensuel, ${scope}`}
            series={costSeries}
            unit="MAD"
            reference={
              budget === null
                ? undefined
                : {
                    value: budget,
                    label: `Budget ${formatNumber(budget)} MAD`,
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
          title="Conformité des étalonnages"
          subtitle="Part des étalonnages conformes par pôle"
          summary="Objectif qualité : 100 % des appareils sous étalonnage valide."
        >
          {calibration.length === 0 ? (
            <EmptyState
              icon={Ruler}
              title="Aucun pôle accessible"
              description="Aucun pôle n’est défini ou visible avec votre compte."
            />
          ) : (
            <BarList
              label="Conformité des étalonnages par pôle"
              max={100}
              rows={calibration.map((row) => ({
                id: row.code,
                label: row.name,
                value: row.rate ?? 0,
                display:
                  row.rate === null ? '—' : `${formatNumber(row.rate, 1)} %`,
                detail:
                  row.rate === null
                    ? 'Aucun étalonnage décidé'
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
            <h2 id="priority-title">À traiter en priorité</h2>
            <p>
              {formatNumber(todo.length)} écart(s) ouvert(s) · {scope}
            </p>
          </div>
        </header>
        {todo.length === 0 ? (
          <EmptyState
            icon={CircleCheck}
            title="Aucun écart ouvert"
            description="Aucune panne ouverte, échéance d’étalonnage proche ni alerte de stock pour ce périmètre."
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
                        entryPole ? `Pôle ${entryPole}` : 'Tous pôles',
                        entry.dueAt && `échéance ${formatDate(entry.dueAt)}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </div>
                  <StatusBadge tone={meta.tone}>
                    {entry.light === 'red' ? 'Rouge' : 'Orange'}
                  </StatusBadge>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    onClick={() => onNavigate(entry.module)}
                  >
                    {moduleLabel[entry.module]}
                    <ArrowRight size={13} aria-hidden="true" />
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
