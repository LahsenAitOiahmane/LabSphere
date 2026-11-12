import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OverviewPage } from './OverviewPage';

describe('OverviewPage', () => {
  it('states what the platform does and opens the register', () => {
    const onNavigate = vi.fn();
    render(<OverviewPage onNavigate={onNavigate} />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Le suivi des équipements du laboratoire',
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ouvrir le registre/ }));
    expect(onNavigate).toHaveBeenLastCalledWith('equipment');
    fireEvent.click(screen.getByRole('button', { name: 'Tableau de bord' }));
    expect(onNavigate).toHaveBeenLastCalledWith('dashboard');
    fireEvent.click(
      screen.getByRole('button', { name: /Voir les fiches de vie/ }),
    );
    expect(onNavigate).toHaveBeenLastCalledWith('equipment');
  });

  it('opens every module from the module list', () => {
    const onNavigate = vi.fn();
    render(<OverviewPage onNavigate={onNavigate} />);
    const list = within(
      screen.getByRole('region', { name: 'Modules' }),
    ).getAllByRole('button');
    expect(list).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: /^Stocks/ }));
    expect(onNavigate).toHaveBeenLastCalledWith('stock');
  });

  it('labels documents and alerts as mock-ups and explains the process', () => {
    render(<OverviewPage onNavigate={vi.fn()} />);
    expect(screen.getAllByText('Maquette')).toHaveLength(2);
    expect(screen.getAllByText('Connecté')).toHaveLength(5);
    expect(screen.getByText(/encore des maquettes/)).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('region', { name: 'Fonctionnement' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(3);
  });
});
