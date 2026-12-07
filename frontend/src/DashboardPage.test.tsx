import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage, DashboardView } from './DashboardPage';
import { loadDashboard } from './dashboardApi';
import {
  demoDashboard,
  emptyRecord,
  lastTwelveMonths,
  type DashboardData,
} from './dashboardData';

let roles = ['DIRECTEUR'];
vi.mock('./AuthGate', () => ({
  AuthGate: ({ children }: { children: (roles: string[]) => unknown }) =>
    children(roles),
}));
vi.mock('./dashboardApi', () => ({ loadDashboard: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  roles = ['DIRECTEUR'];
});

function demo() {
  const onNavigate = vi.fn();
  render(<DashboardPage demo onNavigate={onNavigate} />);
  return onNavigate;
}

describe('demo dashboard', () => {
  it('labels the dataset as fictitious and never calls the API', () => {
    demo();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tableau de bord' }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Données fictives Tableau de bord'),
    ).toBeInTheDocument();
    expect(loadDashboard).not.toHaveBeenCalled();
    const kpis = within(screen.getByLabelText('Indicateurs clés'));
    expect(kpis.getAllByRole('article')).toHaveLength(4);
    expect(kpis.getByText('86,7')).toBeInTheDocument();
    expect(kpis.getByText('Orange · à surveiller')).toBeInTheDocument();
  });

  it('recomputes indicators when the pole and the period change', () => {
    demo();
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'Microscopie' },
    });
    const kpis = within(screen.getByLabelText('Indicateurs clés'));
    expect(kpis.getByText('87,5')).toBeInTheDocument();
    expect(
      screen.getByText(/6 derniers mois · pôle Microscopie/),
    ).toBeVisible();
    expect(screen.queryByText(/HPLC/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '12 mois' }));
    expect(
      screen.queryByText(/par rapport à la période précédente/),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '3 mois' }));
    expect(
      screen.getByText(/par rapport à la période précédente/),
    ).toBeInTheDocument();
  });

  it('offers an accessible table view for each trend chart', () => {
    demo();
    const group = screen.getByRole('group', {
      name: 'Affichage — Coût de maintenance mensuel',
    });
    fireEvent.click(within(group).getByRole('button', { name: 'Tableau' }));
    const table = screen.getByRole('table', {
      name: 'Coût de maintenance mensuel',
    });
    expect(within(table).getAllByRole('row')).toHaveLength(7);
    fireEvent.click(within(group).getByRole('button', { name: 'Graphique' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('links indicators and priorities to their module', () => {
    const onNavigate = demo();
    const kpis = within(screen.getByLabelText('Indicateurs clés'));
    for (const name of [/Équipements/, /Étalonnages/, /Stocks/, /Maintenance/])
      fireEvent.click(kpis.getByRole('button', { name }));
    expect(onNavigate.mock.calls.map(([id]) => id)).toEqual([
      'equipment',
      'calibration',
      'stock',
      'maintenance',
    ]);
    const list = within(
      screen.getByRole('region', { name: 'À traiter en priorité' }),
    );
    expect(list.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(list.getAllByRole('button', { name: /Stocks/ })[0]);
    expect(onNavigate).toHaveBeenLastCalledWith('stock');
  });
});

describe('dashboard export', () => {
  it('downloads the displayed indicators as a CSV file', () => {
    const createObjectURL = vi.fn(() => 'blob:labsphere');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    demo();
    fireEvent.click(screen.getByRole('button', { name: 'Exporter (CSV)' }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = (createObjectURL.mock.calls[0] as unknown as [Blob])[0];
    expect(blob.type).toBe('text/csv;charset=utf-8');
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toMatch(
      /^labsphere-tableau-de-bord-\d{4}-\d{2}-\d{2}\.csv$/,
    );
    expect(link.isConnected).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:labsphere');
    click.mockRestore();
  });
});

describe('live dashboard', () => {
  it('loads real indicators for the Direction and refreshes on demand', async () => {
    vi.mocked(loadDashboard).mockResolvedValue({
      ...demoDashboard(),
      source: 'live',
    });
    render(<DashboardPage onNavigate={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Calcul des indicateurs…',
    );
    expect(
      await screen.findByText('Données en direct · API LabSphere'),
    ).toBeInTheDocument();
    // The badge renders before the figures load: wait for the figures.
    expect(
      await screen.findByLabelText('Indicateurs clés'),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText('Données fictives Tableau de bord'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Actualiser/ }));
    await waitFor(() => expect(loadDashboard).toHaveBeenCalledTimes(2));
  });

  it('refuses other roles without calling the API', () => {
    roles = ['TECHNICIEN'];
    render(<DashboardPage onNavigate={vi.fn()} />);
    expect(
      screen.getByText(
        'Tableau de bord réservé à la Direction et à la Qualité',
      ),
    ).toBeInTheDocument();
    expect(loadDashboard).not.toHaveBeenCalled();
  });

  it('offers a retry when the indicators cannot be computed', async () => {
    roles = ['QUALITE'];
    vi.mocked(loadDashboard).mockRejectedValue(new Error('Gateway arrêtée.'));
    render(<DashboardPage onNavigate={vi.fn()} />);
    expect(
      await screen.findByRole('heading', { name: 'Indicateurs indisponibles' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Gateway arrêtée.')).toBeInTheDocument();
  });
});

describe('DashboardView with sparse live data', () => {
  const months = lastTwelveMonths(new Date(2026, 10, 11));
  const sparse: DashboardData = {
    source: 'live',
    months,
    poles: [{ code: 'CHIM', name: 'Chimie' }],
    records: { CHIM: emptyRecord(12) },
    globalStock: { belowMinimum: 0, expiringSoon: 0 },
    priorities: [],
    unavailable: ['maintenance'],
    truncated: true,
  };

  it('says what is missing instead of inventing indicators', () => {
    render(<DashboardView data={sparse} onNavigate={vi.fn()} />);
    expect(screen.getByText(/Indicateurs partiels/)).toHaveTextContent(
      'maintenance',
    );
    expect(screen.getByText(/100 enregistrements/)).toBeInTheDocument();
    expect(
      screen.getByText('Aucun appareil actif dans ce périmètre'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Aucun budget défini dans LabSphere'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Non évaluable')).toHaveLength(2);
    expect(
      screen.getByText('Aucune intervention enregistrée sur 6 mois.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/sans seuil/)).toBeInTheDocument();
    expect(screen.getByText('Aucun étalonnage décidé')).toBeInTheDocument();
    expect(screen.getByText('Aucun écart ouvert')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Actualiser/ }),
    ).not.toBeInTheDocument();
  });

  it('labels laboratory-wide priorities and handles no visible pole', () => {
    render(
      <DashboardView
        onNavigate={vi.fn()}
        data={{
          ...sparse,
          poles: [],
          unavailable: [],
          truncated: false,
          priorities: [
            {
              id: 'product-1',
              pole: null,
              module: 'stock',
              light: 'red',
              title: 'Stock sous le seuil — Acétonitrile',
              detail: '2 L en stock pour un minimum de 10 L.',
              reference: 'ACN-01',
              dueAt: null,
            },
          ],
        }}
      />,
    );
    expect(screen.getByText('Tous pôles')).toBeInTheDocument();
    expect(screen.getByText('Aucun pôle accessible')).toBeInTheDocument();
  });
});
