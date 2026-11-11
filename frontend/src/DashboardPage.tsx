import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Boxes,
  CalendarClock,
  ChartNoAxesCombined,
  CircleCheck,
  CircleX,
  Microscope,
  OctagonAlert,
  Ruler,
  ShieldCheck,
  Table2,
  ChartLine,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import {
  BarList,
  ChartLegend,
  SERIES_COLORS,
  SegmentBar,
  TrendChart,
  type TrendSeries,
} from './charts';
import {
  DASHBOARD_PERIODS,
  DASHBOARD_POLES,
  calibrationByPole,
  dashboardKpis,
  fleetStatus,
  lights,
  monthlyActivity,
  monthlyBudget,
  priorities,
  type DashboardPeriod,
  type Light,
  type PoleFilter,
} from './dashboardData';
import {
  DataTable,
  EmptyState,
  Field,
  MockBanner,
  PageHeader,
  StatusBadge,
  cx,
  formatDate,
  formatNumber,
} from './ui';

const lightMeta: Record<
  Light,
  { label: string; tone: 'success' | 'warning' | 'danger'; icon: LucideIcon }
> = {
  green: { label: 'Vert · conforme', tone: 'success', icon: CircleCheck },
  orange: {
    label: 'Orange · à surveiller',
    tone: 'warning',
    icon: TriangleAlert,
  },
  red: { label: 'Rouge · action requise', tone: 'danger', icon: OctagonAlert },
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
}: {
  onNavigate: (id: string) => void;
}) {
  const [period, setPeriod] = useState<DashboardPeriod>(6);
  const [pole, setPole] = useState<PoleFilter>('');

  const kpis = dashboardKpis(pole, period);
  const activity = monthlyActivity(pole, period);
  const fleet = fleetStatus(pole);
  const budget = monthlyBudget(pole);
  const calibration = calibrationByPole();
  const todo = priorities(pole);
  const scope = pole ? `pôle ${pole}` : 'tous les pôles';
  const delta = kpis.interventions.correctiveDelta;
  const peak = activity.reduce((best, entry) =>
    entry.corrective > best.corrective ? entry : best,
  );
  const overBudget = activity.filter((entry) => entry.cost > budget).length;

  return (
    <div className="page dashboard">
      <PageHeader
        eyebrow="PILOTAGE · DIRECTION ET QUALITÉ"
        title="Tableau de bord"
        description="Disponibilité du parc, échéances d’étalonnage, stocks et coûts de maintenance : les écarts d’abord, le détail ensuite."
        icon={ChartNoAxesCombined}
        meta={
          <>
            <StatusBadge tone="warning">
              Jeu de démonstration · en attente du contrat de reporting
            </StatusBadge>
            <span className="page-meta-item">
              <ShieldCheck size={14} /> Aucune donnée réelle affichée
            </span>
          </>
        }
      />
      <MockBanner
        module="Tableau de bord"
        detail="Aucune API d’agrégation n’existe encore sur la gateway. Les indicateurs ci-dessous proviennent d’un jeu fictif figé au 11 novembre 2026 et ne constituent pas des KPI du laboratoire."
      />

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
            onChange={(event) => setPole(event.target.value as PoleFilter)}
          >
            <option value="">Tous les pôles</option>
            {DASHBOARD_POLES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <p className="dashboard-scope" aria-live="polite">
          <CalendarClock size={14} aria-hidden="true" />
          {period} derniers mois · {scope}
        </p>
      </div>

      <section className="kpi-grid" aria-label="Indicateurs clés">
        <KpiCard
          label="Disponibilité du parc"
          value={formatNumber(kpis.availability.rate, 1)}
          unit="%"
          detail={`${formatNumber(kpis.availability.functional)} appareils fonctionnels sur ${formatNumber(kpis.availability.total)}`}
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
          detail={`${formatNumber(kpis.calibration.overdue)} dépassé(s) · ${formatNumber(kpis.calibration.dueSoon)} sous 30 jours · ${formatNumber(kpis.calibration.rate, 1)} % conformes`}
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
          detail={`${formatNumber(kpis.stock.expiringSoon)} lot(s) proche(s) de la péremption`}
          light={lights.stock(kpis.stock.belowMinimum, kpis.stock.expiringSoon)}
          icon={Boxes}
          action="Stocks"
          onOpen={() => onNavigate('stock')}
        />
        <KpiCard
          label="Coût de maintenance"
          value={formatNumber(kpis.cost.spent)}
          unit="k MAD"
          detail={`${formatNumber(kpis.cost.ratio)} % du budget de ${formatNumber(kpis.cost.budget)} k MAD sur la période`}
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
          summary={`Sur ${period} mois : ${formatNumber(kpis.interventions.preventive)} préventives et ${formatNumber(kpis.interventions.corrective)} correctives. Pic correctif en ${peak.longLabel} (${formatNumber(peak.corrective)}).`}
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
          {delta !== null && (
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
          subtitle={`En milliers de dirhams · ${scope}`}
          summary={
            overBudget === 0
              ? `Aucun mois au-dessus du budget mensuel de ${formatNumber(budget)} k MAD.`
              : `${formatNumber(overBudget)} mois sur ${period} au-dessus du budget mensuel de ${formatNumber(budget)} k MAD.`
          }
          table={
            <DataTable
              caption="Coût de maintenance mensuel"
              head={
                <tr>
                  <th scope="col">Mois</th>
                  <th scope="col">Coût (k MAD)</th>
                  <th scope="col">Budget (k MAD)</th>
                </tr>
              }
            >
              {activity.map((entry) => (
                <tr key={entry.month}>
                  <td>{entry.longLabel}</td>
                  <td>{formatNumber(entry.cost)}</td>
                  <td>{formatNumber(budget)}</td>
                </tr>
              ))}
            </DataTable>
          }
        >
          <TrendChart
            label={`Coût de maintenance mensuel, ${scope}`}
            series={costSeries}
            unit="k MAD"
            reference={{
              value: budget,
              label: `Budget ${formatNumber(budget)} k MAD`,
            }}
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
          <BarList
            label="Conformité des étalonnages par pôle"
            max={100}
            rows={calibration.map((row) => ({
              id: row.pole,
              label: row.pole,
              value: row.rate,
              display: `${formatNumber(row.rate, 1)} %`,
              detail: `${formatNumber(row.conform)} / ${formatNumber(row.total)}`,
              dimmed: pole !== '' && pole !== row.pole,
            }))}
          />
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
            title="Aucun écart ouvert pour ce pôle"
            description="Le jeu de démonstration ne contient aucune alerte pour ce périmètre."
          />
        ) : (
          <ul className="priority-list">
            {todo.map((entry) => {
              const meta = lightMeta[entry.light];
              const LightIcon = meta.icon;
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
                      Pôle {entry.pole} · échéance {formatDate(entry.dueAt)}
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
    </div>
  );
}
