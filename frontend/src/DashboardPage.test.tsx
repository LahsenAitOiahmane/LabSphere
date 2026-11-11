import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DashboardPage } from './DashboardPage';

function setup() {
  const onNavigate = vi.fn();
  render(<DashboardPage onNavigate={onNavigate} />);
  return onNavigate;
}

describe('Director dashboard', () => {
  it('labels the dataset as fictitious and shows the four traffic-light KPIs', () => {
    setup();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tableau de bord' }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Données fictives Tableau de bord'),
    ).toBeInTheDocument();
    const kpis = within(screen.getByLabelText('Indicateurs clés'));
    expect(kpis.getAllByRole('article')).toHaveLength(4);
    expect(kpis.getByText('86,7')).toBeInTheDocument();
    expect(kpis.getByText('Orange · à surveiller')).toBeInTheDocument();
    expect(kpis.getAllByText('Rouge · action requise').length).toBeGreaterThan(
      0,
    );
  });

  it('recomputes indicators when the pole and the period change', () => {
    setup();
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'Microscopie' },
    });
    const kpis = within(screen.getByLabelText('Indicateurs clés'));
    expect(kpis.getByText('87,5')).toBeInTheDocument();
    expect(kpis.getAllByText('Vert · conforme').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/6 derniers mois · pôle Microscopie/),
    ).toBeVisible();
    expect(
      screen.getByText('Maintenance préventive planifiée — MEB'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/HPLC/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '12 mois' }));
    expect(screen.getByRole('button', { name: '12 mois' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/12 derniers mois/)).toBeInTheDocument();
    expect(
      screen.queryByText(/par rapport à la période précédente/),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '3 mois' }));
    expect(
      screen.getByText(/par rapport à la période précédente/),
    ).toBeInTheDocument();
  });

  it('offers an accessible table view for each trend chart', () => {
    setup();
    const group = screen.getByRole('group', {
      name: 'Affichage — Interventions par mois',
    });
    fireEvent.click(within(group).getByRole('button', { name: 'Tableau' }));
    const table = screen.getByRole('table', { name: 'Interventions par mois' });
    expect(within(table).getAllByRole('row')).toHaveLength(7);
    expect(within(table).getByText('novembre 2026')).toBeInTheDocument();
    fireEvent.click(within(group).getByRole('button', { name: 'Graphique' }));
    expect(
      screen.queryByRole('table', { name: 'Interventions par mois' }),
    ).not.toBeInTheDocument();
  });

  it('links indicators and priorities to their module', () => {
    const onNavigate = setup();
    const kpis = within(screen.getByLabelText('Indicateurs clés'));
    fireEvent.click(kpis.getByRole('button', { name: /Équipements/ }));
    fireEvent.click(kpis.getByRole('button', { name: /Étalonnages/ }));
    fireEvent.click(kpis.getByRole('button', { name: /Stocks/ }));
    fireEvent.click(kpis.getByRole('button', { name: /Maintenance/ }));
    expect(onNavigate.mock.calls.map(([id]) => id)).toEqual([
      'equipment',
      'calibration',
      'stock',
      'maintenance',
    ]);
    const priorities = within(
      screen.getByRole('region', { name: 'À traiter en priorité' }),
    );
    expect(priorities.getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(priorities.getAllByRole('button', { name: /Stocks/ })[0]);
    expect(onNavigate).toHaveBeenLastCalledWith('stock');
  });

  it('reports budget overruns and an empty priority list honestly', () => {
    setup();
    expect(
      screen.getByText(/mois sur 6 au-dessus du budget mensuel de 50 k MAD/),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Pôle'), {
      target: { value: 'Matériaux' },
    });
    fireEvent.click(screen.getByRole('button', { name: '3 mois' }));
    expect(screen.getByText(/1 écart\(s\) ouvert\(s\)/)).toBeInTheDocument();
  });
});
